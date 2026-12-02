"""Live Brazilian macroeconomic indicators via Banco Central do Brasil (API SGS) with 24h DB cache and fallback.
Series fetched:
  - 432:   Meta Selic (% a.a.)
  - 4389:  CDI anualizado (% a.a.)
  - 13522: IPCA acumulado 12 meses (% a.a.)
  - 192:   INCC-DI variacao mensal (%) -> compounded over last 12 observations
  - 226:   TR mensal (%)
"""

from __future__ import annotations
import datetime
from typing import Any
import httpx

BCB_SGS_URL = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.{series}/dados/ultimos/{n}?formato=json"

FALLBACK_MACRO: dict[str, Any] = {
    "selicAa": 14.25,
    "cdiAa": 14.15,
    "cdiLiquidoAa": 12.03,
    "ipca12m": 4.85,
    "incc12m": 6.45,
    "trAa": 1.15,
    "source": "bcb_fallback",
    "updatedAt": "referência BCB",
    "bankRates": [
        {"banco": "Caixa (SBPE TR)", "taxaAa": 10.49, "sistema": "SAC/Price", "obs": "Relacionamento / servidor"},
        {"banco": "Itaú", "taxaAa": 11.19, "sistema": "SAC/Price", "obs": "TR + taxa efetiva"},
        {"banco": "Bradesco", "taxaAa": 11.39, "sistema": "SAC/Price", "obs": "TR + taxa efetiva"},
        {"banco": "Santander", "taxaAa": 11.49, "sistema": "SAC/Price", "obs": "TR + taxa efetiva"},
    ],
}


async def _fetch_sgs(client: httpx.AsyncClient, series: int, n: int = 1) -> list[dict[str, Any]]:
    url = BCB_SGS_URL.format(series=series, n=n)
    resp = await client.get(url, headers={"Accept": "application/json"})
    resp.raise_for_status()
    data = resp.json()
    return data if isinstance(data, list) else []


def _parse_float(val: Any) -> float | None:
    try:
        return float(str(val).replace(",", "."))
    except (TypeError, ValueError):
        return None


def _compound_monthly_12m(rows: list[dict[str, Any]]) -> float | None:
    vals = [_parse_float(r.get("valor")) for r in rows]
    clean = [v for v in vals if v is not None]
    if len(clean) < 6:
        return None
    acc = 1.0
    for v in clean[-12:]:
        acc *= 1.0 + (v / 100.0)
    return round((acc - 1.0) * 100.0, 2)


async def fetch_live_macro(db: Any = None, force_refresh: bool = False) -> dict[str, Any]:
    """Fetch Selic, CDI, IPCA 12m, INCC 12m, and TR from Banco Central SGS API with 24h DB cache."""
    cache_key = "macro://bcb-sgs-v1"
    if db is not None and not force_refresh:
        cached = db.get_cached(cache_key, ttl=24 * 60 * 60)
        if cached:
            return {**cached, "cached": True}

    result = dict(FALLBACK_MACRO)
    live_hits = 0
    try:
        async with httpx.AsyncClient(timeout=4.5) as client:
            selic_rows = await _fetch_sgs(client, 432, 1)
            cdi_rows = await _fetch_sgs(client, 4389, 1)
            ipca_rows = await _fetch_sgs(client, 13522, 1)
            incc_rows = await _fetch_sgs(client, 192, 12)
            tr_rows = await _fetch_sgs(client, 226, 12)

        selic = _parse_float(selic_rows[-1].get("valor")) if selic_rows else None
        cdi = _parse_float(cdi_rows[-1].get("valor")) if cdi_rows else None
        ipca = _parse_float(ipca_rows[-1].get("valor")) if ipca_rows else None
        incc_12m = _compound_monthly_12m(incc_rows)
        tr_12m = _compound_monthly_12m(tr_rows)

        if selic is not None and 2.0 <= selic <= 30.0:
            result["selicAa"] = round(selic, 2)
            live_hits += 1
        if cdi is not None and 2.0 <= cdi <= 30.0:
            result["cdiAa"] = round(cdi, 2)
            result["cdiLiquidoAa"] = round(cdi * 0.85, 2)  # IR 15% renda fixa > 720 dias
            live_hits += 1
        elif selic is not None:
            result["cdiAa"] = round(max(2.0, selic - 0.10), 2)
            result["cdiLiquidoAa"] = round(result["cdiAa"] * 0.85, 2)
        if ipca is not None and -2.0 <= ipca <= 30.0:
            result["ipca12m"] = round(ipca, 2)
            live_hits += 1
        if incc_12m is not None and 0.0 <= incc_12m <= 30.0:
            result["incc12m"] = incc_12m
            live_hits += 1
        if tr_12m is not None and 0.0 <= tr_12m <= 10.0:
            result["trAa"] = tr_12m
            live_hits += 1

        if live_hits >= 2:
            result["source"] = "bcb_sgs_live"
            result["updatedAt"] = datetime.date.today().strftime("%d/%m/%Y")
    except Exception:
        pass

    if db is not None:
        try:
            db.set_cached(cache_key, result)
        except Exception:
            pass
    return {**result, "cached": False}
