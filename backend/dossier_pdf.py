"""Executive A4 PDF Dossier generator for Veredito (ready for property visits, spouse review, or broker negotiation)."""

from __future__ import annotations
import datetime
import io
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


CREAM = colors.HexColor("#F8F5EC")
SAGE_SOFT = colors.HexColor("#E4F2E3")
SKY_SOFT = colors.HexColor("#E4F3F6")
SAND_SOFT = colors.HexColor("#F2ECE0")
FOREST = colors.HexColor("#2D7033")
PRIMARY = colors.HexColor("#3B8D42")
INK = colors.HexColor("#18201A")
MUTED = colors.HexColor("#546258")
BORDER = colors.HexColor("#DCE2DA")
DANGER = colors.HexColor("#B53F2F")
WARN = colors.HexColor("#A85F14")


def _brl(val: Any) -> str:
    try:
        n = int(round(float(val or 0)))
    except (ValueError, TypeError):
        n = 0
    sign = "-" if n < 0 else ""
    return f"{sign}R$ {abs(n):,}".replace(",", ".")


def _esc(val: Any) -> str:
    return (
        str(val or "")
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def build_dossier_pdf(payload: dict[str, Any]) -> bytes:
    """Generate a clean executive A4 PDF dossier from a full Veredito evaluation payload."""
    prop = payload.get("property") or {}
    val = payload.get("valuation") or {}
    cash = payload.get("cash") or {}
    fin = payload.get("financing") or {}
    rental = payload.get("rental") or {}
    reforma = payload.get("reforma") or {}
    neg = payload.get("negotiation") or {}
    scores = payload.get("scores") or {}
    verdict = payload.get("verdict") or {}
    conf = payload.get("confidence") or {}
    aff = payload.get("affordability") or {}
    criteria = payload.get("criteria") or []
    signals = payload.get("signals") or []
    comps = payload.get("comparables") or []
    checklist = payload.get("checklist") or []
    notes = str(payload.get("visitNotes") or "").strip()
    goal_label = "Investimento" if payload.get("goal") == "investimento" else "Moradia"

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=15 * mm,
        bottomMargin=15 * mm,
        title=f"Veredito — Dossiê {prop.get('nome', 'Imóvel')}",
        author="Veredito — Motor de Decisão Imobiliária",
    )

    base_styles = getSampleStyleSheet()
    s_brand = ParagraphStyle("Brand", parent=base_styles["Normal"], fontName="Helvetica-Bold", fontSize=11, textColor=FOREST)
    s_meta = ParagraphStyle("Meta", parent=base_styles["Normal"], fontName="Helvetica", fontSize=8.5, textColor=MUTED, alignment=2)
    s_h1 = ParagraphStyle("H1", parent=base_styles["Normal"], fontName="Helvetica-Bold", fontSize=17, leading=21, textColor=INK)
    s_sub = ParagraphStyle("Sub", parent=base_styles["Normal"], fontName="Helvetica", fontSize=9.5, leading=13, textColor=MUTED)
    s_sec = ParagraphStyle("Sec", parent=base_styles["Normal"], fontName="Helvetica-Bold", fontSize=11, leading=14, textColor=FOREST, spaceBefore=10, spaceAfter=5)
    s_body = ParagraphStyle("Body", parent=base_styles["Normal"], fontName="Helvetica", fontSize=9, leading=12.5, textColor=INK)
    s_small = ParagraphStyle("Small", parent=base_styles["Normal"], fontName="Helvetica", fontSize=8, leading=11, textColor=MUTED)
    s_kpi_lbl = ParagraphStyle("KL", parent=base_styles["Normal"], fontName="Helvetica-Bold", fontSize=7.5, textColor=MUTED)
    s_kpi_val = ParagraphStyle("KV", parent=base_styles["Normal"], fontName="Helvetica-Bold", fontSize=13, leading=16, textColor=INK)

    story = []
    today_str = datetime.date.today().strftime("%d/%m/%Y")

    # 1. Header strip
    hdr_tbl = Table(
        [[
            Paragraph("● VEREDITO · DOSSIÊ EXECUTIVO DE DECISÃO IMOBILIÁRIA", s_brand),
            Paragraph(f"Gerado em {today_str} · Confiança {conf.get('pct', 70)}% ({conf.get('realCount', 0)}/6 reais)", s_meta),
        ]],
        colWidths=[110 * mm, 68 * mm],
    )
    hdr_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CREAM),
        ("BOX", (0, 0), (-1, -1), 0.6, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    story.append(hdr_tbl)
    story.append(Spacer(1, 5 * mm))

    # 2. Title & Verdict Callout
    nome = _esc(prop.get("nome", "Imóvel Avaliado"))
    score_val = scores.get("finalScore", "-")
    loc_line = f"{_esc(prop.get('bairro', ''))} · {_esc(prop.get('cidade', ''))} · {prop.get('m2Min', 0)}m² · {prop.get('vagas', 0)} vaga(s) · {_esc(prop.get('ent', 'Pronto'))} · Perfil {goal_label}"
    story.append(Paragraph(f"{nome} — Nota {score_val}/10", s_h1))
    story.append(Paragraph(loc_line, s_sub))
    story.append(Spacer(1, 3.5 * mm))

    verdict_bg = SAGE_SOFT if verdict.get("tier") == "priority" else SAND_SOFT if verdict.get("tier") == "negotiate" else colors.HexColor("#FDEAE6")
    verdict_tbl = Table(
        [[
            Paragraph(
                f"<b>{_esc(verdict.get('headline', 'Avaliação concluída'))}</b><br/>"
                f"<font color='#546258'>{_esc(verdict.get('action', ''))}</font>",
                s_body,
            )
        ]],
        colWidths=[178 * mm],
    )
    verdict_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), verdict_bg),
        ("LINEBEFORE", (0, 0), (0, -1), 3, PRIMARY if verdict.get("tier") == "priority" else WARN if verdict.get("tier") == "negotiate" else DANGER),
        ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
    ]))
    story.append(verdict_tbl)
    story.append(Spacer(1, 4 * mm))

    # 3. Executive KPI Row (4 Cards)
    kpi_tbl = Table(
        [[
            Paragraph(f"PREÇO PEDIDO<br/><font size='13' color='#18201A'><b>{_brl(prop.get('preco'))}</b></font><br/><font size='8' color='#546258'>{_brl(prop.get('pm2'))}/m²</font>", s_kpi_lbl),
            Paragraph(f"JUSTO HEDÔNICO<br/><font size='13' color='#2D7033'><b>{_brl(val.get('fairMid'))}</b></font><br/><font size='8' color='#546258'>Faixa {_brl(val.get('fairMin'))}–{_brl(val.get('fairMax'))}</font>", s_kpi_lbl),
            Paragraph(f"CAIXA NECESSÁRIO HOJE<br/><font size='13' color='#18201A'><b>{_brl(cash.get('totalCaixaHoje'))}</b></font><br/><font size='8' color='#546258'>Entrada + ITBI + Obra</font>", s_kpi_lbl),
            Paragraph(f"OFERTA ALVO (RODADA 2)<br/><font size='13' color='#2D7033'><b>{_brl(neg.get('anchorOffer'))}</b></font><br/><font size='8' color='#546258'>Desconto -{neg.get('anchorDiscPct', 0)}%</font>", s_kpi_lbl),
        ]],
        colWidths=[44.5 * mm] * 4,
    )
    kpi_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, 0), CREAM),
        ("BACKGROUND", (1, 0), (1, 0), SAGE_SOFT),
        ("BACKGROUND", (2, 0), (2, 0), SKY_SOFT),
        ("BACKGROUND", (3, 0), (3, 0), SAGE_SOFT),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(kpi_tbl)

    # 4. Caixa Hoje, Financiamento & Termômetro de Bolso
    story.append(Paragraph("1. Conta Real de Compra, Financiamento &amp; Bolso", s_sec))
    itbi_pct = f"{float(cash.get('itbiRate', 0.025)) * 100:.1f}%".replace(".", ",")
    fin_rows = [
        ["Item Financeiro", "Valor", "Detalhe / Referência"],
        ["Entrada líquida", _brl(cash.get("entradaLiquida")), f"{cash.get('entradaPct', 20)}% ({_brl(cash.get('entradaBruta'))}) menos FGTS ({_brl(cash.get('fgtsAplicado'))})"],
        [f"ITBI Municipal ({itbi_pct}) + Cartório + Banco", _brl(cash.get("cartorioTotal")), f"ITBI {_brl(cash.get('itbiTotal'))} · Registro 1,35% {_brl(cash.get('cartorioRegistro'))} · Banco {_brl(cash.get('taxaBancaria'))}"],
        ["Orçamento de Reforma selecionado", _brl(reforma.get("reformaTotal")), ", ".join(it.get("label", "") for it in (reforma.get("items") or []) if it.get("active")) or "Nenhum item ativo"],
        ["TOTAL CAIXA NECESSÁRIO HOJE", _brl(cash.get("totalCaixaHoje")), "Valor líquido para fechar sem sufoco"],
        ["Financiamento SAC (1ª parc.) vs Price", f"{_brl(fin.get('sacPrim'))}/mês", f"Price fixa: {_brl(fin.get('priceParc'))}/mês · Economia SAC: {_brl(fin.get('economiaSac'))}"],
        ["Condomínio + IPTU mensal", f"{_brl(rental.get('custoFixoMes'))}/mês", f"Cond. {_brl(rental.get('condMes'))} + IPTU {_brl(rental.get('iptuMes'))} · Yield líq. {rental.get('yieldLiqAa', 0)}% a.a."],
    ]
    if aff.get("active"):
        fin_rows.append([
            "Termômetro: Cabe no meu bolso?",
            _brl(aff.get("personalMaxPrice")),
            f"{aff.get('headline', '')} · Renda comprometida: {aff.get('comprometimentoPct', 0)}% · Folga caixa: {_brl(aff.get('folgaCaixa'))}",
        ])

    fin_tbl = Table(
        [[Paragraph(_esc(c), s_small if i > 0 else s_kpi_lbl) for c in row] for i, row in enumerate(fin_rows)],
        colWidths=[54 * mm, 32 * mm, 92 * mm],
    )
    fin_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), SAND_SOFT),
        ("BACKGROUND", (0, 4), (-1, 4), SAGE_SOFT),
        ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 4.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(fin_tbl)

    # 5. Matriz dos 8 Critérios
    if criteria:
        story.append(Paragraph("2. Matriz dos 8 Critérios de Decisão", s_sec))
        crit_rows = [["Critério", "Nota", "Resumo Técnico"]]
        for c in criteria:
            crit_rows.append([str(c.get("title", "")), f"{c.get('score', '-')}/10", str(c.get("summary", ""))])
        crit_tbl = Table(
            [[Paragraph(_esc(cell), s_small if i > 0 else s_kpi_lbl) for cell in row] for i, row in enumerate(crit_rows)],
            colWidths=[48 * mm, 18 * mm, 112 * mm],
        )
        crit_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), SAND_SOFT),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, CREAM]),
            ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ]))
        story.append(crit_tbl)

    # 6. Comparáveis da Micro-região
    if comps:
        story.append(Paragraph(f"3. Comparáveis Reais da Micro-região ({_esc(prop.get('bairro', ''))})", s_sec))
        comp_rows = [["Logradouro / Referência", "Área", "Preço", "R$/m²", "Status"]]
        for c in comps[:5]:
            comp_rows.append([
                str(c.get("endereco", "")),
                f"{c.get('area', 0)}m²",
                _brl(c.get("preco")),
                f"{_brl(c.get('pm2'))} ({'+' if (c.get('vsPropPct', 0) or 0) > 0 else ''}{c.get('vsPropPct', 0)}%)",
                str(c.get("status", "")),
            ])
        comp_tbl = Table(
            [[Paragraph(_esc(cell), s_small if i > 0 else s_kpi_lbl) for cell in row] for i, row in enumerate(comp_rows)],
            colWidths=[62 * mm, 16 * mm, 30 * mm, 36 * mm, 34 * mm],
        )
        comp_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), SAND_SOFT),
            ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ]))
        story.append(comp_tbl)

    # 7. Estratégia de Negociação + Sinais
    story.append(Paragraph("4. Estratégia de Negociação (3 Rodadas) &amp; Sinais de Alerta", s_sec))
    neg_tbl = Table(
        [[
            Paragraph(f"RODADA 1 · ABERTURA (-{neg.get('openDiscPct', 0)}%)<br/><font size='12' color='#18201A'><b>{_brl(neg.get('openOffer'))}</b></font>", s_kpi_lbl),
            Paragraph(f"RODADA 2 · ALVO IDEAL (-{neg.get('anchorDiscPct', 0)}%)<br/><font size='12' color='#2D7033'><b>{_brl(neg.get('anchorOffer'))}</b></font>", s_kpi_lbl),
            Paragraph(f"RODADA 3 · TETO MÁXIMO (-{neg.get('maxDiscPct', 0)}%)<br/><font size='12' color='#A85F14'><b>{_brl(neg.get('maxOffer'))}</b></font>", s_kpi_lbl),
        ]],
        colWidths=[59.3 * mm] * 3,
    )
    neg_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, 0), CREAM),
        ("BACKGROUND", (1, 0), (1, 0), SAGE_SOFT),
        ("BACKGROUND", (2, 0), (2, 0), SAND_SOFT),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(neg_tbl)
    story.append(Spacer(1, 2.5 * mm))

    for s in signals[:6]:
        dot = "●"
        col = "#B53F2F" if s.get("type") == "red" else "#A85F14" if s.get("type") == "warn" else "#2D7033"
        story.append(Paragraph(f"<font color='{col}'><b>{dot} {_esc(s.get('tag', ''))}:</b></font> {_esc(s.get('detail', ''))}", s_small))

    # 8. Checklist Presencial + Anotações
    if checklist:
        story.append(Paragraph("5. Checklist Presencial para a Visita", s_sec))
        for item in checklist[:8]:
            story.append(Paragraph(f"☐ <b>[{_esc(item.get('cat', ''))}]</b> {_esc(item.get('label', ''))}", s_small))

    if notes:
        story.append(Paragraph("6. Anotações de Campo", s_sec))
        story.append(Paragraph(_esc(notes).replace("\n", "<br/>"), s_body))

    story.append(Spacer(1, 5 * mm))
    story.append(Paragraph("Gerado automaticamente pelo Veredito · Dados de mercado FipeZAP + ITBI municipal + auditoria documental.", s_small))

    doc.build(story)
    return buf.getvalue()
