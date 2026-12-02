"""30 Brazilian regional real estate benchmarks (FipeZAP + ITBI) for backend enrichment."""

from __future__ import annotations
import re
import unicodedata
from typing import Any

REGIONAL_POLES: list[dict[str, Any]] = [
    {"slug": "itaim-brooklin-sp", "name": "Itaim / Brooklin", "cidade": "São Paulo", "uf": "SP", "macro": "Zona Sul SP", "pm2": 17600, "alug": 94.0, "itbiRate": 0.03, "score": 91, "seg": 82, "flood": 0, "luos": "ZEU", "lat": -23.5865, "lon": -46.6789, "st": "Estação Berrini / Faria Lima", "st_m": 620, "aliases": ["itaim", "itaim-bibi", "brooklin", "vila-olimpia", "faria-lima"]},
    {"slug": "pinheiros-sp", "name": "Pinheiros", "cidade": "São Paulo", "uf": "SP", "macro": "Zona Oeste SP", "pm2": 16400, "alug": 88.0, "itbiRate": 0.03, "score": 92, "seg": 80, "flood": 0, "luos": "ZEU", "lat": -23.5665, "lon": -46.6908, "st": "Metrô Fradique Coutinho", "st_m": 410, "aliases": ["pinheiros", "vila-madalena", "jardins", "cerqueira-cesar"]},
    {"slug": "moema-sp", "name": "Moema", "cidade": "São Paulo", "uf": "SP", "macro": "Zona Sul SP", "pm2": 15800, "alug": 82.0, "itbiRate": 0.03, "score": 90, "seg": 85, "flood": 0, "luos": "ZEU", "lat": -23.6012, "lon": -46.6656, "st": "Metrô Moema", "st_m": 480, "aliases": ["moema", "indianopolis", "ibirapuera"]},
    {"slug": "balneario-camboriu-sc", "name": "Balneário Camboriú", "cidade": "Balneário Camboriú", "uf": "SC", "macro": "Litoral Norte SC", "pm2": 14450, "alug": 72.0, "itbiRate": 0.02, "score": 87, "seg": 86, "flood": 0, "luos": "ZEU", "lat": -26.9926, "lon": -48.6352, "st": "Av. Atlântica / Barra Sul", "st_m": 380, "aliases": ["balneario-camboriu", "camboriu", "barra-sul"]},
    {"slug": "vila-mariana-sp", "name": "Vila Mariana", "cidade": "São Paulo", "uf": "SP", "macro": "Zona Sul SP", "pm2": 13850, "alug": 74.0, "itbiRate": 0.03, "score": 89, "seg": 81, "flood": 0, "luos": "ZEU", "lat": -23.5895, "lon": -46.6347, "st": "Metrô Ana Rosa", "st_m": 440, "aliases": ["vila-mariana", "paraiso", "aclimacao", "saude"]},
    {"slug": "perdizes-pompeia-sp", "name": "Perdizes / Pompeia", "cidade": "São Paulo", "uf": "SP", "macro": "Zona Oeste SP", "pm2": 13400, "alug": 70.0, "itbiRate": 0.03, "score": 88, "seg": 83, "flood": 0, "luos": "ZQU", "lat": -23.5364, "lon": -46.6805, "st": "Estação Perdizes / Barra Funda", "st_m": 780, "aliases": ["perdizes", "pompeia", "vila-pompeia", "sumare"]},
    {"slug": "rio-de-janeiro-rj", "name": "Rio de Janeiro (Zona Sul / Barra)", "cidade": "Rio de Janeiro", "uf": "RJ", "macro": "Zona Sul RJ", "pm2": 12450, "alug": 64.0, "itbiRate": 0.03, "score": 84, "seg": 68, "flood": 0, "luos": "ZEU", "lat": -22.9711, "lon": -43.1822, "st": "Metrô Siqueira Campos / Jardim Oceânico", "st_m": 510, "aliases": ["rio-de-janeiro", "copacabana", "ipanema", "botafogo", "leblon", "barra-da-tijuca", "flamengo", "tijuca"]},
    {"slug": "vitoria-es", "name": "Vitória (Praia do Canto)", "cidade": "Vitória", "uf": "ES", "macro": "Grande Vitória", "pm2": 12400, "alug": 54.0, "itbiRate": 0.02, "score": 86, "seg": 79, "flood": 0, "luos": "ZQU", "lat": -20.2976, "lon": -40.2958, "st": "Av. Saturnino de Brito / Ponte Camburi", "st_m": 540, "aliases": ["vitoria", "praia-do-canto", "jardim-da-penha", "enseada-do-sua"]},
    {"slug": "florianopolis-sc", "name": "Florianópolis", "cidade": "Florianópolis", "uf": "SC", "macro": "Ilha de SC", "pm2": 12350, "alug": 64.5, "itbiRate": 0.02, "score": 87, "seg": 84, "flood": 0, "luos": "ZQU", "lat": -27.5949, "lon": -48.5482, "st": "Beira-Mar Norte / TICEN", "st_m": 680, "aliases": ["florianopolis", "agronomica", "trindade", "campeche", "jurere", "itacorubi"]},
    {"slug": "sao-paulo-sp", "name": "São Paulo (Média Capital)", "cidade": "São Paulo", "uf": "SP", "macro": "Capital SP", "pm2": 12254, "alug": 66.2, "itbiRate": 0.03, "score": 82, "seg": 73, "flood": 0, "luos": "ZEU", "lat": -23.5505, "lon": -46.6333, "st": "Metrô Paulista / Consolação", "st_m": 590, "aliases": ["sao-paulo", "bela-vista", "consolacao", "higienopolis", "santa-cecilia", "liberdade", "santana", "lapa", "butanta"]},
    {"slug": "alphaville-barueri-sp", "name": "Alphaville / Barueri", "cidade": "Barueri", "uf": "SP", "macro": "Oeste Metropolitano SP", "pm2": 11400, "alug": 62.0, "itbiRate": 0.02, "score": 84, "seg": 88, "flood": 0, "luos": "ZQU", "lat": -23.4954, "lon": -46.8489, "st": "Alameda Rio Negro / CPTM Barueri", "st_m": 980, "aliases": ["alphaville", "barueri", "tambore"]},
    {"slug": "curitiba-pr", "name": "Curitiba (Batel / Água Verde)", "cidade": "Curitiba", "uf": "PR", "macro": "Região Sul", "pm2": 11250, "alug": 53.5, "itbiRate": 0.027, "score": 88, "seg": 82, "flood": 0, "luos": "ZEU", "lat": -25.4411, "lon": -49.2869, "st": "Eixo Biarticulado Sete de Setembro", "st_m": 390, "aliases": ["curitiba", "batel", "agua-verde", "bigorrilho", "ecoville", "cabral"]},
    {"slug": "tatuape-ipiranga-sp", "name": "Tatuapé / Ipiranga", "cidade": "São Paulo", "uf": "SP", "macro": "Leste / Sudeste SP", "pm2": 10600, "alug": 56.0, "itbiRate": 0.03, "score": 83, "seg": 76, "flood": 0, "luos": "ZEU", "lat": -23.5404, "lon": -46.5764, "st": "Metrô Tatuapé / Sacomã", "st_m": 560, "aliases": ["tatuape", "analia-franco", "ipiranga", "mooca", "vila-prudente"]},
    {"slug": "brasilia-df", "name": "Brasília (Plano Piloto)", "cidade": "Brasília", "uf": "DF", "macro": "Centro-Oeste", "pm2": 10350, "alug": 52.0, "itbiRate": 0.03, "score": 85, "seg": 81, "flood": 0, "luos": "ZQU", "lat": -15.7939, "lon": -47.8828, "st": "Estação Central / Asa Sul", "st_m": 720, "aliases": ["brasilia", "asa-sul", "asa-norte", "sudoeste", "noroeste", "aguas-claras"]},
    {"slug": "belo-horizonte-mg", "name": "Belo Horizonte (Savassi / Lourdes)", "cidade": "Belo Horizonte", "uf": "MG", "macro": "Centro-Sul BH", "pm2": 9850, "alug": 50.5, "itbiRate": 0.03, "score": 86, "seg": 78, "flood": 0, "luos": "ZEU", "lat": -19.9386, "lon": -43.9345, "st": "Praça da Savassi / Av. Contorno", "st_m": 460, "aliases": ["belo-horizonte", "savassi", "lourdes", "funcionarios", "buritis", "sion"]},
    {"slug": "sao-caetano-do-sul-sp", "name": "São Caetano do Sul", "cidade": "São Caetano do Sul", "uf": "SP", "macro": "ABC Paulista", "pm2": 9650, "alug": 49.5, "itbiRate": 0.02, "score": 88, "seg": 87, "flood": 0, "luos": "ZQU", "lat": -23.6129, "lon": -46.5707, "st": "Estação CPTM São Caetano", "st_m": 690, "aliases": ["sao-caetano", "sao-caetano-do-sul", "santa-paula", "ceramica", "barcelona"]},
    {"slug": "santos-sp", "name": "Santos (Gonzaga)", "cidade": "Santos", "uf": "SP", "macro": "Baixada Santista", "pm2": 9450, "alug": 49.0, "itbiRate": 0.02, "score": 85, "seg": 80, "flood": 0, "luos": "ZQU", "lat": -23.9679, "lon": -46.3322, "st": "Orla do Gonzaga / VLT Ana Costa", "st_m": 430, "aliases": ["santos", "gonzaga", "boqueirao", "aparecida", "ponta-da-praia"]},
    {"slug": "fortaleza-ce", "name": "Fortaleza (Meireles / Aldeota)", "cidade": "Fortaleza", "uf": "CE", "macro": "Nordeste", "pm2": 8950, "alug": 46.0, "itbiRate": 0.03, "score": 81, "seg": 70, "flood": 0, "luos": "ZEU", "lat": -3.7327, "lon": -38.4970, "st": "Av. Beira Mar / VLT Papicu", "st_m": 580, "aliases": ["fortaleza", "meireles", "aldeota", "coco", "mucuripe"]},
    {"slug": "campinas-sp", "name": "Campinas (Cambuí / Taquaral)", "cidade": "Campinas", "uf": "SP", "macro": "Interior SP", "pm2": 8850, "alug": 46.5, "itbiRate": 0.027, "score": 84, "seg": 79, "flood": 0, "luos": "ZQU", "lat": -22.8939, "lon": -47.0545, "st": "Centro de Convivência / Lagoa Taquaral", "st_m": 640, "aliases": ["campinas", "cambui", "taquaral", "nova-campinas"]},
    {"slug": "recife-pe", "name": "Recife (Boa Viagem / Casa Forte)", "cidade": "Recife", "uf": "PE", "macro": "Nordeste", "pm2": 8750, "alug": 54.0, "itbiRate": 0.03, "score": 80, "seg": 69, "flood": 1, "luos": "ZEU", "lat": -8.1201, "lon": -34.9016, "st": "Metrô Shopping / Orla Boa Viagem", "st_m": 610, "aliases": ["recife", "boa-viagem", "casa-forte", "espinheiro", "gracas"]},
    {"slug": "goiania-go", "name": "Goiânia (Bueno / Marista)", "cidade": "Goiânia", "uf": "GO", "macro": "Centro-Oeste", "pm2": 8550, "alug": 44.5, "itbiRate": 0.02, "score": 83, "seg": 78, "flood": 0, "luos": "ZEU", "lat": -16.7069, "lon": -49.2667, "st": "Parque Vaca Brava / BRT T-63", "st_m": 520, "aliases": ["goiania", "setor-bueno", "bueno", "marista", "setor-marista", "jardim-goias"]},
    {"slug": "osasco-sp", "name": "Osasco (Vila Yara)", "cidade": "Osasco", "uf": "SP", "macro": "Oeste Metropolitano SP", "pm2": 8450, "alug": 45.0, "itbiRate": 0.02, "score": 79, "seg": 74, "flood": 0, "luos": "ZEU", "lat": -23.5419, "lon": -46.7662, "st": "CPTM Presidente Altino / Osasco", "st_m": 780, "aliases": ["osasco", "vila-yara", "campesina"]},
    {"slug": "sao-jose-dos-campos-sp", "name": "São José dos Campos", "cidade": "São José dos Campos", "uf": "SP", "macro": "Vale do Paraíba", "pm2": 8350, "alug": 44.0, "itbiRate": 0.02, "score": 84, "seg": 82, "flood": 0, "luos": "ZQU", "lat": -23.2048, "lon": -45.9009, "st": "Jardim Aquarius / Linha Verde", "st_m": 670, "aliases": ["sao-jose-dos-campos", "sjc", "aquarius", "vila-ema", "urbanova"]},
    {"slug": "porto-alegre-rs", "name": "Porto Alegre (Moinhos)", "cidade": "Porto Alegre", "uf": "RS", "macro": "Região Sul", "pm2": 8250, "alug": 43.0, "itbiRate": 0.03, "score": 83, "seg": 74, "flood": 1, "luos": "ZQU", "lat": -30.0268, "lon": -51.2044, "st": "Parcão / Av. Padre Chagas", "st_m": 480, "aliases": ["porto-alegre", "moinhos", "moinhos-de-vento", "petropolis", "auxiliadora"]},
    {"slug": "santo-andre-sp", "name": "Santo André (Base Auditada 53 bairros)", "cidade": "Santo André", "uf": "SP", "macro": "ABC Paulista", "pm2": 8032, "alug": 44.7, "itbiRate": 0.02, "score": 82, "seg": 78, "flood": 0, "luos": "ZEU", "lat": -23.6639, "lon": -46.5383, "st": "Estação CPTM Prefeito Celso Daniel", "st_m": 640, "aliases": ["santo-andre", "campestre", "vila-bastos", "vila-assuncao", "vila-gilda"]},
    {"slug": "salvador-ba", "name": "Salvador (Barra / Pituba)", "cidade": "Salvador", "uf": "BA", "macro": "Nordeste", "pm2": 7650, "alug": 45.5, "itbiRate": 0.03, "score": 79, "seg": 67, "flood": 0, "luos": "ZEU", "lat": -13.0056, "lon": -38.5267, "st": "Orla da Barra / Metrô Rodoviária", "st_m": 690, "aliases": ["salvador", "pituba", "caminho-das-arvores", "horto-florestal"]},
    {"slug": "sao-bernardo-do-campo-sp", "name": "São Bernardo do Campo", "cidade": "São Bernardo do Campo", "uf": "SP", "macro": "ABC Paulista", "pm2": 7540, "alug": 40.6, "itbiRate": 0.02, "score": 80, "seg": 77, "flood": 0, "luos": "ZQU", "lat": -23.6944, "lon": -46.5654, "st": "Paço Municipal / Corredor ABD", "st_m": 710, "aliases": ["sao-bernardo", "sao-bernardo-do-campo", "rudge-ramos", "nova-petropolis", "baeta-neves"]},
    {"slug": "guarulhos-sp", "name": "Guarulhos (Vila Augusta)", "cidade": "Guarulhos", "uf": "SP", "macro": "Leste Metropolitano SP", "pm2": 7250, "alug": 39.0, "itbiRate": 0.02, "score": 77, "seg": 73, "flood": 0, "luos": "ZEU", "lat": -23.4687, "lon": -46.5333, "st": "Bosque Maia / Internacional Shopping", "st_m": 740, "aliases": ["guarulhos", "vila-augusta", "maia", "gopouva"]},
    {"slug": "ribeirao-preto-sp", "name": "Ribeirão Preto (Fiúsa)", "cidade": "Ribeirão Preto", "uf": "SP", "macro": "Interior SP", "pm2": 7200, "alug": 38.5, "itbiRate": 0.02, "score": 82, "seg": 80, "flood": 0, "luos": "ZQU", "lat": -21.2145, "lon": -47.8105, "st": "Av. Prof. João Fiúsa / Parque Raya", "st_m": 620, "aliases": ["ribeirao-preto", "fiusa", "jardim-botanico", "nova-alianca"]},
    {"slug": "diadema-sp", "name": "Diadema", "cidade": "Diadema", "uf": "SP", "macro": "ABC Paulista", "pm2": 6250, "alug": 34.0, "itbiRate": 0.02, "score": 73, "seg": 69, "flood": 0, "luos": "ZEU", "lat": -23.6861, "lon": -46.6228, "st": "Terminal Diadema ABD", "st_m": 720, "aliases": ["diadema"]},
    {"slug": "maua-sp", "name": "Mauá", "cidade": "Mauá", "uf": "SP", "macro": "ABC Paulista", "pm2": 5650, "alug": 30.5, "itbiRate": 0.02, "score": 71, "seg": 68, "flood": 1, "luos": "ZQU", "lat": -23.6678, "lon": -46.4614, "st": "Estação CPTM Mauá", "st_m": 810, "aliases": ["maua"]},
]

import json
from pathlib import Path

POLE_BY_SLUG = {p["slug"]: p for p in REGIONAL_POLES}

_NB_PATH = Path(__file__).resolve().parent / "neighborhoods_data.json"
GRANULAR_NEIGHBORHOODS: list[dict[str, Any]] = []
if _NB_PATH.exists():
    raw_nbs = json.loads(_NB_PATH.read_text(encoding="utf-8"))
    for nb in raw_nbs:
        parent = POLE_BY_SLUG.get(nb.get("poleSlug", ""), {})
        nb["itbiRate"] = parent.get("itbiRate", 0.025)
        GRANULAR_NEIGHBORHOODS.append(nb)

ALL_BENCHMARKS_BY_SLUG: dict[str, dict[str, Any]] = {
    **POLE_BY_SLUG,
    **{n["slug"]: n for n in GRANULAR_NEIGHBORHOODS},
}

_CEP5_INDEX: dict[str, dict[str, Any]] = {}
_CEP3_INDEX: dict[str, dict[str, Any]] = {}
for _nb in GRANULAR_NEIGHBORHOODS:
    for _pref in _nb.get("cepPrefixes", []):
        _CEP5_INDEX.setdefault(_pref, _nb)
        _CEP3_INDEX.setdefault(_pref[:3], _nb)


def normalize_text(text: str) -> str:
    s = unicodedata.normalize("NFD", str(text or "").lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def resolve_cep_offline(raw_cep: str) -> dict[str, Any] | None:
    digits = re.sub(r"\D", "", str(raw_cep or ""))
    if len(digits) != 8:
        return None
    formatted = f"{digits[:5]}-{digits[5:]}"
    exact = _CEP5_INDEX.get(digits[:5])
    if exact:
        return {"cep": formatted, "neighborhood": exact, "precision": "bairro_exato", "source": "cep_local"}
    approx = _CEP3_INDEX.get(digits[:3])
    if approx:
        return {"cep": formatted, "neighborhood": approx, "precision": "microregiao", "source": "cep_local"}
    return None


def detect_pole(text: str) -> dict[str, Any]:
    raw = str(text or "")
    cep_m = re.search(r"\b(\d{5})-?(\d{3})\b", raw)
    if cep_m:
        cep_hit = resolve_cep_offline(cep_m.group(1) + cep_m.group(2))
        if cep_hit:
            return cep_hit["neighborhood"]

    norm = normalize_text(raw)
    padded = f" {norm} "
    candidates: list[tuple[float, int, dict[str, Any]]] = []

    # 1) Granular neighborhoods (priority 3.0–3.5)
    generic_names = {"centro", "jardim", "barra", "lagoa", "saude", "serra"}
    for nb in GRANULAR_NEIGHBORHOODS:
        n_city = normalize_text(nb["cidade"])
        city_hit = len(n_city) >= 3 and f" {n_city} " in padded
        for part in nb["name"].split("/"):
            clean_part = re.sub(r"\(.*?\)", "", part).strip()
            np = normalize_text(clean_part)
            if len(np) >= 4 and f" {np} " in padded:
                if np in generic_names and not city_hit:
                    continue
                candidates.append((3.5 if city_hit else 3.0, len(np), nb))

    # 2) Regional macro poles & aliases
    for pole in REGIONAL_POLES:
        norm_city = normalize_text(pole["cidade"])
        is_city_main = pole["slug"].startswith(norm_city.replace(" ", "-"))
        for alias in [pole["name"], *pole["aliases"]]:
            na = normalize_text(alias)
            if len(na) >= 3 and f" {na} " in padded:
                prio = (1.5 if is_city_main else 1.0) if na == norm_city else 2.0
                candidates.append((prio, len(na), pole))
        if len(norm_city) >= 3 and f" {norm_city} " in padded:
            candidates.append((1.5 if is_city_main else 1.0, len(norm_city), pole))

    if candidates:
        candidates.sort(key=lambda x: (x[0], x[1]), reverse=True)
        return candidates[0][2]
    return POLE_BY_SLUG["sao-paulo-sp"]


def resolve_itbi_rate(cidade: str = "", slug: str = "") -> float:
    norm = normalize_text(f"{cidade} {slug}")
    rate_20 = [
        "santo andre", "sao caetano", "sao bernardo", "diadema", "maua",
        "santos", "sao jose dos campos", "sjc", "ribeirao preto",
        "guarulhos", "osasco", "barueri", "alphaville",
        "florianopolis", "balneario camboriu", "goiania", "vitoria",
    ]
    rate_27 = ["curitiba", "campinas"]
    rate_30 = [
        "sao paulo", "rio de janeiro", "belo horizonte", "porto alegre",
        "brasilia", "salvador", "recife", "fortaleza",
    ]
    if any(k in norm for k in rate_20):
        return 0.02
    if any(k in norm for k in rate_27):
        return 0.027
    if any(k in norm for k in rate_30):
        return 0.03
    entry = ALL_BENCHMARKS_BY_SLUG.get(slug)
    if entry:
        return float(entry.get("itbiRate", 0.025))
    return 0.025
