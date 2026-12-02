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
    tagline: 'Audita o valor justo hedônico, escrituras ITBI e duplicidades entre portais.',
    mascotId: 'val',
    accent: '#111111',
    accentSoft: '#F7F7F7',
    primaryStory: 'valuation',
    stories: [
      { id: 'valuation', label: 'Preço Justo & Radar' },
      { id: 'itbi', label: 'Escrituras Reais (ITBI)' },
    ],
    weights: { moradia: 0.25, investimento: 0.26 },
    knowledgeBase: {
      domain: 'Avaliação Hedônica, Cartório (ITBI) & Radar Cross-Portal',
      sources: ['FipeZAP · 144 bairros', 'Escrituras ITBI (P25–P75)', 'Hedônico v2 & Cross-Portal'],
    },
  },
  {
    id: 'caco',
    name: 'Caco',
    role: 'Caixa, Crédito & Bolso',
    shortRole: 'Caixa',
    tagline: 'Calcula caixa na escritura, CET real (MIP/DFI), amortização FGTS e renda.',
    mascotId: 'caco',
    accent: '#111111',
    accentSoft: '#F7F7F7',
    primaryStory: 'caixa',
    stories: [
      { id: 'caixa', label: 'Caixa, CET & FGTS' },
      { id: 'bolso', label: 'Cabe no Meu Bolso?' },
      { id: 'condominio', label: 'Condomínio & IPTU' },
    ],
    weights: { moradia: 0.17, investimento: 0.13 },
    knowledgeBase: {
      domain: 'Engenharia Financeira, CET Real (MIP/DFI) & Amortização FGTS',
      sources: ['ITBI Municipal + CET Real', 'BCB Selic/INCC', 'Amortização FGTS · Regra 30%'],
    },
  },
  {
    id: 'bia',
    name: 'Bia',
    role: 'Reforma & Obra',
    shortRole: 'Obra',
    tagline: 'Orça reforma por cômodo (SINAPI/Vision AI) e audita risco da incorporadora.',
    mascotId: 'bia',
    accent: '#111111',
    accentSoft: '#F7F7F7',
    primaryStory: 'reforma',
    stories: [{ id: 'reforma', label: 'Reforma por Cômodo & Obra' }],
    weights: { moradia: 0.10, investimento: 0.09 },
    knowledgeBase: {
      domain: 'Engenharia Civil, Vision AI por Cômodo & Risco de Obra',
      sources: ['SINAPI / CUB-m² por cômodo', 'Score de Incorporadora', 'IA Visual de fotos'],
    },
  },
  {
    id: 'leo',
    name: 'Léo',
    role: 'Geo-Risco & Ciclo 36m',
    shortRole: 'Geo-Risco',
    tagline: 'Audita segurança SSP/ISP, alvarás de obra (300m) e valorização real em 36m.',
    mascotId: 'leo',
    accent: '#111111',
    accentSoft: '#F7F7F7',
    primaryStory: 'localizacao',
    stories: [
      { id: 'localizacao', label: 'Geo-Risco & Alvarás 300m' },
      { id: 'liquidez', label: 'Liquidez & Censo IBGE' },
    ],
    weights: { moradia: 0.14, investimento: 0.12 },
    knowledgeBase: {
      domain: 'Geodados Oficiais por Lote, Segurança & Ciclo Imobiliário',
      sources: ['Alvarás 300m & Geo-Risco', 'Segurança SSP/ISP', 'Ciclo 36m vs IPCA · IBGE 2022'],
    },
  },
  {
    id: 'nina',
    name: 'Nina',
    role: 'Vida no Entorno',
    shortRole: 'Entorno',
    tagline: 'Mapeia academias, parques, escolas, shoppings e quanto isso valoriza o imóvel.',
    mascotId: 'nina',
    accent: '#111111',
    accentSoft: '#F7F7F7',
    primaryStory: 'entorno',
    stories: [{ id: 'entorno', label: 'Lugares & Conveniências' }],
    weights: { moradia: 0.14, investimento: 0.11 },
    knowledgeBase: {
      domain: 'Estilo de Vida, Amenidades & Valorização por Conveniência',
      sources: ['OpenStreetMap Amenidades (500m–1km)', 'Prêmio Parques & Escolas', 'Academias, Shoppings & Mercados'],
    },
  },
  {
    id: 'rafa',
    name: 'Rafa',
    role: 'Yield & Tributação',
    shortRole: 'Yield',
    tagline: 'Calcula yield pós-IR (PF vs PJ), ganho de capital, CDI e Short-Stay 12m.',
    mascotId: 'rafa',
    accent: '#111111',
    accentSoft: '#F7F7F7',
    primaryStory: 'yield',
    stories: [
      { id: 'yield', label: 'Yield Pós-IR (PF vs PJ)' },
      { id: 'shortstay', label: 'Short-Stay (Airbnb)' },
    ],
    weights: { moradia: 0.10, investimento: 0.19 },
    knowledgeBase: {
      domain: 'Renda Passiva, Tributação Real (PF/PJ) & Short-Stay',
      sources: ['IR PF Carnê-Leão vs PJ 11,33%', 'Curva CDI BCB SGS', 'Sazonalidade 12m Airbnb'],
    },
  },
  {
    id: 'julia',
    name: 'Júlia',
    role: 'Jurídico & Barganha',
    shortRole: 'Legal',
    tagline: 'Audita Matrícula/Ata em PDF e calcula sua margem de negociação.',
    mascotId: 'julia',
    accent: '#111111',
    accentSoft: '#F7F7F7',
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
    crossPortalRadar,
    cetFinancing,
    taxAnalysis,
    builderRisk,
    neighborhoodIntel,
    amenitiesProfile,
    typologyLiquidity,
  } = ev;

  const critMap = Object.fromEntries((criteria || []).map((c) => [c.id, c]));
  const isInv = goal === 'investimento';

  // 1. VAL — Preço, Comparáveis & Radar Cross-Portal
  const valMeta = AGENT_ROSTER[0];
  const valScore = clamp(Number(critMap.fin?.score ?? (8.8 - v.diffFairPct * 0.16)), 3.0, 9.8);
  const valStance = classifyStance(valScore, v.diffFairPct > 20);
  const valDiffSign = v.diffFairPct > 0 ? '+' : '';
  const dupSpread = crossPortalRadar?.spreadPct ?? 3.5;
  const valOpinion =
    v.diffFairPct <= -5
      ? `O pedido (${formatBRL(p.preco)}) está ${Math.abs(v.diffFairPct)}% abaixo do valor justo hedônico (${formatBRL(v.fairMid)}) — excelente margem.`
      : v.diffFairPct <= 5
      ? `Preço colado na faixa real P25–P75 de ${p.bairro} (${formatBRL(v.fairP25)} a ${formatBRL(v.fairP75)}); radar cross-portal aponta dispersão de até -${dupSpread}%.`
      : `Pede ${formatBRL(p.preco - v.fairMid)} acima do justo (${valDiffSign}${v.diffFairPct}%). Cheque duplicidades no prédio (~${formatBRL(crossPortalRadar?.estimatedLowestPrice || negotiation.anchorOffer)}) e ancore em ${formatBRL(negotiation.anchorOffer)}.`;

  // 2. CACO — Caixa, CET Real (MIP/DFI) & Amortização FGTS
  const cacoMeta = AGENT_ROSTER[1];
  let cacoScore = 8.4;
  if (rental.pesoSobreAlug >= 32) cacoScore -= 1.3;
  else if (rental.pesoSobreAlug >= 25) cacoScore -= 0.4;
  if (incc?.active) cacoScore -= 0.4;
  if (aff.active && aff.comprometimentoPct > 35) cacoScore -= 2.0;
  else if (aff.active && aff.comprometimentoPct > 30) cacoScore -= 0.9;
  cacoScore = clamp(Number(cacoScore.toFixed(1)), 3.0, 9.6);
  const cacoStance = classifyStance(cacoScore, aff.active && aff.comprometimentoPct > 40);
  const cetAa = cetFinancing?.cetAa ?? Number((fin.jurosAa + 1.05).toFixed(2));
  const parcCet = cetFinancing?.parcSacCet ?? fin.parcAtiva;
  const anosExtra = cetFinancing?.fgtsAmort?.anosComExtra ?? 14.5;
  const cacoOpinion =
    aff.active && aff.comprometimentoPct > 30
      ? `Compromete ${aff.comprometimentoPct}% da sua renda (teto ideal 30%). Seu teto pessoal confortável é ${formatBRL(aff.personalMaxPrice || p.preco)}.`
      : rental.pesoSobreAlug >= 30
      ? `Caixa de ${formatBRL(cash.totalCaixaHoje)} e parcela real com CET (${cetAa}% a.a.) em ${formatBRL(parcCet)}/mês; o fixo pesa ${rental.pesoSobreAlug}% do aluguel.`
      : `Caixa de ${formatBRL(cash.totalCaixaHoje)} e 1ª parcela com CET real (${cetAa}% a.a.) em ${formatBRL(parcCet)}/mês. Amortizando FGTS bienal, quita em ${anosExtra} anos.`;

  // 3. BIA — Reforma por Cômodo & Risco de Incorporadora
  const biaMeta = AGENT_ROSTER[2];
  const refPct = Number(((reforma.reformaTotal / Math.max(1, p.preco)) * 100).toFixed(1));
  const activeItems = reforma.items.filter((i) => i.active).length;
  const builderPenalty = builderRisk?.active ? (builderRisk.score < 7.5 ? 0.6 : 0.2) : 0;
  const biaScore = clamp(Number((9.0 - refPct * 0.22 - builderPenalty).toFixed(1)), 4.5, 9.5);
  const biaStance = classifyStance(biaScore);
  const biaOpinion =
    builderRisk?.active
      ? `Obra estimada por cômodo em ${formatBRL(reforma.reformaTotal)} (${activeItems} itens). ${builderRisk.tierLabel} — confirme Patrimônio de Afetação.`
      : refPct <= 6.5
      ? `Obra leve estimada por cômodo em ${formatBRL(reforma.reformaTotal)} (${activeItems} de 6 itens). Baixo risco de estouro no All-In.`
      : refPct <= 11
      ? `Reserve ${formatBRL(reforma.reformaTotal)} (${refPct}% do imóvel) divididos por cômodo para deixar pronto antes de fechar.`
      : `Reforma pesada de ${formatBRL(reforma.reformaTotal)} (${refPct}% do valor). Abata esse orçamento diretamente do preço pedido.`;

  // 4. LÉO — Geo-Risco, Alvarás 300m, Segurança SSP & Ciclo 36m
  const leoMeta = AGENT_ROSTER[3];
  const segScore = neighborhoodIntel?.segurancaScore ?? nb.seg ?? 76;
  const alv300 = neighborhoodIntel?.alvaras300m ?? 2;
  const val36m = neighborhoodIntel?.valorizacaoReal36mPct ?? 4.5;
  const geoFlags = [
    lotGeoRisk?.noiseLevel === 'alto' ? 'Ruído arterial elevado' : null,
    lotGeoRisk?.verticalizationRisk === 'alto' ? `${alv300} alvarás ZEU em 300m (risco de vista)` : null,
    lotGeoRisk?.flightCorridor ? 'Corredor aéreo próximo' : null,
    lotGeoRisk?.microFloodRisk === 'atencao' ? 'Atenção de drenagem local' : null,
  ].filter(Boolean);
  const leoScore = clamp(Number(((segScore / 10) * 0.55 + (walkScore / 10) * 0.45 - geoFlags.length * 0.35).toFixed(1)), 4.0, 9.7);
  const leoStance = classifyStance(leoScore, geoFlags.length >= 3);
  const leoOpinion =
    geoFlags.length === 0 && segScore >= 78
      ? `Segurança setorial ${segScore}/100, valorização real de +${val36m}% acima do IPCA em 36m e quadra sem alertas críticos.`
      : geoFlags.length > 0
      ? `Ciclo real de +${val36m}% (36m) e segurança ${segScore}/100 em ${p.bairro}, mas atenção na visita: ${geoFlags[0].toLowerCase()}.`
      : `Região estável (+${val36m}% real em 36m) com segurança ${segScore}/100 e ${alv300} obra(s) em 300m.`;

  // 5. NINA — Vida no Entorno & Conveniências (Academias, Parques, Escolas, Shoppings)
  const ninaMeta = AGENT_ROSTER[4];
  const ninaPremium = amenitiesProfile?.totalPremiumPct ?? 6.5;
  const ninaScore = clamp(Number((amenitiesProfile?.lifestyleScore ?? (6.0 + (walkScore / 100) * 3.1)).toFixed(1)), 5.0, 9.7);
  const ninaStance = classifyStance(ninaScore);
  const ninaAnchor = amenitiesProfile?.anchorName || nb.st || p.bairro;
  const ninaOpinion =
    ninaScore >= 8.4
      ? `Rotina completa a pé em ${p.bairro}: academias, parques, escolas, mercados/shoppings e ${ninaAnchor} adicionam cerca de +${ninaPremium}% no valor do m².`
      : ninaScore >= 7.4
      ? `Bom mix de conveniências próximas em ${p.bairro} (academias, mercado, escola e ${ninaAnchor}), sustentando prêmio de +${ninaPremium}% no m².`
      : `Entorno mais residencial e dependente de carro para shopping e parques maiores (+${ninaPremium}% de prêmio); valide a rotina a pé na visita.`;

  // 6. RAFA — Yield Pós-IR (PF vs PJ), Ganho de Capital & Short-Stay
  const rafaMeta = AGENT_ROSTER[5];
  const yieldPf = taxAnalysis?.yieldPosIrPf ?? rental.yieldLiqAa;
  const yieldPj = taxAnalysis?.yieldPosIrPj ?? rental.yieldLiqAa;
  const rafaScore = clamp(Number((4.6 + rental.yieldLiqAa * 0.72).toFixed(1)), 3.8, 9.6);
  const rafaStance = classifyStance(rafaScore);
  const rafaOpinion =
    rental.yieldLiqAa >= 5.5
      ? `Yield pós-IR PF de ${yieldPf}% a.a. (${yieldPj}% na Holding PJ) com aluguel ~${formatBRL(rental.alugMes)}/mês e Short-Stay de ${formatBRL(shortStay.liquidoMes)}/mês.`
      : rental.yieldLiqAa >= 4.4
      ? `Rende ${yieldPf}% a.a. após IR PF (${yieldPj}% na PJ · break-even ${rental.breakEvenYears} anos); Short-Stay pode elevar para ${formatBRL(shortStay.liquidoMes)}/mês.`
      : `Yield pós-IR de ${yieldPf}% a.a. fica comprimido frente ao CDI (${rental.cdiLiquidoAa}% líq.) — para investimento, negocie forte na entrada.`;

  // 7. JÚLIA — Jurídico & Negociação
  const juliaMeta = AGENT_ROSTER[6];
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
      secondaryMeta: `${valDiffSign}${v.diffFairPct}% · Radar -${dupSpread}%`,
      weight: isInv ? valMeta.weights.investimento : valMeta.weights.moradia,
    },
    {
      ...cacoMeta,
      score: cacoScore,
      ...cacoStance,
      opinion: cacoOpinion,
      keyMetricLabel: 'Caixa hoje · CET real',
      keyMetricValue: formatBRL(cash.totalCaixaHoje),
      secondaryMeta: `CET ${cetAa}% · Quita em ${anosExtra}a`,
      weight: isInv ? cacoMeta.weights.investimento : cacoMeta.weights.moradia,
    },
    {
      ...biaMeta,
      score: biaScore,
      ...biaStance,
      opinion: biaOpinion,
      keyMetricLabel: 'Reforma por cômodo',
      keyMetricValue: formatBRL(reforma.reformaTotal),
      secondaryMeta: builderRisk?.active ? builderRisk.tierLabel.split('·')[0].trim() : `${activeItems}/6 itens ativos`,
      weight: isInv ? biaMeta.weights.investimento : biaMeta.weights.moradia,
    },
    {
      ...leoMeta,
      score: leoScore,
      ...leoStance,
      opinion: leoOpinion,
      keyMetricLabel: 'Ciclo 36m · Seg.',
      keyMetricValue: `+${val36m}% real`,
      secondaryMeta: `Seg. ${segScore}/100 · ${alv300} alvarás`,
      weight: isInv ? leoMeta.weights.investimento : leoMeta.weights.moradia,
    },
    {
      ...ninaMeta,
      score: ninaScore,
      ...ninaStance,
      opinion: ninaOpinion,
      keyMetricLabel: 'Prêmio do entorno',
      keyMetricValue: `+${ninaPremium}% m²`,
      secondaryMeta: `Walk ${walkScore}/100 · 5 pilares`,
      weight: isInv ? ninaMeta.weights.investimento : ninaMeta.weights.moradia,
    },
    {
      ...rafaMeta,
      score: rafaScore,
      ...rafaStance,
      opinion: rafaOpinion,
      keyMetricLabel: 'Yield pós-IR (PF)',
      keyMetricValue: `${yieldPf}% a.a.`,
      secondaryMeta: `PJ ${yieldPj}% · Airbnb ${formatBRL(shortStay.liquidoMes)}`,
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
      ? `${votes.aprova} de ${agents.length} especialistas aprovam · ${votes.negociar} sugerem negociar`
      : `Consenso unânime: ${agents.length} de ${agents.length} especialistas aprovam este imóvel`;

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
  if (ninaScore >= 8.0) pros.push(`Entorno completo (academias, parques, escolas e mercados) gera +${ninaPremium}% de prêmio no m².`);
  if (typologyLiquidity?.score >= 8.2) pros.push(`${typologyLiquidity.fitLabel} (${typologyLiquidity.typology} · ~${typologyLiquidity.monthsToSell}m p/ venda).`);
  if (rental.yieldLiqAa >= 5.0) pros.push(`Retorno de aluguel acima da média (${yieldPf}% pós-IR PF · ~${formatBRL(rental.alugMes)}/mês).`);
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

export function compareWithAgentCouncil(evals) {
  if (!Array.isArray(evals) || evals.length === 0) {
    return { councils: [], agentVotes: [], tally: [] };
  }
  const councils = evals.map((ev) => evaluateAgentCouncil(ev));
  const tally = evals.map(() => 0);

  const agentVotes = AGENT_ROSTER.map((meta, aIdx) => {
    const reports = councils.map((c) => c.agents[aIdx]);
    let bestIdx = 0;
    let bestScore = reports[0]?.score ?? 0;
    for (let i = 1; i < reports.length; i += 1) {
      if ((reports[i]?.score ?? 0) > bestScore) {
        bestScore = reports[i].score;
        bestIdx = i;
      }
    }
    const tied = reports.length > 1 && reports.filter((r) => Math.abs((r?.score ?? 0) - bestScore) < 0.15).length === reports.length;
    if (!tied && reports.length > 1) tally[bestIdx] += 1;

    const winnerEv = evals[bestIdx];
    const winnerRep = reports[bestIdx];
    return {
      agentId: meta.id,
      name: meta.name,
      role: meta.role,
      mascotId: meta.mascotId,
      winnerIdx: bestIdx,
      tied,
      winnerPropName: winnerEv?.property?.bairro || winnerEv?.property?.nome || `Imóvel ${bestIdx + 1}`,
      winnerMetric: winnerRep?.keyMetricValue || '',
      scores: reports.map((r) => Number((r?.score ?? 0).toFixed(1))),
      stances: reports.map((r) => r?.stance || 'negociar'),
    };
  });

  return { councils, agentVotes, tally };
}
