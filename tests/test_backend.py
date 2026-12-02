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
    assert f'/api/og-card/{token}.svg' in og_html.text
    assert f'window.__VEREDITO_SHARED_TOKEN__ = "{token}"' in og_html.text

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
