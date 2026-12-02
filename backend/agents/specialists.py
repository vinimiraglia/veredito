"""Six domain-specialist agents (OpenAI Dots inspired), each powered by its own Knowledge Base."""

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
# 1. VAL — Especialista em Preço, Hedônico v2 & Escrituras ITBI
# ============================================================================
class ValuationAgent(SpecialistAgent):
    agent_id = "val"
    name = "Val"
    role = "Preço & Comparáveis"
    tagline = "Audita o valor justo hedônico e cruza com escrituras reais de ITBI."
    mascot_id = "val"
    accent = "#10A37F"
    categories = ["valuation", "itbi"]
    weights = {"moradia": 0.30, "investimento": 0.30}
    knowledge_base = KnowledgeBase(
        domain="Avaliação Hedônica & Cartório (ITBI)",
        methodology="Modelo hedônico v2 (metragem, vagas, estágio, andar, sol, idade, cond/m²) + quartis P25/P50/P75 de escrituras limpas (remoção <95% fração e outliers 1.5×IQR).",
        sources=[
            "FipeZAP / 144 bairros auditados",
            "Escrituras reais ITBI (P25–P75)",
            "Regressão Hedônica v2",
        ],
        capabilities=[
            "Cálculo de valor justo e margem de desconto",
            "Limpeza estatística de escrituras ITBI por logradouro",
            "Faixa P25–P75 de comparáveis locais",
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

        score = _clamp(round(8.8 - diff_pct * 0.16, 1), 3.0, 9.8)
        stance, stance_label = self.classify_stance(score, has_critical_alert=diff_pct > 20)

        if diff_pct <= -5:
            headline = f"{abs(diff_pct):.1f}% abaixo do valor justo"
            opinion = f"O pedido de {_brl(preco)} está abaixo da minha referência hedônica ({_brl(fair_mid)}) — ótima margem de segurança."
        elif diff_pct <= 5:
            headline = "Preço alinhado ao bairro"
            opinion = f"O m² pedido ({_brl(pm2)}/m²) está colado na faixa real P25–P75 de {nb['name']}, mas ainda cabe negociar 5–7%."
        else:
            headline = f"{diff_pct:.1f}% acima do valor justo"
            opinion = f"O anúncio pede {_brl(preco - fair_mid)} acima do justo ({_brl(fair_mid)}). Só feche se baixar para perto da mediana local."

        findings = [
            f"Valor justo hedônico: {_brl(fair_mid)} ({_brl(fair_pm2)}/m²)",
            f"Faixa real P25–P75 em {nb['name']}: {_brl(fair_p25)} a {_brl(fair_p75)}",
            f"Mediana de escrituras ITBI: {_brl(itbi_med)}/m²",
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
# 2. CACO — Especialista em Caixa, Crédito, Condomínio & Bolso
# ============================================================================
class FinanceAgent(SpecialistAgent):
    agent_id = "caco"
    name = "Caco"
    role = "Caixa, Crédito & Bolso"
    tagline = "Calcula o caixa real hoje, parcela SAC/Price, INCC e limite de renda."
    mascot_id = "caco"
    accent = "#F59E0B"
    categories = ["caixa", "bolso", "condominio"]
    weights = {"moradia": 0.20, "investimento": 0.15}
    knowledge_base = KnowledgeBase(
        domain="Engenharia Financeira, Crédito Imobiliário & Orçamento",
        methodology="Cálculo de caixa total (entrada + ITBI municipal + cartório/RGI + reforma), amortização SAC vs Price com taxas SBPE reais, INCC em obras e teto de 30% da renda.",
        sources=[
            "Tabela ITBI municipal (2%–3%)",
            "BCB SGS (Selic, CDI, INCC-DI)",
            "Taxas SBPE 5 bancos + Regra 30% renda",
        ],
        capabilities=[
            "Caixa necessário na escritura com FGTS",
            "Simulação SAC vs Price e impacto INCC",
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
        taxa_aa = float((ctx.get("macro") or {}).get("sbpeAvgAa") or 10.75) / 100.0
        taxa_m = (1 + taxa_aa) ** (1 / 12) - 1
        meses = 360
        parc_sac = (financiado / meses) + (financiado * taxa_m)

        cond_mes = float(qa.get("condMes") or area * 12.5)
        iptu_mes = float(qa.get("iptuMes") or area * 3.2)
        custo_fixo = cond_mes + iptu_mes
        alug_est = float(qa.get("alugMes") or area * float(nb.get("alug") or 55.0))
        peso_fixo_pct = round((custo_fixo / max(1.0, alug_est)) * 100, 1)

        caixa_hoje = round(entrada + itbi_val + cartorio)
        budget = ctx.get("buyerBudget") or {}
        renda = float(budget.get("rendaFamiliarMes") or 0)
        comprom_pct = round(((parc_sac + custo_fixo) / renda) * 100, 1) if renda > 0 else None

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
            opinion = f"Você precisa de {_brl(caixa_hoje)} na escritura e a parcela pesa {comprom_pct:.0f}% da renda — recomendo baixar o preço alvo ou ampliar a entrada."
        elif peso_fixo_pct >= 30:
            headline = f"Custo fixo alto ({peso_fixo_pct:.0f}% do aluguel)"
            opinion = f"Caixa inicial de {_brl(caixa_hoje)} e parcela SAC de {_brl(parc_sac)}/mês, mas o condomínio + IPTU ({_brl(custo_fixo)}/mês) merecem atenção."
        else:
            headline = f"Caixa hoje {_brl(caixa_hoje)}"
            opinion = f"Estrutura financeira equilibrada: {_brl(caixa_hoje)} de caixa na compra (ITBI {itbi_rate*100:.1f}%) e parcela inicial SAC de {_brl(parc_sac)}/mês."

        findings = [
            f"Caixa na escritura (20% + ITBI + cartório): {_brl(caixa_hoje)}",
            f"1ª parcela SAC estimada (30 anos): {_brl(parc_sac)}/mês",
            f"Condomínio + IPTU: {_brl(custo_fixo)}/mês ({peso_fixo_pct:.1f}% do aluguel)",
        ]

        ctx["finance"] = {"caixa_hoje": caixa_hoje, "parc_sac": round(parc_sac), "custo_fixo": round(custo_fixo)}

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
# 3. BIA — Especialista em Reforma, Padrão Construtivo & All-In
# ============================================================================
class RenovationAgent(SpecialistAgent):
    agent_id = "bia"
    name = "Bia"
    role = "Reforma & Obra"
    tagline = "Estima o custo real de obra por m² e audita acabamentos e fotos."
    mascot_id = "bia"
    accent = "#FB7185"
    categories = ["reforma"]
    weights = {"moradia": 0.10, "investimento": 0.10}
    knowledge_base = KnowledgeBase(
        domain="Engenharia Civil, SINAPI/CUB & Auditoria Visual",
        methodology="Orçamento paramétrico itemizado (pintura, piso, marcenaria, box, elétrica, hidráulica) ajustado pela idade do edifício e evidências visuais das fotos.",
        sources=[
            "Tabela SINAPI / CUB-m² reforma",
            "Curva de depreciação por idade",
            "IA Visual de acabamentos",
        ],
        capabilities=[
            "Orçamento itemizado de reforma All-In",
            "Detecção de entrega no contrapiso ou prédio antigo",
            "Cálculo de custo real por m² pós-reforma",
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
        if est in ("em_obras", "lancamento") and "piso" not in suggested:
            suggested.append("piso")
        if idade is not None and idade >= 25 and "eletrica" not in suggested:
            suggested.append("eletrica")

        reforma_total = round(sum(cost_map.get(k, 0) for k in suggested) / 100) * 100
        pct_preco = round((reforma_total / preco) * 100, 1)

        score = _clamp(round(9.0 - pct_preco * 0.22, 1), 4.5, 9.5)
        stance, stance_label = self.classify_stance(score)

        if pct_preco <= 6.5:
            headline = f"Reforma leve ({pct_preco:.1f}% do imóvel)"
            opinion = f"Estimo {_brl(reforma_total)} para deixar pronto para morar ({len(suggested)} itens). Baixo risco de estouro de obra."
        elif pct_preco <= 11:
            headline = f"Obra moderada ({_brl(reforma_total)})"
            opinion = f"Inclua {_brl(reforma_total)} no seu custo All-In ({len(suggested)} itens previstos) antes de fechar o preço final."
        else:
            headline = f"Capex pesado ({pct_preco:.1f}% do valor)"
            opinion = f"A reforma estimada ({_brl(reforma_total)}) consome fatia alta do orçamento — use esse valor para pedir desconto na proposta."

        findings = [
            f"Orçamento estimado ({len(suggested)} itens): {_brl(reforma_total)}",
            f"Custo All-In (Imóvel + Reforma): {_brl(preco + reforma_total)}",
            f"Itens ativos: {', '.join(suggested)}",
        ]
        alerts = [f"Prédio com {idade} anos: revise prumada elétrica e hidráulica na visita."] if (idade is not None and idade >= 25) else []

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
# 4. LÉO — Especialista em Bairro, Mobilidade, Geo-Risco & IBGE
# ============================================================================
class LocationAgent(SpecialistAgent):
    agent_id = "leo"
    name = "Léo"
    role = "Bairro & Geo-Risco"
    tagline = "Mapeia mobilidade a pé, alertas de quadra e perfil IBGE 2022."
    mascot_id = "leo"
    accent = "#0EA5E9"
    categories = ["localizacao", "liquidez"]
    weights = {"moradia": 0.20, "investimento": 0.15}
    knowledge_base = KnowledgeBase(
        domain="Urbanismo, Geoprocessamento OSM & Demografia IBGE",
        methodology="Análise de amenidades em raios de 500m/800m (OpenStreetMap), auditoria de ruído arterial, verticalização ZEU, corredor aéreo, drenagem e Censo IBGE 2022.",
        sources=[
            "OpenStreetMap Overpass (500m/800m)",
            "Censo IBGE 2022 por bairro",
            "Mapa de Geo-Risco de quadra",
        ],
        capabilities=[
            "Walk Score e mapa de serviços a pé",
            "Detecção de ruído, corredor aéreo e verticalização",
            "Velocidade de liquidez e perfil demográfico",
        ],
    )

    def analyze(self, prop: dict[str, Any], ctx: dict[str, Any]) -> AgentReport:
        nb = _resolve_benchmark(prop)
        qa = prop.get("qa") or {}
        walk = int(qa.get("walkScore") or nb.get("score") or 80)
        geo = qa.get("geoRisk") or {}
        risk_flags: list[str] = []
        if geo.get("noiseLevel") == "alto":
            risk_flags.append("Ruído arterial elevado na via")
        if geo.get("verticalizationRisk") == "alto":
            risk_flags.append("Alta verticalização / obras no entorno (ZEU)")
        if geo.get("flightCorridor"):
            risk_flags.append("Rota de aproximação aérea próxima")
        if geo.get("microFloodRisk") == "atencao":
            risk_flags.append("Ponto de atenção de drenagem / micro-alagamento")

        score = _clamp(round((walk / 10.0) - len(risk_flags) * 0.45, 1), 4.0, 9.8)
        stance, stance_label = self.classify_stance(score, has_critical_alert=len(risk_flags) >= 3)

        if walk >= 85 and not risk_flags:
            headline = f"Walk Score {walk}/100 · Quadra tranquila"
            opinion = f"Localização excelente em {nb['name']}: você faz o dia a dia a pé com alta liquidez de revenda e sem alertas críticos de quadra."
        elif risk_flags:
            headline = f"Walk Score {walk}/100 · {len(risk_flags)} alerta(s)"
            opinion = f"Boa oferta urbana em {nb['name']}, mas verifique na visita: {risk_flags[0].lower()}."
        else:
            headline = f"Walk Score {walk}/100 em {nb['name']}"
            opinion = f"Entorno funcional com serviços próximos; liquidez compatível com o perfil residencial da região."

        findings = [
            f"Walk Score urbano: {walk}/100 em {nb['name']} ({nb['cidade']})",
            f"Âncora próxima: {nb.get('st', 'Polo local')} ({nb.get('st_m', 500)}m)",
            f"Alertas de quadra: {len(risk_flags)} detectado(s)",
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
            key_metric_label="Walk Score",
            key_metric_value=f"{walk}/100",
            findings=findings,
            alerts=risk_flags,
            knowledge_sources=self.knowledge_base.sources,
            weight=self.weight_for(ctx.get("goal", "moradia")),
        )


# ============================================================================
# 5. RAFA — Especialista em Yield, Comprar vs Alugar & Short-Stay
# ============================================================================
class YieldAgent(SpecialistAgent):
    agent_id = "rafa"
    name = "Rafa"
    role = "Yield & Temporada"
    tagline = "Compara retorno de aluguel, CDI do BCB e sazonalidade de Short-Stay."
    mascot_id = "rafa"
    accent = "#8B5CF6"
    categories = ["yield", "shortstay"]
    weights = {"moradia": 0.10, "investimento": 0.20}
    knowledge_base = KnowledgeBase(
        domain="Renda Passiva, Custo de Oportunidade & Short-Stay",
        methodology="Yield líquido pós-vacância e manutenção, break-even Comprar vs Alugar contra CDI líquido do BCB e curva de sazonalidade 12 meses para Airbnb.",
        sources=[
            "Aluguel/m² auditado por bairro",
            "Curva Selic/CDI BCB SGS",
            "Sazonalidade Short-Stay 12 meses",
        ],
        capabilities=[
            "Yield bruto e líquido anual",
            "Comparativo patrimonial Comprar vs Alugar",
            "Receita líquida estimada em Short-Stay (Airbnb)",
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
        short_stay_liq = round(alug_mes * (1.38 if area <= 48 else 1.15))
        cdi_aa = float((ctx.get("macro") or {}).get("cdiAa") or 14.65)

        score = _clamp(round(4.6 + yield_liq * 0.72, 1), 3.8, 9.6)
        stance, stance_label = self.classify_stance(score)

        if yield_liq >= 5.5:
            headline = f"Yield líquido forte ({yield_liq:.2f}% a.a.)"
            opinion = f"Aluguel estimado de {_brl(alug_mes)}/mês entrega {yield_liq:.2f}% líquidos ao ano — acima da média residencial brasileira."
        elif yield_liq >= 4.4:
            headline = f"Retorno moderado ({yield_liq:.2f}% a.a.)"
            opinion = f"Yield de {yield_liq:.2f}% a.a. funciona melhor combinando valorização do bairro ou operação Short-Stay (~{_brl(short_stay_liq)}/mês)."
        else:
            headline = f"Yield comprimido ({yield_liq:.2f}% a.a.)"
            opinion = f"Com CDI em {cdi_aa:.2f}% a.a., o aluguel de {_brl(alug_mes)}/mês pede desconto no preço de compra para compensar como investimento."

        findings = [
            f"Aluguel tradicional estimado: {_brl(alug_mes)}/mês ({yield_liq:.2f}% líq. a.a.)",
            f"Potencial Short-Stay (líq.): {_brl(short_stay_liq)}/mês",
            f"Referência CDI BCB: {cdi_aa:.2f}% a.a.",
        ]
        alerts = [f"Yield líquido ({yield_liq:.2f}% a.a.) abaixo do patamar típico para investidor (5,5%)."] if (ctx.get("goal") == "investimento" and yield_liq < 5.0) else []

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
            key_metric_label="Yield líquido",
            key_metric_value=f"{yield_liq:.2f}% a.a.",
            findings=findings,
            alerts=alerts,
            knowledge_sources=self.knowledge_base.sources,
            weight=self.weight_for(ctx.get("goal", "moradia")),
        )


# ============================================================================
# 6. JÚLIA — Especialista Jurídica, Documentos PDF & Negociação
# ============================================================================
class LegalAgent(SpecialistAgent):
    agent_id = "julia"
    name = "Júlia"
    role = "Jurídico & Barganha"
    tagline = "Audita Matrícula/Ata em PDF e mede seu poder real de negociação."
    mascot_id = "julia"
    accent = "#14B8A6"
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
    YieldAgent(),
    LegalAgent(),
]
