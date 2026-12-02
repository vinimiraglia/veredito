"""Layer 2 live HTML extractor (QuintoAndar + Universal JSON-LD / __NEXT_DATA__ / OG / Regex)
with graceful Layer 3 URL fallback. Never blocks or attempts to bypass anti-bot challenges."""

from __future__ import annotations
import json
import re
from typing import Any
from urllib.parse import unquote, urlparse
import httpx
from bs4 import BeautifulSoup

from .benchmarks import detect_pole, normalize_text, resolve_itbi_rate
from .osm import fetch_osm_pois

PORTAL_HOSTS = [
    ("QuintoAndar", ["quintoandar.com.br"]),
    ("ZAP", ["zapimoveis.com.br"]),
    ("VivaReal", ["vivareal.com.br"]),
    ("Imovelweb", ["imovelweb.com.br"]),
    ("OLX", ["olx.com.br"]),
    ("Loft", ["loft.com.br"]),
    ("Lopes", ["lopes.com.br"]),
    ("MercadoLivre", ["mercadolivre.com.br", "mercadolibre.com"]),
]


def clean_url(raw_url: str) -> str:
    parsed = urlparse(raw_url.strip())
    scheme = parsed.scheme or "https"
    netloc = parsed.netloc.lower().removeprefix("www.")
    path = parsed.path.rstrip("/")
    return f"{scheme}://{netloc}{path}"


def detect_portal(raw_url: str) -> str:
    host = urlparse(raw_url.strip()).netloc.lower()
    for name, domains in PORTAL_HOSTS:
        if any(d in host for d in domains):
            return name
    base = host.removeprefix("www.").split(".")[0] if host else "Site Direto"
    return base.capitalize() if base else "Site Direto"


def extract_external_id(raw_url: str) -> str | None:
    m = re.search(r"(?:/imovel/|id[-=]|propriedades/[^/]*?-)(\d{6,12})", raw_url, re.I)
    if not m:
        m = re.search(r"[-/](\d{7,12})(?:\.html|/|\?|$)", raw_url)
    return m.group(1) if m else None


def _parse_br_number(raw: Any) -> float | None:
    if isinstance(raw, (int, float)):
        return float(raw) if raw > 0 else None
    if not isinstance(raw, str):
        return None
    s = raw.strip()
    m = re.search(r"(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?", s)
    if not m:
        return None
    int_part = m.group(1).replace(".", "")
    dec_part = m.group(2)
    try:
        val = float(f"{int_part}.{dec_part}" if dec_part else int_part)
        return val if val > 0 else None
    except ValueError:
        return None


def _find_nested_dict(obj: Any, predicate) -> dict[str, Any] | None:
    if isinstance(obj, dict):
        if predicate(obj):
            return obj
        for v in obj.values():
            found = _find_nested_dict(v, predicate)
            if found is not None:
                return found
    elif isinstance(obj, list):
        for item in obj:
            found = _find_nested_dict(item, predicate)
            if found is not None:
                return found
    return None


def parse_quintoandar_html(html: str) -> dict[str, Any]:
    """Extract structured property attributes from QuintoAndar __NEXT_DATA__."""
    soup = BeautifulSoup(html, "html.parser")
    script = soup.find("script", id="__NEXT_DATA__")
    if not script or not script.string:
        return {}
    try:
        data = json.loads(script.string)
    except json.JSONDecodeError:
        return {}

    target = _find_nested_dict(
        data,
        lambda d: ("salePrice" in d or "rentPrice" in d) and ("area" in d or "usableArea" in d),
    )
    if not target:
        return {}

    price = _parse_br_number(target.get("salePrice")) or _parse_br_number(target.get("price"))
    rent = _parse_br_number(target.get("rentPrice"))
    area = _parse_br_number(target.get("area") or target.get("usableArea"))
    cond = _parse_br_number(target.get("condominium") or target.get("condoPrice") or target.get("condominiumFee"))
    iptu = _parse_br_number(target.get("iptu") or target.get("iptuPrice"))
    vagas = target.get("parkingSpaces")
    quartos = target.get("bedrooms")
    has_gas = target.get("hasPipedGas") if "hasPipedGas" in target else None

    address_obj = target.get("address") if isinstance(target.get("address"), dict) else {}
    street = address_obj.get("street") or target.get("street") or ""
    neighborhood = address_obj.get("neighborhood") or target.get("neighborhood") or ""
    city = address_obj.get("city") or target.get("city") or ""
    lat = address_obj.get("lat") or target.get("lat") or target.get("latitude")
    lon = address_obj.get("lng") or address_obj.get("lon") or target.get("lng") or target.get("longitude")

    title_parts = [p for p in [f"Apartamento {quartos} Quartos" if quartos else "Imóvel", street or neighborhood] if p]

    return {
        "title": " · ".join(title_parts) if title_parts else None,
        "preco": int(round(price)) if price and price >= 50000 else None,
        "alugMes": int(round(rent)) if rent and rent >= 400 else None,
        "area": int(round(area)) if area and 12 <= area <= 2000 else None,
        "condMes": int(round(cond)) if cond and cond < 25000 else None,
        "iptuMes": int(round(iptu)) if iptu and iptu < 15000 else None,
        "vagas": int(vagas) if isinstance(vagas, (int, float)) else None,
        "quartos": int(quartos) if isinstance(quartos, (int, float)) else None,
        "hasGas": has_gas if isinstance(has_gas, bool) else None,
        "street": street,
        "bairro": neighborhood,
        "cidade": city,
        "lat": float(lat) if isinstance(lat, (int, float)) else None,
        "lon": float(lon) if isinstance(lon, (int, float)) else None,
        "extractor": "quintoandar_next_data",
    }


def parse_universal_html(html: str) -> dict[str, Any]:
    """Cascading universal parser: JSON-LD -> __NEXT_DATA__ -> __INITIAL_STATE__ -> OG/Meta -> Regex."""
    soup = BeautifulSoup(html, "html.parser")
    result: dict[str, Any] = {}

    # 1. JSON-LD
    for script in soup.find_all("script", type="application/ld+json"):
        raw = script.string or script.get_text()
        if not raw:
            continue
        try:
            ld = json.loads(raw)
        except json.JSONDecodeError:
            continue
        nodes = ld if isinstance(ld, list) else [ld]
        for node in nodes:
            if not isinstance(node, dict):
                continue
            graph = node.get("@graph")
            candidates = graph if isinstance(graph, list) else [node]
            for c in candidates:
                if not isinstance(c, dict):
                    continue
                if c.get("name") and not result.get("title"):
                    result["title"] = str(c["name"]).strip()
                offers = c.get("offers")
                if isinstance(offers, list) and offers:
                    offers = offers[0]
                if isinstance(offers, dict):
                    p = _parse_br_number(offers.get("price"))
                    if p and p >= 50000 and not result.get("preco"):
                        result["preco"] = int(round(p))
                floor_size = c.get("floorSize")
                if isinstance(floor_size, dict):
                    a = _parse_br_number(floor_size.get("value"))
                    if a and 12 <= a <= 2000 and not result.get("area"):
                        result["area"] = int(round(a))
                addr = c.get("address")
                if isinstance(addr, dict):
                    if addr.get("addressLocality") and not result.get("cidade"):
                        result["cidade"] = str(addr["addressLocality"])
                    if addr.get("streetAddress") and not result.get("street"):
                        result["street"] = str(addr["streetAddress"])
                geo = c.get("geo")
                if isinstance(geo, dict):
                    if geo.get("latitude") and geo.get("longitude"):
                        try:
                            result["lat"] = float(geo["latitude"])
                            result["lon"] = float(geo["longitude"])
                        except (TypeError, ValueError):
                            pass
                if c.get("numberOfRooms") and not result.get("quartos"):
                    q = _parse_br_number(c.get("numberOfRooms"))
                    if q:
                        result["quartos"] = int(round(q))

    # 2. __NEXT_DATA__ generic lookup
    next_script = soup.find("script", id="__NEXT_DATA__")
    if next_script and next_script.string:
        try:
            ndata = json.loads(next_script.string)
            found = _find_nested_dict(
                ndata,
                lambda d: any(k in d for k in ("salePrice", "price", "pricingInfos"))
                and any(k in d for k in ("area", "usableArea", "usableAreas")),
            )
            if found:
                if not result.get("preco"):
                    p = _parse_br_number(found.get("salePrice") or found.get("price"))
                    if p and p >= 50000:
                        result["preco"] = int(round(p))
                if not result.get("area"):
                    a_raw = found.get("usableArea") or found.get("area")
                    if isinstance(found.get("usableAreas"), list) and found["usableAreas"]:
                        a_raw = found["usableAreas"][0]
                    a = _parse_br_number(a_raw)
                    if a and 12 <= a <= 2000:
                        result["area"] = int(round(a))
                if not result.get("condMes"):
                    c_val = _parse_br_number(found.get("condominium") or found.get("monthlyCondoFee"))
                    if c_val and c_val < 25000:
                        result["condMes"] = int(round(c_val))
                if not result.get("iptuMes"):
                    i_val = _parse_br_number(found.get("iptu") or found.get("yearlyIptu"))
                    if i_val:
                        # If yearly IPTU is huge (> 2500 for standard units), convert to monthly
                        if "yearlyIptu" in found and i_val > 1200:
                            i_val = i_val / 12.0
                        if i_val < 15000:
                            result["iptuMes"] = int(round(i_val))
        except json.JSONDecodeError:
            pass

    # 3. OG / Meta tags
    og_title = soup.find("meta", property="og:title")
    og_desc = soup.find("meta", property="og:description")
    meta_desc = soup.find("meta", attrs={"name": "description"})
    title_tag = soup.find("title")

    meta_text = " ".join(
        filter(
            None,
            [
                og_title.get("content") if og_title else None,
                og_desc.get("content") if og_desc else None,
                meta_desc.get("content") if meta_desc else None,
                title_tag.get_text(" ", strip=True) if title_tag else None,
            ],
        )
    )
    if not result.get("title") and og_title and og_title.get("content"):
        result["title"] = og_title["content"].strip()[:120]
    elif not result.get("title") and title_tag:
        result["title"] = title_tag.get_text(" ", strip=True)[:120]

    # 4. Regex fallback on meta_text + visible text
    body_text = soup.get_text(" ", strip=True)[:18000]
    combined = f"{meta_text} {body_text}"

    if not result.get("preco"):
        for m in re.finditer(r"R\$\s*([\d\.]{5,12})(?:,\d{2})?", combined):
            val = _parse_br_number(m.group(1))
            if val and 80000 <= val <= 50000000:
                result["preco"] = int(round(val))
                break

    if not result.get("area"):
        m = re.search(r"(\d{2,4})\s*m(?:²|2)\b", combined, re.I)
        if m:
            a = int(m.group(1))
            if 15 <= a <= 2000:
                result["area"] = a

    if not result.get("condMes"):
        m = re.search(r"condom[ií]nio[^\dR$]{0,20}R?\$?\s*([\d\.]{3,7})", combined, re.I)
        if m:
            val = _parse_br_number(m.group(1))
            if val and 100 <= val <= 25000:
                result["condMes"] = int(round(val))

    if not result.get("iptuMes"):
        m = re.search(r"iptu[^\dR$]{0,20}R?\$?\s*([\d\.]{2,7})", combined, re.I)
        if m:
            val = _parse_br_number(m.group(1))
            if val and 20 <= val <= 15000:
                result["iptuMes"] = int(round(val))

    if result.get("vagas") is None:
        m = re.search(r"(\d)\s*vagas?\b", combined, re.I)
        if m:
            result["vagas"] = int(m.group(1))

    if result.get("quartos") is None:
        m = re.search(r"(\d)\s*(?:quartos?|dormit[oó]rios?|dorms?)\b", combined, re.I)
        if m:
            result["quartos"] = int(m.group(1))

    if result:
        result["extractor"] = "universal_html"
    return result


def build_property_from_url_and_parsed(
    raw_url: str,
    parsed: dict[str, Any] | None = None,
    osm_info: dict[str, Any] | None = None,
    origin: str = "url_estimated",
) -> dict[str, Any]:
    """Assemble standardized Property schema combining extracted live data + URL heuristics + regional benchmark."""
    parsed = parsed or {}
    decoded = unquote(raw_url.strip())
    lower = decoded.lower()
    portal = detect_portal(raw_url)
    ext_id = extract_external_id(raw_url)

    context_text = " ".join(
        filter(None, [parsed.get("bairro"), parsed.get("cidade"), parsed.get("street"), parsed.get("title"), decoded])
    )
    pole = detect_pole(context_text)

    # Tipologia
    tipologia = "Apartamento"
    if re.search(r"cobertura|penthouse", lower):
        tipologia = "Cobertura"
    elif "sobrado" in lower:
        tipologia = "Sobrado"
    elif re.search(r"casa(?:-de-condominio)?", lower):
        tipologia = "Casa"
    elif re.search(r"studio|kitnet|flat|loft", lower):
        tipologia = "Studio"
    elif re.search(r"terreno|lote", lower):
        tipologia = "Terreno"

    # Quartos
    q_match = re.search(r"(\d)-?(?:quartos?|dorms?|dormitorios?|suites?)", lower)
    quartos = parsed.get("quartos") or (int(q_match.group(1)) if q_match else (1 if tipologia == "Studio" else 2))

    # Area
    area_real = False
    if parsed.get("area"):
        area = int(parsed["area"])
        area_real = True
    else:
        a_match = re.search(r"(?:^|[-/_])(\d{2,3})-?m(?:2|²)", lower)
        if a_match:
            area = max(20, min(600, int(a_match.group(1))))
            area_real = True
        else:
            is_house = tipologia in {"Casa", "Sobrado"}
            table = {1: 68, 2: 96, 3: 142, 4: 210} if is_house else {1: 42, 2: 60, 3: 90, 4: 134}
            area = table.get(max(1, min(4, int(quartos))), 60)

    # Vagas
    vagas_real = False
    if parsed.get("vagas") is not None:
        vagas = int(parsed["vagas"])
        vagas_real = True
    else:
        v_match = re.search(r"(\d)-?vagas?", lower)
        if v_match:
            vagas = int(v_match.group(1))
            vagas_real = True
        else:
            vagas = 0 if tipologia == "Studio" else 1

    # Estagio
    est = "pronto"
    ent = "Pronto"
    if re.search(r"lancamento|na-planta|planta|isnew=true|em-lancamento", lower):
        est = "lancamento"
        ent = "Lançamento"
    elif re.search(r"em-obras|obra", lower):
        est = "em_obras"
        ent = "Em obras"

    # Preco
    preco_real = False
    if parsed.get("preco"):
        preco = int(parsed["preco"])
        preco_real = True
    else:
        p_match = re.search(r"(?:rs|r\$|preco[-=]|valor[-=]|venda-rs)(\d{5,8})", lower)
        if p_match:
            preco = int(p_match.group(1))
            preco_real = True
        else:
            good_price = bool(re.search(r"issalegoodprice|good_price|bom-preco|oportunidade", lower))
            factor = 0.935 if good_price else 1.03
            preco = int(round((pole["pm2"] * area * factor) / 1000.0) * 1000)

    pm2 = int(round(preco / max(15, area)))
    reg_med = int(pole["pm2"])
    itbi_pm2 = int(round(reg_med * 0.89))
    delta = round(((pm2 - reg_med) / reg_med) * 100.0, 1)

    cidade = parsed.get("cidade") or pole["cidade"]
    bairro = parsed.get("bairro") or pole["name"]
    itbi_rate = resolve_itbi_rate(cidade, pole["slug"])

    cond_mes = int(parsed["condMes"]) if parsed.get("condMes") else 0
    iptu_mes = int(parsed["iptuMes"]) if parsed.get("iptuMes") else 0
    alug_mes = int(parsed["alugMes"]) if parsed.get("alugMes") else 0

    osm_source = (osm_info or {}).get("osmSource", "regional_gis")
    osm_pois = (osm_info or {}).get("osmPois") or [
        {"name": pole["st"], "cat": "transporte", "distM": pole["st_m"], "walkMin": max(1, round(pole["st_m"] / 80))}
    ]
    walk_score = int((osm_info or {}).get("walkScore") or 0)

    near = [[p["distM"], p["name"], p["cat"]] for p in osm_pois[:4]]
    title = parsed.get("title") or f"{tipologia} {quartos} {'Quarto' if quartos == 1 else 'Quartos'} · {bairro}"
    end = parsed.get("street") or f"{bairro} · {cidade}/{pole['uf']}"

    extracted_fields = {
        "preco": "real" if preco_real else "estimado",
        "area": "real" if area_real else "estimado",
        "condominio": "real" if cond_mes > 0 else "estimado",
        "iptu": "real" if iptu_mes > 0 else "estimado",
        "vagas": "real" if vagas_real else "estimado",
        "entorno": "real" if osm_source == "osm_live" else "estimado",
    }

    has_live_fields = any(v == "real" for v in extracted_fields.values()) and origin == "api_live"

    return {
        "nome": title,
        "cidade": cidade,
        "bairro": bairro,
        "slug": pole["slug"],
        "end": end,
        "const": portal,
        "est": est,
        "ent": ent,
        "pad": f"{'Compacto' if tipologia == 'Studio' else 'Alto padrão' if pole['pm2'] >= 13000 else 'Médio padrão'} · {quartos}q",
        "preco": preco,
        "m2Min": area,
        "m2Max": area,
        "pm2": pm2,
        "alug": pole["alug"],
        "vagas": vagas,
        "regMed": reg_med,
        "itbi": itbi_pm2,
        "delta": delta,
        "comps": 24,
        "near": near,
        "url": raw_url.strip(),
        "qa": {
            "id": ext_id or f"url-{abs(hash(clean_url(raw_url))) % 100000000}",
            "source": portal,
            "condMes": cond_mes,
            "condM2": round(cond_mes / area, 2) if cond_mes > 0 else 0,
            "iptuMes": iptu_mes,
            "alugMes": alug_mes,
            "hasGas": parsed.get("hasGas"),
            "daysListed": None,
            "itbiRate": itbi_rate,
            "walkScore": walk_score,
            "osmSource": osm_source,
            "osmPois": osm_pois,
            "geoRisk": osm_info.get("geoRisk") if osm_info else None,
            "extractedFields": extracted_fields,
            "signals": [],
            "visualAudit": {"engine": "heuristic", "suggestedReformaItems": []},
            "_userEdited": False,
        },
        "_dataOrigin": "api_live" if has_live_fields else "url_estimated",
    }


async def analyze_url_live(raw_url: str, enrich_osm: bool = True) -> dict[str, Any]:
    """Fetch URL HTML respectfully (no anti-bot bypass) and parse into Property schema."""
    portal = detect_portal(raw_url)
    parsed: dict[str, Any] = {}
    origin = "url_estimated"
    fetch_status = "fallback_url"

    headers = {
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
    }

    try:
        async with httpx.AsyncClient(timeout=6.0, follow_redirects=True) as client:
            resp = await client.get(raw_url.strip(), headers=headers)
        if resp.status_code == 200 and len(resp.text) > 400:
            html = resp.text
            # Detect challenge / captcha pages cleanly and fall back without attempting bypass
            low = html[:4000].lower()
            if any(tok in low for tok in ("cf-challenge", "captcha", "verify you are human", "just a moment...")):
                fetch_status = "portal_protected_fallback"
            else:
                if portal == "QuintoAndar":
                    parsed = parse_quintoandar_html(html)
                if not parsed or not parsed.get("preco"):
                    uni = parse_universal_html(html)
                    parsed = {**uni, **{k: v for k, v in parsed.items() if v is not None}}
                if parsed.get("preco") or parsed.get("area") or parsed.get("title"):
                    origin = "api_live"
                    fetch_status = "live_html_parsed"
    except Exception:
        fetch_status = "network_fallback"

    pole = detect_pole(" ".join(filter(None, [parsed.get("bairro"), parsed.get("cidade"), raw_url])))
    osm_info = None
    if enrich_osm:
        lat = parsed.get("lat") or pole["lat"]
        lon = parsed.get("lon") or pole["lon"]
        osm_info = await fetch_osm_pois(lat, lon, radius_m=650, fallback_pole=pole)

    prop = build_property_from_url_and_parsed(raw_url, parsed=parsed, osm_info=osm_info, origin=origin)
    prop["_fetchStatus"] = fetch_status
    return prop


def parse_pasted_listing_text(raw_text: str, base_url: str = "") -> dict[str, Any]:
    """Server-side mirror for pasted listing text (Ctrl+A -> Ctrl+C) extraction."""
    text = str(raw_text or "").strip()
    lower = text.lower()

    preco = None
    for rx in [
        r"(?:pre[çc]o\s+de\s+venda|valor\s+de\s+venda|venda|valor\s+pedido|pre[çc]o)\s*[:\-–]?\s*r\$\s*([\d.,]+)\s*(milh[õo]es|milh[ãa]o|mil)?",
        r"r\$\s*([\d]{1,3}(?:\.\d{3}){1,2}(?:,\d{1,2})?)\s*(milh[õo]es|milh[ãa]o|mil)?",
    ]:
        m = re.search(rx, text, re.I)
        if m:
            val = _parse_br_number(m.group(1))
            if val:
                tail = (m.group(2) or "").lower()
                if "milh" in tail and val < 100:
                    val *= 1_000_000
                elif "mil" in tail and val < 10_000:
                    val *= 1_000
                if 95_000 <= val <= 45_000_000:
                    preco = int(round(val))
                    break

    area = None
    for rx in [
        r"(?:[áa]rea\s*(?:[úu]til|privativa|interna|constru[íi]da))\s*[:\-–]?\s*(\d{2,4}(?:[.,]\d)?)\s*m(?:2|²)",
        r"\b(\d{2,3})\s*m(?:2|²)\b",
    ]:
        m = re.search(rx, text, re.I)
        if m:
            val = float(m.group(1).replace(",", "."))
            if 16 <= val <= 900:
                area = int(round(val))
                break

    cond = None
    m_cond = re.search(r"(?:condom[íi]nio|cond\.?)\s*[:\-–]?\s*r?\$?\s*([\d.,]+)", text, re.I)
    if m_cond:
        val = _parse_br_number(m_cond.group(1))
        if val and 50 <= val <= 25_000:
            cond = int(round(val))

    iptu = None
    m_iptu = re.search(r"(?:iptu)\s*(anual|mensal|\/ano|\/m[êe]s)?\s*[:\-–]?\s*r?\$?\s*([\d.,]+)\s*(\/\s*ano|anual|por\s+ano|\/\s*m[êe]s|mensal)?", text, re.I)
    if m_iptu:
        val = _parse_br_number(m_iptu.group(2))
        is_annual = bool(re.search(r"ano|anual", f"{m_iptu.group(1) or ''} {m_iptu.group(3) or ''}", re.I))
        if val and 10 <= val <= 120_000:
            iptu = int(round(val / 12)) if (is_annual or (val > 1800 and (not preco or preco < 3_000_000))) else int(round(val))

    vagas = None
    if re.search(r"\b(?:sem\s+vaga|0\s+vagas?)\b", text, re.I):
        vagas = 0
    else:
        m_v = re.search(r"(\d)\s*(?:vagas?(?:\s+de\s+garagem)?|garagens?)", text, re.I)
        if m_v:
            vagas = min(6, int(m_v.group(1)))

    m_q = re.search(r"(\d)\s*(?:quartos?|dormit[óo]rios?|dorms?)", text, re.I)
    quartos = int(m_q.group(1)) if m_q else None

    has_gas = None
    if re.search(r"g[áa]s\s+(?:encanado|canalizado|incluso|natural)", text, re.I):
        has_gas = True
    elif re.search(r"sem\s+g[áa]s|botij[ãa]o", text, re.I):
        has_gas = False

    andar = None
    m_and = re.search(r"(\d{1,2})\s*[º°o]?\s*andar\b", text, re.I)
    if m_and:
        andar = f"{m_and.group(1)}º andar"

    face_solar = None
    if re.search(r"sol\s+da\s+manh[ãa]|face\s+leste|face\s+norte", text, re.I):
        face_solar = "Sol da manhã (Leste/Norte)"
    elif re.search(r"sol\s+da\s+tarde|face\s+oeste", text, re.I):
        face_solar = "Sol da tarde (Oeste)"

    bench = detect_pole(f"{text} {base_url}")
    final_area = area or 66
    final_preco = preco or int(round((bench["pm2"] * final_area) / 1000) * 1000)
    final_vagas = vagas if vagas is not None else 1
    pm2 = int(round(final_preco / final_area))
    reg_med = int(bench["pm2"])
    delta = round(((pm2 - reg_med) / reg_med) * 100, 1)

    suggested = ["pintura"]
    if re.search(r"contrapiso|sem\s+piso|piso\s+antigo|precisa\s+de\s+reforma", lower):
        suggested.append("piso")
    if re.search(r"sem\s+arm[áa]rios|precisa\s+de\s+reforma|estado\s+original", lower):
        suggested.extend(["marcenaria", "box"])
    if re.search(r"fia[çc][ãa]o\s+antiga|precisa\s+de\s+reforma", lower):
        suggested.append("eletrica")
    suggested = list(dict.fromkeys(suggested))

    return {
        "nome": f"Apartamento{f' {quartos} Quartos' if quartos else ''} · {bench['name']}",
        "cidade": bench["cidade"],
        "bairro": bench["name"],
        "slug": bench["slug"],
        "end": f"{bench['name']} · {bench['cidade']}/{bench['uf']}",
        "const": detect_portal(base_url) if base_url else "Texto Auditado",
        "est": "lancamento" if re.search(r"lan[çc]amento|na\s+planta", lower) else "em_obras" if re.search(r"em\s+obras", lower) else "pronto",
        "ent": "Pronto",
        "pad": f"{'Alto padrão' if reg_med >= 13000 else 'Médio padrão'}{f' · {quartos}q' if quartos else ''}",
        "preco": final_preco,
        "m2Min": final_area,
        "m2Max": final_area,
        "pm2": pm2,
        "alug": bench["alug"],
        "vagas": final_vagas,
        "regMed": reg_med,
        "itbi": int(round(reg_med * 0.89)),
        "delta": delta,
        "comps": bench.get("compsCount", 36),
        "near": [[bench["st_m"], bench["st"], "transporte"]],
        "url": base_url,
        "qa": {
            "id": f"txt-{abs(hash(text[:120])) % 10**9}",
            "source": detect_portal(base_url) if base_url else "Texto & Fotos",
            "condMes": cond or 0,
            "condM2": round(cond / final_area, 2) if cond else 0,
            "iptuMes": iptu or 0,
            "alugMes": 0,
            "hasGas": has_gas,
            "andar": andar,
            "faceSolar": face_solar,
            "itbiRate": resolve_itbi_rate(bench["cidade"], bench["slug"]),
            "walkScore": 0,
            "osmSource": "regional_gis",
            "osmPois": [{"name": bench["st"], "cat": "transporte", "distM": bench["st_m"], "walkMin": max(1, int(round(bench["st_m"] / 80))), "bearingDeg": 42}],
            "extractedFields": {
                "preco": "real" if preco else "estimado",
                "area": "real" if area else "estimado",
                "condominio": "real" if cond else "estimado",
                "iptu": "real" if iptu else "estimado",
                "vagas": "real" if vagas is not None else "estimado",
                "entorno": "real" if bench.get("isGranular") else "estimado",
            },
            "signals": [],
            "visualAudit": {"engine": "text_nlp_server", "suggestedReformaItems": suggested, "floorHint": andar, "sunFace": face_solar},
            "_userEdited": True,
        },
        "_dataOrigin": "text_extracted",
    }
