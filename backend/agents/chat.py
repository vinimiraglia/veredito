"""Grounded Specialist Agent Chat — LLM (OpenAI / Gemini) with strict numeric grounding + deterministic fallback."""

from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx

from .orchestrator import DEFAULT_ORCHESTRATOR


def _norm(text: str) -> str:
    t = str(text or "").lower().strip()
    replacements = {
        "á": "a", "à": "a", "ã": "a", "â": "a",
        "é": "e", "ê": "e",
        "í": "i",
        "ó": "o", "ô": "o", "õ": "o",
        "ú": "u",
        "ç": "c",
    }
    for k, v in replacements.items():
        t = t.replace(k, v)
    return t


def _build_system_prompt(agent_meta: dict[str, Any], report: dict[str, Any], council: dict[str, Any], prop: dict[str, Any]) -> str:
    kb = agent_meta.get("knowledgeBase") or {}
    facts = {
        "imovel": prop.get("nome"),
        "bairro": prop.get("bairro"),
        "cidade": prop.get("cidade"),
        "preco_pedido": prop.get("preco"),
        "area_m2": prop.get("m2Min"),
        "vagas": prop.get("vagas"),
        "estagio": prop.get("est"),
        "nota_especialista": report.get("score"),
        "postura": report.get("stance_label"),
        "parecer": report.get("opinion"),
        "metrica_chave": f"{report.get('key_metric_label')}: {report.get('key_metric_value')}",
        "achados": report.get("findings"),
        "alertas": report.get("alerts"),
        "nota_consenso_geral": council.get("final_score"),
        "oferta_recomendada": council.get("recommended_offer"),
        "valor_justo_hedonico": council.get("fair_mid"),
    }
    return (
        f"Você é {agent_meta['name']}, especialista em {agent_meta['role']} da plataforma imobiliária Veredito.\n"
        f"Domínio da sua Base de Conhecimento: {kb.get('domain')}.\n"
        f"Metodologia: {kb.get('methodology')}.\n"
        f"Fontes oficiais: {', '.join(kb.get('sources') or [])}.\n\n"
        "REGRAS ESTRITAS:\n"
        "1. Responda sempre em português do Brasil, de forma direta, calma, clara e acionável (máximo 4 frases).\n"
        "2. Use APENAS os números fornecidos no bloco FATOS_AUDITADOS abaixo. Nunca invente valores, taxas ou endereços.\n"
        "3. Se o usuário perguntar algo fora da sua especialidade, dê um breve contexto e indique qual dos colegas do conselho (Val, Caco, Bia, Léo, Rafa ou Júlia) aprofunda o ponto.\n\n"
        f"FATOS_AUDITADOS:\n{json.dumps(facts, ensure_ascii=False, indent=2)}"
    )


def _deterministic_grounded_reply(
    agent_id: str,
    question: str,
    report: dict[str, Any],
    council: dict[str, Any],
    prop: dict[str, Any],
) -> str:
    q = _norm(question)
    findings = report.get("findings") or []
    alerts = report.get("alerts") or []
    preco = int(prop.get("preco") or 0)
    fair = int(council.get("fair_mid") or preco)
    offer = int(council.get("recommended_offer") or preco)
    f_str = lambda v: f"R$ {int(round(v)):,}".replace(",", ".")

    if agent_id == "val":
        if any(k in q for k in ("itbi", "escritura", "cartorio", "real")):
            itbi_line = next((f for f in findings if "ITBI" in f), findings[-1] if findings else "")
            return f"Cruzando minha base de cartório: {itbi_line}. Como o ITBI registra valores realmente escriturados (descartando anúncios inflados e outliers), ele serve de âncora forte para negociar perto de {f_str(offer)}."
        if any(k in q for k in ("oferta", "proposta", "desconto", "negoci", "pagar")):
            return f"Com pedido em {f_str(preco)} e valor justo hedônico em {f_str(fair)}, sugiro abrir proposta em {f_str(offer)}. Isso te dá margem de segurança frente à faixa real P25–P75 do bairro."
        return f"{report.get('opinion', '')} Detalhes da minha base: {'; '.join(findings[:2])}."

    if agent_id == "caco":
        if any(k in q for k in ("sac", "price", "parcela", "financi", "banco", "juros")):
            sac_line = next((f for f in findings if "SAC" in f), "")
            return f"Na tabela SAC, sua primeira parcela é um pouco maior ({sac_line or 'conforme simulação'}), mas cai todo mês e gera economia relevante de juros no longo prazo. A Price começa menor, mas só vale se você pretende quitar ou vender em poucos anos."
        if any(k in q for k in ("entrada", "fgts", "caixa", "bolso", "renda")):
            caixa_line = findings[0] if findings else f"Caixa estimado: {report.get('key_metric_value')}"
            return f"{caixa_line}. Se você aumentar a entrada ou usar FGTS, reduz imediatamente o saldo financiado e alivia a parcela mensal para caber com folga abaixo de 30% da renda familiar."
        if any(k in q for k in ("condom", "iptu", "fixo", "caro")):
            fixo_line = next((f for f in findings if "Condomínio" in f), "")
            return f"{fixo_line or report.get('opinion')}. A regra prática que uso é manter condomínio + IPTU abaixo de 25%–28% do aluguel potencial para não corroer liquidez na revenda."
        return f"{report.get('opinion', '')} {('Atenção: ' + alerts[0]) if alerts else 'Use o simulador abaixo para testar entrada, FGTS e sua renda familiar.'}"

    if agent_id == "bia":
        if any(k in q for k in ("all-in", "all in", "total", "custo")):
            allin = next((f for f in findings if "All-In" in f), "")
            return f"{allin or report.get('opinion')}. Sempre compare o custo All-In (imóvel + obra) com apartamentos já reformados na mesma rua para garantir que o desconto compensa o trabalho."
        if any(k in q for k in ("piso", "marcenaria", "eletrica", "hidraulica", "item", "pesa")):
            itens = next((f for f in findings if "Itens" in f), "")
            return f"Na minha tabela SINAPI/CUB-m², marcenaria e piso costumam representar a maior fatia do orçamento. {itens}. Você pode ligar ou desligar cada item no simulador abaixo para recalcular o caixa."
        return f"{report.get('opinion', '')} Se quiser refinar a precisão, anexe fotos dos cômodos na aba de auditoria visual."

    if agent_id == "leo":
        if any(k in q for k in ("risco", "ruido", "barulho", "alag", "aviao", "obra", "zeu", "quadra")):
            if alerts:
                return f"Na minha varredura de quadra detectei: {', '.join(alerts)}. Recomendo visitar o imóvel em horário de pico e em dia de chuva para validar o impacto real dentro da unidade."
            return f"Não identifiquei alertas críticos de ruído arterial, rota aérea ou micro-alagamento nessa quadra em {prop.get('bairro')}. Ainda assim, vale testar o silêncio com as janelas abertas na visita."
        if any(k in q for k in ("liquidez", "revenda", "ibge", "perfil", "bairro")):
            return f"Em {prop.get('bairro')}, o Walk Score é {report.get('key_metric_value')}. Regiões com boa caminhabilidade e serviços em até 500m mantêm liquidez mais rápida na revenda e menor vacância."
        return f"{report.get('opinion', '')} {'; '.join(findings[:2])}."

    if agent_id == "rafa":
        if any(k in q for k in ("airbnb", "short", "temporada", "diaria")):
            ss_line = next((f for f in findings if "Short-Stay" in f), "")
            return f"{ss_line or report.get('opinion')}. Antes de contar com receita de temporada, confirme com a Júlia na Ata de Condomínio se não há restrição a locações de curta duração."
        if any(k in q for k in ("alug", "cdi", "comprar", "invest", "selic", "yield")):
            return f"{report.get('opinion', '')} Comparo sempre o yield líquido + valorização esperada do bairro contra o CDI líquido do Banco Central para saber em quantos anos a compra empata."
        return f"{report.get('opinion', '')} {'; '.join(findings[:2])}."

    # Default: Júlia (juridico & barganha)
    if any(k in q for k in ("matricula", "sinal", "contrato", "documento", "pdf", "cartorio", "risco")):
        return f"Antes de pagar qualquer sinal, exija Matrícula atualizada (menos de 30 dias), certidões negativas dos vendedores e as últimas 3 atas de assembleia. {('Alerta ativo: ' + alerts[0]) if alerts else 'Você pode subir os PDFs aqui mesmo para eu auditar automaticamente.'}"
    if any(k in q for k in ("negoci", "desconto", "oferta", "argumento", "proposta")):
        return f"Com base nos sinais do anúncio, recomendo abrir em {f_str(offer)} ({report.get('key_metric_value')}). Apoie a oferta nos comparáveis da Val e no orçamento de obra da Bia — proposta fundamentada em dados fecha muito mais rápido."
    return f"{report.get('opinion', '')} {'; '.join(findings[:2])}."


async def _call_openai(system_prompt: str, history: list[dict[str, str]], message: str) -> str | None:
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        return None
    model = os.getenv("VEREDITO_OPENAI_MODEL", "gpt-4o-mini").strip()
    msgs = [{"role": "system", "content": system_prompt}]
    for item in history[-6:]:
        role = "assistant" if item.get("role") == "assistant" else "user"
        content = str(item.get("content") or "").strip()
        if content:
            msgs.append({"role": role, "content": content[:800]})
    msgs.append({"role": "user", "content": message[:800]})
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={"model": model, "messages": msgs, "temperature": 0.3, "max_tokens": 280},
            )
            if resp.status_code == 200:
                data = resp.json()
                text = (data.get("choices") or [{}])[0].get("message", {}).get("content", "").strip()
                return text or None
    except Exception:
        return None
    return None


async def _call_gemini(system_prompt: str, history: list[dict[str, str]], message: str) -> str | None:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None
    model = os.getenv("VEREDITO_GEMINI_MODEL", "gemini-2.0-flash").strip()
    contents = []
    for item in history[-6:]:
        role = "model" if item.get("role") == "assistant" else "user"
        content = str(item.get("content") or "").strip()
        if content:
            contents.append({"role": role, "parts": [{"text": content[:800]}]})
    contents.append({"role": "user", "parts": [{"text": message[:800]}]})
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}",
                json={
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": contents,
                    "generationConfig": {"temperature": 0.3, "maxOutputTokens": 280},
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                parts = ((data.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []
                text = "".join(str(p.get("text") or "") for p in parts).strip()
                return text or None
    except Exception:
        return None
    return None


async def chat_with_specialist(
    agent_id: str,
    message: str,
    prop: dict[str, Any],
    goal: str = "moradia",
    history: list[dict[str, str]] | None = None,
    buyer_budget: dict[str, Any] | None = None,
    macro: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Answer a buyer question grounded strictly in the target specialist's Knowledge Base."""
    roster_map = {a["agentId"]: a for a in DEFAULT_ORCHESTRATOR.roster()}
    resolved_id = agent_id if agent_id in roster_map else "val"
    agent_meta = roster_map[resolved_id]

    council = DEFAULT_ORCHESTRATOR.evaluate(
        prop,
        goal=goal,
        buyer_budget=buyer_budget,
        macro=macro,
    ).to_dict()
    report = next((r for r in council["agents"] if r["agent_id"] == resolved_id), council["agents"][0])

    clean_msg = re.sub(r"\s+", " ", str(message or "")).strip()
    sys_prompt = _build_system_prompt(agent_meta, report, council, prop)
    hist = history or []

    engine = "grounded_kb"
    reply = await _call_openai(sys_prompt, hist, clean_msg)
    if reply:
        engine = "openai"
    else:
        reply = await _call_gemini(sys_prompt, hist, clean_msg)
        if reply:
            engine = "gemini"

    if not reply:
        reply = _deterministic_grounded_reply(resolved_id, clean_msg, report, council, prop)

    return {
        "ok": True,
        "agentId": resolved_id,
        "agentName": agent_meta["name"],
        "role": agent_meta["role"],
        "engine": engine,
        "reply": reply,
        "sources": agent_meta["knowledgeBase"]["sources"],
        "score": report["score"],
        "stance": report["stance"],
    }
