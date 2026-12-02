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
        "teste_de_estresse": council.get("stress_test"),
        "liquidez_tipologia": council.get("typology_liquidity"),
    }
    return (
        f"Você é {agent_meta['name']}, especialista em {agent_meta['role']} da plataforma imobiliária Veredito.\n"
        f"Domínio da sua Base de Conhecimento: {kb.get('domain')}.\n"
        f"Metodologia: {kb.get('methodology')}.\n"
        f"Fontes oficiais: {', '.join(kb.get('sources') or [])}.\n\n"
        "REGRAS ESTRITAS:\n"
        "1. Responda sempre em português do Brasil, de forma direta, calma, clara e acionável (máximo 4 frases).\n"
        "2. Use APENAS os números fornecidos no bloco FATOS_AUDITADOS abaixo. Nunca invente valores, taxas ou endereços.\n"
        "3. Se o usuário perguntar algo fora da sua especialidade, dê um breve contexto e indique qual dos colegas do conselho (Val, Caco, Bia, Léo, Nina, Rafa ou Júlia) aprofunda o ponto.\n\n"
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
        if any(k in q for k in ("duplic", "portal", "zap", "quinto", "viva", "radar", "outro")):
            itbi_line = next((f for f in findings if "Radar" in f or "ITBI" in f), findings[-1] if findings else "")
            return f"No meu radar cross-portal, unidades idênticas no mesmo prédio costumam aparecer anunciadas com diferença de preço entre corretores. {itbi_line}. Vale buscar o endereço exato em dois portais antes de enviar a oferta de {f_str(offer)}."
        if any(k in q for k in ("itbi", "escritura", "cartorio", "real")):
            itbi_line = next((f for f in findings if "ITBI" in f), findings[-1] if findings else "")
            return f"Cruzando minha base de cartório: {itbi_line}. Como o ITBI registra valores realmente escriturados (descartando anúncios inflados e outliers), ele serve de âncora forte para negociar perto de {f_str(offer)}."
        if any(k in q for k in ("oferta", "proposta", "desconto", "negoci", "pagar")):
            return f"Com pedido em {f_str(preco)} e valor justo hedônico em {f_str(fair)}, sugiro abrir proposta em {f_str(offer)}. Isso te dá margem de segurança frente à faixa real P25–P75 do bairro."
        return f"{report.get('opinion', '')} Detalhes da minha base: {'; '.join(findings[:2])}."

    if agent_id == "caco":
        if any(k in q for k in ("amortiz", "fgts", "quitar", "prazo", "13", "extra")):
            amort_line = next((f for f in findings if "Amortização" in f), "")
            return f"{amort_line or report.get('opinion')}. Amortizar diretamente no prazo (em vez de reduzir parcela) usando o saldo do FGTS a cada 2 anos corta drasticamente os juros compostos do financiamento."
        if any(k in q for k in ("cet", "mip", "dfi", "seguro", "sac", "price", "parcela", "financi", "banco", "juros")):
            sac_line = next((f for f in findings if "CET" in f or "SAC" in f), "")
            return f"Olhe sempre para o CET real (juros SBPE + seguros MIP/DFI + taxa adm): {sac_line or 'conforme simulação'}. Na SAC a parcela cai mês a mês e gera economia relevante de juros no longo prazo."
        if any(k in q for k in ("entrada", "caixa", "bolso", "renda")):
            caixa_line = findings[0] if findings else f"Caixa estimado: {report.get('key_metric_value')}"
            return f"{caixa_line}. Se você aumentar a entrada ou usar FGTS, reduz imediatamente o saldo financiado e alivia a parcela mensal para caber com folga abaixo de 30% da renda familiar."
        if any(k in q for k in ("condom", "iptu", "fixo", "caro")):
            fixo_line = next((f for f in findings if "Condomínio" in f), "")
            return f"{fixo_line or report.get('opinion')}. A regra prática que uso é manter condomínio + IPTU abaixo de 25%–28% do aluguel potencial para não corroer liquidez na revenda."
        return f"{report.get('opinion', '')} {('Atenção: ' + alerts[0]) if alerts else 'Use o simulador abaixo para testar entrada, FGTS e amortização extra.'}"

    if agent_id == "bia":
        if any(k in q for k in ("construtor", "incorporad", "afetacao", "planta", "entrega", "atraso")):
            builder_line = findings[-1] if findings else report.get("opinion", "")
            return f"{builder_line} Em imóveis na planta ou em obras, exija comprovação de Patrimônio de Afetação no cartório e acompanhe a evolução mensal do INCC."
        if any(k in q for k in ("all-in", "all in", "total", "custo")):
            allin = next((f for f in findings if "All-In" in f), "")
            return f"{allin or report.get('opinion')}. Sempre compare o custo All-In (imóvel + obra por cômodo) com apartamentos já reformados na mesma rua para garantir que o desconto compensa o trabalho."
        if any(k in q for k in ("cozinha", "banheiro", "comodo", "piso", "marcenaria", "eletrica", "hidraulica", "item", "pesa")):
            itens = findings[0] if findings else ""
            return f"Na minha tabela SINAPI/CUB-m² por cômodo, cozinha/marcenaria e piso costumam concentrar a maior fatia do orçamento. {itens}. Você pode ligar ou desligar cada item no simulador abaixo para recalcular o All-In."
        return f"{report.get('opinion', '')} Se quiser refinar a precisão por ambiente, anexe fotos dos cômodos na auditoria visual."

    if agent_id == "leo":
        if any(k in q for k in ("alvara", "obra", "vista", "sol", "zeu", "torre")):
            alv_line = next((f for f in findings if "Alvarás" in f), "")
            return f"{alv_line or report.get('opinion')}. Em áreas ZEU com vários alvarás num raio de 300m, vale olhar os terrenos vizinhos (casas baixas ou estacionamentos) na visita para evitar surpresa com perda de sol ou vista."
        if any(k in q for k in ("segur", "ssp", "roubo", "crime", "perig", "noite")):
            seg_line = next((f for f in findings if "segurança" in f.lower()), "")
            return f"{seg_line or report.get('opinion')}. Além do indicador setorial SSP/ISP, recomendo passar na rua à noite e observar iluminação pública, portarias 24h e movimento de pedestres."
        if any(k in q for k in ("valoriz", "ipca", "ciclo", "36m", "historico")):
            val_line = findings[0] if findings else report.get("opinion", "")
            return f"{val_line}. Medir a valorização descontando o IPCA mostra se o bairro está realmente ganhando poder de compra ou apenas acompanhando a inflação."
        if any(k in q for k in ("risco", "ruido", "barulho", "alag", "aviao", "quadra")):
            if alerts:
                return f"Na minha varredura de quadra detectei: {', '.join(alerts)}. Recomendo visitar o imóvel em horário de pico e em dia de chuva para validar o impacto real dentro da unidade."
            return f"Não identifiquei alertas críticos de ruído arterial, rota aérea ou micro-alagamento nessa quadra em {prop.get('bairro')}. Ainda assim, vale testar o silêncio com as janelas abertas na visita."
        return f"{report.get('opinion', '')} {'; '.join(findings[:2])}."

    if agent_id == "nina":
        if any(k in q for k in ("academia", "treino", "esporte", "bem-estar", "pilates", "smart")):
            return f"Em {prop.get('bairro')}, o entorno oferece opções de academia e estúdios acessíveis a pé ({report.get('key_metric_value')} de prêmio total no m²). Ter academia próxima reduz atrito na rotina e pesa muito na decisão de locatários jovens."
        if any(k in q for k in ("parque", "verde", "praca", "cachorro", "pet", "corrida", "ar livre")):
            return f"A proximidade de áreas verdes e parques em {prop.get('bairro')} é um dos maiores motores de valorização imobiliária (tipicamente +2% a +4% no m²). {findings[0] if findings else ''}"
        if any(k in q for k in ("escola", "colegio", "faculdade", "universidade", "crianca", "filho")):
            return f"Escolas e universidades num raio curto aumentam muito a liquidez de revenda para famílias e estudantes em {prop.get('bairro')}. {findings[1] if len(findings) > 1 else report.get('opinion', '')}"
        if any(k in q for k in ("shopping", "mercado", "padaria", "restaurante", "cafe", "farmacia", "comercio")):
            return f"A conveniência de resolver mercado, farmácia, padaria e shopping a pé sustenta o prêmio de {report.get('key_metric_value')} em {prop.get('bairro')}. {findings[1] if len(findings) > 1 else ''}"
        if any(k in q for k in ("valoriz", "premio", "m2", "impacto")):
            return f"Pelo meu modelo de amenidades, o conjunto de lugares a pé (academias, parques, escolas, shoppings e mercados) adiciona cerca de {report.get('key_metric_value')} de valorização estrutural em {prop.get('bairro')}."
        return f"{report.get('opinion', '')} {'; '.join(findings[:2])}."

    if agent_id == "rafa":
        if any(k in q for k in ("airbnb", "short", "temporada", "diaria")):
            ss_line = next((f for f in findings if "Short-Stay" in f), "")
            return f"{ss_line or report.get('opinion')}. Antes de contar com receita de temporada, confirme com a Júlia na Ata de Condomínio se não há restrição a locações de curta duração."
        if any(k in q for k in ("imposto", "holding", "ganho de capital", "tribut", "carne")) or re.search(r"\b(ir|pf|pj)\b", q):
            tax_line = findings[0] if findings else report.get("opinion", "")
            cap_line = findings[-1] if findings else ""
            return f"{tax_line}. {cap_line}. Acima de ~R$ 4.600/mês de aluguel, a carga no Carnê-Leão PF sobe bastante e vale avaliar com contador se uma estrutura PJ (11,33%) compensa."
        if any(k in q for k in ("estresse", "vacancia", "cenario", "juros altos")):
            st = council.get("stress_test") or []
            worst = st[-1] if st else {}
            return f"No cenário de estresse ({worst.get('subtitle', 'juros +2% e 3m vacância')}), o fluxo mensal vai para {f_str(worst.get('cashflowMes', 0))} e o yield líquido para {worst.get('netYieldAa', 0)}% a.a. Tenha reserva de liquidez antes de alavancar."
        if any(k in q for k in ("alug", "cdi", "comprar", "invest", "selic", "yield")):
            return f"{report.get('opinion', '')} Comparo sempre o yield líquido pós-IR + valorização esperada do bairro contra o CDI líquido do Banco Central para saber em quantos anos a compra empata."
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


def _select_roundtable_panel(question: str) -> list[str]:
    q = _norm(question)
    if any(k in q for k in ("airbnb", "temporada", "alug", "yield", "invest", "imposto", "pj", "cdi")):
        return ["rafa", "julia", "caco", "val"]
    if any(k in q for k in ("entorno", "academia", "parque", "escola", "shopping", "bairro", "morar", "familia", "pet")):
        return ["nina", "leo", "val"]
    if any(k in q for k in ("risco", "sinal", "matricula", "reforma", "obra", "construtor", "alvara", "vista", "oculto")):
        return ["bia", "leo", "julia", "caco"]
    if any(k in q for k in ("financ", "fgts", "cet", "bolso", "amortiz", "entrada", "parcela", "negoci", "proposta")):
        return ["caco", "val", "julia"]
    return ["val", "caco", "nina", "julia"]


async def roundtable_with_council(
    message: str,
    prop: dict[str, Any],
    goal: str = "moradia",
    buyer_budget: dict[str, Any] | None = None,
    macro: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Run a multi-specialist roundtable debate where 3-4 relevant agents respond sequentially and synthesize a consensus."""
    clean_msg = re.sub(r"\s+", " ", str(message or "")).strip()
    council = DEFAULT_ORCHESTRATOR.evaluate(
        prop,
        goal=goal,
        buyer_budget=buyer_budget,
        macro=macro,
    ).to_dict()
    roster_map = {a["agentId"]: a for a in DEFAULT_ORCHESTRATOR.roster()}
    report_map = {r["agent_id"]: r for r in council["agents"]}

    panel_ids = _select_roundtable_panel(clean_msg)
    turns: list[dict[str, Any]] = []
    bridge_prefixes = [
        "",
        "Complementando {prev}: ",
        "Olhando pelo meu lado após {prev}: ",
        "Para fechar o debate depois de {prev}: ",
    ]

    for idx, aid in enumerate(panel_ids):
        rep = report_map.get(aid)
        meta = roster_map.get(aid)
        if not rep or not meta:
            continue
        base_reply = _deterministic_grounded_reply(aid, clean_msg, rep, council, prop)
        prefix = bridge_prefixes[min(idx, len(bridge_prefixes) - 1)]
        if idx > 0 and turns:
            prev_name = turns[-1]["agentName"]
            reply_text = prefix.format(prev=prev_name) + base_reply[0].lower() + base_reply[1:] if len(base_reply) > 1 else base_reply
        else:
            reply_text = base_reply

        turns.append({
            "agentId": aid,
            "agentName": meta["name"],
            "role": meta["role"],
            "mascotId": meta["mascotId"],
            "score": rep["score"],
            "stance": rep["stance"],
            "stanceLabel": rep["stance_label"],
            "reply": reply_text,
            "sources": meta["knowledgeBase"]["sources"][:2],
        })

    f_offer = f"R$ {int(council['recommended_offer']):,}".replace(",", ".")
    synthesis = (
        f"Síntese da Mesa ({len(turns)} especialistas · Consenso {council['final_score']}/10): "
        f"{council['headline']}. Alvo defensável em {f_offer}."
    )
    return {
        "ok": True,
        "question": clean_msg,
        "turns": turns,
        "synthesis": synthesis,
        "finalScore": council["final_score"],
        "recommendedOffer": council["recommended_offer"],
    }
