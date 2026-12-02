/**
 * Veredito Multi-Agent Council Engine (Frontend Mirror of backend/agents/).
 * Each category of insights is owned by a dedicated Dot Specialist with its own Knowledge Base;
 * their weighted evaluations synthesize the Final Verdict.
 */

import { formatBRL } from './valuation.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function classifyStance(score, critical = false) {
  if (critical || score < 5.8) return { stance: 'alerta', stanceLabel: 'Alerta' };
  if (score >= 7.6) return { stance: 'aprova', stanceLabel: 'Aprova' };
  return { stance: 'negociar', stanceLabel: 'Negociar' };
}

export const AGENT_ROSTER = [
  {
    id: 'val',
    name: 'Val',
    role: 'Preço & Comparáveis',
    shortRole: 'Preço',
    tagline: 'Audita o valor justo hedônico e cruza com escrituras reais de ITBI.',
    mascotId: 'val',
    accent: '#10A37F',
    accentSoft: '#ECFDF5',
    primaryStory: 'valuation',
    stories: [
      { id: 'valuation', label: 'Preço Justo & Comparáveis' },
      { id: 'itbi', label: 'Escrituras Reais (ITBI)' },
    ],
    weights: { moradia: 0.30, investimento: 0.30 },
    knowledgeBase: {
      domain: 'Avaliação Hedônica & Cartório (ITBI)',
      sources: ['FipeZAP · 144 bairros', 'Escrituras ITBI (P25–P75)', 'Hedônico v2'],
    },
  },
  {
    id: 'caco',
    name: 'Caco',
    role: 'Caixa, Crédito & Bolso',
    shortRole: 'Caixa',
    tagline: 'Calcula caixa na escritura, parcela SAC/Price, INCC e teto de renda.',
    mascotId: 'caco',
    accent: '#D97706',
    accentSoft: '#FFFBEB',
    primaryStory: 'caixa',
    stories: [
      { id: 'caixa', label: 'Caixa & Parcela' },
      { id: 'bolso', label: 'Cabe no Meu Bolso?' },
      { id: 'condominio', label: 'Condomínio & IPTU' },
    ],
    weights: { moradia: 0.20, investimento: 0.15 },
    knowledgeBase: {
      domain: 'Engenharia Financeira & Orçamento',
      sources: ['ITBI Municipal (2%–3%)', 'BCB Selic/INCC', 'SBPE 5 Bancos · Regra 30%'],
    },
  },
  {
    id: 'bia',
    name: 'Bia',
    role: 'Reforma & Obra',
    shortRole: 'Obra',
    tagline: 'Estima o custo real de obra por m² e audita acabamentos nas fotos.',
    mascotId: 'bia',
    accent: '#E11D48',
    accentSoft: '#FFF1F2',
    primaryStory: 'reforma',
    stories: [{ id: 'reforma', label: 'Reforma & All-In' }],
    weights: { moradia: 0.10, investimento: 0.10 },
    knowledgeBase: {
      domain: 'Engenharia Civil & IA Visual',
      sources: ['SINAPI / CUB-m²', 'Depreciação por idade', 'IA Visual de fotos'],
    },
  },
  {
    id: 'leo',
    name: 'Léo',
    role: 'Bairro & Geo-Risco',
    shortRole: 'Bairro',
    tagline: 'Mapeia mobilidade a pé, alertas de quadra e Censo IBGE 2022.',
    mascotId: 'leo',
    accent: '#0284C7',
    accentSoft: '#F0F9FF',
    primaryStory: 'localizacao',
    stories: [
      { id: 'localizacao', label: 'Localização & Mini-Mapa' },
      { id: 'liquidez', label: 'Liquidez & Censo IBGE' },
    ],
    weights: { moradia: 0.20, investimento: 0.15 },
    knowledgeBase: {
      domain: 'Urbanismo, OSM & Demografia IBGE',
      sources: ['OpenStreetMap 500m/800m', 'Geo-Risco de quadra', 'Censo IBGE 2022'],
    },
  },
  {
    id: 'rafa',
    name: 'Rafa',
    role: 'Yield & Temporada',
    shortRole: 'Yield',
    tagline: 'Compara aluguel líquido, CDI do BCB e sazonalidade Short-Stay 12m.',
    mascotId: 'rafa',
    accent: '#7C3AED',
    accentSoft: '#F5F3FF',
    primaryStory: 'yield',
    stories: [
      { id: 'yield', label: 'Yield & Comprar vs Alugar' },
      { id: 'shortstay', label: 'Short-Stay (Airbnb)' },
    ],
    weights: { moradia: 0.10, investimento: 0.20 },
    knowledgeBase: {
      domain: 'Renda Passiva & Short-Stay',
      sources: ['Aluguel/m² local', 'Curva CDI BCB SGS', 'Sazonalidade 12m Airbnb'],
    },
  },
  {
    id: 'julia',
    name: 'Júlia',
    role: 'Jurídico & Barganha',
    shortRole: 'Legal',
    tagline: 'Audita Matrícula/Ata em PDF e calcula sua margem de negociação.',
    mascotId: 'julia',
    accent: '#0F766E',
    accentSoft: '#F0FDFA',
    primaryStory: 'juridico',
    stories: [
      { id: 'juridico', label: 'Segurança Jurídica & PDF' },
      { id: 'negociacao', label: 'Sinais & Poder de Barganha' },
    ],
    weights: { moradia: 0.10, investimento: 0.10 },
    knowledgeBase: {
      domain: 'Due-Diligence & Negociação',
      sources: ['Auditoria Matrícula/Ata PDF', 'Radar de preço', 'Matriz de Barganha'],
    },
  },
];

export function getAgentByStoryId(storyId) {
  return AGENT_ROSTER.find((a) => a.stories.some((s) => s.id === storyId)) || AGENT_ROSTER[0];
}

export function evaluateAgentCouncil(ev) {
  const {
    property: p,
    neighborhood: nb,
    valuation: v,
    cash,
    incc,
    financing: fin,
    affordability: aff,
    rental,
    reforma,
    shortStay,
    lotGeoRisk,
    walkScore,
    scores,
    criteria,
    negotiation,
    signals,
    goal,
  } = ev;

  const critMap = Object.fromEntries((criteria || []).map((c) => [c.id, c]));
  const isInv = goal === 'investimento';

  // 1. VAL — Preço & Comparáveis
  const valMeta = AGENT_ROSTER[0];
  const valScore = clamp(Number(critMap.fin?.score ?? (8.8 - v.diffFairPct * 0.16)), 3.0, 9.8);
  const valStance = classifyStance(valScore, v.diffFairPct > 20);
  const valDiffSign = v.diffFairPct > 0 ? '+' : '';
  const valOpinion =
    v.diffFairPct <= -5
      ? `O pedido (${formatBRL(p.preco)}) está ${Math.abs(v.diffFairPct)}% abaixo do valor justo hedônico (${formatBRL(v.fairMid)}) — excelente margem.`
      : v.diffFairPct <= 5
      ? `Preço colado na faixa real P25–P75 de ${p.bairro} (${formatBRL(v.fairP25)} a ${formatBRL(v.fairP75)}); ainda vale negociar 5–7%.`
      : `Pede ${formatBRL(p.preco - v.fairMid)} acima do justo (${valDiffSign}${v.diffFairPct}%). Recomendo ancorar a oferta perto de ${formatBRL(negotiation.anchorOffer)}.`;

  // 2. CACO — Caixa, Crédito & Bolso
  const cacoMeta = AGENT_ROSTER[1];
  let cacoScore = 8.4;
  if (rental.pesoSobreAlug >= 32) cacoScore -= 1.3;
  else if (rental.pesoSobreAlug >= 25) cacoScore -= 0.4;
  if (incc?.active) cacoScore -= 0.4;
  if (aff.active && aff.comprometimentoPct > 35) cacoScore -= 2.0;
  else if (aff.active && aff.comprometimentoPct > 30) cacoScore -= 0.9;
  cacoScore = clamp(Number(cacoScore.toFixed(1)), 3.0, 9.6);
  const cacoStance = classifyStance(cacoScore, aff.active && aff.comprometimentoPct > 40);
  const cacoOpinion =
    aff.active && aff.comprometimentoPct > 30
      ? `Compromete ${aff.comprometimentoPct}% da sua renda (teto ideal 30%). Seu teto pessoal confortável é ${formatBRL(aff.personalMaxPrice || p.preco)}.`
      : rental.pesoSobreAlug >= 30
      ? `Caixa inicial de ${formatBRL(cash.totalCaixaHoje)} e parcela de ${formatBRL(fin.parcAtiva)}/mês, mas o fixo (${formatBRL(rental.custoFixoMes)}/mês) pesa ${rental.pesoSobreAlug}% do aluguel.`
      : `Você precisa de ${formatBRL(cash.totalCaixaHoje)} na escritura e parcela inicial de ${formatBRL(fin.parcAtiva)}/mês (${fin.sistema.toUpperCase()}).`;

  // 3. BIA — Reforma & Obra
  const biaMeta = AGENT_ROSTER[2];
  const refPct = Number(((reforma.reformaTotal / Math.max(1, p.preco)) * 100).toFixed(1));
  const activeItems = reforma.items.filter((i) => i.active).length;
  const biaScore = clamp(Number((9.0 - refPct * 0.22).toFixed(1)), 4.5, 9.5);
  const biaStance = classifyStance(biaScore);
  const biaOpinion =
    refPct <= 6.5
      ? `Obra leve estimada em ${formatBRL(reforma.reformaTotal)} (${activeItems} de 6 itens). Baixo risco de estouro no orçamento All-In.`
      : refPct <= 11
      ? `Reserve ${formatBRL(reforma.reformaTotal)} (${refPct}% do imóvel) para deixar pronto para morar antes de fechar a proposta.`
      : `Reforma pesada de ${formatBRL(reforma.reformaTotal)} (${refPct}% do valor). Use esse orçamento para abater diretamente do preço pedido.`;

  // 4. LÉO — Bairro, Mobilidade & Geo-Risco
  const leoMeta = AGENT_ROSTER[3];
  const geoFlags = [
    lotGeoRisk?.noiseLevel === 'alto' ? 'Ruído arterial elevado' : null,
    lotGeoRisk?.verticalizationRisk === 'alto' ? 'Alta verticalização ZEU' : null,
    lotGeoRisk?.flightCorridor ? 'Corredor aéreo próximo' : null,
    lotGeoRisk?.microFloodRisk === 'atencao' ? 'Atenção de drenagem local' : null,
  ].filter(Boolean);
  const leoScore = clamp(Number(((walkScore / 10) - geoFlags.length * 0.4).toFixed(1)), 4.0, 9.8);
  const leoStance = classifyStance(leoScore, geoFlags.length >= 3);
  const leoOpinion =
    walkScore >= 85 && geoFlags.length === 0
      ? `Walk Score ${walkScore}/100 em ${p.bairro} com liquidez ${scores.liquidezVelocidade.split(' ')[0].toLowerCase()} e quadra sem alertas críticos.`
      : geoFlags.length > 0
      ? `Walk Score ${walkScore}/100 em ${p.bairro}, mas vale checar na visita: ${geoFlags[0].toLowerCase()}.`
      : `Entorno funcional em ${p.bairro} (Walk Score ${walkScore}/100) com perfil ${nb.demandLabel || 'residencial'} segundo Censo IBGE 2022.`;

  // 5. RAFA — Yield & Short-Stay
  const rafaMeta = AGENT_ROSTER[4];
  const rafaScore = clamp(Number((4.6 + rental.yieldLiqAa * 0.72).toFixed(1)), 3.8, 9.6);
  const rafaStance = classifyStance(rafaScore);
  const rafaOpinion =
    rental.yieldLiqAa >= 5.5
      ? `Yield líquido forte de ${rental.yieldLiqAa}% a.a. (aluguel ~${formatBRL(rental.alugMes)}/mês) e potencial Short-Stay de ${formatBRL(shortStay.liquidoMes)}/mês.`
      : rental.yieldLiqAa >= 4.4
      ? `Aluguel entrega ${rental.yieldLiqAa}% líquidos ao ano (break-even ${rental.breakEvenYears} anos); Short-Stay pode elevar para ${formatBRL(shortStay.liquidoMes)}/mês.`
      : `Yield de ${rental.yieldLiqAa}% a.a. fica comprimido frente ao CDI atual — para investimento, só compensa negociando forte na entrada.`;

  // 6. JÚLIA — Jurídico & Negociação
  const juliaMeta = AGENT_ROSTER[5];
  const docAudits = p.qa?.docAudits || [];
  const criticalDocs = docAudits.flatMap((d) => (d.findings || []).filter((f) => f.severity === 'critical'));
  const juliaScore = clamp(Number(critMap.jur?.score ?? (criticalDocs.length ? 4.5 : 8.2)), 2.5, 9.5);
  const juliaStance = classifyStance(juliaScore, criticalDocs.length > 0);
  const juliaOpinion =
    criticalDocs.length > 0
      ? `Alerta crítico em PDF (${criticalDocs[0].title || 'ônus/risco'}): não assine sinal antes de regularizar em cartório.`
      : docAudits.length > 0
      ? `${docAudits.length} PDF(s) auditado(s) sem bloqueios. Com ${signals.length} sinais de mercado, proponho ancorar em -${negotiation.anchorDiscPct}%.`
      : `Vejo margem para abrir oferta em ${formatBRL(negotiation.anchorOffer)} (-${negotiation.anchorDiscPct}%). Suba a Matrícula e Ata em PDF antes do sinal.`;

  const agents = [
    {
      ...valMeta,
      score: Number(valScore.toFixed(1)),
      ...valStance,
      opinion: valOpinion,
      keyMetricLabel: 'Valor justo hedônico',
      keyMetricValue: formatBRL(v.fairMid),
      secondaryMeta: `${valDiffSign}${v.diffFairPct}% vs justo`,
      weight: isInv ? valMeta.weights.investimento : valMeta.weights.moradia,
    },
    {
      ...cacoMeta,
      score: cacoScore,
      ...cacoStance,
      opinion: cacoOpinion,
      keyMetricLabel: 'Caixa hoje · Parcela',
      keyMetricValue: formatBRL(cash.totalCaixaHoje),
      secondaryMeta: `${formatBRL(fin.parcAtiva)}/mês`,
      weight: isInv ? cacoMeta.weights.investimento : cacoMeta.weights.moradia,
    },
    {
      ...biaMeta,
      score: biaScore,
      ...biaStance,
      opinion: biaOpinion,
      keyMetricLabel: 'Reforma estimada',
      keyMetricValue: formatBRL(reforma.reformaTotal),
      secondaryMeta: `${activeItems}/6 itens ativos`,
      weight: isInv ? biaMeta.weights.investimento : biaMeta.weights.moradia,
    },
    {
      ...leoMeta,
      score: leoScore,
      ...leoStance,
      opinion: leoOpinion,
      keyMetricLabel: 'Walk Score',
      keyMetricValue: `${walkScore}/100`,
      secondaryMeta: geoFlags.length ? `${geoFlags.length} alerta(s) quadra` : 'Quadra sem alertas',
      weight: isInv ? leoMeta.weights.investimento : leoMeta.weights.moradia,
    },
    {
      ...rafaMeta,
      score: rafaScore,
      ...rafaStance,
      opinion: rafaOpinion,
      keyMetricLabel: 'Yield líquido',
      keyMetricValue: `${rental.yieldLiqAa}% a.a.`,
      secondaryMeta: `Airbnb ${formatBRL(shortStay.liquidoMes)}/mês`,
      weight: isInv ? rafaMeta.weights.investimento : rafaMeta.weights.moradia,
    },
    {
      ...juliaMeta,
      score: Number(juliaScore.toFixed(1)),
      ...juliaStance,
      opinion: juliaOpinion,
      keyMetricLabel: 'Margem de barganha',
      keyMetricValue: `-${negotiation.anchorDiscPct}%`,
      secondaryMeta: docAudits.length ? `${docAudits.length} PDF(s) auditados` : 'Auditar PDFs',
      weight: isInv ? juliaMeta.weights.investimento : juliaMeta.weights.moradia,
    },
  ];

  const sumWeightMor = agents.reduce((acc, a) => acc + a.weights.moradia, 0) || 1;
  const sumWeightInv = agents.reduce((acc, a) => acc + a.weights.investimento, 0) || 1;
  const consensusMoradia = Number((agents.reduce((acc, a) => acc + a.score * a.weights.moradia, 0) / sumWeightMor).toFixed(1));
  const consensusInvestimento = Number((agents.reduce((acc, a) => acc + a.score * a.weights.investimento, 0) / sumWeightInv).toFixed(1));
  const consensusScore = isInv ? consensusInvestimento : consensusMoradia;

  const votes = {
    aprova: agents.filter((a) => a.stance === 'aprova').length,
    negociar: agents.filter((a) => a.stance === 'negociar').length,
    alerta: agents.filter((a) => a.stance === 'alerta').length,
  };
  const dissenting = agents.filter((a) => a.stance === 'alerta').map((a) => a.name);
  const sortedDesc = [...agents].sort((a, b) => b.score - a.score);
  const topAgent = sortedDesc[0];
  const lowAgent = sortedDesc[sortedDesc.length - 1];

  const consensusLine =
    votes.alerta > 0
      ? `${votes.aprova} aprovam · ${votes.negociar} sugerem negociar · ${votes.alerta} em alerta`
      : votes.negociar > 0
      ? `${votes.aprova} de 6 especialistas aprovam · ${votes.negociar} sugerem negociar`
      : `Consenso unânime: 6 de 6 especialistas aprovam este imóvel`;

  // Rich human executive explanation answering "why this verdict and why this target offer?"
  const priceReason =
    v.diffFairPct <= -2
      ? `O preço pedido (${formatBRL(p.preco)}) já está ${Math.abs(v.diffFairPct)}% abaixo do valor justo hedônico (${formatBRL(v.fairMid)})`
      : v.diffFairPct <= 4
      ? `O preço pedido (${formatBRL(p.preco)}) está alinhado ao valor justo hedônico (${formatBRL(v.fairMid)})`
      : `O preço pedido (${formatBRL(p.preco)}) está ${v.diffFairPct}% acima do valor justo hedônico (${formatBRL(v.fairMid)})`;

  const marginWhy =
    p.est === 'lancamento' || p.est === 'em_obras'
      ? `Mesmo assim, por ser ${p.est === 'lancamento' ? 'lançamento' : 'em obras'}, os especialistas recomendam negociar para ${formatBRL(negotiation.anchorOffer)} para absorver INCC, escritura e reforma inicial (${formatBRL(reforma.reformaTotal)}).`
      : v.diffFairPct <= 2
      ? `Ainda assim, sugerimos abrir proposta em ${formatBRL(negotiation.anchorOffer)} (-${negotiation.anchorDiscPct}%) para proteger seu caixa com escritura, ITBI e reforma (${formatBRL(reforma.reformaTotal)}).`
      : `Por isso, a recomendação é ancorar a proposta em ${formatBRL(negotiation.anchorOffer)} (-${negotiation.anchorDiscPct}%) para não pagar sobrepreço frente aos comparáveis locais.`;

  const executiveNarrative = `${priceReason}. O principal ponto positivo vem de ${topAgent.name} (${topAgent.role}, ${topAgent.score.toFixed(1)}/10), enquanto ${lowAgent.name} (${lowAgent.role}, ${lowAgent.score.toFixed(1)}/10) pede maior cautela. ${marginWhy}`;

  const pros = [];
  if (v.diffFairPct <= 0) pros.push(`Preço ${Math.abs(v.diffFairPct)}% abaixo da média hedônica do bairro (${formatBRL(v.fairMid)}).`);
  if (walkScore >= 82) pros.push(`Boa localização a pé (Walk Score ${walkScore}/100) com serviços próximos.`);
  if (rental.yieldLiqAa >= 5.0) pros.push(`Retorno de aluguel acima da média (${rental.yieldLiqAa}% líq. a.a., ~${formatBRL(rental.alugMes)}/mês).`);
  if (pros.length < 2) pros.push(`${topAgent.name} destaca ${topAgent.role.toLowerCase()} com nota ${topAgent.score.toFixed(1)}/10 (${topAgent.keyMetricValue}).`);

  const watchouts = [];
  if (v.diffFairPct > 4) watchouts.push(`Sobrepreço de +${v.diffFairPct}% (${formatBRL(p.preco - v.fairMid)}) acima dos comparáveis.`);
  if (incc?.active) watchouts.push(`Saldo devedor corrigido pelo INCC até a entrega (+${formatBRL(incc.extraInccCost)} estimados).`);
  if (refPct >= 8) watchouts.push(`Reforma estimada em ${formatBRL(reforma.reformaTotal)} (${refPct}% do valor) pesa no caixa inicial.`);
  if (rental.pesoSobreAlug >= 28) watchouts.push(`Condomínio + IPTU (${formatBRL(rental.custoFixoMes)}/mês) consomem ${rental.pesoSobreAlug}% do aluguel.`);
  if (geoFlags.length > 0) watchouts.push(`Entorno exige atenção na visita: ${geoFlags[0].toLowerCase()}.`);
  if (criticalDocs.length > 0) watchouts.push(`Risco jurídico crítico em PDF: ${criticalDocs[0].title || 'verificar matrícula'}.`);
  if (watchouts.length === 0) watchouts.push(`Valide Matrícula atualizada e Ata de Condomínio antes de pagar sinal.`);

  const synthesisNote = `${topAgent.name} (${topAgent.score.toFixed(1)}) lidera a avaliação; ${lowAgent.name} (${lowAgent.score.toFixed(1)}) é o principal ponto de cautela.`;

  return {
    consensusScore,
    consensusMoradia,
    consensusInvestimento,
    votes,
    dissenting,
    consensusLine,
    synthesisNote,
    executiveNarrative,
    pros: pros.slice(0, 3),
    watchouts: watchouts.slice(0, 3),
    agents,
  };
}
