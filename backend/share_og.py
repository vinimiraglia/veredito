"""Dynamic Open Graph metadata and SVG preview card generator for shareable /s/{token} links."""

from __future__ import annotations
import base64
import html
import json
from typing import Any

from .benchmarks import ALL_BENCHMARKS_BY_SLUG, POLE_BY_SLUG, resolve_itbi_rate


def fmt_brl(val: float | int) -> str:
    n = int(round(val))
    sign = "-" if n < 0 else ""
    return f"{sign}R$ {abs(n):,}".replace(",", ".")


def decode_share_token(token: str) -> dict[str, Any] | None:
    clean = (token or "").strip()
    if not clean:
        return None
    try:
        padded = clean.replace("-", "+").replace("_", "/")
        padded += "=" * (-len(padded) % 4)
        raw = base64.b64decode(padded.encode("ascii")).decode("utf-8")
        payload = json.loads(raw)
        if not isinstance(payload, dict):
            return None
        return payload
    except Exception:
        return None


def summarize_shared_property(token: str) -> dict[str, Any] | None:
    payload = decode_share_token(token)
    if not payload:
        return None

    slug = str(payload.get("s") or "sao-paulo-sp")
    bench = ALL_BENCHMARKS_BY_SLUG.get(slug) or POLE_BY_SLUG["sao-paulo-sp"]
    area = max(15, int(payload.get("m") or 60))
    preco = max(50000, int(payload.get("p") or bench["pm2"] * area))
    vagas = int(payload.get("v")) if payload.get("v") is not None else 1
    est = str(payload.get("est") or "pronto")
    goal = "investimento" if payload.get("g") == "investimento" else "moradia"
    nome = str(payload.get("n") or f"Imóvel · {bench['name']}")

    base_pm2 = int(bench["pm2"])
    f_area = 0.06 if area <= 52 else 0.0 if area <= 85 else -0.02 if area <= 115 else -0.05
    f_est = 0.06 if est in {"lancamento", "em_obras"} else -0.01
    f_vagas = -0.07 if vagas == 0 else 0.0 if vagas == 1 else 0.05
    st_m = int(bench.get("st_m", 600))
    f_geo = (0.04 if st_m <= 500 else 0.01 if st_m <= 900 else -0.02) + (-0.05 if bench.get("flood") == 1 else 0.0)
    mid_pm2 = round(base_pm2 * (1 + f_area + f_est + f_vagas + f_geo))
    fair_mid = round((mid_pm2 * area) / 1000) * 1000
    fair_min = round((round(mid_pm2 * 0.92) * area) / 1000) * 1000
    fair_max = round((round(mid_pm2 * 1.08) * area) / 1000) * 1000
    diff_pct = round(((preco - fair_mid) / max(1, fair_mid)) * 100, 1)

    itbi_rate = resolve_itbi_rate(bench["cidade"], slug)
    entrada = round(preco * 0.20)
    cartorio = round(preco * (itbi_rate + 0.0135)) + 3200
    caixa_base = entrada + cartorio

    if preco <= fair_min:
        verdict = "Vale Comprar"
        accent = "#2d7033"
        badge_bg = "#dff2dc"
    elif preco <= fair_max:
        verdict = "Preço Justo · Negociável"
        accent = "#2d7033"
        badge_bg = "#e6f4ea"
    else:
        verdict = "Vale Negociar"
        accent = "#b85d19"
        badge_bg = "#fef0dc"

    og_title = f"Veredito: {verdict} · {nome} ({fmt_brl(preco)})"
    sign = "+" if diff_pct > 0 else ""
    og_desc = (
        f"{bench['name']}, {bench['cidade']}/{bench['uf']} · {area}m² ({fmt_brl(round(preco / area))}/m²). "
        f"Preço justo hedônico: {fmt_brl(fair_mid)} ({sign}{diff_pct}%). "
        f"Entrada + ITBI/Cartório: {fmt_brl(caixa_base)}. Perfil: {'Investimento' if goal == 'investimento' else 'Moradia'}."
    )

    return {
        "token": token,
        "nome": nome,
        "bairro": bench["name"],
        "cidade": bench["cidade"],
        "uf": bench["uf"],
        "preco": preco,
        "area": area,
        "pm2": round(preco / area),
        "fairMid": fair_mid,
        "fairMin": fair_min,
        "fairMax": fair_max,
        "diffPct": diff_pct,
        "caixaBase": caixa_base,
        "verdict": verdict,
        "accent": accent,
        "badgeBg": badge_bg,
        "goal": goal,
        "ogTitle": og_title,
        "ogDescription": og_desc,
    }


def render_og_svg_card(summary: dict[str, Any]) -> str:
    nome = html.escape(summary["nome"][:52])
    loc = html.escape(f"{summary['bairro']} · {summary['cidade']}/{summary['uf']} · {summary['area']}m²")
    verdict = html.escape(summary["verdict"])
    preco = html.escape(fmt_brl(summary["preco"]))
    fair = html.escape(fmt_brl(summary["fairMid"]))
    caixa = html.escape(fmt_brl(summary["caixaBase"]))
    diff = summary["diffPct"]
    diff_str = html.escape(f"{'+' if diff > 0 else ''}{diff}% vs justo")
    accent = summary["accent"]
    badge_bg = summary["badgeBg"]

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f8f5ec"/>
      <stop offset="55%" stop-color="#f3efe3"/>
      <stop offset="100%" stop-color="#e8f3eb"/>
    </linearGradient>
    <radialGradient id="orb1" cx="0.85" cy="0.18" r="0.45">
      <stop offset="0%" stop-color="#80cd82" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#80cd82" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="orb2" cx="0.14" cy="0.86" r="0.42">
      <stop offset="0%" stop-color="#bae6ef" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="#bae6ef" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#orb1)"/>
  <rect width="1200" height="630" fill="url(#orb2)"/>

  <rect x="56" y="52" width="1088" height="526" rx="36" fill="rgba(255,255,255,0.78)" stroke="rgba(255,255,255,0.95)" stroke-width="2"/>

  <circle cx="114" cy="116" r="10" fill="#479c4d"/>
  <text x="136" y="124" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="26" font-weight="700" fill="#18201a">Veredito</text>
  <rect x="854" y="92" width="242" height="46" rx="23" fill="{badge_bg}"/>
  <text x="975" y="122" text-anchor="middle" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="20" font-weight="700" fill="{accent}">{verdict}</text>

  <text x="104" y="216" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="44" font-weight="700" fill="#18201a">{nome}</text>
  <text x="104" y="260" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="24" font-weight="500" fill="#526056">{loc}</text>

  <rect x="104" y="310" width="312" height="176" rx="24" fill="rgba(248,245,236,0.88)" stroke="rgba(24,32,26,0.08)" stroke-width="1.5"/>
  <text x="132" y="354" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="18" font-weight="600" fill="#5b6a5f">PREÇO PEDIDO</text>
  <text x="132" y="410" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="38" font-weight="700" fill="#18201a">{preco}</text>
  <text x="132" y="452" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="20" font-weight="600" fill="{accent}">{diff_str}</text>

  <rect x="444" y="310" width="312" height="176" rx="24" fill="rgba(218,240,218,0.68)" stroke="rgba(71,156,77,0.22)" stroke-width="1.5"/>
  <text x="472" y="354" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="18" font-weight="600" fill="#2d7033">JUSTO HEDÔNICO</text>
  <text x="472" y="410" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="38" font-weight="700" fill="#225827">{fair}</text>
  <text x="472" y="452" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="20" font-weight="500" fill="#3a523e">Base FipeZAP + ITBI</text>

  <rect x="784" y="310" width="312" height="176" rx="24" fill="rgba(221,245,245,0.65)" stroke="rgba(31,111,130,0.18)" stroke-width="1.5"/>
  <text x="812" y="354" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="18" font-weight="600" fill="#1f6f82">ENTRADA + ESCRITURA</text>
  <text x="812" y="410" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="38" font-weight="700" fill="#18201a">{caixa}</text>
  <text x="812" y="452" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="20" font-weight="500" fill="#3d5a60">20% + ITBI municipal</text>

  <text x="104" y="540" font-family="Inter Tight, Inter, system-ui, sans-serif" font-size="20" font-weight="500" fill="#5b6a5f">Análise completa com 10 cards, comparáveis do bairro, teto pessoal e simulador de proposta</text>
</svg>"""


def _load_font(size: int, bold: bool = False):
    from PIL import ImageFont

    candidates = (
        [
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/freefont/FreeSans.ttf",
        ]
    )
    for path in candidates:
        try:
            return ImageFont.truetype(path, size=size)
        except OSError:
            continue
    return ImageFont.load_default()


def _truncate_text(text: str, max_chars: int) -> str:
    s = str(text or "").strip()
    return s if len(s) <= max_chars else f"{s[: max_chars - 1].rstrip()}…"


def render_og_png_card(summary: dict[str, Any]) -> bytes:
    """Render a crisp 1200x630 PNG Open Graph preview card compatible with WhatsApp, iMessage, and Telegram."""
    import io
    from PIL import Image, ImageDraw

    W, H = 1200, 630
    img = Image.new("RGBA", (W, H), (248, 245, 236, 255))
    draw = ImageDraw.Draw(img, "RGBA")

    # Soft ambient botanical & sky glows (no dark/black background)
    draw.ellipse((740, -140, 1340, 420), fill=(128, 205, 130, 58))
    draw.ellipse((-140, 320, 460, 790), fill=(186, 230, 239, 75))
    draw.ellipse((460, 260, 960, 720), fill=(235, 224, 198, 52))

    # Main frosted glass card
    draw.rounded_rectangle(
        (54, 48, 1146, 582),
        radius=34,
        fill=(255, 255, 255, 232),
        outline=(230, 235, 228, 255),
        width=2,
    )

    f_brand = _load_font(26, bold=True)
    f_badge = _load_font(20, bold=True)
    f_title = _load_font(42, bold=True)
    f_sub = _load_font(23, bold=False)
    f_kicker = _load_font(16, bold=True)
    f_kpi = _load_font(36, bold=True)
    f_kpi_sub = _load_font(18, bold=False)
    f_foot = _load_font(18, bold=False)

    # Top bar: brand dot + Veredito wordmark
    draw.ellipse((100, 98, 122, 120), fill=(71, 156, 77, 255))
    draw.text((134, 93), "Veredito", font=f_brand, fill=(24, 32, 26, 255))

    # Verdict pill on top right
    verdict = str(summary.get("verdict") or "Análise Pronta")
    accent_hex = str(summary.get("accent") or "#2d7033").lstrip("#")
    badge_hex = str(summary.get("badgeBg") or "#dff2dc").lstrip("#")
    accent_rgb = tuple(int(accent_hex[i : i + 2], 16) for i in (0, 2, 4)) + (255,)
    badge_rgb = tuple(int(badge_hex[i : i + 2], 16) for i in (0, 2, 4)) + (255,)

    v_bbox = draw.textbbox((0, 0), verdict, font=f_badge)
    v_w = v_bbox[2] - v_bbox[0]
    pill_w = max(220, v_w + 52)
    pill_x1 = 1096 - pill_w
    draw.rounded_rectangle((pill_x1, 86, 1096, 134), radius=24, fill=badge_rgb)
    draw.text((pill_x1 + (pill_w - v_w) / 2, 98), verdict, font=f_badge, fill=accent_rgb)

    # Property Title & Location subtitle
    title = _truncate_text(summary.get("nome", "Imóvel avaliado"), 46)
    loc = _truncate_text(
        f"{summary.get('bairro', '')} · {summary.get('cidade', '')}/{summary.get('uf', '')} · {summary.get('area', 60)}m²",
        64,
    )
    draw.text((100, 168), title, font=f_title, fill=(24, 32, 26, 255))
    draw.text((100, 224), loc, font=f_sub, fill=(84, 98, 88, 255))

    # 3 KPI Glass Boxes
    preco_str = fmt_brl(summary["preco"])
    fair_str = fmt_brl(summary["fairMid"])
    caixa_str = fmt_brl(summary["caixaBase"])
    diff = float(summary.get("diffPct", 0))
    diff_str = f"{'+' if diff > 0 else ''}{diff}% vs justo hedônico"

    boxes = [
        (
            100,
            (248, 245, 236, 245),
            (226, 222, 210, 255),
            "PREÇO PEDIDO",
            (92, 106, 95, 255),
            preco_str,
            (24, 32, 26, 255),
            diff_str,
            accent_rgb,
        ),
        (
            442,
            (226, 243, 225, 235),
            (178, 218, 179, 255),
            "JUSTO HEDÔNICO",
            (45, 112, 51, 255),
            fair_str,
            (30, 86, 36, 255),
            "Base FipeZAP + ITBI",
            (58, 88, 63, 255),
        ),
        (
            784,
            (224, 244, 246, 235),
            (176, 216, 224, 255),
            "ENTRADA + ESCRITURA",
            (31, 111, 130, 255),
            caixa_str,
            (24, 32, 26, 255),
            "20% + ITBI municipal",
            (59, 92, 100, 255),
        ),
    ]

    for x0, fill_c, border_c, kicker, k_col, kpi, kpi_col, sub_txt, sub_col in boxes:
        draw.rounded_rectangle((x0, 286, x0 + 312, 474), radius=24, fill=fill_c, outline=border_c, width=2)
        draw.text((x0 + 26, 314), kicker, font=f_kicker, fill=k_col)
        draw.text((x0 + 26, 356), kpi, font=f_kpi, fill=kpi_col)
        draw.text((x0 + 26, 418), _truncate_text(sub_txt, 26), font=f_kpi_sub, fill=sub_col)

    # Bottom footer line
    draw.text(
        (100, 520),
        "Análise completa com 11 cards · Comparáveis ITBI · Teto do bolso · Simulador de proposta",
        font=f_foot,
        fill=(92, 106, 95, 255),
    )

    buf = io.BytesIO()
    img.convert("RGB").save(buf, format="PNG", optimize=True)
    return buf.getvalue()
