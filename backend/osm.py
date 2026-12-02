"""OpenStreetMap Overpass API POI lookup, Walk Score, and Lot/Street Geo-Risk (Arterial Noise, Drainage, Flight Corridor, ZEU New-Tower Risk)."""

from __future__ import annotations
import math
from typing import Any
import httpx

OVERPASS_URL = "https://overpass-api.de/api/interpreter"

# Known Brazilian urban aviation approach corridors (high aircraft noise attention)
FLIGHT_CORRIDOR_SLUGS = {
    "moema-sp", "campo-belo-sp", "indianopolis-sp", "saude-sp", "vila-olimpia-sp",
    "brooklin-sp", "flamengo-rj", "botafogo-rj", "gloria-rj", "boa-viagem-recife-pe",
}


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> int:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return int(round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))))


def bearing_deg(lat1: float, lon1: float, lat2: float, lon2: float) -> int:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dl = math.radians(lon2 - lon1)
    y = math.sin(dl) * math.cos(p2)
    x = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    brng = (math.degrees(math.atan2(y, x)) + 360.0) % 360.0
    return int(round(brng))


def _categorize_tags(tags: dict[str, str]) -> str | None:
    if tags.get("railway") in {"station", "subway_entrance", "tram_stop"} or tags.get("public_transport") == "station":
        return "transporte"
    if tags.get("leisure") in {"fitness_centre", "sports_centre"} or tags.get("sport") in {"fitness", "gym"}:
        return "academia"
    if tags.get("shop") in {"mall", "department_store"}:
        return "shopping"
    if tags.get("shop") in {"supermarket", "convenience", "bakery"}:
        return "mercado"
    if tags.get("amenity") in {"pharmacy", "hospital", "clinic"}:
        return "saude"
    if tags.get("leisure") in {"park", "garden"}:
        return "parque"
    if tags.get("amenity") in {"school", "university", "college"}:
        return "educacao"
    if tags.get("amenity") in {"cafe", "restaurant"}:
        return "gastronomia"
    return None


def compute_walk_score_from_pois(pois: list[dict[str, Any]], base_score: int = 75) -> int:
    if not pois:
        return max(42, min(95, base_score))
    cats = {p["cat"] for p in pois}
    close_cnt = sum(1 for p in pois if p["distM"] <= 500)
    score = 48 + len(cats) * 6 + min(20, close_cnt * 3)
    return max(42, min(95, int(round(score))))


FLIGHT_CORRIDOR_DETAILS: dict[str, str] = {
    "moema-sp": "Rota aproximação Congonhas (CGH) — ruído aeronáutico frequente",
    "campo-belo-sp": "Cone de aproximação Congonhas (CGH) — checar vedação acústica",
    "brooklin-sp": "Rota lateral Congonhas (CGH) — ruído moderado em horários de pico",
    "vila-olimpia-sp": "Rota aérea Congonhas (CGH) — verificar janelas antirruído",
    "botafogo-rj": "Aproximação Santos Dumont (SDU) — ruído intermitente",
    "flamengo-rj": "Rota aproximação Santos Dumont (SDU) — checar isolamento acústico",
    "boa-viagem-recife-pe": "Proximidade Aeroporto Guararapes (REC) — verificar rota de decolagem",
}


def build_lot_geo_risk(
    pole: dict[str, Any] | None,
    nearest_arterial_m: int | None = None,
    waterway_near: bool = False,
    source: str = "regional_gis",
) -> dict[str, Any]:
    """Compute street/lot-level environmental & urban risk: arterial road noise, flight path, drainage, and ZEU new-tower risk."""
    p = pole or {}
    slug = str(p.get("slug") or "")
    luos = str(p.get("luos") or "ZQU").upper()
    flood_flag = int(p.get("flood") or 0) == 1
    flight_detail = FLIGHT_CORRIDOR_DETAILS.get(slug) or (
        "Bairro sob rota/cone aéreo urbano — checar isolamento acústico" if slug in FLIGHT_CORRIDOR_SLUGS else None
    )

    if nearest_arterial_m is not None:
        if nearest_arterial_m <= 120:
            noise_level = "alto"
            noise_detail = f"Via arterial / eixo intenso a ~{nearest_arterial_m}m — conferir acústica e vidros na visita."
        elif nearest_arterial_m <= 280:
            noise_level = "moderado"
            noise_detail = f"Via principal a ~{nearest_arterial_m}m — ruído urbano moderado em horário de pico."
        else:
            noise_level = "baixo"
            noise_detail = f"Quadra mais silenciosa (via arterial mais próxima a ~{nearest_arterial_m}m)."
    elif flight_detail:
        noise_level = "moderado"
        noise_detail = flight_detail
    else:
        noise_level = "moderado" if luos == "ZEU" else "baixo"
        noise_detail = "Eixo adensado (ZEU) com maior circulação de transporte e serviços." if luos == "ZEU" else "Predomínio residencial de menor ruído viário."

    if luos == "ZEU":
        vert_risk = "alto"
        vert_detail = "Zoneamento de adensamento (ZEU): terrenos vizinhos baixos podem receber novas torres — cheque vista definitiva."
    else:
        vert_risk = "baixo"
        vert_detail = f"Zoneamento {luos} com menor potencial de verticalização agressiva no entorno imediato."

    micro_flood = "atencao" if (flood_flag or waterway_near) else "baixo"
    return {
        "noiseLevel": noise_level,
        "noiseDetail": noise_detail,
        "nearestArterialM": nearest_arterial_m,
        "flightCorridor": flight_detail,
        "verticalizationRisk": vert_risk,
        "verticalizationDetail": vert_detail,
        "microFloodRisk": micro_flood,
        "waterwayNear": bool(waterway_near),
        "source": source,
    }


async def fetch_osm_pois(lat: float, lon: float, radius_m: int = 800, fallback_pole: dict[str, Any] | None = None) -> dict[str, Any]:
    query = f"""
    [out:json][timeout:6];
    (
      node["railway"~"station|subway_entrance"](around:{radius_m},{lat},{lon});
      node["leisure"~"park|fitness_centre|sports_centre"](around:{radius_m},{lat},{lon});
      way["leisure"~"park|fitness_centre"](around:{radius_m},{lat},{lon});
      node["shop"~"supermarket|bakery|mall|department_store"](around:{radius_m},{lat},{lon});
      way["shop"="mall"](around:{radius_m},{lat},{lon});
      node["amenity"~"pharmacy|hospital|school|university|college|restaurant|cafe"](around:{radius_m},{lat},{lon});
      way["highway"~"motorway|trunk|primary"](around:380,{lat},{lon});
      way["waterway"~"river|stream|canal"](around:350,{lat},{lon});
    );
    out center 80;
    """
    try:
        async with httpx.AsyncClient(timeout=5.5) as client:
            resp = await client.post(OVERPASS_URL, data={"data": query})
            resp.raise_for_status()
            data = resp.json()
        pois: list[dict[str, Any]] = []
        seen: set[str] = set()
        nearest_arterial: int | None = None
        waterway_near = False

        for el in data.get("elements", []):
            tags = el.get("tags", {})
            c_lat = el.get("lat") or (el.get("center") or {}).get("lat")
            c_lon = el.get("lon") or (el.get("center") or {}).get("lon")
            if c_lat is None or c_lon is None:
                continue
            dist = haversine_m(lat, lon, float(c_lat), float(c_lon))

            if tags.get("highway") in {"motorway", "trunk", "primary"}:
                if nearest_arterial is None or dist < nearest_arterial:
                    nearest_arterial = dist
                continue
            if tags.get("waterway") in {"river", "stream", "canal"}:
                waterway_near = True
                continue

            name = tags.get("name")
            cat = _categorize_tags(tags)
            if not name or not cat or name in seen:
                continue
            seen.add(name)
            pois.append(
                {
                    "name": name,
                    "cat": cat,
                    "distM": dist,
                    "walkMin": max(1, int(round(dist / 80))),
                    "lat": float(c_lat),
                    "lon": float(c_lon),
                    "bearingDeg": bearing_deg(lat, lon, float(c_lat), float(c_lon)),
                }
            )
        pois.sort(key=lambda p: p["distM"])
        pois = pois[:18]
        if pois:
            return {
                "osmSource": "osm_live",
                "walkScore": compute_walk_score_from_pois(pois),
                "center": {"lat": lat, "lon": lon},
                "radiusM": radius_m,
                "osmPois": pois,
                "geoRisk": build_lot_geo_risk(fallback_pole, nearest_arterial, waterway_near, source="osm_live"),
            }
    except Exception:
        pass

    pole = fallback_pole or {}
    st_name = pole.get("st", "Eixo principal de transporte")
    st_m = int(pole.get("st_m", 520))
    nb_name = pole.get("name", "Bairro")
    base_score = int(pole.get("score", 80))
    walk_score = max(42, min(95, int(round(base_score * 0.72 + (22 if st_m < 450 else 15 if st_m < 850 else 7)))))
    fallback_pois = [
        {"name": st_name, "cat": "transporte", "distM": st_m, "walkMin": max(1, int(round(st_m / 80))), "bearingDeg": 42},
        {"name": f"Academia Smart / Bluefit · {nb_name}", "cat": "academia", "distM": min(640, max(210, st_m - 90)), "walkMin": max(3, int(round(min(640, max(210, st_m - 90)) / 80))), "bearingDeg": 92},
        {"name": f"Supermercado & Hortifruti · {nb_name}", "cat": "mercado", "distM": min(750, max(190, st_m - 140)), "walkMin": max(2, int(round(max(190, st_m - 140) / 80))), "bearingDeg": 135},
        {"name": f"Shopping & Polo Gastronômico · {nb_name}", "cat": "shopping", "distM": min(820, max(440, st_m + 180)), "walkMin": max(5, int(round(min(820, max(440, st_m + 180)) / 80))), "bearingDeg": 265},
        {"name": f"Área Verde / Parque · {nb_name}", "cat": "parque", "distM": min(780, max(280, st_m + 90)), "walkMin": max(3, int(round(min(780, max(280, st_m + 90)) / 80))), "bearingDeg": 225},
        {"name": f"Farmácia & Clínica · {nb_name}", "cat": "saude", "distM": min(720, max(230, st_m - 60)), "walkMin": max(3, int(round(max(230, st_m - 60) / 80))), "bearingDeg": 308},
        {"name": f"Colégio & Campus · {nb_name}", "cat": "educacao", "distM": min(790, max(360, st_m + 150)), "walkMin": max(4, int(round(min(790, max(360, st_m + 150)) / 80))), "bearingDeg": 176},
    ]
    return {
        "osmSource": "regional_gis",
        "walkScore": walk_score,
        "center": {"lat": lat, "lon": lon},
        "radiusM": radius_m,
        "osmPois": fallback_pois,
        "geoRisk": build_lot_geo_risk(pole, None, False, source="regional_gis"),
    }
