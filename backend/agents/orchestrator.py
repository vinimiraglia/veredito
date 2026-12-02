"""Veredito Agent Council Orchestrator — synthesizes the Final Verdict from the 6 specialist agents."""

from __future__ import annotations

from typing import Any

from .base import AgentReport, CouncilVerdict, SpecialistAgent
from .specialists import ALL_SPECIALIST_AGENTS


def _brl(val: float) -> str:
    n = int(round(val))
    s = f"{abs(n):,}".replace(",", ".")
    return f"-R$ {s}" if n < 0 else f"R$ {s}"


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
