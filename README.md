# Veredito — Motor de Decisão Imobiliária (Arquitetura Ark v2)

Cole o link de um anúncio imobiliário (`QuintoAndar`, `ZAP`, `VivaReal`, `OLX`, `Loft`, `Imovelweb`, imobiliárias), digite um **CEP** ou cole o **texto da página (`Ctrl+A → Ctrl+C`) + fotos** para descobrir em segundos:
- **Se vale a pena comprar ou não** (Nota ponderada 0–10 para **Moradia** vs **Investimento**);
- **Qual é o preço justo hedônico** (`Mínimo · Justo · Teto`) apoiado por **144 bairros granulares auditados** e tabela de **comparáveis reais da micro-região**;
- **Se cabe no seu bolso** (Termômetro de Teto Pessoal com `%` real da renda, folga/déficit de caixa hoje e conexão direta com o simulador de proposta);
- **Quanto precisa de caixa hoje** (Entrada + ITBI municipal dinâmico + Cartório 1,35% + Banco + Reforma itemizada de 6 itens);
- **O entorno visual no mini-mapa** (raios de `500m` e `800m`, Walk Score, POIs do OpenStreetMap e flag de atenção hídrica);
- **Quanto negociar** (3 rodadas + slider `-2%` a `+20%` + mensagem pronta para WhatsApp citando os comparáveis do bairro + link compartilhável `/s/{token}` com preview Open Graph).

## Principais Funcionalidades
1. **Ingestão em 4 camadas + Reforço por Texto & Fotos (`Ctrl+A → Ctrl+C`):**
   - Extração ao vivo no FastAPI com cache SQLite 24h (`POST /api/analyze-url`) + fallback instantâneo offline.
   - Modal **Colar texto / fotos** (`textExtractor.js` + `POST /api/analyze-text`) que extrai preço, m², condomínio, IPTU (converte anual `/12` automaticamente), vagas, andar, face solar, gás encanado, CEP e calibra automaticamente o orçamento de reforma (`visualAudit`), elevando o Selo de Confiança para **~100%**.
2. **144 Bairros Granulares + CEP + Comparáveis da Micro-região:**
   - Base auditada cobrindo SP, ABC, RJ, BH, Curitiba, Florianópolis, Porto Alegre, Campinas, Brasília, Santos, Goiânia, Recife, Salvador, Fortaleza, Vitória, Osasco, SJC, Ribeirão Preto, Guarulhos, Alphaville e Balneário Camboriú.
   - Endpoint `GET /api/cep/{cep}` (ViaCEP + fallback local offline) e `GET /api/neighborhoods`.
3. **Termômetro "Cabe no meu bolso?" (Teto Pessoal do Comprador):**
   - Calcula `%` real da renda comprometida (`Parcela + Condomínio + IPTU`, sinalizando acima de `30%`), folga/déficit de caixa e o **Preço Máximo Pessoal**, aplicando direto na aba **Proposta**.
4. **Mini-Mapa do Entorno (500m / 800m):**
   - Visualização interativa em glass claro consumindo `GET /api/osm-pois` com filtros por categoria (`Transporte`, `Mercado`, `Parque`, `Saúde`, `Escola`) e indicação de zona de atenção hídrica.
5. **Link Compartilhável com Preview WhatsApp (Open Graph):**
   - Rota `GET /s/{token}` injeta `og:title`, `og:description` e `og:image` (`/api/og-card/{token}.svg`) dinamicamente e abre a análise completa na SPA.

## Rodar localmente
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn backend.server:app --reload --port 8000
```

## Testes automatizados
```bash
# Motor matemático, bairros, CEP, texto/fotos e termômetro de bolso (Node.js)
node --test tests/engine.test.mjs

# API FastAPI, cache SQLite, CEP, extração de texto e Open Graph (pytest)
.venv/bin/python -m pytest -v tests/test_backend.py
```

## Deploy 1-clique em Produção
- **Render:** conecte este repositório no [Render](https://render.com) — o arquivo [`render.yaml`](render.yaml) configura automaticamente o build Docker e health check `/api/health`.
- **Railway:** conecte este repositório no [Railway](https://railway.app) — o arquivo [`railway.json`](railway.json) sobe o container automaticamente.
- **Docker:**
  ```bash
  docker build -t veredito .
  docker run -p 8000:8000 veredito
  ```
