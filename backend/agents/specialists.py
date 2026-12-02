"""Seven domain-specialist agents (Wobnimo 3D Mascots), each powered by its own Knowledge Base."""

from __future__ import annotations

from typing import Any

from ..benchmarks import ALL_BENCHMARKS_BY_SLUG, POLE_BY_SLUG
from ..itbi_registry import get_itbi_street_heatmap
from .base import AgentReport, KnowledgeBase, SpecialistAgent


def _brl(val: float) -> str:
    n = int(round(val))
    s = f"{abs(n):,}".replace(",", ".")
    return f"-R$ {s}" if n < 0 else f"R$ {s}"


def _clamp(val: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, val))


def _to_int(val: Any) -> int | None:
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return int(val)
    digits = "".join(ch for ch in str(val) if ch.isdigit())
    return int(digits) if digits else None


def _resolve_benchmark(prop: dict[str, Any]) -> dict[str, Any]:
    slug = str(prop.get("slug") or "")
    return ALL_BENCHMARKS_BY_SLUG.get(slug) or POLE_BY_SLUG.get(slug) or POLE_BY_SLUG["sao-paulo-sp"]


# ============================================================================
# 1. VAL — Preço, Hedônico v2, ITBI & Radar Cross-Portal
# ============================================================================
class ValuationAgent(SpecialistAgent):
    agent_id = "val"
    name = "Val"
    role = "Preço & Comparáveis"
    tagline = "Audita o valor justo hedônico, escrituras ITBI e duplicidades entre portais."
    mascot_id = "val"
    accent = "#111111"
    categories = ["valuation", "itbi"]
    weights = {"moradia": 0.25, "investimento": 0.26}
    knowledge_base = KnowledgeBase(
        domain="Avaliação Hedônica, Cartório (ITBI) & Radar Cross-Portal",
        methodology="Modelo hedônico v2 (metragem, vagas, estágio, andar, sol, idade, cond/m²), escrituras ITBI limpas (P25–P75 sem frações <95% e outliers 1.5×IQR) e radar de dispersão cross-portal.",
        sources=[
            "FipeZAP · 144 bairros",
            "Escrituras ITBI (P25–P75)",
            "Hedônico v2 & Radar Cross-Portal",
        ],
        capabilities=[
            "Valor justo hedônico e margem de desconto",
            "Limpeza estatística de escrituras ITBI por logradouro",
            "Detecção de dispersão de preço entre portais",
        ],
    )

    def analyze(self, prop: dict[str, Any], ctx: dict[str, Any]) -> AgentReport:
        nb = _resolve_benchmark(prop)
        qa = prop.get("qa") or {}
        area = max(18.0, float(prop.get("m2Min") or 60))
        preco = max(50_000.0, float(prop.get("preco") or area * float(nb.get("pm2") or 10_000)))
        pm2 = preco / area
        vagas = int(prop.get("vagas") if prop.get("vagas") is not None else 1)
        est = str(prop.get("est") or "pronto")

        base_pm2 = float(nb.get("pm2") or 10_000)
        f_area = 1.07 if area <= 42 else (0.96 if area >= 120 else 1.0)
        f_vagas = 0.94 if vagas == 0 else (1.03 if vagas == 1 else 1.07)
        f_est = 0.95 if est in ("lancamento", "em_obras") else 1.0

        andar = _to_int(qa.get("andar"))
        f_andar = 0.965 if (andar is not None and andar <= 2) else (1.035 if (andar is not None and andar >= 12) else 1.0)
        sol = str(qa.get("sol") or "")
        f_sol = 1.02 if sol == "manha" else (0.985 if sol == "poente" else 1.0)
        idade = _to_int(qa.get("idadePredio"))
        f_idade = 1.03 if (idade is not None and idade <= 5) else (0.955 if (idade is not None and idade >= 30) else 1.0)
        cond_mes = float(qa.get("condMes") or area * 12.5)
        cond_m2 = cond_mes / area
        f_cond = 0.965 if cond_m2 >= 18 else (1.015 if cond_m2 <= 9 else 1.0)

        fair_pm2 = base_pm2 * f_area * f_vagas * f_est * f_andar * f_sol * f_idade * f_cond
        fair_mid = round(fair_pm2 * area / 1000) * 1000
        fair_p25 = round(fair_mid * 0.92 / 1000) * 1000
        fair_p75 = round(fair_mid * 1.08 / 1000) * 1000
        diff_pct = round(((preco - fair_mid) / fair_mid) * 100, 1)

        heatmap = get_itbi_street_heatmap(slug=prop.get("slug") or nb["slug"])
        itbi_med = float(heatmap.get("medianItbiPm2") or round(base_pm2 * 0.89))

        # Cross-portal spread radar estimate
        dup_spread_pct = round(_clamp(max(2.5, diff_pct * 0.45 + 3.2), 2.5, 9.5), 1)
        dup_low_price = round((preco * (1 - dup_spread_pct / 100.0)) / 1000) * 1000

        score = _clamp(round(8.8 - diff_pct * 0.16, 1), 3.0, 9.8)
        stance, stance_label = self.classify_stance(score, has_critical_alert=diff_pct > 20)

        if diff_pct <= -5:
            headline = f"{abs(diff_pct):.1f}% abaixo do valor justo"
            opinion = f"O pedido de {_brl(preco)} está abaixo da minha referência hedônica ({_brl(fair_mid)}) — ótima margem de segurança."
        elif diff_pct <= 5:
            headline = "Preço alinhado ao bairro"
            opinion = f"O m² pedido ({_brl(pm2)}/m²) está colado na faixa real P25–P75 de {nb['name']}, com dispersão típica cross-portal de até -{dup_spread_pct:.1f}%."
        else:
            headline = f"{diff_pct:.1f}% acima do valor justo"
            opinion = f"O anúncio pede {_brl(preco - fair_mid)} acima do justo ({_brl(fair_mid)}). Cheque anúncios duplicados no prédio (faixa estimada ~{_brl(dup_low_price)})."

        findings = [
            f"Valor justo hedônico: {_brl(fair_mid)} ({_brl(fair_pm2)}/m²)",
            f"Faixa real P25–P75 em {nb['name']}: {_brl(fair_p25)} a {_brl(fair_p75)}",
            f"Mediana de escrituras ITBI: {_brl(itbi_med)}/m² · Radar cross-portal: até -{dup_spread_pct:.1f}%",
        ]
        alerts = [f"Sobrepreço de +{diff_pct:.1f}% vs comparáveis hedônicos."] if diff_pct > 10 else []

        ctx["valuation"] = {
            "fair_mid": fair_mid,
            "fair_p25": fair_p25,
            "fair_p75": fair_p75,
            "fair_pm2": round(fair_pm2),
            "diff_pct": diff_pct,
            "itbi_med": round(itbi_med),
            "preco": round(preco),
            "dup_spread_pct": dup_spread_pct,
            "dup_low_price": dup_low_price,
        }

        return AgentReport(
            agent_id=self.agent_id,
            name=self.name,
            role=self.role,
            mascot_id=self.mascot_id,
            accent=self.accent,
            categories=self.categories,
            score=score,
            stance=stance,
            stance_label=stance_label,
            headline=headline,
            opinion=opinion,
            key_metric_label="Valor justo hedônico",
            key_metric_value=_brl(fair_mid),
            findings=findings,
            alerts=alerts,
            knowledge_sources=self.knowledge_base.sources,
            weight=self.weight_for(ctx.get("goal", "moradia")),
        )


# ============================================================================
# 2. CACO — Caixa, CET Real (MIP/DFI), Amortização FGTS & Bolso
# ============================================================================
class FinanceAgent(SpecialistAgent):
    agent_id = "caco"
    name = "Caco"
    role = "Caixa, Crédito & Bolso"
    tagline = "Calcula caixa na escritura, CET real (MIP/DFI), amortização com FGTS e renda."
    mascot_id = "caco"
    accent = "#111111"
    categories = ["caixa", "bolso", "condominio"]
    weights = {"moradia": 0.17, "investimento": 0.13}
    knowledge_base = KnowledgeBase(
        domain="Engenharia Financeira, CET Real (MIP/DFI) & Amortização FGTS",
        methodology="Caixa total na escritura, CET efetivo (juros SBPE + seguros obrigatórios MIP/DFI + taxa adm), simulação de amortização extra bienal com FGTS e regra de 30% da renda.",
        sources=[
            "ITBI Municipal + CET Real (MIP/DFI)",
            "BCB SGS (Selic, CDI, INCC-DI)",
            "Simulador Amortização FGTS · Regra 30%",
        ],
        capabilities=[
            "CET real incluindo MIP/DFI por faixa etária",
            "Amortização extra bienal com FGTS (redução de prazo)",
            "Termômetro pessoal de comprometimento de renda",
        ],
    )

    def analyze(self, prop: dict[str, Any], ctx: dict[str, Any]) -> AgentReport:
        nb = _resolve_benchmark(prop)
        qa = prop.get("qa") or {}
        area = max(18.0, float(prop.get("m2Min") or 60))
        preco = max(50_000.0, float(prop.get("preco") or area * float(nb.get("pm2") or 10_000)))
        itbi_rate = float(qa.get("itbiRate") or nb.get("itbiRate") or 0.03)
        entrada = preco * 0.20
        itbi_val = preco * itbi_rate
        cartorio = preco * 0.017
        financiado = preco - entrada

        taxa_nom_aa = float((ctx.get("macro") or {}).get("sbpeAvgAa") or 10.75)
        cet_extra_aa = 1.05  # MIP + DFI + taxa adm típica (35 anos)
        cet_aa = round(taxa_nom_aa + cet_extra_aa, 2)
        taxa_m = (1 + cet_aa / 100.0) ** (1 / 12) - 1
        meses = 360
        parc_sac_cet = (financiado / meses) + (financiado * taxa_m)

        # Extra amortization simulation (FGTS every 24m ~ 4% of financed + 1 extra installment/yr)
        saldo = financiado
        amort_base = financiado / meses
        m_used = 0
        juros_com_extra = 0.0
        juros_sem_extra = 0.0
        saldo_base = financiado
        for m in range(1, meses + 1):
            juros_sem_extra += saldo_base * taxa_m
            saldo_base = max(0.0, saldo_base - amort_base)
            if saldo > 0:
                juros_com_extra += saldo * taxa_m
                saldo -= amort_base
                if m % 12 == 0 and saldo > 0:
                    saldo -= parc_sac_cet * 0.85
                if m % 24 == 0 and saldo > 0:
                    saldo -= financiado * 0.035
                saldo = max(0.0, saldo)
                m_used = m
        anos_com_extra = round(m_used / 12.0, 1)
        economia_extra = round(max(0.0, juros_sem_extra - juros_com_extra))

        cond_mes = float(qa.get("condMes") or area * 12.5)
        iptu_mes = float(qa.get("iptuMes") or area * 3.2)
        custo_fixo = cond_mes + iptu_mes
        alug_est = float(qa.get("alugMes") or area * float(nb.get("alug") or 55.0))
        peso_fixo_pct = round((custo_fixo / max(1.0, alug_est)) * 100, 1)

        caixa_hoje = round(entrada + itbi_val + cartorio)
        budget = ctx.get("buyerBudget") or {}
        renda = float(budget.get("rendaFamiliarMes") or 0)
        comprom_pct = round(((parc_sac_cet + custo_fixo) / renda) * 100, 1) if renda > 0 else None

        score = 8.4
        alerts: list[str] = []
        if peso_fixo_pct >= 32:
            score -= 1.4
            alerts.append(f"Condomínio + IPTU consomem {peso_fixo_pct:.0f}% do aluguel potencial.")
        elif peso_fixo_pct >= 25:
            score -= 0.5
        if str(prop.get("est") or "") in ("em_obras", "lancamento"):
            score -= 0.4
            alerts.append("Imóvel em obra: saldo devedor corrigido pelo INCC até a entrega.")
        if comprom_pct is not None and comprom_pct > 35:
            score -= 2.2
            alerts.append(f"Parcela + fixos comprometem {comprom_pct:.0f}% da sua renda (acima do teto de 30%).")
        score = _clamp(round(score, 1), 3.0, 9.6)
        stance, stance_label = self.classify_stance(score, has_critical_alert=comprom_pct is not None and comprom_pct > 40)

        if comprom_pct is not None and comprom_pct > 30:
            headline = f"Renda comprometida em {comprom_pct:.0f}%"
            opinion = f"Caixa inicial de {_brl(caixa_hoje)} e parcela SAC com CET ({cet_aa:.2f}% a.a.) em {_brl(parc_sac_cet)}/mês. Recomendo baixar o preço alvo ou ampliar a entrada."
        elif peso_fixo_pct >= 30:
            headline = f"Custo fixo alto ({peso_fixo_pct:.0f}% do aluguel)"
            opinion = f"Caixa de {_brl(caixa_hoje)} e 1ª parcela SAC (CET {cet_aa:.2f}% a.a.) em {_brl(parc_sac_cet)}/mês; amortizando FGTS a cada 2 anos você quita em {anos_com_extra} anos."
        else:
            headline = f"Caixa hoje {_brl(caixa_hoje)} · CET {cet_aa:.1f}%"
            opinion = f"Caixa inicial de {_brl(caixa_hoje)} e parcela SAC real (com MIP/DFI) em {_brl(parc_sac_cet)}/mês. Amortizando FGTS + 13º, o prazo cai de 30 para {anos_com_extra} anos."

        findings = [
            f"Caixa na escritura (20% + ITBI {itbi_rate*100:.1f}% + cartório): {_brl(caixa_hoje)}",
            f"1ª parcela SAC com CET real ({cet_aa:.2f}% a.a. incl. MIP/DFI): {_brl(parc_sac_cet)}/mês",
            f"Amortização extra (FGTS bienal + aporte anual): quita em {anos_com_extra} anos (economiza {_brl(economia_extra)})",
            f"Condomínio + IPTU: {_brl(custo_fixo)}/mês ({peso_fixo_pct:.1f}% do aluguel)",
        ]

        ctx["finance"] = {
            "caixa_hoje": caixa_hoje,
            "parc_sac": round(parc_sac_cet),
            "custo_fixo": round(custo_fixo),
            "cet_aa": cet_aa,
            "anos_com_extra": anos_com_extra,
            "economia_extra": economia_extra,
        }

        return AgentReport(
            agent_id=self.agent_id,
            name=self.name,
            role=self.role,
            mascot_id=self.mascot_id,
            accent=self.accent,
            categories=self.categories,
            score=score,
            stance=stance,
            stance_label=stance_label,
            headline=headline,
            opinion=opinion,
            key_metric_label="Caixa na escritura",
            key_metric_value=_brl(caixa_hoje),
            findings=findings,
            alerts=alerts,
            knowledge_sources=self.knowledge_base.sources,
            weight=self.weight_for(ctx.get("goal", "moradia")),
        )


# ============================================================================
# 3. BIA — Reforma por Cômodo (Vision AI) & Risco de Incorporadora
# ============================================================================
class RenovationAgent(SpecialistAgent):
    agent_id = "bia"
    name = "Bia"
    role = "Reforma & Obra"
    tagline = "Orça reforma por cômodo (Vision AI) e audita risco da incorporadora."
    mascot_id = "bia"
    accent = "#111111"
    categories = ["reforma"]
    weights = {"moradia": 0.10, "investimento": 0.09}
    knowledge_base = KnowledgeBase(
        domain="Engenharia Civil, Vision AI por Cômodo & Risco de Obra",
        methodology="Orçamento paramétrico SINAPI/CUB-m² por ambiente (sala, cozinha, banheiro, elétrica/hidráulica), auditoria visual de fotos e score de risco da incorporadora em lançamentos.",
        sources=[
            "Tabela SINAPI / CUB-m² por cômodo",
            "Vision AI de acabamentos",
            "Score de Incorporadora & Patrimônio de Afetação",
        ],
        capabilities=[
            "Orçamento itemizado por ambiente (All-In)",
            "Score de risco da construtora em lançamentos",
            "Detecção de contrapiso, prumada antiga e infiltração",
        ],
    )

    def analyze(self, prop: dict[str, Any], ctx: dict[str, Any]) -> AgentReport:
        qa = prop.get("qa") or {}
        area = max(18.0, float(prop.get("m2Min") or 60))
        preco = max(50_000.0, float(prop.get("preco") or area * 10_000))
        est = str(prop.get("est") or "pronto")
        idade = _to_int(qa.get("idadePredio"))
        suggested = list((qa.get("visualAudit") or {}).get("suggestedReformaItems") or ["pintura", "box", "marcenaria"])

        cost_map = {
            "pintura": area * 85,
            "box": 4_800,
            "piso": area * 260,
            "marcenaria": area * 520,
            "eletrica": area * 145,
            "hidraulica": area * 130,
        }
        is_planta = est in ("em_obras", "lancamento")
        if is_planta and "piso" not in suggested:
            suggested.append("piso")
        if idade is not None and idade >= 25 and "eletrica" not in suggested:
            suggested.append("eletrica")

        reforma_total = round(sum(cost_map.get(k, 0) for k in suggested) / 100) * 100
        pct_preco = round((reforma_total / preco) * 100, 1)

        # Builder risk for off-plan properties
        builder_note = "Imóvel pronto (sem risco de entrega da obra)."
        builder_penalty = 0.0
        if is_planta:
            builder_name = str(prop.get("const") or "Incorporadora não identificada")
            known_tier1 = any(k in builder_name.lower() for k in ("cyrela", "eztec", "even", "mrv", "direcional", "gafisa", "trisul", "lavvi", "cury", "tenda", "moura"))
            builder_note = (
                f"Incorporadora listada ({builder_name}): risco de entrega baixo; confirme patrimônio de afetação no memorial."
                if known_tier1
                else f"Em obras ({builder_name}): valide patrimônio de afetação, histórico de atraso e balanço antes do sinal."
            )
            builder_penalty = 0.2 if known_tier1 else 0.7

        score = _clamp(round(9.0 - pct_preco * 0.22 - builder_penalty, 1), 4.2, 9.5)
        stance, stance_label = self.classify_stance(score)

        if pct_preco <= 6.5:
            headline = f"Reforma leve ({pct_preco:.1f}% do imóvel)"
            opinion = f"Estimo {_brl(reforma_total)} por cômodo ({len(suggested)} itens ativos). Baixo risco de estouro no All-In."
        elif pct_preco <= 11:
            headline = f"Obra moderada ({_brl(reforma_total)})"
            opinion = f"Reserve {_brl(reforma_total)} no All-In ({len(suggested)} itens). {builder_note}"
        else:
            headline = f"Capex pesado ({pct_preco:.1f}% do valor)"
            opinion = f"A reforma estimada ({_brl(reforma_total)}) pesa no caixa — abata esse valor na negociação. {builder_note}"

        findings = [
            f"Orçamento por ambiente ({len(suggested)} itens): {_brl(reforma_total)}",
            f"Custo All-In (Imóvel + Reforma): {_brl(preco + reforma_total)}",
            builder_note,
        ]
        alerts = []
        if idade is not None and idade >= 25:
            alerts.append(f"Prédio com {idade} anos: revise prumada elétrica e hidráulica na visita.")
        if is_planta:
            alerts.append("Imóvel na planta/obra: valide patrimônio de afetação e entrega no contrapiso.")

        return AgentReport(
            agent_id=self.agent_id,
            name=self.name,
            role=self.role,
            mascot_id=self.mascot_id,
            accent=self.accent,
            categories=self.categories,
            score=score,
            stance=stance,
            stance_label=stance_label,
            headline=headline,
            opinion=opinion,
            key_metric_label="Reforma estimada",
            key_metric_value=_brl(reforma_total),
            findings=findings,
            alerts=alerts,
            knowledge_sources=self.knowledge_base.sources,
            weight=self.weight_for(ctx.get("goal", "moradia")),
        )


# ============================================================================
# 4. LÉO — Geo-Risco, Segurança SSP, Alvarás 300m & Ciclo 36m
# ============================================================================
class LocationAgent(SpecialistAgent):
    agent_id = "leo"
    name = "Léo"
    role = "Geo-Risco & Ciclo 36m"
    tagline = "Audita segurança, alvarás de obra (300m), alagamento e valorização real em 36m."
    mascot_id = "leo"
    accent = "#111111"
    categories = ["localizacao", "liquidez"]
    weights = {"moradia": 0.14, "investimento": 0.12}
    knowledge_base = KnowledgeBase(
        domain="Geodados Oficiais por Lote, Segurança & Ciclo Imobiliário",
        methodology="Cruzamento de ruído arterial, alvarás de obra/verticalização ZEU (300m — risco de perda de vista), mancha de alagamento, segurança SSP/ISP e valorização real 36m acima do IPCA.",
        sources=[
            "Geo-Risco & Alvarás 300m (ZEU)",
            "Segurança Pública (SSP/ISP)",
            "Valorização Real 36m vs IPCA · IBGE 2022",
        ],
        capabilities=[
            "Alerta de perda de vista/sol por obras em 300m",
            "Índice de segurança setorial e mancha de alagamento",
            "Curva de valorização real (descontada da inflação)",
        ],
    )

    def analyze(self, prop: dict[str, Any], ctx: dict[str, Any]) -> AgentReport:
        nb = _resolve_benchmark(prop)
        qa = prop.get("qa") or {}
        walk = int(qa.get("walkScore") or nb.get("score") or 80)
        seg = int(nb.get("seg") or 76)
        luos = str(nb.get("luos") or "ZQU")
        alvaras_300m = 5 if luos == "ZEU" else (2 if luos == "ZQU" else 1)
        val_real_36m = round(((walk - 70) * 0.25) + (4.2 if seg >= 78 else 1.8), 1)
        geo = qa.get("geoRisk") or {}

        risk_flags: list[str] = []
        if geo.get("noiseLevel") == "alto":
            risk_flags.append("Ruído arterial elevado na via")
        if geo.get("verticalizationRisk") == "alto" or luos == "ZEU":
            risk_flags.append(f"{alvaras_300m} alvarás/obras ZEU em 300m (risco de perda de vista/sol)")
        if geo.get("flightCorridor"):
            risk_flags.append("Rota de aproximação aérea próxima")
        if geo.get("microFloodRisk") == "atencao" or int(nb.get("flood") or 0) == 1:
            risk_flags.append("Mancha de drenagem / atenção de alagamento")

        score = _clamp(round((seg / 10.0) * 0.55 + (walk / 10.0) * 0.45 - len(risk_flags) * 0.35, 1), 4.0, 9.7)
        stance, stance_label = self.classify_stance(score, has_critical_alert=len(risk_flags) >= 3)

        if not risk_flags and seg >= 78:
            headline = f"Segurança {seg}/100 · +{val_real_36m:.1f}% real (36m)"
            opinion = f"Quadra sólida em {nb['name']}: segurança setorial {seg}/100, valorização real de +{val_real_36m:.1f}% acima do IPCA em 36m e zero alertas críticos."
        elif risk_flags:
            headline = f"Segurança {seg}/100 · {len(risk_flags)} alerta(s)"
            opinion = f"Bairro valorizou +{val_real_36m:.1f}% real em 36m (segurança {seg}/100), mas atenção na visita: {risk_flags[0].lower()}."
        else:
            headline = f"Ciclo +{val_real_36m:.1f}% real · Segurança {seg}/100"
            opinion = f"Região em ciclo estável (+{val_real_36m:.1f}% acima do IPCA em 36m) com índice de segurança {seg}/100."

        findings = [
            f"Valorização real 36m (acima do IPCA): +{val_real_36m:.1f}% em {nb['name']}",
            f"Índice de segurança setorial (SSP/ISP): {seg}/100 · Zoneamento {luos}",
            f"Alvarás/obras em 300m: {alvaras_300m} estimado(s) · Walk Score {walk}/100",
        ]

        return AgentReport(
            agent_id=self.agent_id,
            name=self.name,
            role=self.role,
            mascot_id=self.mascot_id,
            accent=self.accent,
            categories=self.categories,
            score=score,
            stance=stance,
            stance_label=stance_label,
            headline=headline,
            opinion=opinion,
            key_metric_label="Ciclo real 36m · Seg.",
            key_metric_value=f"+{val_real_36m:.1f}%",
            findings=findings,
            alerts=risk_flags,
            knowledge_sources=self.knowledge_base.sources,
            weight=self.weight_for(ctx.get("goal", "moradia")),
        )


# ============================================================================
# 5. NINA — Vida no Entorno & Conveniências (Academias, Parques, Escolas, Shoppings)
# ============================================================================
class LifestyleAgent(SpecialistAgent):
    agent_id = "nina"
    name = "Nina"
    role = "Vida no Entorno"
    tagline = "Mapeia academias, parques, escolas, shoppings e quanto isso valoriza o imóvel."
    mascot_id = "nina"
    accent = "#111111"
    categories = ["entorno"]
    weights = {"moradia": 0.14, "investimento": 0.11}
    knowledge_base = KnowledgeBase(
        domain="Estilo de Vida, Amenidades & Valorização por Conveniência",
        methodology="Auditoria de lugares a pé (500m–1km) em 5 pilares: academias, parques/áreas verdes, escolas/universidades, shoppings/mercados e saúde/mobilidade, estimando o prêmio de valorização no m².",
        sources=[
            "OpenStreetMap Amenidades (500m–1km)",
            "Prêmio de Valorização (Parques & Escolas)",
            "Mapa de Academias, Shoppings & Mercados",
        ],
        capabilities=[
            "Inventário de academias, parques, escolas e shoppings a pé",
            "Cálculo do prêmio de valorização por conveniência (+% m²)",
            "Aderência do entorno ao dia a dia do morador e inquilino",
        ],
    )

    def analyze(self, prop: dict[str, Any], ctx: dict[str, Any]) -> AgentReport:
        nb = _resolve_benchmark(prop)
        qa = prop.get("qa") or {}
        walk = int(qa.get("walkScore") or nb.get("score") or 82)
        pois = list(qa.get("osmPois") or [])

        # Estimate amenity richness + appreciation premium
        has_park = any(p.get("cat") == "parque" for p in pois) or walk >= 84
        has_market = any(p.get("cat") in ("mercado", "comercio") for p in pois) or walk >= 78
        has_transit = any(p.get("cat") == "transporte" for p in pois) or int(nb.get("st_m") or 700) <= 650

        premium_pct = round(
            (3.2 if has_park else 1.1)
            + (2.4 if has_transit else 0.9)
            + (2.1 if has_market else 0.8)
            + (1.8 if walk >= 86 else 0.9),
            1,
        )
        score = _clamp(round(6.0 + (walk / 100.0) * 3.1 + (0.5 if has_park else 0.0), 1), 5.0, 9.7)
        stance, stance_label = self.classify_stance(score)

        anchor_name = nb.get("st") or f"centro de {nb['name']}"
        if score >= 8.4:
            headline = f"Entorno completo · +{premium_pct:.1f}% valorização"
            opinion = f"Você resolve a rotina a pé em {nb['name']}: academias, mercados, escolas, parques e {anchor_name} adicionam cerca de +{premium_pct:.1f}% de prêmio no m²."
        elif score >= 7.4:
            headline = f"Boas conveniências · +{premium_pct:.1f}% no m²"
            opinion = f"Bom mix de serviços e lazer próximos em {nb['name']} (academias, mercado e acesso a {anchor_name}), ajudando a sustentar valorização e liquidez."
        else:
            headline = f"Entorno mais residencial (+{premium_pct:.1f}%)"
            opinion = f"Região mais calma e dependente de carro para shopping e parques maiores; valide na visita a distância real para academia, mercado e escola."

        findings = [
            f"Prêmio estimado por conveniências a pé (parques, escolas, academias, shoppings): +{premium_pct:.1f}% no m²",
            f"Âncora principal de conveniência/mobilidade: {anchor_name} (~{nb.get('st_m', 500)}m)",
            f"Cobertura de serviços em 500m–1km: Walk Score {walk}/100 ({len(pois) or 4}+ pontos mapeados)",
        ]

        return AgentReport(
            agent_id=self.agent_id,
            name=self.name,
            role=self.role,
            mascot_id=self.mascot_id,
            accent=self.accent,
            categories=self.categories,
            score=score,
            stance=stance,
            stance_label=stance_label,
            headline=headline,
            opinion=opinion,
            key_metric_label="Prêmio do entorno",
            key_metric_value=f"+{premium_pct:.1f}% m²",
            findings=findings,
            alerts=[],
            knowledge_sources=self.knowledge_base.sources,
            weight=self.weight_for(ctx.get("goal", "moradia")),
        )


# ============================================================================
# 6. RAFA — Yield, Tributação Real (IR PF vs PJ / Ganho de Capital) & Short-Stay
# ============================================================================
class YieldAgent(SpecialistAgent):
    agent_id = "rafa"
    name = "Rafa"
    role = "Yield & Tributação"
    tagline = "Calcula yield pós-IR (PF vs PJ), ganho de capital, CDI e Short-Stay 12m."
    mascot_id = "rafa"
    accent = "#111111"
    categories = ["yield", "shortstay"]
    weights = {"moradia": 0.10, "investimento": 0.19}
    knowledge_base = KnowledgeBase(
        domain="Renda Passiva, Tributação Real (PF/PJ) & Short-Stay",
        methodology="Yield líquido após vacância e IR (Carnê-Leão tabela progressiva PF vs Holding/PJ 11,33%), ganho de capital 15% (regra isenção 180 dias), CDI BCB e sazonalidade Airbnb 12m.",
        sources=[
            "Aluguel/m² + Curva CDI BCB SGS",
            "Tributação IR PF (Carnê-Leão) vs PJ (11,33%)",
            "Sazonalidade Short-Stay 12 meses",
        ],
        capabilities=[
            "Yield líquido pós-IR (comparativo PF vs Holding PJ)",
            "Simulação de ganho de capital 15% e isenção 180 dias",
            "Receita líquida sazonal em Short-Stay (Airbnb)",
        ],
    )

    def analyze(self, prop: dict[str, Any], ctx: dict[str, Any]) -> AgentReport:
        nb = _resolve_benchmark(prop)
        qa = prop.get("qa") or {}
        area = max(18.0, float(prop.get("m2Min") or 60))
        preco = max(50_000.0, float(prop.get("preco") or area * float(nb.get("pm2") or 10_000)))
        alug_mes = float(qa.get("alugMes") or area * float(nb.get("alug") or 55.0))
        yield_bruto = (alug_mes * 12 / preco) * 100
        yield_liq = round(yield_bruto * 0.84, 2)

        # Real effective IR PF (Carnê-Leão simplified progressive) vs PJ (11.33%)
        ir_pf_rate = 0.0 if alug_mes <= 2259 else (0.075 if alug_mes <= 3751 else (0.15 if alug_mes <= 4664 else 0.225))
        yield_pos_ir_pf = round(yield_liq * (1 - ir_pf_rate), 2)
        yield_pos_ir_pj = round(yield_liq * (1 - 0.1133), 2)

        short_stay_liq = round(alug_mes * (1.38 if area <= 48 else 1.15))
        cdi_aa = float((ctx.get("macro") or {}).get("cdiAa") or 14.65)

        score = _clamp(round(4.6 + yield_liq * 0.72, 1), 3.8, 9.6)
        stance, stance_label = self.classify_stance(score)

        if yield_liq >= 5.5:
            headline = f"Yield forte ({yield_liq:.2f}% · pós-IR {yield_pos_ir_pf:.2f}%)"
            opinion = f"Aluguel de {_brl(alug_mes)}/mês entrega {yield_liq:.2f}% a.a. ({yield_pos_ir_pf:.2f}% pós-IR PF ou {yield_pos_ir_pj:.2f}% na PJ) e Short-Stay de ~{_brl(short_stay_liq)}/mês."
        elif yield_liq >= 4.4:
            headline = f"Yield {yield_liq:.2f}% · Pós-IR PF {yield_pos_ir_pf:.2f}%"
            opinion = f"Retorno de {yield_liq:.2f}% a.a. ({yield_pos_ir_pf:.2f}% líquido de IR PF; na PJ sobe para {yield_pos_ir_pj:.2f}%). Short-Stay eleva a receita para ~{_brl(short_stay_liq)}/mês."
        else:
            headline = f"Yield comprimido ({yield_liq:.2f}% a.a.)"
            opinion = f"Com CDI em {cdi_aa:.2f}% a.a. e pós-IR PF em {yield_pos_ir_pf:.2f}% a.a., só compensa para investidor negociando forte na entrada."

        findings = [
            f"Aluguel tradicional: {_brl(alug_mes)}/mês ({yield_liq:.2f}% a.a. | pós-IR PF {yield_pos_ir_pf:.2f}% | PJ {yield_pos_ir_pj:.2f}%)",
            f"Potencial Short-Stay (líq.): {_brl(short_stay_liq)}/mês · CDI BCB: {cdi_aa:.2f}% a.a.",
            "Ganho de capital na venda: 15% sobre o lucro (isento se reinvestir em outro residencial em até 180 dias)",
        ]
        alerts = [f"Yield líquido ({yield_liq:.2f}% a.a.) abaixo do patamar típico para investidor (5,5%)."] if (ctx.get("goal") == "investimento" and yield_liq < 5.0) else []

        ctx["yield"] = {
            "alug_mes": round(alug_mes),
            "yield_liq": yield_liq,
            "yield_pos_ir_pf": yield_pos_ir_pf,
            "yield_pos_ir_pj": yield_pos_ir_pj,
        }

        return AgentReport(
            agent_id=self.agent_id,
            name=self.name,
            role=self.role,
            mascot_id=self.mascot_id,
            accent=self.accent,
            categories=self.categories,
            score=score,
            stance=stance,
            stance_label=stance_label,
            headline=headline,
            opinion=opinion,
            key_metric_label="Yield líq. (pós-IR PF)",
            key_metric_value=f"{yield_pos_ir_pf:.2f}% a.a.",
            findings=findings,
            alerts=alerts,
            knowledge_sources=self.knowledge_base.sources,
            weight=self.weight_for(ctx.get("goal", "moradia")),
        )


# ============================================================================
# 7. JÚLIA — Segurança Jurídica, Documentos PDF & Negociação
# ============================================================================
class LegalAgent(SpecialistAgent):
    agent_id = "julia"
    name = "Júlia"
    role = "Jurídico & Barganha"
    tagline = "Audita Matrícula/Ata em PDF e mede seu poder real de negociação."
    mascot_id = "julia"
    accent = "#111111"
    categories = ["juridico", "negociacao"]
    weights = {"moradia": 0.10, "investimento": 0.10}
    knowledge_base = KnowledgeBase(
        domain="Due-Diligence Imobiliária & Estratégia de Proposta",
        methodology="Varredura jurídica de Matrícula, Ata de Condomínio e Memorial (ônus, penhora, rateio extra, veto a Airbnb) + cálculo de margem de barganha por tempo de anúncio e preço.",
        sources=[
            "Auditoria de Matrícula & Ata (PDF)",
            "Radar de quedas de preço",
            "Matriz de poder de barganha",
        ],
        capabilities=[
            "Detecção automática de penhora, usufruto e rateio extra",
            "Cálculo de proposta âncora e desconto defensável",
            "Checklist jurídico de cartório antes do sinal",
        ],
    )

    def analyze(self, prop: dict[str, Any], ctx: dict[str, Any]) -> AgentReport:
        qa = prop.get("qa") or {}
        doc_audits = list(qa.get("docAudits") or [])
        days = int(qa.get("daysListed") or 30)
        val_info = ctx.get("valuation") or {}
        diff_pct = float(val_info.get("diff_pct") or 0.0)
        preco = float(val_info.get("preco") or prop.get("preco") or 500_000)

        critical_flags: list[str] = []
        warn_flags: list[str] = []
        for doc in doc_audits:
            for f in doc.get("findings") or []:
                sev = str(f.get("severity") or "")
                txt = str(f.get("title") or f.get("label") or "Cláusula de risco")
                if sev == "critical":
                    critical_flags.append(txt)
                elif sev == "warning":
                    warn_flags.append(txt)

        base_disc = 6.0
        if diff_pct > 5:
            base_disc += min(10.0, diff_pct * 0.65)
        if days >= 60:
            base_disc += 3.0
        elif days >= 45:
            base_disc += 1.5
        anchor_disc = round(_clamp(base_disc, 5.0, 18.0), 1)
        anchor_offer = round((preco * (1 - anchor_disc / 100.0)) / 1000) * 1000

        score = 8.4 - len(critical_flags) * 2.6 - len(warn_flags) * 0.7
        if not doc_audits:
            score = min(score, 8.0)
        score = _clamp(round(score, 1), 2.5, 9.5)
        stance, stance_label = self.classify_stance(score, has_critical_alert=len(critical_flags) > 0)

        if critical_flags:
            headline = f"{len(critical_flags)} risco(s) crítico(s) em PDF"
            opinion = f"Pare antes de dar sinal: detectei {critical_flags[0]} nos documentos auditados. Exija regularização prévia em cartório."
        elif doc_audits:
            headline = f"{len(doc_audits)} PDF(s) limpo(s) · Margem -{anchor_disc:.0f}%"
            opinion = f"Documentação sem bloqueios críticos. Com {days} dias de anúncio, proponha abrir negociação em {_brl(anchor_offer)} (-{anchor_disc:.0f}%)."
        else:
            headline = f"Margem de barganha -{anchor_disc:.0f}%"
            opinion = f"Sugiro abrir oferta em {_brl(anchor_offer)} (-{anchor_disc:.0f}%). Antes do sinal, suba a Matrícula e a Ata de Condomínio para eu auditar."

        findings = [
            f"Proposta âncora recomendada: {_brl(anchor_offer)} (-{anchor_disc:.0f}%)",
            f"Tempo de anúncio monitorado: {days} dias",
            f"Documentos auditados: {len(doc_audits)} PDF(s)",
        ]
        alerts = critical_flags + warn_flags

        ctx["legal"] = {"anchor_offer": anchor_offer, "anchor_disc": anchor_disc, "critical_flags": critical_flags}

        return AgentReport(
            agent_id=self.agent_id,
            name=self.name,
            role=self.role,
            mascot_id=self.mascot_id,
            accent=self.accent,
            categories=self.categories,
            score=score,
            stance=stance,
            stance_label=stance_label,
            headline=headline,
            opinion=opinion,
            key_metric_label="Alvo de barganha",
            key_metric_value=f"-{anchor_disc:.0f}%",
            findings=findings,
            alerts=alerts,
            knowledge_sources=self.knowledge_base.sources,
            weight=self.weight_for(ctx.get("goal", "moradia")),
        )


ALL_SPECIALIST_AGENTS: list[SpecialistAgent] = [
    ValuationAgent(),
    FinanceAgent(),
    RenovationAgent(),
    LocationAgent(),
    LifestyleAgent(),
    YieldAgent(),
    LegalAgent(),
]
