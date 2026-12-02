"""Veredito Agent Council Orchestrator — synthesizes the Final Verdict from the 7 specialist agents."""

from __future__ import annotations

from typing import Any

from .base import AgentReport, CouncilVerdict, SpecialistAgent
from .specialists import ALL_SPECIALIST_AGENTS


def _brl(val: float) -> str:
    n = int(round(val))
    s = f"{abs(n):,}".replace(",", ".")
    return f"-R$ {s}" if n < 0 else f"R$ {s}"


def _build_stress_test(prop: dict[str, Any], ctx: dict[str, Any]) -> list[dict[str, Any]]:
    fin = ctx.get("finance") or {}
    yld = ctx.get("yield") or {}
    val = ctx.get("valuation") or {}
    preco = float(val.get("preco") or prop.get("preco") or 500_000)
    financiado = preco * 0.80
    cet_base = float(fin.get("cet_aa") or 11.8)
    custo_fixo = float(fin.get("custo_fixo") or 900)
    alug_mes = float(yld.get("alug_mes") or preco * 0.0046)

    def _sac_first(cet_aa: float) -> float:
        tm = (1 + cet_aa / 100.0) ** (1 / 12) - 1
        return (financiado / 360.0) + (financiado * tm)

    scenarios = [
        ("Otimista", "Selic -1,5% · 0m vacância", max(8.5, cet_base - 1.5), 1.00),
        ("Base atual", f"CET {cet_base:.1f}% · 1m vacância", cet_base, 11.0 / 12.0),
        ("Estresse", "Juros +2% · 3m vacância", cet_base + 2.0, 9.0 / 12.0),
    ]
    out: list[dict[str, Any]] = []
    for name, subtitle, cet, occ in scenarios:
        parc = round(_sac_first(cet))
        alug_eff = round(alug_mes * occ)
        net_yield = round(((alug_eff * 12 - custo_fixo * (12 * (1 - occ))) / max(1.0, preco)) * 100, 2)
        cashflow = round(alug_eff - parc - custo_fixo)
        status = "folga" if cashflow >= -800 else ("atencao" if cashflow >= -2600 else "aperto")
        out.append({
            "scenario": name,
            "subtitle": subtitle,
            "cetAa": round(cet, 2),
            "parcSac": parc,
            "alugEfetivo": alug_eff,
            "netYieldAa": net_yield,
            "cashflowMes": cashflow,
            "status": status,
        })
    return out


def _build_typology_liquidity(prop: dict[str, Any], ctx: dict[str, Any]) -> dict[str, Any]:
    qa = prop.get("qa") or {}
    area = float(prop.get("m2Min") or 60)
    vagas = int(prop.get("vagas") if prop.get("vagas") is not None else 1)
    dorms = int(prop.get("dormsMin") or (1 if area <= 42 else (2 if area <= 82 else 3)))
    walk = int(qa.get("walkScore") or 80)
    val_diff = float((ctx.get("valuation") or {}).get("diff_pct") or 0.0)

    # Typology fit: 2 dorms 55-85m2 with 1 vaga has highest resale liquidity in urban centers;
    # studios need high walk score (>82); >=90m2 without vaga loses liquidity sharply.
    score = 8.2
    reasons: list[str] = []
    if dorms == 2 and 50 <= area <= 88 and vagas >= 1:
        score += 0.9
        reasons.append("Tipologia 2 dorms com vaga tem a maior profundidade de demanda urbana")
    elif area <= 45 and walk >= 82:
        score += 0.6
        reasons.append("Compacto em região caminhável atrai forte demanda de locação e revenda")
    elif area >= 90 and vagas == 0:
        score -= 1.8
        reasons.append("Metragem familiar sem vaga reduz drasticamente o universo de compradores")
    elif area >= 130:
        score -= 0.7
        reasons.append("Ticket alto / metragem ampla tende a ter giro de revenda mais cadenciado")
    else:
        reasons.append("Tipologia aderente ao perfil médio de demanda do bairro")

    if val_diff > 10:
        score -= 0.8
    elif val_diff < -3:
        score += 0.4

    score = round(max(4.5, min(9.6, score)), 1)
    months_to_sell = round(max(2.0, min(11.0, 12.5 - score * 0.95)), 1)
    fit_label = "Alta liquidez" if score >= 8.2 else ("Liquidez moderada" if score >= 6.8 else "Giro mais lento")
    return {
        "fitLabel": fit_label,
        "score": score,
        "monthsToSell": months_to_sell,
        "typology": f"{dorms} dorm(s) · {int(round(area))} m² · {vagas} vaga(s)",
        "reason": reasons[0],
    }


class AgentCouncilOrchestrator:
    """Runs each specialist agent independently and synthesizes their weighted verdict."""

    def __init__(self, agents: list[SpecialistAgent] | None = None) -> None:
        self.agents = agents or ALL_SPECIALIST_AGENTS

    def roster(self) -> list[dict[str, Any]]:
        return [a.roster_entry() for a in self.agents]

    def evaluate(
        self,
        prop: dict[str, Any],
        goal: str = "moradia",
        buyer_budget: dict[str, Any] | None = None,
        macro: dict[str, Any] | None = None,
    ) -> CouncilVerdict:
        clean_goal = "investimento" if goal == "investimento" else "moradia"
        ctx: dict[str, Any] = {
            "goal": clean_goal,
            "buyerBudget": buyer_budget or {},
            "macro": macro or {},
        }

        reports: list[AgentReport] = [agent.analyze(prop, ctx) for agent in self.agents]

        total_w = sum(r.weight for r in reports) or 1.0
        weighted_score = round(sum(r.score * r.weight for r in reports) / total_w, 1)

        votes = {
            "aprova": sum(1 for r in reports if r.stance == "aprova"),
            "negociar": sum(1 for r in reports if r.stance == "negociar"),
            "alerta": sum(1 for r in reports if r.stance == "alerta"),
        }
        dissenting = [f"{r.name} ({r.role})" for r in reports if r.stance == "alerta"]

        legal_info = ctx.get("legal") or {}
        val_info = ctx.get("valuation") or {}
        recommended_offer = int(legal_info.get("anchor_offer") or round(float(prop.get("preco") or 500_000) * 0.93 / 1000) * 1000)
        fair_mid = int(val_info.get("fair_mid") or round(float(prop.get("preco") or 500_000)))
        has_legal_veto = bool(legal_info.get("critical_flags"))

        if has_legal_veto or weighted_score < 6.0 or votes["alerta"] >= 2:
            tier = "caution"
            headline = "Cautela — pontos críticos apontados pelos especialistas"
            action = (
                f"Resolva os alertas levantados por {', '.join(dissenting[:2])} antes de avançar ou assinar sinal."
                if dissenting
                else f"Só considere se houver desconto agressivo para perto de {_brl(recommended_offer)}."
            )
        elif weighted_score >= 7.8 and votes["alerta"] == 0:
            tier = "priority"
            headline = "Vale a pena comprar — consenso positivo do conselho"
            action = f"{votes['aprova']} de {len(reports)} especialistas aprovam. Use a oferta alvo de {_brl(recommended_offer)} para fechar com margem."
        else:
            tier = "negotiate"
            headline = "Bom imóvel, mas negocie o preço antes de fechar"
            action = f"Abra negociação em {_brl(recommended_offer)} apoiado nos achados da Val e da Júlia."

        top_agent = max(reports, key=lambda r: r.score)
        lowest_agent = min(reports, key=lambda r: r.score)
        consensus_summary = (
            f"Consenso de {len(reports)} especialistas ({votes['aprova']} aprovam, {votes['negociar']} pedem negociação, {votes['alerta']} em alerta). "
            f"Destaque positivo de {top_agent.name} ({top_agent.score}/10) e ponto de atenção de {lowest_agent.name} ({lowest_agent.score}/10)."
        )

        stress_test = _build_stress_test(prop, ctx)
        typology_liquidity = _build_typology_liquidity(prop, ctx)

        return CouncilVerdict(
            goal=clean_goal,
            final_score=weighted_score,
            tier=tier,
            headline=headline,
            consensus_summary=consensus_summary,
            action=action,
            recommended_offer=recommended_offer,
            fair_mid=fair_mid,
            votes=votes,
            dissenting_agents=dissenting,
            agents=[r.to_dict() for r in reports],
            stress_test=stress_test,
            typology_liquidity=typology_liquidity,
        )


DEFAULT_ORCHESTRATOR = AgentCouncilOrchestrator()


def run_agent_council(
    prop: dict[str, Any],
    goal: str = "moradia",
    buyer_budget: dict[str, Any] | None = None,
    macro: dict[str, Any] | None = None,
) -> dict[str, Any]:
    return DEFAULT_ORCHESTRATOR.evaluate(prop, goal=goal, buyer_budget=buyer_budget, macro=macro).to_dict()


def get_agent_roster_payload() -> dict[str, Any]:
    return {
        "ok": True,
        "count": len(DEFAULT_ORCHESTRATOR.agents),
        "agents": DEFAULT_ORCHESTRATOR.roster(),
    }
