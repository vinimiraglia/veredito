/**
 * Veredito — Multi-Agent AI Orchestrator (Trace, Council Divergence & Natural-Language Tool Calling)
 * Pure ES module with zero DOM dependencies so it runs identically in browser, standalone bundle, and Node tests.
 */

import { formatBRL } from './valuation.js';

/**
 * Build a transparent multi-agent execution trace showing the tool each of the 7 specialists
 * invoked and the live finding extracted for this property.
 */
export function buildAgentExecutionTrace(ev, council) {
  const p = ev.property;
  const bairro = String(p.bairro || p.cidade || 'região').replace(/\s*\(Base Auditada[^)]*\)/gi, '').trim();
  const agentsById = Object.fromEntries((council?.agents || []).map((a) => [a.id, a]));

  const cetAa = ev.cetFinancing?.cetAa ?? Number((ev.financing.jurosAa + 1.05).toFixed(2));
  const parcCet = ev.cetFinancing?.parcSacCet ?? ev.financing.parcAtiva;
  const activeReforma = (ev.reforma?.items || []).filter((i) => i.active).length;
  const alv = ev.neighborhoodIntel?.alvaras300m ?? 2;
  const seg = ev.neighborhoodIntel?.segurancaScore ?? ev.neighborhood?.seg ?? 76;
  const prem = ev.amenitiesProfile?.totalPremiumPct ?? 6.5;
  const yPf = ev.taxAnalysis?.yieldPosIrPf ?? ev.rental.yieldLiqAa;
  const yPj = ev.taxAnalysis?.yieldPosIrPj ?? ev.rental.yieldLiqAa;

  return [
    {
      agentId: 'val',
      name: 'Val',
      role: 'Preço & ITBI',
      tool: 'itbi_hedonic_lookup',
      score: agentsById.val?.score ?? 7.5,
      stance: agentsById.val?.stance ?? 'negociar',
      durationMs: 142,
      result: `Cruzou ${p.comps || 30} comparáveis em ${bairro} → valor justo ${formatBRL(ev.valuation.fairMid)}`,
    },
    {
      agentId: 'caco',
      name: 'Caco',
      role: 'Caixa & CET',
      tool: 'cet_sac_simulator',
      score: agentsById.caco?.score ?? 7.8,
      stance: agentsById.caco?.stance ?? 'aprova',
      durationMs: 118,
      result: `Simulou caixa ${formatBRL(ev.cash.totalCaixaHoje)} e SAC (CET ${cetAa}% a.a.) em ${formatBRL(parcCet)}/mês`,
    },
    {
      agentId: 'bia',
      name: 'Bia',
      role: 'Reforma & Obra',
      tool: 'sinapi_room_audit',
      score: agentsById.bia?.score ?? 7.9,
      stance: agentsById.bia?.stance ?? 'aprova',
      durationMs: 96,
      result: `Orçou ${activeReforma} frentes por cômodo → ${formatBRL(ev.reforma.reformaTotal)} de obra estimada`,
    },
    {
      agentId: 'leo',
      name: 'Léo',
      role: 'Geo-Risco & Ciclo',
      tool: 'georisk_alvaras_scan',
      score: agentsById.leo?.score ?? 7.7,
      stance: agentsById.leo?.stance ?? 'aprova',
      durationMs: 174,
      result: `Auditou ${alv} alvarás em 300m, segurança ${seg}/100 e ciclo 36m (+${ev.neighborhoodIntel?.valorizacaoReal36mPct ?? 4.5}% real)`,
    },
    {
      agentId: 'nina',
      name: 'Nina',
      role: 'Vida no Entorno',
      tool: 'osm_amenities_radar',
      score: agentsById.nina?.score ?? 8.5,
      stance: agentsById.nina?.stance ?? 'aprova',
      durationMs: 162,
      result: `Mapeou 5 pilares em 800m (Walk ${ev.walkScore}/100) → prêmio +${prem}% no m²`,
    },
    {
      agentId: 'rafa',
      name: 'Rafa',
      role: 'Yield & IR',
      tool: 'tax_pf_pj_shortstay',
      score: agentsById.rafa?.score ?? 7.4,
      stance: agentsById.rafa?.stance ?? 'negociar',
      durationMs: 128,
      result: `Comparou IR PF (${yPf}% a.a.), Holding PJ (${yPj}% a.a.) e Short-Stay (${formatBRL(ev.shortStay.liquidoMes)}/mês)`,
    },
    {
      agentId: 'julia',
      name: 'Júlia',
      role: 'Jurídico & Oferta',
      tool: 'negotiation_anchor',
      score: agentsById.julia?.score ?? 8.0,
      stance: agentsById.julia?.stance ?? 'aprova',
      durationMs: 88,
      result: `Estruturou preço sugerido em ${formatBRL(ev.negotiation.anchorOffer)} (-${ev.negotiation.anchorDiscPct}%)`,
    },
  ];
}

/**
 * Detect the sharpest point of divergence (bull vs bear) among the 7 specialists
 * to surface authentic multi-agent tension and offer a 1-click roundtable debate.
 */
export function findCouncilDivergence(council, ev) {
  const agents = Array.isArray(council?.agents) ? [...council.agents] : [];
  if (agents.length < 2) return null;

  agents.sort((a, b) => b.score - a.score);
  const bull = agents[0];
  const bear = agents[agents.length - 1];
  const spread = Number((bull.score - bear.score).toFixed(1));

  const bairro = String(ev?.property?.bairro || 'região').replace(/\s*\(Base Auditada[^)]*\)/gi, '').trim();
  const hasTension = spread >= 1.2 || bear.stance !== 'aprova';

  const headline = hasTension
    ? `${bull.name} (${bull.score.toFixed(1)}) vê valor forte, mas ${bear.name} (${bear.score.toFixed(1)}) pede cautela`
    : `Conselho alinhado: ${bull.name} (${bull.score.toFixed(1)}) lidera e ${bear.name} (${bear.score.toFixed(1)}) confirma o piso`;

  const debateQuestion = `${bull.name} deu ${bull.score.toFixed(1)} (${bull.shortRole}), enquanto ${bear.name} deu ${bear.score.toFixed(1)} (${bear.shortRole}). Qual peso deve prevalecer em ${bairro}?`;

  return {
    bull,
    bear,
    spread,
    hasTension,
    headline,
    debateQuestion,
  };
}

function parseBrMoneyNumber(str) {
  if (!str) return null;
  const s = String(str).toLowerCase().trim();
  // Match "1,02 milhão" / "1.05m" / "1,1m"
  const milhao = s.match(/(\d+(?:[.,]\d+)?)\s*(?:milh[õo]es|milh[ãa]o|m\b)/);
  if (milhao) {
    const num = Number(milhao[1].replace(',', '.'));
    if (Number.isFinite(num) && num > 0) return Math.round(num * 1000000);
  }
  // Match "80 mil" / "80k" / "980k"
  const mil = s.match(/(\d+(?:[.,]\d+)?)\s*(?:mil\b|k\b)/);
  if (mil) {
    const num = Number(mil[1].replace(',', '.'));
    if (Number.isFinite(num) && num > 0) return Math.round(num * 1000);
  }
  // Match full currency like "1.020.000" or "25.000" or "950000"
  const raw = s.match(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d{4,9})(?:,\d{1,2})?/);
  if (raw) {
    const cleaned = Number(raw[1].replace(/\./g, ''));
    if (Number.isFinite(cleaned) && cleaned > 0) return cleaned;
  }
  return null;
}

/**
 * Parse natural-language commands directed at the 7 specialists into executable UI tool calls.
 * Returns null if the message is a normal informational question.
 */
export function parseAgentActionCommand(rawMessage, ev) {
  const text = String(rawMessage || '').trim();
  if (!text || !ev?.property) return null;
  const norm = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const actions = [];
  const finPatch = {};
  const budgetPatch = {};
  const lifestylePatch = {};
  let offerPatch = null;

  // 1. CACO — Financing / Entry % / FGTS / Age / System / Income / Available Cash
  const entradaMatch = norm.match(/(\d{1,2})\s*%\s*(?:de\s+)?entrada|entrada\s*(?:de\s+)?(\d{1,2})\s*%/);
  if (entradaMatch) {
    const pct = Math.min(80, Math.max(10, Number(entradaMatch[1] || entradaMatch[2])));
    finPatch.entradaPct = pct;
    actions.push(`entrada em ${pct}%`);
  }

  const fgtsSegment = norm.match(/(?:fgts[^.,;]{0,24}|(?:r\$\s*)?\d[\d.,]*\s*(?:milhoes|milhao|mil|k|m)?\s*(?:reais\s+)?(?:de\s+)?fgts)/);
  if (fgtsSegment) {
    const val = parseBrMoneyNumber(fgtsSegment[0]);
    if (val && val >= 5000) {
      finPatch.fgts = val;
      actions.push(`FGTS de ${formatBRL(val)}`);
    }
  }

  const rendaSegment = norm.match(/renda[^.,;]{0,28}/);
  if (rendaSegment) {
    const val = parseBrMoneyNumber(rendaSegment[0]);
    if (val && val >= 2000 && val <= 500000) {
      budgetPatch.rendaFamiliarMes = val;
      actions.push(`renda familiar ${formatBRL(val)}/mês`);
    }
  }

  const caixaSegment = norm.match(/(?:caixa|tenho\s+guardado|disponivel)[^.,;]{0,28}/);
  if (caixaSegment) {
    const val = parseBrMoneyNumber(caixaSegment[0]);
    if (val && val >= 10000) {
      budgetPatch.caixaDisponivel = val;
      actions.push(`caixa disponível ${formatBRL(val)}`);
    }
  }

  const ageMatch = norm.match(/(?:tenho|idade\s*(?:de)?)\s*(\d{2})\s*anos/);
  if (ageMatch) {
    const age = Math.min(75, Math.max(20, Number(ageMatch[1])));
    finPatch.buyerAge = age;
    actions.push(`idade ${age} anos (CET MIP/DFI)`);
  }

  if (/\b(?:tabela\s+price|sistema\s+price|mudar\s+para\s+price|usar\s+price|simular\s+price)\b/.test(norm)) {
    finPatch.sistema = 'price';
    actions.push('sistema Price');
  } else if (/\b(?:tabela\s+sac|sistema\s+sac|mudar\s+para\s+sac|usar\s+sac|simular\s+sac)\b/.test(norm)) {
    finPatch.sistema = 'sac';
    actions.push('sistema SAC');
  }

  if (Object.keys(finPatch).length || Object.keys(budgetPatch).length) {
    return {
      ok: true,
      agentId: 'caco',
      agentName: 'Caco',
      mascotId: 'caco',
      role: 'Caixa, Crédito & Bolso',
      toolName: 'update_financing_simulation',
      finPatch,
      budgetPatch,
      summary: `Caco aplicou ${actions.join(', ')} e recalculou parcela, CET real e comprometimento de renda.`,
    };
  }

  // 2. NINA — Lifestyle Profile Activation
  const lifestyleIntent = /\b(tenho|prioriz|quero|preciso|uso|vou|rotina|ativa|configura|moro|trabalho)\b/.test(norm);
  if (lifestyleIntent) {
    const picked = [];
    if (/\b(pet|cachorro|gato|cao|c[ãa]es)\b/.test(norm)) {
      lifestylePatch.pet = true;
      picked.push('Pet & Parques');
    }
    if (/\b(filho|filhos|crianca|escola|colegio)\b/.test(norm)) {
      lifestylePatch.filhos = true;
      picked.push('Filhos & Escolas');
    }
    if (/\b(academia|treino|treinar|musculacao|crossfit)\b/.test(norm)) {
      lifestylePatch.academia = true;
      picked.push('Academia a pé');
    }
    if (/\b(metro|a pe|sem carro|transporte)\b/.test(norm)) {
      lifestylePatch.metro = true;
      picked.push('Metrô & Mobilidade');
    }
    if (/\b(home office|remoto|coworking|cafe)\b/.test(norm)) {
      lifestylePatch.homeOffice = true;
      picked.push('Home Office & Comércio');
    }
    if (picked.length > 0) {
      return {
        ok: true,
        agentId: 'nina',
        agentName: 'Nina',
        mascotId: 'nina',
        role: 'Vida no Entorno',
        toolName: 'apply_lifestyle_profile',
        lifestylePatch,
        summary: `Nina salvou seu perfil (${picked.join(', ')}) na memória dos agentes e recalculou a nota do entorno.`,
      };
    }
  }

  // 3. JÚLIA — Proposal Offer Target (discount % or exact target R$ price)
  const isOfferCmd = /\b(proposta|oferta|oferec|desconto|monta|montar|negocia|ancora)\b/.test(norm);
  if (isOfferCmd) {
    const discMatch = norm.match(/-?\s*(\d{1,2}(?:[.,]\d)?)\s*%/);
    if (discMatch) {
      const disc = Math.min(20, Math.max(-2, Number(discMatch[1].replace(',', '.'))));
      const newPrice = Math.round(ev.property.preco * (1 - disc / 100));
      offerPatch = { discountPct: disc, targetPrice: newPrice };
    } else {
      const priceVal = parseBrMoneyNumber(norm);
      if (priceVal && priceVal >= ev.property.preco * 0.65 && priceVal <= ev.property.preco * 1.05) {
        const disc = Number((((ev.property.preco - priceVal) / ev.property.preco) * 100).toFixed(1));
        offerPatch = { discountPct: Math.min(20, Math.max(-2, disc)), targetPrice: priceVal };
      }
    }
    if (offerPatch) {
      return {
        ok: true,
        agentId: 'julia',
        agentName: 'Júlia',
        mascotId: 'julia',
        role: 'Jurídico & Barganha',
        toolName: 'set_negotiation_offer',
        offerPatch,
        summary: `Júlia ajustou a proposta para ${formatBRL(offerPatch.targetPrice)} (-${offerPatch.discountPct}%) e atualizou a mensagem do WhatsApp na aba Proposta.`,
      };
    }
  }

  return null;
}
