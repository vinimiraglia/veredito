"""Veredito — FastAPI Backend Server (Ark Architecture + Granular Benchmarks + Dynamic Open Graph)."""

from __future__ import annotations
import html
import re
from pathlib import Path
from typing import Any
import httpx
from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .agents import chat_with_specialist, get_agent_roster_payload, roundtable_with_council, run_agent_council
from .benchmarks import (
    ALL_BENCHMARKS_BY_SLUG,
    GRANULAR_NEIGHBORHOODS,
    POLE_BY_SLUG,
    REGIONAL_POLES,
    detect_pole,
    normalize_text,
    resolve_cep_offline,
)
from .db import VereditoDB
from .doc_audit import audit_document_async, audit_photos_async, extract_text_from_pdf_bytes
from .dossier_pdf import build_dossier_pdf
from .extractor import analyze_url_live, clean_url, parse_pasted_listing_text
from .itbi_registry import get_itbi_street_heatmap, import_itbi_csv_bytes
from .macro_bcb import fetch_live_macro
from .osm import fetch_osm_pois
from .share_og import render_og_png_card, render_og_svg_card, summarize_shared_property

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

app = FastAPI(
    title="Veredito — Motor de Decisão Imobiliária",
    version="2.4.0",
    description="Conselho de 7 agentes especialistas 3D (incluindo Nina — Vida no Entorno), Mesa Redonda interativa, mapa interativo de amenidades e 144 bairros auditados.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

db = VereditoDB()


class AnalyzeUrlRequest(BaseModel):
    url: str = Field(..., min_length=4, description="URL completa do anúncio do imóvel")
    goal: str = Field(default="moradia", description="moradia | investimento")
    bypassCache: bool = Field(default=False)


class AnalyzeTextRequest(BaseModel):
    text: str = Field(..., min_length=10, description="Texto colado da página do anúncio (Ctrl+A -> Ctrl+C)")
    url: str = Field(default="", description="URL opcional do anúncio")
    goal: str = Field(default="moradia", description="moradia | investimento")


class AgentCouncilRequest(BaseModel):
    property: dict[str, Any] = Field(..., description="Objeto do imóvel extraído ou editado")
    goal: str = Field(default="moradia", description="moradia | investimento")
    buyerBudget: dict[str, Any] | None = Field(default=None)
    macro: dict[str, Any] | None = Field(default=None)


class AgentChatRequest(BaseModel):
    agentId: str = Field(..., min_length=2, description="val | caco | bia | leo | nina | rafa | julia")
    message: str = Field(..., min_length=2, max_length=800, description="Pergunta do comprador")
    property: dict[str, Any] = Field(..., description="Objeto do imóvel")
    goal: str = Field(default="moradia", description="moradia | investimento")
    history: list[dict[str, str]] = Field(default_factory=list)
    buyerBudget: dict[str, Any] | None = Field(default=None)
    macro: dict[str, Any] | None = Field(default=None)


class RoundtableRequest(BaseModel):
    message: str = Field(..., min_length=2, max_length=800, description="Pergunta para a Mesa Redonda do Conselho")
    property: dict[str, Any] = Field(..., description="Objeto do imóvel")
    goal: str = Field(default="moradia", description="moradia | investimento")
    buyerBudget: dict[str, Any] | None = Field(default=None)
    macro: dict[str, Any] | None = Field(default=None)


@app.get("/health")
@app.get("/api/health")
async def health() -> dict[str, Any]:
    stats = db.stats()
    return {
        "ok": True,
        "service": "veredito",
        "version": "2.4.0",
        "poles": len(REGIONAL_POLES),
        "neighborhoods": len(GRANULAR_NEIGHBORHOODS),
        **stats,
    }


@app.get("/api/macro")
async def get_macro_indicators(refresh: bool = Query(default=False)) -> dict[str, Any]:
    """Live Selic, CDI, IPCA 12m, INCC 12m, TR via Banco Central SGS API + bank mortgage rates."""
    data = await fetch_live_macro(db=db, force_refresh=refresh)
    return {"ok": True, **data}


@app.get("/api/price-history")
async def get_price_history(url: str = Query(..., min_length=4)) -> dict[str, Any]:
    raw_url = url.strip()
    if not raw_url.startswith(("http://", "https://")):
        raw_url = f"https://{raw_url}"
    cleaned = clean_url(raw_url)
    history = db.get_price_history(cleaned)
    return {"ok": True, **history}


@app.get("/api/agents/roster")
async def get_agents_roster() -> dict[str, Any]:
    """Return the 7 Veredito specialist agents, their mascots, weights, and knowledge bases."""
    return get_agent_roster_payload()


@app.post("/api/agents/analyze")
async def analyze_with_agents(req: AgentCouncilRequest) -> dict[str, Any]:
    """Run all 7 specialist agents against their knowledge bases and synthesize the final verdict."""
    macro = req.macro or await fetch_live_macro(db=db, force_refresh=False)
    council = run_agent_council(
        req.property,
        goal=req.goal,
        buyer_budget=req.buyerBudget,
        macro=macro,
    )
    return {"ok": True, "council": council}


@app.post("/api/agents/chat")
async def chat_with_agent_endpoint(req: AgentChatRequest) -> dict[str, Any]:
    """Grounded chat with one of the 7 Veredito specialist agents (LLM if configured, deterministic KB fallback otherwise)."""
    macro = req.macro or await fetch_live_macro(db=db, force_refresh=False)
    return await chat_with_specialist(
        agent_id=req.agentId,
        message=req.message,
        prop=req.property,
        goal=req.goal,
        history=req.history,
        buyer_budget=req.buyerBudget,
        macro=macro,
    )


@app.post("/api/agents/roundtable")
async def roundtable_endpoint(req: RoundtableRequest) -> dict[str, Any]:
    """Multi-specialist roundtable debate answering a complex buyer question sequentially."""
    macro = req.macro or await fetch_live_macro(db=db, force_refresh=False)
    return await roundtable_with_council(
        message=req.message,
        prop=req.property,
        goal=req.goal,
        buyer_budget=req.buyerBudget,
        macro=macro,
    )


@app.post("/api/analyze-url")
async def analyze_url(req: AnalyzeUrlRequest) -> dict[str, Any]:
    raw_url = req.url.strip()
    if not raw_url.startswith(("http://", "https://")):
        raw_url = f"https://{raw_url}"
    cleaned = clean_url(raw_url)
    goal = "investimento" if req.goal == "investimento" else "moradia"

    cached = None if req.bypassCache else db.get_cached(cleaned)
    if cached:
        db.record_history(cleaned, cached, goal=goal)
        db.record_price_snapshot(cleaned, float(cached.get("preco") or 0), float(cached.get("qa", {}).get("condMes") or 0))
        price_history = db.get_price_history(cleaned)
        cached_with_hist = {**cached, "qa": {**cached.get("qa", {}), "priceHistory": price_history}}
        council = run_agent_council(cached_with_hist, goal=goal)
        return {"ok": True, "cached": True, "property": cached_with_hist, "priceHistory": price_history, "agentCouncil": council}

    prop = await analyze_url_live(raw_url, enrich_osm=True)
    db.set_cached(cleaned, prop)
    db.record_history(cleaned, prop, goal=goal)
    db.record_price_snapshot(cleaned, float(prop.get("preco") or 0), float(prop.get("qa", {}).get("condMes") or 0))
    price_history = db.get_price_history(cleaned)
    prop["qa"]["priceHistory"] = price_history
    council = run_agent_council(prop, goal=goal)
    return {"ok": True, "cached": False, "property": prop, "priceHistory": price_history, "agentCouncil": council}


@app.post("/api/analyze-text")
async def analyze_text(req: AnalyzeTextRequest) -> dict[str, Any]:
    goal = "investimento" if req.goal == "investimento" else "moradia"
    prop = parse_pasted_listing_text(req.text, base_url=req.url.strip())
    bench = ALL_BENCHMARKS_BY_SLUG.get(prop["slug"]) or POLE_BY_SLUG["sao-paulo-sp"]
    osm_info = await fetch_osm_pois(bench["lat"], bench["lon"], radius_m=800, fallback_pole=bench)
    prop["qa"]["walkScore"] = osm_info["walkScore"]
    prop["qa"]["osmSource"] = osm_info["osmSource"]
    prop["qa"]["osmPois"] = osm_info["osmPois"]
    prop["qa"]["geoRisk"] = osm_info.get("geoRisk")
    price_history = None
    if req.url.strip():
        cleaned = clean_url(req.url)
        db.record_history(cleaned, prop, goal=goal)
        db.record_price_snapshot(cleaned, float(prop.get("preco") or 0), float(prop.get("qa", {}).get("condMes") or 0))
        price_history = db.get_price_history(cleaned)
        prop["qa"]["priceHistory"] = price_history
    council = run_agent_council(prop, goal=goal)
    return {"ok": True, "property": prop, "priceHistory": price_history, "agentCouncil": council}


@app.get("/api/cep/{cep}")
async def lookup_cep(cep: str) -> dict[str, Any]:
    digits = re.sub(r"\D", "", cep or "")
    if len(digits) != 8:
        raise HTTPException(status_code=400, detail="CEP inválido — informe 8 dígitos.")
    formatted = f"{digits[:5]}-{digits[5:]}"

    viacep_data: dict[str, Any] = {}
    try:
        async with httpx.AsyncClient(timeout=2.8) as client:
            resp = await client.get(f"https://viacep.com.br/ws/{digits}/json/")
            if resp.status_code == 200:
                payload = resp.json()
                if not payload.get("erro"):
                    viacep_data = payload
    except Exception:
        viacep_data = {}

    if viacep_data:
        query_str = " ".join(filter(None, [viacep_data.get("bairro"), viacep_data.get("localidade"), digits]))
        bench = detect_pole(query_str)
        return {
            "ok": True,
            "cep": formatted,
            "source": "viacep_live",
            "logradouro": viacep_data.get("logradouro", ""),
            "bairro": viacep_data.get("bairro") or bench["name"],
            "cidade": viacep_data.get("localidade") or bench["cidade"],
            "uf": viacep_data.get("uf") or bench["uf"],
            "benchmark": bench,
        }

    local = resolve_cep_offline(digits)
    if local:
        nb = local["neighborhood"]
        return {
            "ok": True,
            "cep": formatted,
            "source": "cep_local",
            "logradouro": "",
            "bairro": nb["name"],
            "cidade": nb["cidade"],
            "uf": nb["uf"],
            "precision": local["precision"],
            "benchmark": nb,
        }
    raise HTTPException(status_code=404, detail="CEP não encontrado na base local nem no ViaCEP.")


@app.get("/api/neighborhoods")
async def list_neighborhoods(
    q: str = Query(default="", description="Filtro por bairro, cidade ou CEP"),
    limit: int = Query(default=40, ge=1, le=200),
) -> dict[str, Any]:
    if not q.strip():
        return {
            "ok": True,
            "count": len(GRANULAR_NEIGHBORHOODS),
            "items": GRANULAR_NEIGHBORHOODS[:limit],
        }
    nq = normalize_text(q)
    matches = [
        nb for nb in GRANULAR_NEIGHBORHOODS
        if nq in normalize_text(f"{nb['name']} {nb['cidade']} {nb['uf']} {' '.join(nb.get('cepPrefixes', []))}")
    ]
    return {"ok": True, "count": len(matches), "items": matches[:limit]}


@app.get("/api/history")
async def get_history(limit: int = Query(default=25, ge=1, le=100)) -> dict[str, Any]:
    return {"ok": True, "items": db.list_history(limit=limit)}


@app.delete("/api/history/{item_id}")
async def delete_history(item_id: int) -> dict[str, Any]:
    deleted = db.delete_history(item_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    return {"ok": True, "deleted": item_id}


@app.get("/api/osm-pois")
async def get_osm_pois(
    lat: float = Query(...),
    lon: float = Query(...),
    radius: int = Query(default=800, ge=200, le=1500),
    slug: str = Query(default="sao-paulo-sp"),
) -> dict[str, Any]:
    pole = ALL_BENCHMARKS_BY_SLUG.get(slug) or detect_pole(slug)
    data = await fetch_osm_pois(lat, lon, radius_m=radius, fallback_pole=pole)
    return {"ok": True, **data}


@app.get("/api/fipezap")
async def get_fipezap() -> dict[str, Any]:
    avg_sale = round(sum(p["pm2"] for p in REGIONAL_POLES) / len(REGIONAL_POLES))
    avg_rent = round(sum(p["alug"] for p in REGIONAL_POLES) / len(REGIONAL_POLES), 1)
    return {
        "ok": True,
        "count": len(REGIONAL_POLES),
        "granularCount": len(GRANULAR_NEIGHBORHOODS),
        "avgSalePm2": avg_sale,
        "avgRentPm2": avg_rent,
        "poles": REGIONAL_POLES,
    }


@app.get("/api/itbi/status")
async def get_itbi_status() -> dict[str, Any]:
    return {
        "ok": True,
        "reference": f"FipeZAP + ITBI Municipal BR ({len(REGIONAL_POLES)} polos · {len(GRANULAR_NEIGHBORHOODS)} bairros)",
        "rates": {"2.0%": 16, "2.7%": 2, "3.0%": 8, "default": "2.5%"},
        "coverage": len(REGIONAL_POLES),
        "granularCoverage": len(GRANULAR_NEIGHBORHOODS),
    }


@app.get("/api/itbi/heatmap")
async def get_itbi_heatmap(slug: str = Query(default="sao-paulo-sp")) -> dict[str, Any]:
    data = get_itbi_street_heatmap(slug, db=db)
    return {"ok": True, **data}


@app.post("/api/itbi/import-csv")
async def import_itbi_csv(file: UploadFile = File(...), defaultCity: str = Form(default="São Paulo")) -> dict[str, Any]:
    raw = await file.read()
    if len(raw) > 15 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Arquivo CSV excede o limite de 15 MB.")
    res = import_itbi_csv_bytes(raw, default_city=defaultCity, db=db)
    if not res.get("ok"):
        raise HTTPException(status_code=400, detail=res.get("error", "Falha ao importar CSV ITBI."))
    return res


class AuditDocumentTextRequest(BaseModel):
    text: str = Field(..., min_length=12)
    docType: str = Field(default="auto")
    filename: str = Field(default="texto-colado.txt")


class AuditPhotosRequest(BaseModel):
    photos: list[dict[str, Any]] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)


@app.post("/api/audit-document")
async def audit_document_file(file: UploadFile = File(...), docType: str = Form(default="auto")) -> dict[str, Any]:
    raw = await file.read()
    if len(raw) > 12 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="PDF excede o limite de 12 MB.")
    text = extract_text_from_pdf_bytes(raw)
    if len(text.strip()) < 10:
        raise HTTPException(status_code=400, detail="Não foi possível extrair texto deste arquivo (PDF digitalizado sem OCR). Cole o trecho relevante no campo de texto.")
    audit = await audit_document_async(text, doc_type=docType, filename=file.filename or "documento.pdf")
    return {"ok": True, "audit": audit}


@app.post("/api/audit-document-text")
async def audit_document_from_text(req: AuditDocumentTextRequest) -> dict[str, Any]:
    audit = await audit_document_async(req.text, doc_type=req.docType, filename=req.filename)
    return {"ok": True, "audit": audit}


@app.post("/api/audit-photos")
async def audit_photos(req: AuditPhotosRequest) -> dict[str, Any]:
    audit = await audit_photos_async(req.photos, tags=req.tags)
    return {"ok": True, "visualAudit": audit}


@app.post("/api/dossier-pdf")
async def generate_dossier_pdf(payload: dict[str, Any]) -> Response:
    """Generate a downloadable executive A4 PDF dossier for property visits or negotiation."""
    if not isinstance(payload, dict) or not payload.get("property"):
        raise HTTPException(status_code=400, detail="Payload da avaliação inválido para gerar dossiê PDF.")
    pdf_bytes = build_dossier_pdf(payload)
    raw_slug = str(payload.get("property", {}).get("slug") or "imovel")
    safe_slug = re.sub(r"[^a-z0-9-]+", "-", raw_slug.lower()).strip("-") or "imovel"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="veredito-dossie-{safe_slug}.pdf"'},
    )


@app.get("/api/insights-data")
async def get_insights_data() -> dict[str, Any]:
    return {
        "ok": False,
        "fallback": True,
        "poles": REGIONAL_POLES,
        "neighborhoodsCount": len(GRANULAR_NEIGHBORHOODS),
    }


@app.get("/api/og-card/{token}.png")
async def get_og_card_png(token: str) -> Response:
    summary = summarize_shared_property(token)
    if not summary:
        raise HTTPException(status_code=404, detail="Token de compartilhamento inválido.")
    png_bytes = render_og_png_card(summary)
    return Response(content=png_bytes, media_type="image/png", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/og-card/{token}.svg")
async def get_og_card_svg(token: str) -> Response:
    summary = summarize_shared_property(token)
    if not summary:
        raise HTTPException(status_code=404, detail="Token de compartilhamento inválido.")
    svg = render_og_svg_card(summary)
    return Response(content=svg, media_type="image/svg+xml", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/s/{token}")
async def serve_shared_analysis(token: str, request: Request) -> HTMLResponse:
    """Serve SPA with dynamic Open Graph meta tags (real 1200x630 PNG) for rich WhatsApp/Telegram/iMessage previews."""
    index_path = FRONTEND_DIR / "index.html"
    if not index_path.exists():
        raise HTTPException(status_code=404, detail="Frontend não encontrado.")
    base_html = index_path.read_text(encoding="utf-8")
    summary = summarize_shared_property(token)
    if not summary:
        return HTMLResponse(content=base_html)

    origin = str(request.base_url).rstrip("/")
    share_url = f"{origin}/s/{token}"
    og_image = f"{origin}/api/og-card/{token}.png"
    safe_title = html.escape(summary["ogTitle"])
    safe_desc = html.escape(summary["ogDescription"])
    safe_token = html.escape(token)

    og_block = f"""
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Veredito — Avaliação Imobiliária" />
  <meta property="og:title" content="{safe_title}" />
  <meta property="og:description" content="{safe_desc}" />
  <meta property="og:url" content="{html.escape(share_url)}" />
  <meta property="og:image" content="{html.escape(og_image)}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{safe_title}" />
  <meta name="twitter:description" content="{safe_desc}" />
  <meta name="twitter:image" content="{html.escape(og_image)}" />
  <script>window.__VEREDITO_SHARED_TOKEN__ = "{safe_token}";</script>
"""
    patched = re.sub(r"<title>.*?</title>", f"<title>{safe_title}</title>{og_block}", base_html, count=1, flags=re.S)
    return HTMLResponse(content=patched)


if FRONTEND_DIR.exists():
    app.mount("/css", StaticFiles(directory=str(FRONTEND_DIR / "css")), name="css")
    app.mount("/js", StaticFiles(directory=str(FRONTEND_DIR / "js")), name="js")

    @app.get("/")
    async def serve_index() -> FileResponse:
        return FileResponse(str(FRONTEND_DIR / "index.html"))
