"""Core contracts for Veredito's Specialist Agent Council (Knowledge Bases + Reports + Consensus)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass(frozen=True)
class KnowledgeBase:
    """Explicit domain knowledge specification owned by a specialist agent."""

    domain: str
    methodology: str
    sources: list[str]
    rules_version: str = "2026.2"
    capabilities: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class AgentReport:
    """Structured specialist evaluation produced by one Dot agent."""

    agent_id: str
    name: str
    role: str
    mascot_id: str
    accent: str
    categories: list[str]
    score: float
    stance: str  # "aprova" | "negociar" | "alerta"
    stance_label: str
    headline: str
    opinion: str
    key_metric_label: str
    key_metric_value: str
    findings: list[str]
    alerts: list[str]
    knowledge_sources: list[str]
    weight: float

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class CouncilVerdict:
    """Final decision synthesized exclusively from the 7 specialist agent reports."""

    goal: str
    final_score: float
    tier: str  # "priority" | "negotiate" | "caution"
    headline: str
    consensus_summary: str
    action: str
    recommended_offer: int
    fair_mid: int
    votes: dict[str, int]
    dissenting_agents: list[str]
    agents: list[dict[str, Any]]
    stress_test: list[dict[str, Any]] = field(default_factory=list)
    typology_liquidity: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class SpecialistAgent(ABC):
    """Base class for every Veredito specialist agent."""

    agent_id: str
    name: str
    role: str
    tagline: str
    mascot_id: str
    accent: str
    categories: list[str]
    weights: dict[str, float]
    knowledge_base: KnowledgeBase

    def weight_for(self, goal: str) -> float:
        return self.weights.get("investimento" if goal == "investimento" else "moradia", 0.15)

    def roster_entry(self) -> dict[str, Any]:
        return {
            "agentId": self.agent_id,
            "name": self.name,
            "role": self.role,
            "tagline": self.tagline,
            "mascotId": self.mascot_id,
            "accent": self.accent,
            "categories": list(self.categories),
            "weights": dict(self.weights),
            "knowledgeBase": self.knowledge_base.to_dict(),
        }

    @staticmethod
    def classify_stance(score: float, has_critical_alert: bool = False) -> tuple[str, str]:
        if has_critical_alert or score < 5.8:
            return "alerta", "Alerta"
        if score >= 7.6:
            return "aprova", "Aprova"
        return "negociar", "Negociar"

    @abstractmethod
    def analyze(self, prop: dict[str, Any], ctx: dict[str, Any]) -> AgentReport:
        """Run domain-specific reasoning using this agent's knowledge base."""
