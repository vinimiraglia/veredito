"""Leitor e Auditor de PDFs (Matrícula, Atas de Condomínio, Memorial Descritivo) e Fotos (IA Vision opcional)."""

from __future__ import annotations
import io
import json
import os
import re
from typing import Any
import httpx
from pypdf import PdfReader


def extract_text_from_pdf_bytes(raw_bytes: bytes) -> str:
    """Extract readable text from a PDF byte stream using pypdf."""
    try:
        reader = PdfReader(io.BytesIO(raw_bytes))
        pages = []
        for idx, page in enumerate(reader.pages[:30]):
            txt = page.extract_text() or ""
            if txt.strip():
                pages.append(f"[Pág. {idx + 1}] {txt.strip()}")
        return "\n\n".join(pages).strip()
    except Exception:
        # Fallback for plain UTF-8/latin1 text files
        try:
            return raw_bytes.decode("utf-8", errors="ignore").strip()
        except Exception:
            return ""


def _parse_brl_value(raw: str) -> int | None:
    m = re.search(r"(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?", raw or "")
    if not m:
        return None
    try:
        val = float(m.group(1).replace(".", "") + (f".{m.group(2)}" if m.group(2) else ""))
        return int(round(val)) if val > 0 else None
    except ValueError:
        return None


def _excerpt(text: str, match: re.Match[str], pad: int = 70) -> str:
    start = max(0, match.start() - pad)
    end = min(len(text), match.end() + pad)
    snippet = re.sub(r"\s+", " ", text[start:end]).strip()
    return f"…{snippet}…"


def detect_document_type(text: str, filename: str = "") -> tuple[str, str]:
    sample = f"{filename} {text[:3000]}".lower()
    if any(k in sample for k in ("matrícula", "matricula", "registro de imóveis", "cartório", "oficial de registro", "averbação", "av.", "r.")):
        return "matricula", "Matrícula de Imóvel (Cartório)"
    if any(k in sample for k in ("assembleia", "assembléia", "ata da", "síndico", "sindico", "condomínio", "rateio", "fundo de reserva", "convenção condominial")):
        return "ata_condominio", "Ata / Convenção de Condomínio"
    if any(k in sample for k in ("memorial descritivo", "incorporação", "contrapiso", "acabamento", "patrimônio de afetação", "especificações técnicas")):
        return "memorial_descritivo", "Memorial Descritivo / Incorporação"
    return "outro", "Documento Imobiliário"


def audit_document_text(text: str, doc_type: str = "auto", filename: str = "") -> dict[str, Any]:
    """Deterministic Brazilian real-estate due-diligence auditor for Matrícula, Atas, and Memorial."""
    clean_text = re.sub(r"\r\n?", "\n", str(text or "")).strip()
    detected_type, doc_label = detect_document_type(clean_text, filename)
    final_type = detected_type if doc_type in ("", "auto", None) else doc_type
    if final_type == "matricula":
        doc_label = "Matrícula de Imóvel (Cartório)"
    elif final_type == "ata_condominio":
        doc_label = "Ata / Convenção de Condomínio"
    elif final_type == "memorial_descritivo":
        doc_label = "Memorial Descritivo / Incorporação"

    findings: list[dict[str, Any]] = []
    risk_delta = 0.0
    extra_cost = 0
    short_stay_blocked = False
    suggested_reforma: list[str] = []
    has_gas_override: bool | None = None

    def add_finding(ftype: str, tag: str, detail: str, m: re.Match[str] | None, delta: float = 0.0):
        nonlocal risk_delta
        if any(f["tag"] == tag for f in findings):
            return
        findings.append({
            "type": ftype,
            "tag": tag,
            "detail": detail,
            "excerpt": _excerpt(clean_text, m) if m else "",
        })
        risk_delta += delta

    # ================= MATRÍCULA & ÔNUS REAIS =================
    m_penhora = re.search(r"\b(penhora|arresto|sequestro|indisponibilidade\s+de\s+bens|bloqueio\s+judicial)\b", clean_text, re.I)
    if m_penhora:
        add_finding(
            "red",
            "Ônus judicial / Penhora na matrícula",
            "Consta constrição judicial (penhora/indisponibilidade). Exija baixa formal e certidões negativas antes de qualquer sinal.",
            m_penhora,
            -2.4,
        )

    m_hip = re.search(r"\b(hipoteca|aliena[çc][ãa]o\s+fiduci[áa]ria)\b", clean_text, re.I)
    m_quit = re.search(r"\b(cancelamento\s+da\s+(?:hipoteca|aliena[çc][ãa]o)|termo\s+de\s+quita[çc][ãa]o|baixada\s+a\s+aliena[çc][ãa]o)\b", clean_text, re.I)
    if m_hip and not m_quit:
        add_finding(
            "warn",
            "Alienação fiduciária / Hipoteca ativa",
            "Imóvel com saldo devedor ou garantia bancária ativa — confira saldo de quitação para interveniente quitante.",
            m_hip,
            -0.6,
        )
    elif m_quit:
        add_finding(
            "green",
            "Quitação / Baixa de ônus averbada",
            "Documento registra quitação ou cancelamento de garantia bancária anterior.",
            m_quit,
            +0.4,
        )

    m_usu = re.search(r"\b(usufruto\s+vital[íi]cio|cl[áa]usula\s+de\s+inalienabilidade|impenhorabilidade)\b", clean_text, re.I)
    if m_usu:
        add_finding(
            "red",
            "Usufruto ou cláusula restritiva",
            "Há cláusula que restringe venda ou posse imediata; requer cancelamento/anuência expressa em escritura.",
            m_usu,
            -1.8,
        )

    m_inv = re.search(r"\b(invent[áa]rio|esp[óo]lio|formal\s+de\s+partilha\s+pendente)\b", clean_text, re.I)
    if m_inv:
        add_finding(
            "warn",
            "Imóvel em inventário / espólio",
            "Prazo de transferência pode alongar; verifique alvará judicial ou escritura de inventário concluída.",
            m_inv,
            -0.7,
        )

    m_vaga_no = re.search(r"\b(vaga\s+(?:rotativa|indeterminada|n[ãa]o\s+vinculada|sem\s+matr[íi]cula)|sem\s+direito\s+a\s+vaga)\b", clean_text, re.I)
    if m_vaga_no:
        add_finding(
            "warn",
            "Vaga indeterminada / não individualizada",
            "A vaga de garagem não possui demarcação exclusiva vinculada na matrícula — impacta revenda.",
            m_vaga_no,
            -0.4,
        )
    else:
        m_vaga_ok = re.search(r"\b(vaga\s+(?:determinada|demarcada|vinculada|coberta)\s+n[º°]?|direito\s+ao\s+uso\s+de\s+\d\s+vagas?)\b", clean_text, re.I)
        if m_vaga_ok:
            add_finding("green", "Vaga vinculada na matrícula", "Direito à vaga consta expressamente descrito no documento.", m_vaga_ok, +0.3)

    m_hab = re.search(r"\b(sem\s+habite-se|constru[çc][ãa]o\s+n[ãa]o\s+averbada|irregularidade\s+de\s+[áa]rea)\b", clean_text, re.I)
    if m_hab:
        add_finding(
            "red",
            "Área não averbada / sem Habite-se",
            "Risco de bloqueio de financiamento bancário até regularização na prefeitura e cartório.",
            m_hab,
            -1.9,
        )

    # ================= ATAS DE CONDOMÍNIO & RATEIOS =================
    m_rateio = re.search(r"\b(rateio\s+extra|chamada\s+de\s+capital|cota\s+extra|fundo\s+de\s+obras?)\b[^\n.]{0,110}", clean_text, re.I)
    if m_rateio:
        val_m = re.search(r"r\$\s*([\d.,]+)", m_rateio.group(0), re.I)
        parc_m = re.search(r"(\d{1,2})\s*(?:x|parcelas?|meses)", m_rateio.group(0), re.I)
        val_unit = _parse_brl_value(val_m.group(1)) if val_m else None
        n_parc = int(parc_m.group(1)) if parc_m else 1
        est_rateio = (val_unit * n_parc) if (val_unit and n_parc > 1 and val_unit < 8000) else (val_unit or 0)
        extra_cost += est_rateio
        val_txt = f" (~R$ {est_rateio:,})".replace(",", ".") if est_rateio > 0 else ""
        add_finding(
            "red",
            f"Rateio extra / Chamada de capital{val_txt}",
            "Ata registra cobrança extraordinária de condomínio. Negocie desconto equivalente ou quitação pelo vendedor antes da escritura.",
            m_rateio,
            -1.2,
        )

    m_obra_cond = re.search(r"\b(reforma\s+de\s+fachada|retrofit\s+de\s+fachada|troca\s+dos?\s+elevadores?|impermeabiliza[çc][ãa]o\s+da\s+laje|infiltra[çc][ãa]o\s+estrutural|refor[çc]o\s+estrutural)\b", clean_text, re.I)
    if m_obra_cond:
        add_finding(
            "red",
            "Obra estrutural / fachada / elevador no prédio",
            "Intervenção condominial pesada prevista ou em curso — gera ruído e risco de novos rateios extraordinários.",
            m_obra_cond,
            -1.0,
        )

    m_inad = re.search(r"inadimpl[êe]ncia[^\n.]{0,40}(\d{1,2}(?:[.,]\d)?)\s*%", clean_text, re.I)
    if m_inad:
        pct = float(m_inad.group(1).replace(",", "."))
        if pct >= 10:
            add_finding(
                "red",
                f"Inadimplência condominial alta ({pct:.1f}%)",
                "Inadimplência acima de 10% pressiona o caixa do prédio e aumenta o risco de reajustes/rateios.",
                m_inad,
                -0.9,
            )
        elif pct <= 5:
            add_finding("green", f"Inadimplência controlada ({pct:.1f}%)", "Saúde financeira condominial saudável.", m_inad, +0.3)

    m_trab = re.search(r"\b(processo\s+trabalhista|passivo\s+trabalhista|a[çc][ãa]o\s+judicial\s+contra\s+o\s+condom[íi]nio|condena[çc][ãa]o\s+judicial)\b", clean_text, re.I)
    if m_trab:
        add_finding(
            "warn",
            "Passivo judicial / trabalhista no condomínio",
            "Verifique o valor da causa e se há provisão no fundo de reserva para evitar rateio futuro.",
            m_trab,
            -0.7,
        )

    m_abnb_no = re.search(
        r"\b(proibid[oa]\s+(?:a\s+|o\s+)?(?:loca[çc][ãa]o\s+(?:de\s+)?curta\s+temporada|airbnb|short[\s-]?stay|hospedagem\s+tempor[áa]ria)|pro[íi]b[ei]\s+(?:o\s+)?airbnb|vedad[oa]\s+(?:o\s+|a\s+)?(?:airbnb|hospedagem\s+tempor[áa]ria|curta\s+temporada))\b",
        clean_text,
        re.I,
    )
    if m_abnb_no:
        short_stay_blocked = True
        add_finding(
            "warn",
            "Convenção proíbe Airbnb / Short-Stay",
            "Se o objetivo for investimento por temporada, o prédio restringe locação de curta duração (impacta Tópico 09).",
            m_abnb_no,
            -0.3,
        )

    m_reserva_ok = re.search(r"\b(fundo\s+de\s+reserva\s+(?:saud[áa]vel|superavit[áa]rio|de\s+r\$)|contas\s+aprovadas\s+por\s+unanimidade|sem\s+rateios?\s+extras?)\b", clean_text, re.I)
    if m_reserva_ok:
        add_finding("green", "Contas aprovadas / Fundo de reserva ativo", "Ata sinaliza governança condominial organizada.", m_reserva_ok, +0.4)

    # ================= MEMORIAL DESCRITIVO & INCORPORAÇÃO =================
    m_contra = re.search(r"\b(entregue\s+no\s+contrapiso|piso\s+no\s+contrapiso|sem\s+revestimento\s+de\s+piso|contrapiso\s+regularizado)\b", clean_text, re.I)
    if m_contra:
        suggested_reforma.append("piso")
        add_finding(
            "warn",
            "Entrega no contrapiso (sem piso)",
            "Memorial confirma entrega sem revestimento em quartos/sala — item de Piso foi ativado no orçamento de reforma.",
            m_contra,
            -0.3,
        )

    m_sem_ac = re.search(r"\b(sem\s+infraestrutura\s+de\s+ar[\s-]?condicionado|n[ãa]o\s+prev[êe]\s+dreno\s+de\s+ar)\b", clean_text, re.I)
    if m_sem_ac:
        suggested_reforma.append("sacada")
        add_finding(
            "warn",
            "Sem infraestrutura de ar-condicionado",
            "Custo adicional de obra/adequação elétrica caso deseje instalar ar-condicionado.",
            m_sem_ac,
            -0.3,
        )

    m_sem_gas = re.search(r"\b(sem\s+g[áa]s\s+encanado|n[ãa]o\s+possui\s+g[áa]s\s+canalizado|100%\s+el[ée]trico)\b", clean_text, re.I)
    if m_sem_gas:
        has_gas_override = False
        suggested_reforma.append("eletrica")
        add_finding(
            "warn",
            "Memorial indica ausência de gás encanado",
            "Exige conferência da carga elétrica para cooktop por indução e aquecedor elétrico.",
            m_sem_gas,
            -0.3,
        )

    m_afet = re.search(r"\b(patrim[ôo]nio\s+de\s+afeta[çc][ãa]o|registro\s+de\s+incorpora[çc][ãa]o\s+(?:r\.?\d+|averbado|registrado))\b", clean_text, re.I)
    if m_afet:
        add_finding(
            "green",
            "Patrimônio de afetação / RI averbado",
            "Incorporação protegida com separação patrimonial, reduzindo drasticamente risco de obra.",
            m_afet,
            +0.6,
        )

    if not findings:
        findings.append({
            "type": "green",
            "tag": "Nenhum ônus crítico detectado no texto",
            "detail": "A leitura automática não encontrou penhora, rateio extra ou restrições graves nos trechos lidos. Ainda assim, valide certidões completas antes do sinal.",
            "excerpt": "",
        })

    risk_delta = max(-3.0, min(1.0, round(risk_delta, 2)))
    red_cnt = sum(1 for f in findings if f["type"] == "red")
    warn_cnt = sum(1 for f in findings if f["type"] == "warn")
    green_cnt = sum(1 for f in findings if f["type"] == "green")

    if red_cnt > 0:
        summary = f"{doc_label}: {red_cnt} alerta(s) crítico(s) e {warn_cnt} ponto(s) de atenção detectados — ajuste a proposta ou exija regularização."
    elif warn_cnt > 0:
        summary = f"{doc_label}: {warn_cnt} ponto(s) de atenção encontrados (sem bloqueio jurídico grave)."
    else:
        summary = f"{doc_label}: leitura limpa ({green_cnt} sinal(is) positivo(s), sem ônus críticos)."

    return {
        "docType": final_type,
        "docLabel": doc_label,
        "filename": filename,
        "charCount": len(clean_text),
        "findings": findings[:10],
        "riskScoreDelta": risk_delta,
        "extraCostEstimate": extra_cost,
        "shortStayBlocked": short_stay_blocked,
        "suggestedReformaItems": list(dict.fromkeys(suggested_reforma)),
        "hasGasOverride": has_gas_override,
        "summary": summary,
        "engine": "veredito_due_diligence_v1",
    }


async def audit_document_async(text: str, doc_type: str = "auto", filename: str = "") -> dict[str, Any]:
    """Run deterministic audit + optional Gemini Multimodal/LLM verification when GEMINI_API_KEY is set."""
    result = audit_document_text(text, doc_type=doc_type, filename=filename)
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or len(text.strip()) < 40:
        return result

    prompt = (
        "Você é um advogado imobiliário brasileiro analisando um documento de imóvel "
        f"({result['docLabel']}). Extraia até 3 riscos ou pontos positivos adicionais em JSON estrito: "
        '{"findings": [{"type": "red|warn|green", "tag": "...", "detail": "..."}], "summary": "..."}.\n\n'
        f"Texto:\n{text[:9000]}"
    )
    try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1},
        }
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code == 200:
                data = resp.json()
                raw_json = data["candidates"][0]["content"]["parts"][0]["text"]
                ai_out = json.loads(raw_json)
                for f in ai_out.get("findings", [])[:3]:
                    if f.get("tag") and not any(x["tag"] == f["tag"] for x in result["findings"]):
                        result["findings"].append({
                            "type": f.get("type", "warn") if f.get("type") in {"red", "warn", "green"} else "warn",
                            "tag": str(f["tag"])[:80],
                            "detail": str(f.get("detail", ""))[:220],
                            "excerpt": "Identificado via IA Documental",
                        })
                if ai_out.get("summary"):
                    result["summary"] = str(ai_out["summary"])[:240]
                result["engine"] = "veredito_due_diligence + gemini_2.5_flash"
    except Exception:
        pass
    return result


async def audit_photos_async(photos: list[dict[str, Any]], tags: list[str] | None = None) -> dict[str, Any]:
    """Analyze uploaded property photos using Gemini Vision (if GEMINI_API_KEY configured) or local optical heuristics."""
    user_tags = set(tags or [])
    suggested: set[str] = {"pintura"}
    cues: list[str] = []
    engine = "optical_local_v1"

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if api_key and photos:
        parts: list[dict[str, Any]] = [
            {
                "text": (
                    "Analise estas fotos de um imóvel brasileiro e estime quais itens de reforma são necessários "
                    "dentre: pintura, box, marcenaria, piso, eletrica, sacada. Retorne JSON estrito: "
                    '{"conditionLabel": "...", "suggestedReformaItems": ["..."], "cues": ["..."]}.'
                )
            }
        ]
        for ph in photos[:4]:
            b64 = ph.get("dataBase64", "")
            mime = ph.get("mimeType", "image/jpeg")
            if b64:
                parts.append({"inlineData": {"mimeType": mime, "data": b64}})
        if len(parts) > 1:
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
                async with httpx.AsyncClient(timeout=14.0) as client:
                    resp = await client.post(
                        url,
                        json={
                            "contents": [{"parts": parts}],
                            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1},
                        },
                    )
                    if resp.status_code == 200:
                        raw_json = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                        ai = json.loads(raw_json)
                        valid_ids = {"pintura", "box", "marcenaria", "piso", "eletrica", "sacada"}
                        ai_items = [x for x in ai.get("suggestedReformaItems", []) if x in valid_ids]
                        if ai_items:
                            return {
                                "engine": "gemini_2.5_flash_vision",
                                "conditionLabel": str(ai.get("conditionLabel", "Avaliado por IA Visual")),
                                "suggestedReformaItems": ai_items,
                                "detectedCues": [str(c) for c in ai.get("cues", [])[:5]],
                                "photoCount": len(photos),
                            }
            except Exception:
                pass

    # Deterministic optical + tag fallback
    avg_lums = [float(p.get("avgLum", 130)) for p in photos] if photos else []
    avg_warms = [float(p.get("warmth", 0)) for p in photos] if photos else []
    if avg_lums:
        mean_lum = sum(avg_lums) / len(avg_lums)
        if mean_lum >= 148:
            cues.append(f"Fotos ({len(photos)}): boa incidência de luz natural")
        elif mean_lum < 105:
            suggested.add("eletrica")
            cues.append(f"Fotos ({len(photos)}): iluminação baixa — reforço de projeto LED sugerido")
        else:
            cues.append(f"Fotos ({len(photos)}): iluminação moderada")
    if avg_warms and (sum(avg_warms) / len(avg_warms)) > 22:
        cues.append("Tonalidade amarelada/quente detectada (verificar idade de piso/iluminação)")

    if "reformado" in user_tags:
        suggested = {"pintura"}
        cues.append("Acabamento conservado/reformado")
    if "sem_armarios" in user_tags:
        suggested.add("marcenaria")
        cues.append("Ambientes sem marcenaria planejada")
    if "piso_antigo" in user_tags:
        suggested.add("piso")
        cues.append("Piso antigo ou contrapiso")
    if "cozinha_banheiro_antigo" in user_tags:
        suggested.update({"box", "eletrica"})
        cues.append("Cozinha/banheiro demandam atualização")
    if "varanda_aberta" in user_tags:
        suggested.add("sacada")
        cues.append("Varanda aberta sem envidraçamento")

    items = list(suggested)
    cond = "Pronto / Conservado" if len(items) <= 1 else "Reforma leve" if len(items) <= 3 else "Reforma moderada / atualização"
    return {
        "engine": engine,
        "conditionLabel": cond,
        "suggestedReformaItems": items,
        "detectedCues": cues[:5],
        "photoCount": len(photos),
    }
