"""Automated pytest suite for Veredito FastAPI backend, HTML extractors, and SQLite cache."""

from __future__ import annotations
from fastapi.testclient import TestClient

from backend.db import VereditoDB
from backend.extractor import parse_quintoandar_html, parse_universal_html
from backend import server


def test_health_and_benchmarks_endpoints(tmp_path):
    server.db = VereditoDB(tmp_path / "test.db")
    client = TestClient(server.app)

    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert body["poles"] >= 30

    fz = client.get("/api/fipezap")
    assert fz.status_code == 200
    assert fz.json()["count"] >= 30

    itbi = client.get("/api/itbi/status")
    assert itbi.status_code == 200
    assert itbi.json()["ok"] is True

    ins = client.get("/api/insights-data")
    assert ins.status_code == 200
    assert ins.json()["fallback"] is True


def test_quintoandar_next_data_parser():
    html = """
    <html><head></head><body>
      <script id="__NEXT_DATA__" type="application/json">
        {
          "props": {
            "pageProps": {
              "listing": {
                "salePrice": 960000,
                "area": 72,
                "condominium": 980,
                "iptu": 250,
                "parkingSpaces": 1,
                "bedrooms": 2,
                "hasPipedGas": true,
                "address": {
                  "street": "Rua Artur de Azevedo",
                  "neighborhood": "Pinheiros",
                  "city": "São Paulo",
                  "lat": -23.562,
                  "lng": -46.685
                }
              }
            }
          }
        }
      </script>
    </body></html>
    """
    parsed = parse_quintoandar_html(html)
    assert parsed["preco"] == 960000
    assert parsed["area"] == 72
    assert parsed["condMes"] == 980
    assert parsed["iptuMes"] == 250
    assert parsed["vagas"] == 1
    assert parsed["hasGas"] is True
    assert parsed["bairro"] == "Pinheiros"


def test_universal_jsonld_and_regex_parser():
    html = """
    <html>
      <head>
        <title>Apartamento 3 quartos à venda no Batel - Curitiba</title>
        <meta property="og:title" content="Apartamento 3 quartos no Batel, Curitiba" />
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Apartment",
            "name": "Apartamento 3 quartos · Rua Gonçalves Dias",
            "floorSize": { "@type": "QuantitativeValue", "value": 98 },
            "numberOfRooms": 3,
            "address": { "addressLocality": "Curitiba", "streetAddress": "Rua Gonçalves Dias, 400" },
            "offers": { "@type": "Offer", "price": "1090000" }
          }
        </script>
      </head>
      <body>
        <p>Condomínio R$ 1.150 · IPTU R$ 310 · 2 vagas cobertas</p>
      </body>
    </html>
    """
    parsed = parse_universal_html(html)
    assert parsed["preco"] == 1090000
    assert parsed["area"] == 98
    assert parsed["condMes"] == 1150
    assert parsed["iptuMes"] == 310
    assert parsed["vagas"] == 2
    assert parsed["cidade"] == "Curitiba"


def test_analyze_url_cache_and_history_crud(tmp_path, monkeypatch):
    server.db = VereditoDB(tmp_path / "cache_test.db")
    calls = {"count": 0}

    async def fake_live(raw_url: str, enrich_osm: bool = True):
        calls["count"] += 1
        return {
            "nome": "Apartamento 2 Quartos · Vila Mariana",
            "cidade": "São Paulo",
            "bairro": "Vila Mariana",
            "slug": "vila-mariana-sp",
            "preco": 820000,
            "m2Min": 65,
            "url": raw_url,
            "qa": {"id": "555111222", "source": "ZAP"},
            "_dataOrigin": "api_live",
        }

    monkeypatch.setattr(server, "analyze_url_live", fake_live)
    client = TestClient(server.app)

    url_with_utm = "https://www.zapimoveis.com.br/imovel/venda-apto-vila-mariana-id-555111222/?utm_source=ig"
    r1 = client.post("/api/analyze-url", json={"url": url_with_utm, "goal": "moradia"})
    assert r1.status_code == 200
    assert r1.json()["cached"] is False
    assert calls["count"] == 1

    # Second call with different UTM must hit 24h SQLite cache
    r2 = client.post(
        "/api/analyze-url",
        json={"url": "https://www.zapimoveis.com.br/imovel/venda-apto-vila-mariana-id-555111222/?utm_campaign=x", "goal": "investimento"},
    )
    assert r2.status_code == 200
    assert r2.json()["cached"] is True
    assert calls["count"] == 1

    # History CRUD
    hist = client.get("/api/history").json()
    assert hist["ok"] is True
    assert len(hist["items"]) == 1
    item_id = hist["items"][0]["id"]

    del_res = client.delete(f"/api/history/{item_id}")
    assert del_res.status_code == 200
    assert len(client.get("/api/history").json()["items"]) == 0


def test_analyze_text_cep_neighborhoods_and_whatsapp_og(tmp_path):
    import base64
    import json

    server.db = VereditoDB(tmp_path / "v2_test.db")
    client = TestClient(server.app)

    # 1. Granular neighborhoods search
    nbs = client.get("/api/neighborhoods?q=leblon").json()
    assert nbs["ok"] is True
    assert nbs["count"] >= 1
    assert nbs["items"][0]["name"] == "Leblon"

    # 2. CEP resolution
    cep_res = client.get("/api/cep/05417-001")
    assert cep_res.status_code == 200
    cep_body = cep_res.json()
    assert cep_body["ok"] is True
    assert cep_body["benchmark"]["slug"] == "pinheiros-sp"

    # 3. Pasted listing text extraction
    txt_res = client.post(
        "/api/analyze-text",
        json={
            "text": "Apartamento à venda em Moema, São Paulo CEP 04077-020. Valor R$ 1.240.000, 82 m², 2 vagas, 11º andar, sol da manhã, gás encanado. Condomínio R$ 1.150, IPTU R$ 3.600/ano.",
            "goal": "moradia",
        },
    )
    assert txt_res.status_code == 200
    prop = txt_res.json()["property"]
    assert prop["preco"] == 1240000
    assert prop["m2Min"] == 82
    assert prop["qa"]["condMes"] == 1150
    assert prop["qa"]["iptuMes"] == 300
    assert prop["slug"] == "moema-sp"
    assert len(prop["qa"]["osmPois"]) >= 1

    # 4. Dynamic WhatsApp / Open Graph share endpoint + SVG preview card
    payload = {
        "n": "Apartamento 2Q · Pinheiros",
        "s": "pinheiros-sp",
        "p": 1185000,
        "m": 64,
        "est": "pronto",
        "c": 1120,
        "i": 340,
        "v": 1,
        "g": "moradia",
    }
    token = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("ascii").rstrip("=")

    og_html = client.get(f"/s/{token}")
    assert og_html.status_code == 200
    assert 'property="og:title"' in og_html.text
    assert 'property="og:description"' in og_html.text
    assert f'/api/og-card/{token}.png' in og_html.text
    assert 'property="og:image:type" content="image/png"' in og_html.text
    assert f'window.__VEREDITO_SHARED_TOKEN__ = "{token}"' in og_html.text

    png_res = client.get(f"/api/og-card/{token}.png")
    assert png_res.status_code == 200
    assert "image/png" in png_res.headers["content-type"]
    assert png_res.content[:8] == b"\x89PNG\r\n\x1a\n"

    svg_res = client.get(f"/api/og-card/{token}.svg")
    assert svg_res.status_code == 200
    assert "image/svg+xml" in svg_res.headers["content-type"]
    assert "<svg" in svg_res.text
    assert "Veredito" in svg_res.text


def test_pdf_photo_auditor_and_itbi_csv_heatmap(tmp_path):
    server.db = VereditoDB(tmp_path / "v3_test.db")
    client = TestClient(server.app)

    # 1. Audit Ata de Condomínio text
    doc_res = client.post(
        "/api/audit-document-text",
        json={
            "text": "ATA ASSEMBLEIA: Aprovado rateio extra de R$ 500 em 10 parcelas para reforma de fachada. Inadimplência de 14%. Fica proibido Airbnb e curta temporada.",
            "docType": "auto",
            "filename": "ata_2026.pdf",
        },
    )
    assert doc_res.status_code == 200
    audit = doc_res.json()["audit"]
    assert audit["docType"] == "ata_condominio"
    assert audit["extraCostEstimate"] == 5000
    assert audit["shortStayBlocked"] is True
    assert any(f["type"] == "red" for f in audit["findings"])

    # 2. Audit photos (local optical fallback without API key)
    ph_res = client.post(
        "/api/audit-photos",
        json={
            "photos": [{"name": "sala.jpg", "avgLum": 92, "warmth": 26}],
            "tags": ["sem_armarios"],
        },
    )
    assert ph_res.status_code == 200
    va = ph_res.json()["visualAudit"]
    assert "marcenaria" in va["suggestedReformaItems"]
    assert "eletrica" in va["suggestedReformaItems"]

    # 3. Import official Prefeitura de SP ITBI CSV and verify street heatmap updates
    sp_csv = (
        "Nome do Logradouro;Bairro;Valor de Transação (declarado pelo contribuinte);Área Construída (m2);Data de Transação\n"
        "Rua Mourato Coelho;Pinheiros;910.000,00;62,0;15/09/2026\n"
        "Rua Mourato Coelho;Pinheiros;980.000,00;66,0;22/09/2026\n"
    ).encode("utf-8")
    imp = client.post(
        "/api/itbi/import-csv",
        files={"file": ("itbi_sp.csv", sp_csv, "text/csv")},
        data={"defaultCity": "São Paulo"},
    )
    assert imp.status_code == 200
    assert imp.json()["imported"] == 2

    hm = client.get("/api/itbi/heatmap?slug=pinheiros-sp")
    assert hm.status_code == 200
    hm_body = hm.json()
    assert hm_body["ok"] is True
    assert hm_body["csvImportedCount"] == 2
    assert hm_body["streets"][0]["source"] == "itbi_csv_prefeitura"


def test_png_og_dimensions_executive_pdf_dossier_and_postgres_helpers(tmp_path):
    import io
    from PIL import Image
    from pypdf import PdfReader
    from backend.db import _normalize_pg_url
    from backend.share_og import render_og_png_card, summarize_shared_property

    server.db = VereditoDB(tmp_path / "v4_test.db")
    client = TestClient(server.app)

    # Verify health exposes db_backend
    h = client.get("/api/health").json()
    assert h["db_backend"] == "sqlite"
    assert _normalize_pg_url("postgres://user:pass@host:5432/db") == "postgresql://user:pass@host:5432/db"

    # Verify PNG OG card is exact 1200x630
    import base64
    import json
    tok = base64.urlsafe_b64encode(json.dumps({"n": "Apto Pinheiros", "s": "pinheiros-sp", "p": 1185000, "m": 64}).encode()).decode().rstrip("=")
    png_bytes = render_og_png_card(summarize_shared_property(tok))
    im = Image.open(io.BytesIO(png_bytes))
    assert im.size == (1200, 630)

    # Verify Executive PDF Dossier generation and readability
    sample_eval = {
        "goal": "moradia",
        "property": {"nome": "Apartamento 2Q · Rua Mourato Coelho", "bairro": "Pinheiros", "cidade": "São Paulo", "slug": "pinheiros-sp", "preco": 1185000, "m2Min": 64, "pm2": 18516, "vagas": 1, "ent": "Pronto"},
        "valuation": {"fairMin": 960000, "fairMid": 1044000, "fairMax": 1128000},
        "cash": {"entradaPct": 20, "entradaBruta": 237000, "entradaLiquida": 237000, "fgtsAplicado": 0, "itbiRate": 0.03, "itbiTotal": 35550, "cartorioRegistro": 15998, "taxaBancaria": 3200, "cartorioTotal": 54748, "totalCaixaHoje": 334000},
        "financing": {"sacPrim": 8600, "priceParc": 8150, "economiaSac": 240000},
        "rental": {"condMes": 1120, "iptuMes": 340, "custoFixoMes": 1460, "yieldLiqAa": 4.2},
        "reforma": {"reformaTotal": 42000, "items": [{"label": "Pintura", "active": True}]},
        "negotiation": {"openDiscPct": 14, "openOffer": 1019000, "anchorDiscPct": 11, "anchorOffer": 1055000, "maxDiscPct": 5, "maxOffer": 1126000},
        "scores": {"finalScore": 7.8},
        "verdict": {"tier": "negotiate", "headline": "Vale comprar — mas não por este preço", "action": "Negocie próximo a R$ 1.055.000."},
        "confidence": {"pct": 100, "realCount": 6},
        "affordability": {"active": True, "headline": "Cabe com folga", "personalMaxPrice": 1100000, "comprometimentoPct": 24.5, "folgaCaixa": 45000},
        "criteria": [{"title": "Preço & Valor Justo", "score": 6.8, "summary": "Acima da faixa justa"}],
        "signals": [{"type": "warn", "tag": "Acima da média", "detail": "+12.9% vs bairro"}],
        "comparables": [{"endereco": "Rua Artur de Azevedo", "area": 66, "preco": 1050000, "pm2": 15909, "vsPropPct": -14.1, "status": "Escritura ITBI"}],
        "checklist": [{"cat": "Jurídico", "label": "Conferir matrícula atualizada"}],
        "visitNotes": "Sol da manhã na sala.",
    }
    pdf_res = client.post("/api/dossier-pdf", json=sample_eval)
    assert pdf_res.status_code == 200
    assert "application/pdf" in pdf_res.headers["content-type"]
    assert pdf_res.content[:5] == b"%PDF-"
    reader = PdfReader(io.BytesIO(pdf_res.content))
    extracted = "\n".join(p.extract_text() or "" for p in reader.pages)
    assert "VEREDITO" in extracted
    assert "Pinheiros" in extracted
    assert "1.055.000" in extracted


def test_v3_macro_price_history_itbi_cleaning_and_lot_georisk(tmp_path):
    from backend.osm import build_lot_geo_risk

    server.db = VereditoDB(tmp_path / "v5_data_layer.db")
    client = TestClient(server.app)

    # 1. Live/fallback BCB macro endpoint + 24h DB cache
    m_res = client.get("/api/macro")
    assert m_res.status_code == 200
    m = m_res.json()
    assert m["ok"] is True
    assert 2.0 <= m["selicAa"] <= 30.0
    assert 2.0 <= m["cdiLiquidoAa"] <= 30.0
    assert m["incc12m"] > 0
    assert len(m["bankRates"]) >= 4

    # 2. Price snapshots & seller motivation tracking
    from backend.extractor import clean_url as _clean_url
    test_url = "https://www.quintoandar.com.br/imovel/987654321/comprar"
    cleaned_test_url = _clean_url(test_url)
    t0 = 1760000000
    server.db.record_price_snapshot(cleaned_test_url, 1250000, 1100, captured_at=t0)
    server.db.record_price_snapshot(cleaned_test_url, 1190000, 1100, captured_at=t0 + 12 * 86400)
    server.db.record_price_snapshot(cleaned_test_url, 1150000, 1100, captured_at=t0 + 25 * 86400)

    ph_res = client.get(f"/api/price-history?url={test_url}")
    assert ph_res.status_code == 200
    ph = ph_res.json()
    assert ph["ok"] is True
    assert ph["count"] == 3
    assert ph["dropCount"] == 2
    assert ph["daysTracked"] == 25
    assert ph["priceDropPct"] == -8.0

    # 3. ITBI CSV statistical cleaning (non-residential + fraction < 95% + IQR outlier) + P25/P75
    dirty_csv = (
        "Logradouro;Bairro;Valor de Transação;Área Construída;Proporção Transmitida;Uso;Data\n"
        "Rua Mourato Coelho;Pinheiros;920.000,00;64;100;Residencial;2026-09\n"
        "Rua Mourato Coelho;Pinheiros;940.000,00;65;100;Apartamento;2026-09\n"
        "Rua Mourato Coelho;Pinheiros;960.000,00;66;100;Apartamento;2026-09\n"
        "Rua Mourato Coelho;Pinheiros;910.000,00;63;100;Apartamento;2026-08\n"
        "Rua Mourato Coelho;Pinheiros;950.000,00;65;100;Apartamento;2026-08\n"
        "Rua Mourato Coelho;Pinheiros;930.000,00;64;100;Apartamento;2026-08\n"
        "Rua Mourato Coelho;Pinheiros;2.900.000,00;60;100;Apartamento;2026-09\n"
        "Rua Mourato Coelho;Pinheiros;500.000,00;64;50;Apartamento;2026-09\n"
        "Rua Mourato Coelho;Pinheiros;1.200.000,00;80;100;Loja Comercial;2026-09\n"
    ).encode("utf-8")
    imp = client.post(
        "/api/itbi/import-csv",
        files={"file": ("itbi_dirty.csv", dirty_csv, "text/csv")},
        data={"defaultCity": "São Paulo"},
    )
    assert imp.status_code == 200
    imp_body = imp.json()
    assert imp_body["imported"] == 6
    assert imp_body["filteredNonResidential"] == 1
    assert imp_body["filteredPartialFraction"] == 1
    assert imp_body["filteredOutliers"] == 1

    hm = client.get("/api/itbi/heatmap?slug=pinheiros-sp").json()
    assert hm["p25ItbiPm2"] <= hm["medianItbiPm2"] <= hm["p75ItbiPm2"]
    assert len(hm["series24m"]) == 6

    # 4. Lot-level geo-risk helper (flight corridor + arterial noise + ZEU verticalization)
    geo = build_lot_geo_risk({"slug": "moema-sp", "luos": "ZEU", "flood": 0}, nearest_arterial_m=45, waterway_near=None)
    assert geo["noiseLevel"] == "alto"
    assert geo["verticalizationRisk"] == "alto"
    assert "Congonhas" in (geo["flightCorridor"] or "")


def test_specialist_agent_council_and_knowledge_bases(tmp_path):
    server.db = VereditoDB(tmp_path / "agents_test.db")
    client = TestClient(server.app)

    # 1. Roster exposes 7 specialist Dot agents (including Nina - Vida no Entorno) with dedicated knowledge bases
    roster_res = client.get("/api/agents/roster")
    assert roster_res.status_code == 200
    roster = roster_res.json()
    assert roster["ok"] is True
    assert roster["count"] == 7
    ids = {a["agentId"] for a in roster["agents"]}
    assert ids == {"val", "caco", "bia", "leo", "nina", "rafa", "julia"}
    for ag in roster["agents"]:
        assert ag["knowledgeBase"]["domain"]
        assert len(ag["knowledgeBase"]["sources"]) >= 2

    # 2. Council synthesizes final verdict from all 7 specialists + 3-scenario stress test + typology liquidity
    prop = {
        "nome": "Apartamento 2Q · Vila Mariana",
        "cidade": "São Paulo",
        "bairro": "Vila Mariana",
        "slug": "vila-mariana-sp",
        "end": "Rua Vergueiro, 2890",
        "est": "pronto",
        "preco": 840000,
        "m2Min": 68,
        "vagas": 1,
        "qa": {"condMes": 920, "iptuMes": 230, "walkScore": 91, "daysListed": 22},
    }
    res = client.post("/api/agents/analyze", json={"property": prop, "goal": "moradia"})
    assert res.status_code == 200
    council = res.json()["council"]
    assert len(council["agents"]) == 7
    assert 0 < council["final_score"] <= 10
    assert sum(council["votes"].values()) == 7
    assert council["tier"] in ("priority", "negotiate", "caution")
    assert len(council["stress_test"]) == 3
    assert council["stress_test"][2]["scenario"] == "Estresse"
    assert council["typology_liquidity"]["monthsToSell"] >= 2.0
    nina = next(a for a in council["agents"] if a["agent_id"] == "nina")
    assert nina["name"] == "Nina"
    assert "%" in nina["key_metric_value"]

    # 3. Critical legal PDF finding triggers Júlia alert and forces caution tier
    prop_risk = {
        **prop,
        "qa": {
            **prop["qa"],
            "docAudits": [{"findings": [{"severity": "critical", "title": "Penhora judicial na matrícula"}]}],
        },
    }
    res_risk = client.post("/api/agents/analyze", json={"property": prop_risk, "goal": "moradia"})
    assert res_risk.status_code == 200
    council_risk = res_risk.json()["council"]
    julia = next(a for a in council_risk["agents"] if a["agent_id"] == "julia")
    assert julia["stance"] == "alerta"
    assert council_risk["tier"] == "caution"

    # 4. Grounded live chat with specialist agents (Val, Nina & Júlia)
    chat_val = client.post(
        "/api/agents/chat",
        json={"agentId": "val", "message": "Qual oferta devo fazer?", "property": prop, "goal": "moradia"},
    )
    assert chat_val.status_code == 200
    body_val = chat_val.json()
    assert body_val["ok"] is True
    assert body_val["agentId"] == "val"
    assert "R$" in body_val["reply"]
    assert len(body_val["sources"]) >= 2

    chat_nina = client.post(
        "/api/agents/chat",
        json={"agentId": "nina", "message": "Quais academias e parques tem por perto?", "property": prop, "goal": "moradia"},
    )
    assert chat_nina.status_code == 200
    body_nina = chat_nina.json()
    assert body_nina["agentId"] == "nina"
    assert "Vila Mariana" in body_nina["reply"]

    chat_julia = client.post(
        "/api/agents/chat",
        json={"agentId": "julia", "message": "O que checar na matrícula antes do sinal?", "property": prop_risk, "goal": "moradia"},
    )
    assert chat_julia.status_code == 200
    assert "Penhora" in chat_julia.json()["reply"]

    # 5. Multi-specialist Roundtable debate endpoint (/api/agents/roundtable)
    rt_res = client.post(
        "/api/agents/roundtable",
        json={"message": "Vale financiar 80% e alugar no Airbnb?", "property": prop, "goal": "investimento"},
    )
    assert rt_res.status_code == 200
    rt = rt_res.json()
    assert rt["ok"] is True
    assert len(rt["turns"]) >= 3
    assert rt["turns"][0]["agentId"] == "rafa"
    assert "Complementando Rafa" in rt["turns"][1]["reply"]
    assert "Síntese da Mesa" in rt["synthesis"]

    # 6. OSM categorizer recognizes academias and shoppings for Nina
    from backend.osm import _categorize_tags
    assert _categorize_tags({"leisure": "fitness_centre"}) == "academia"
    assert _categorize_tags({"shop": "mall"}) == "shopping"



