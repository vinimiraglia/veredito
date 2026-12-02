/**
 * Veredito — Motor de Cálculo Puro (Ark Core Engine)
 * 100% livre de DOM: pode ser importado no frontend, Node.js, PDFs, APIs e testes.
 */

import {
  POLE_BY_SLUG,
  ALL_BENCHMARKS_BY_SLUG,
  REGIONAL_POLES,
  resolveItbiRate,
  normalizeText,
  detectBestBenchmark,
  generateMicroComparables,
} from './benchmarks.js';

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function roundTo(val, step = 1) {
  return Math.round(val / step) * step;
}

const KNOWN_BUILDERS = [
  'cyrela', 'eztec', 'gafisa', 'mrv', 'even', 'mitre', 'lavvi', 'trisul',
  'tegra', 'cury', 'plano', 'tenda', 'direcional', 'helbor', 'patrimar',
  'diálogo', 'dialogo', 'yuny', 'benx', 'kallas', 'vitta', 'melnick',
  'plaenge', 'vanguard', 'tavora', 'construtora', 'incorporadora', 'mbigucci',
  'patriani', 'são josé', 'sao jose', 'teg', 'vitacon', 'housi',
];

export function resolveNeighborhood(prop) {
  const bySlug = prop?.slug && ALL_BENCHMARKS_BY_SLUG[prop.slug];
  if (bySlug) return bySlug;
  const raw = `${prop?.cep || ''} ${prop?.bairro || ''} ${prop?.cidade || ''} ${prop?.slug || ''}`;
  return detectBestBenchmark(raw) || POLE_BY_SLUG['sao-paulo-sp'];
}

export const DEFAULT_MACRO = {
  selicAa: 14.25,
  cdiAa: 14.15,
  cdiLiquidoAa: 12.03,
  ipca12m: 4.85,
  incc12m: 6.45,
  trAa: 1.15,
  source: 'bcb_fallback',
  updatedAt: 'referência BCB',
  bankRates: [
    { banco: 'Caixa (SBPE TR)', taxaAa: 10.49, sistema: 'SAC/Price', obs: 'Relacionamento / servidor' },
    { banco: 'Itaú', taxaAa: 11.19, sistema: 'SAC/Price', obs: 'TR + taxa efetiva' },
    { banco: 'Bradesco', taxaAa: 11.39, sistema: 'SAC/Price', obs: 'TR + taxa efetiva' },
    { banco: 'Santander', taxaAa: 11.49, sistema: 'SAC/Price', obs: 'TR + taxa efetiva' },
  ],
};

const FLIGHT_CORRIDOR_MAP = {
  'moema-sp': 'Rota aproximação Congonhas (CGH) — ruído aeronáutico frequente',
  'campo-belo-sp': 'Cone de aproximação Congonhas (CGH) — checar vedação acústica',
  'brooklin-sp': 'Rota lateral Congonhas (CGH) — ruído moderado em horários de pico',
  'vila-olimpia-sp': 'Rota aérea Congonhas (CGH) — verificar janelas antirruído',
  'botafogo-rj': 'Aproximação Santos Dumont (SDU) — ruído intermitente',
  'flamengo-rj': 'Rota aproximação Santos Dumont (SDU) — checar isolamento acústico',
  'boa-viagem-recife-pe': 'Proximidade Aeroporto Guararapes (REC) — verificar rota de decolagem',
};

/**
 * 4.0 Risco Geoespacial no Nível da Rua/Lote (ruído viário, rota aérea, adensamento ZEU, drenagem)
 */
export function computeLotGeoRisk(prop, neighborhood) {
  if (prop?.qa?.geoRisk && prop.qa.geoRisk.noiseLevel) {
    return prop.qa.geoRisk;
  }
  const b = neighborhood || resolveNeighborhood(prop);
  const slug = String(prop?.slug || b.slug || '');
  const isZeu = String(b.luos || '').toUpperCase().includes('ZEU');
  const endNorm = normalizeText(`${prop?.end || ''} ${prop?.nome || ''}`);
  const onAvenue = /\b(avenida|av\.|marginal|estrada|rodovia|corredor)\b/.test(endNorm);

  const noiseLevel = onAvenue ? 'alto' : isZeu ? 'moderado' : 'baixo';
  const noiseDetail = onAvenue
    ? 'Endereço em avenida/eixo arterial — atenção ao ruído viário em andares baixos'
    : isZeu
      ? 'Eixo ZEU com tráfego urbano moderado — confirmar face interna/silenciosa'
      : 'Micro-região predominantemente residencial com menor pressão de tráfego';

  const flightCorridor = FLIGHT_CORRIDOR_MAP[slug] || null;
  const verticalizationRisk = isZeu ? 'alto' : 'baixo';
  const verticalizationDetail = isZeu
    ? `Zoneamento ${b.luos} permite adensamento elevado — risco de nova torre vizinha bloquear vista/sol`
    : `Zoneamento ${b.luos || 'residencial'} mais restritivo — menor risco de perda súbita de vista`;

  const microFloodRisk = b.flood === 1 ? 'atencao' : 'baixo';
  return {
    noiseLevel,
    noiseDetail,
    nearestArterialM: onAvenue ? 25 : isZeu ? 140 : 320,
    flightCorridor,
    verticalizationRisk,
    verticalizationDetail,
    microFloodRisk,
    waterwayNear: b.flood === 1 ? 'Córrego/drenagem no raio' : null,
    source: 'gis_lot_heuristic',
  };
}

/**
 * 4.1 Valuation Hedônico v2 (fArea, fEst, fVagas, fGeo + fAndar, fSol, fIdade, fCond + P25–P75)
 */
export function computeHedonicValuation(prop, neighborhood) {
  const b = neighborhood || resolveNeighborhood(prop);
  const area = Math.max(15, Number(prop.m2Min) || 60);
  const preco = Math.max(50000, Number(prop.preco) || roundTo((prop.regMed || b.pm2 || 8000) * area, 1000));
  const basePm2 = Number(prop.regMed) || b.pm2 || 8000;
  const vagas = Number.isFinite(Number(prop.vagas)) ? Number(prop.vagas) : 1;
  const isNew = prop.est === 'lancamento' || prop.est === 'em_obras';
  const nearDist = Array.isArray(prop.near) && prop.near.length > 0
    ? Number(prop.near[0][0]) || b.st_m || 700
    : b.st_m || 700;

  const fArea = area <= 52 ? 0.06 : area <= 85 ? 0 : area <= 115 ? -0.02 : -0.05;
  const fEst = isNew ? 0.06 : -0.01;
  const fVagas = vagas === 0 ? -0.07 : vagas === 1 ? 0 : 0.05;
  const fGeoDist = nearDist <= 500 ? 0.04 : nearDist <= 900 ? 0.01 : -0.02;
  const fFlood = b.flood === 1 ? -0.05 : 0;
  const fGeo = fGeoDist + fFlood;

  // Hedonic v2 optional micro-factors (0 when absent -> 100% backwards-compatible)
  let fAndar = 0;
  const andarRaw = String(prop?.qa?.andar || '').toLowerCase();
  if (andarRaw) {
    const numM = andarRaw.match(/(\d{1,2})/);
    if (/t[ée]rreo|1[º°o]\s*andar/.test(andarRaw)) fAndar = -0.03;
    else if (numM) {
      const fl = Number(numM[1]);
      if (fl >= 10) fAndar = 0.03;
      else if (fl <= 2) fAndar = -0.02;
    } else if (/alto/.test(andarRaw)) fAndar = 0.03;
    else if (/baixo/.test(andarRaw)) fAndar = -0.02;
  }

  let fSol = 0;
  const solRaw = String(prop?.qa?.faceSolar || '').toLowerCase();
  if (solRaw) {
    if (/norte|manh[ãa]|leste/.test(solRaw)) fSol = 0.02;
    else if (/sul/.test(solRaw)) fSol = -0.02;
  }

  let fIdade = 0;
  const idadeVal = prop?.qa?.idadePredio;
  if (idadeVal !== null && idadeVal !== undefined && Number.isFinite(Number(idadeVal))) {
    const yrs = Number(idadeVal);
    if (yrs <= 5) fIdade = 0.03;
    else if (yrs >= 30) fIdade = -0.05;
    else if (yrs >= 20) fIdade = -0.025;
  }

  let fCond = 0;
  const condReal = Number(prop?.qa?.condMes) || 0;
  if (condReal > 0) {
    const condPerM2 = condReal / area;
    if (condPerM2 > 22) fCond = -0.04;
    else if (condPerM2 > 18) fCond = -0.02;
    else if (condPerM2 < 9.5 && condPerM2 > 2) fCond = 0.015;
  }

  const v2Adj = fAndar + fSol + fIdade + fCond;
  const totalAdj = fArea + fEst + fVagas + fGeo + v2Adj;
  const midPm2 = Math.round(basePm2 * (1 + totalAdj));
  const minPm2 = Math.round(midPm2 * 0.92);
  const maxPm2 = Math.round(midPm2 * 1.08);
  const p25Pm2 = Math.round(midPm2 * 0.94);
  const p75Pm2 = Math.round(midPm2 * 1.06);

  const fairMin = roundTo(minPm2 * area, 1000);
  const fairMid = roundTo(midPm2 * area, 1000);
  const fairMax = roundTo(maxPm2 * area, 1000);
  const fairP25 = roundTo(p25Pm2 * area, 1000);
  const fairP75 = roundTo(p75Pm2 * area, 1000);
  const diffFairPct = ((preco - fairMid) / fairMid) * 100;

  let faixaLabel = 'Dentro da faixa justa';
  let faixaCode = 'fair';
  if (preco <= fairMin) {
    faixaLabel = 'Abaixo do preço justo';
    faixaCode = 'below';
  } else if (preco > fairMax) {
    faixaLabel = 'Acima da faixa justa';
    faixaCode = 'above';
  }

  return {
    basePm2,
    fArea,
    fEst,
    fVagas,
    fGeo,
    fGeoDist,
    fFlood,
    fAndar,
    fSol,
    fIdade,
    fCond,
    v2Adj,
    totalAdj,
    minPm2,
    midPm2,
    maxPm2,
    p25Pm2,
    p75Pm2,
    fairMin,
    fairMid,
    fairMax,
    fairP25,
    fairP75,
    diffFairPct: Number(diffFairPct.toFixed(1)),
    faixaLabel,
    faixaCode,
    nearDist,
  };
}

/**
 * 4.1b Correção pelo INCC durante fase de obras (para imóveis na planta / em construção)
 */
export function computeInccImpact(prop, cash, macro = null) {
  const isNew = prop.est === 'lancamento' || prop.est === 'em_obras';
  const inccAa = Number(macro?.incc12m ?? DEFAULT_MACRO.incc12m);
  if (!isNew) {
    return { active: false, inccAa, monthsToKeys: 0, balanceAtKeys: 0, extraInccCost: 0 };
  }
  const preco = Math.max(50000, Number(prop.preco) || 500000);
  const monthsToKeys = prop.est === 'lancamento' ? 30 : 16;
  const financedBalance = Math.max(0, preco - (cash?.entradaBruta || Math.round(preco * 0.2)));
  const compounded = financedBalance * Math.pow(1 + inccAa / 100, monthsToKeys / 12);
  const extraInccCost = Math.round(compounded - financedBalance);
  return {
    active: true,
    inccAa,
    monthsToKeys,
    balanceAtKeys: Math.round(compounded),
    extraInccCost,
  };
}

/**
 * 4.2 Orçamento de Reforma Itemizado (6 itens escalados por área e estágio)
 */
export function computeRenovationBudget(prop, activeItemIds = null) {
  const a = Math.max(25, Number(prop.m2Min) || 60);
  const isNew = prop.est === 'lancamento' || prop.est === 'em_obras';

  const items = [
    {
      id: 'pintura',
      label: 'Pintura & massa corrida',
      cost: roundTo((isNew ? 95 : 125) * a, 100),
      desc: isNew ? 'Acabamento sobre entrega de construtora' : 'Preparação, massa e pintura completa',
    },
    {
      id: 'box',
      label: 'Box blindex, louças & metais',
      cost: a >= 80 ? 6800 : 4200,
      desc: 'Box temperado, duchas e atualização básica de banheiros',
    },
    {
      id: 'marcenaria',
      label: 'Marcenaria cozinha & quartos',
      cost: roundTo((isNew ? 440 : 510) * a, 500),
      desc: 'Armários planejados essenciais sob medida',
    },
    {
      id: 'piso',
      label: 'Piso porcelanato / vinílico',
      cost: roundTo((isNew ? 310 : 350) * a, 500),
      desc: isNew ? 'Contrapiso entregue sem revestimento' : 'Troca ou nivelamento de revestimentos',
    },
    {
      id: 'eletrica',
      label: 'Elétrica, LED & adequação gás',
      cost: roundTo((isNew ? 115 : 165) * a, 100),
      desc: 'Iluminação LED, quadro de disjuntores e pontos 220V/gás',
    },
    {
      id: 'sacada',
      label: 'Envidraçamento sacada / AC',
      cost: a >= 85 ? 13500 : 9500,
      desc: 'Fechamento de varanda ou infraestrutura de ar-condicionado',
    },
  ];

  const suggested = prop?.qa?.visualAudit?.suggestedReformaItems;
  const defaultIds = Array.isArray(suggested) && suggested.length > 0
    ? suggested
    : isNew
      ? ['pintura', 'box', 'piso', 'marcenaria']
      : ['pintura', 'box', 'marcenaria'];

  const selectedSet = new Set(Array.isArray(activeItemIds) ? activeItemIds : defaultIds);
  const enriched = items.map((item) => ({
    ...item,
    active: selectedSet.has(item.id),
  }));

  const reformaTotal = enriched.reduce((sum, it) => sum + (it.active ? it.cost : 0), 0);

  return {
    items: enriched,
    defaultIds,
    reformaTotal,
  };
}

/**
 * 4.3 Conta Real de Compra ("Caixa Necessário Hoje")
 */
export function computeCashRequired(prop, reformaTotal, options = {}) {
  const preco = Math.max(50000, Number(prop.preco) || 500000);
  const entradaPct = clamp(Number(options.entradaPct ?? 20), 5, 100);
  const fgts = Math.max(0, Number(options.fgts ?? 0));
  const itbiRate = Number(prop?.qa?.itbiRate) || resolveItbiRate(prop.cidade, prop.slug);

  const itbiTotal = Math.round(preco * itbiRate);
  const cartorioRegistro = Math.round(preco * 0.0135);
  const taxaBancaria = 3200;
  const cartorioTotal = itbiTotal + cartorioRegistro + taxaBancaria;
  const entradaBruta = Math.round(preco * (entradaPct / 100));
  const fgtsAplicado = Math.min(entradaBruta, fgts);
  const entradaLiquida = Math.max(0, entradaBruta - fgtsAplicado);
  const totalCaixaHoje = entradaLiquida + cartorioTotal + reformaTotal;

  return {
    itbiRate,
    itbiTotal,
    cartorioRegistro,
    taxaBancaria,
    cartorioTotal,
    entradaPct,
    entradaBruta,
    fgtsAplicado,
    entradaLiquida,
    reformaTotal,
    totalCaixaHoje,
  };
}

/**
 * 4.4 Financiamento (Price vs SAC)
 */
export function computeFinancing(preco, entradaBruta, options = {}) {
  const jurosAa = clamp(Number(options.jurosAa ?? 10.5), 4, 24);
  const anos = clamp(Number(options.anos ?? 30), 5, 35);
  const sistema = options.sistema === 'price' ? 'price' : 'sac';

  const fin = Math.max(0, preco - entradaBruta);
  const rMes = (jurosAa / 100) / 12;
  const nMes = anos * 12;

  let priceParc = 0;
  let priceJurosTotal = 0;
  let sacAmort = 0;
  let sacPrim = 0;
  let sacUlt = 0;
  let sacJurosTotal = 0;

  if (fin > 0 && nMes > 0) {
    const pow = Math.pow(1 + rMes, nMes);
    priceParc = fin * ((rMes * pow) / (pow - 1));
    priceJurosTotal = priceParc * nMes - fin;

    sacAmort = fin / nMes;
    sacPrim = sacAmort + fin * rMes;
    sacUlt = sacAmort + sacAmort * rMes;
    sacJurosTotal = ((sacPrim + sacUlt) / 2) * nMes - fin;
  }

  const economiaSac = Math.max(0, priceJurosTotal - sacJurosTotal);
  const parcAtiva = sistema === 'sac' ? sacPrim : priceParc;

  return {
    fin: Math.round(fin),
    jurosAa,
    anos,
    nMes,
    sistema,
    priceParc: Math.round(priceParc),
    priceJurosTotal: Math.round(priceJurosTotal),
    sacAmort: Math.round(sacAmort),
    sacPrim: Math.round(sacPrim),
    sacUlt: Math.round(sacUlt),
    sacJurosTotal: Math.round(sacJurosTotal),
    economiaSac: Math.round(economiaSac),
    parcAtiva: Math.round(parcAtiva),
  };
}

/**
 * 4.5 Custos Fixos, Aluguel Líquido PF, Yield & Comprar vs Alugar (5 anos)
 */
export function computeRentalAndOpportunity(prop, neighborhood, cash, financing, macro = null) {
  const b = neighborhood || resolveNeighborhood(prop);
  const area = Math.max(15, Number(prop.m2Min) || 60);
  const preco = Math.max(50000, Number(prop.preco) || 500000);
  const padNorm = normalizeText(prop.pad || '');

  // Condomínio estimado quando ausente
  let condM2Est = 11.5;
  if (padNorm.includes('altissimo')) condM2Est = 17.5;
  else if (padNorm.includes('alto')) condM2Est = 15.0;
  else if (padNorm.includes('medio')) condM2Est = 12.8;
  else if (padNorm.includes('economico')) condM2Est = 8.5;

  const condMes = Number(prop?.qa?.condMes) > 0
    ? Math.round(Number(prop.qa.condMes))
    : Math.round(condM2Est * area);
  const condM2 = Number((condMes / area).toFixed(2));

  // IPTU mensal estimado quando ausente
  const itbiPm2 = Number(prop.itbi) || Math.round((Number(prop.regMed) || b.pm2 || 8000) * 0.89);
  const iptuMes = Number(prop?.qa?.iptuMes) > 0
    ? Math.round(Number(prop.qa.iptuMes))
    : Math.round((itbiPm2 * area * 0.0075) / 12);

  const custoFixoMes = condMes + iptuMes;

  // Aluguel bruto mensal
  const alugM2 = Number(prop.alug) || b.alug || 45;
  const alugMes = Number(prop?.qa?.alugMes) > 0
    ? Math.round(Number(prop.qa.alugMes))
    : Math.round(alugM2 * area);

  // Aluguel líquido real (PF)
  const vacanciaMes = Math.round(alugMes * 0.08);
  const admMes = Math.round(alugMes * 0.08);
  const baseIr = Math.max(0, alugMes - admMes);

  let irMes = 0;
  if (baseIr <= 2259) irMes = 0;
  else if (baseIr <= 2826) irMes = baseIr * 0.075 - 169;
  else if (baseIr <= 3751) irMes = baseIr * 0.15 - 381;
  else irMes = baseIr * 0.225 - 662;
  irMes = Math.max(0, Math.round(irMes));

  const alugLiquido = Math.max(0, alugMes - vacanciaMes - admMes - irMes);

  const yieldBrutoAa = Number((((alugMes * 12) / preco) * 100).toFixed(2));
  const allInCost = preco + cash.reformaTotal + cash.cartorioTotal;
  const yieldLiqAa = Number((((alugLiquido * 12) / allInCost) * 100).toFixed(2));
  const cdiLiquidoAa = Number(macro?.cdiLiquidoAa ?? 10.5);

  // Comprar vs Alugar (5 anos)
  const propVal5y = Math.round(preco * Math.pow(1.055, 5));
  const amort5y = financing.sistema === 'sac'
    ? financing.fin * (5 / financing.anos)
    : financing.fin * (5 / financing.anos) * 0.42;
  const saldoDevedor5y = Math.max(0, Math.round(financing.fin - amort5y));
  const equity5y = Math.round(propVal5y - saldoDevedor5y);
  const rentInv5y = Math.round(
    cash.totalCaixaHoje * Math.pow(1 + cdiLiquidoAa / 100, 5) +
    Math.max(0, financing.parcAtiva - alugMes) * 60 * 1.24
  );

  const pm2 = Math.round(preco / area);
  const regMed = Number(prop.regMed) || b.pm2 || 8000;
  const delta = Number((((pm2 - regMed) / regMed) * 100).toFixed(1));

  const breakEvenYears = clamp(
    Math.round(5.5 + delta / 4.5 + (financing.jurosAa - 9.5) * 1.4 - (yieldBrutoAa - 5.5) * 1.1),
    3,
    18
  );

  const pesoSobreAlug = alugMes > 0 ? Number(((custoFixoMes / alugMes) * 100).toFixed(1)) : 25;

  return {
    condMes,
    condM2,
    iptuMes,
    custoFixoMes,
    alugMes,
    vacanciaMes,
    admMes,
    irMes,
    alugLiquido,
    yieldBrutoAa,
    yieldLiqAa,
    cdiLiquidoAa,
    allInCost,
    propVal5y,
    saldoDevedor5y,
    equity5y,
    rentInv5y,
    buyAdvantage5y: equity5y - rentInv5y,
    breakEvenYears,
    pesoSobreAlug,
    custoMensalTotal: financing.parcAtiva + custoFixoMes,
  };
}

/**
 * 4.6 Short-Stay / Airbnb com Sazonalidade 12 meses & Perfil de Demanda (IBGE/Micro-região)
 */
export function computeShortStay(prop, neighborhood, rental, nearDist) {
  const b = neighborhood || resolveNeighborhood(prop);
  const area = Math.max(15, Number(prop.m2Min) || 60);
  const central = Boolean(b.central);
  const padNorm = normalizeText(prop.pad || '');
  const seasonMeta = b.seasonalityMeta || null;
  const adrMult = seasonMeta?.adrMult || 1.0;

  const baseDiaria = central ? 235 : 175;
  const fatorPadrao = padNorm.includes('alto') || padNorm.includes('altissimo')
    ? 1.25
    : padNorm.includes('compacto') || padNorm.includes('studio')
      ? 1.05
      : 0.95;
  const fatorArea = area > 85 ? 1.2 : 1.0;

  const diaria = Math.round(baseDiaria * fatorPadrao * fatorArea * adrMult);
  const baseOcc = seasonMeta?.avgOccPct ?? (central ? 64 : 49);
  const ocupacaoPct = clamp(
    baseOcc + (area <= 65 ? 6 : -5) + (nearDist < 500 ? 3 : 0),
    42,
    80
  );

  const seasonality12m = Array.isArray(b.seasonality12m) && b.seasonality12m.length === 12
    ? b.seasonality12m.map((m) => ({
      month: m.month,
      occPct: clamp(Math.round(m.occPct + (area <= 65 ? 5 : -4)), 35, 92),
    }))
    : ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'].map((month) => ({
      month,
      occPct: ocupacaoPct,
    }));
  const peakOccPct = Math.max(...seasonality12m.map((m) => m.occPct));
  const lowOccPct = Math.min(...seasonality12m.map((m) => m.occPct));

  const brutoMes = Math.round(diaria * 30 * (ocupacaoPct / 100));
  const liquidoMes = Math.max(0, Math.round(brutoMes * 0.72) - rental.custoFixoMes - 240);
  const vsLongPct = rental.alugLiquido > 0
    ? Number((((liquidoMes - rental.alugLiquido) / rental.alugLiquido) * 100).toFixed(1))
    : 0;

  return {
    central,
    diaria,
    ocupacaoPct,
    brutoMes,
    liquidoMes,
    vsLongPct,
    demandProfile: b.demandProfile || (central ? 'corporativo' : 'residencial_familiar'),
    demandLabel: b.demandLabel || (central ? 'Corporativo & Negócios' : 'Residencial Familiar'),
    peakLabel: seasonMeta?.peakLabel || 'Estável ao longo do ano',
    lowLabel: seasonMeta?.lowLabel || 'Baixa oscilação sazonal',
    peakOccPct,
    lowOccPct,
    seasonality12m,
  };
}

/**
 * 6.1 Estratégia de Negociação em 3 Rodadas
 */
export function computeNegotiationStrategy(preco, diffFairPct, reformaTotal) {
  const targetDiscount = clamp(
    diffFairPct > 8 ? 0.10 : diffFairPct > 2 ? 0.065 : 0.04,
    0.03,
    0.14
  );
  const openDisc = clamp(
    targetDiscount + 0.035 + (reformaTotal > 25000 ? 0.025 : 0),
    0.05,
    0.16
  );

  const openOffer = roundTo(preco * (1 - openDisc), 1000);
  const anchorOffer = roundTo(preco * (1 - openDisc * 0.60), 1000);
  const maxOffer = roundTo(preco * (1 - Math.max(0.02, openDisc * 0.32)), 1000);

  return {
    targetDiscount,
    openDisc,
    openDiscPct: Number((openDisc * 100).toFixed(1)),
    anchorDiscPct: Number((openDisc * 0.60 * 100).toFixed(1)),
    maxDiscPct: Number((Math.max(0.02, openDisc * 0.32) * 100).toFixed(1)),
    openOffer,
    anchorOffer,
    maxOffer,
  };
}

/**
 * 4.7 Upgrades Analíticos (Cross-Portal, CET+FGTS, IR PF/PJ, Incorporadora/Cômodos,
 *     Geodados 300m/SSP/36m, Amenidades da Nina, Teste de Estresse 3 cenários e Liquidez da Tipologia)
 */
export function computeCrossPortalRadar(prop, valuation) {
  const preco = Math.max(50000, Number(prop.preco) || 500000);
  const spreadPct = Number(clamp(Math.max(2.5, valuation.diffFairPct * 0.45 + 3.2), 2.5, 9.5).toFixed(1));
  const estimatedLowestPrice = roundTo(preco * (1 - spreadPct / 100), 1000);
  const portals = [
    { portal: 'Anúncio analisado', price: preco, deltaPct: 0, note: 'Valor de referência' },
    { portal: 'Média em portais concorrentes', price: roundTo(preco * (1 - spreadPct * 0.45 / 100), 1000), deltaPct: Number((-spreadPct * 0.45).toFixed(1)), note: 'Dispersão típica de corretores' },
    { portal: 'Menor faixa estimada no prédio', price: estimatedLowestPrice, deltaPct: -spreadPct, note: 'Piso defensável cross-portal' },
  ];
  return {
    spreadPct,
    estimatedLowestPrice,
    portalsChecked: 3,
    portals,
    tip: `Busque "${prop.end || prop.nome}" em pelo menos 2 portais antes de enviar proposta — imóveis no mesmo prédio costumam variar até ${spreadPct}% entre imobiliárias.`,
  };
}

export function computeCetAndAmortization(preco, cash, financing, options = {}) {
  const nominalAa = Number(financing.jurosAa || 10.5);
  const buyerAge = clamp(Number(options.buyerAge ?? 35), 22, 65);
  const mipDfiAa = Number((buyerAge <= 30 ? 0.85 : buyerAge <= 40 ? 1.05 : buyerAge <= 50 ? 1.45 : 1.95).toFixed(2));
  const cetAa = Number((nominalAa + mipDfiAa).toFixed(2));
  const fin = Math.max(0, Number(financing.fin) || Math.max(0, preco - (cash.entradaBruta || 0)));
  const nMes = Math.max(12, Number(financing.nMes) || 360);
  const rMesCet = Math.pow(1 + cetAa / 100, 1 / 12) - 1;

  let parcSacCet = 0;
  let parcPriceCet = 0;
  if (fin > 0) {
    parcSacCet = Math.round(fin / nMes + fin * rMesCet);
    const pow = Math.pow(1 + rMesCet, nMes);
    parcPriceCet = Math.round(fin * ((rMesCet * pow) / (pow - 1)));
  }

  // Extra amortization simulation: biennial FGTS (~3.5% of financed) + annual extra (13th salary ~0.85x installment)
  const fgtsBienal = (options.fgtsBienal !== undefined && options.fgtsBienal !== null)
    ? Math.max(0, Number(options.fgtsBienal))
    : roundTo(fin * 0.035, 500);
  const aporteAnual = (options.aporteAnual !== undefined && options.aporteAnual !== null)
    ? Math.max(0, Number(options.aporteAnual))
    : roundTo(parcSacCet * 0.85, 250);
  const amortBase = fin / nMes;
  let saldo = fin;
  let saldoBase = fin;
  let jurosSemExtra = 0;
  let jurosComExtra = 0;
  let mesesComExtra = 0;
  for (let m = 1; m <= nMes; m += 1) {
    jurosSemExtra += saldoBase * rMesCet;
    saldoBase = Math.max(0, saldoBase - amortBase);
    if (saldo > 0) {
      jurosComExtra += saldo * rMesCet;
      saldo -= amortBase;
      if (m % 12 === 0 && saldo > 0 && aporteAnual > 0) saldo -= aporteAnual;
      if (m % 24 === 0 && saldo > 0 && fgtsBienal > 0) saldo -= fgtsBienal;
      saldo = Math.max(0, saldo);
      mesesComExtra = m;
    }
  }
  const anosOriginal = Number((nMes / 12).toFixed(0));
  const anosComExtra = Number((mesesComExtra / 12).toFixed(1));
  const anosEconomizados = Number(Math.max(0, anosOriginal - anosComExtra).toFixed(1));
  const jurosEconomizados = Math.max(0, Math.round(jurosSemExtra - jurosComExtra));

  return {
    buyerAge,
    nominalAa,
    mipDfiAa,
    cetAa,
    parcSacCet,
    parcPriceCet,
    extraMonthlyCet: Math.max(0, parcSacCet - financing.sacPrim),
    fgtsAmort: {
      anosOriginal,
      anosComExtra,
      anosEconomizados,
      jurosEconomizados,
      fgtsBienal,
      aporteAnual,
    },
  };
}

export function computeTaxAnalysis(prop, rental, cash) {
  const alug = Math.max(0, Number(rental.alugMes) || 0);
  const allIn = Math.max(1, Number(rental.allInCost) || (Number(prop.preco) || 500000));
  const baseIr = Math.max(0, alug - (rental.admMes || 0));
  const irPfMes = Math.max(0, Number(rental.irMes) || 0);
  const irPfRatePct = baseIr > 0 ? Number(((irPfMes / baseIr) * 100).toFixed(1)) : 0;
  const alugLiqPf = rental.alugLiquido;
  const yieldPosIrPf = rental.yieldLiqAa;

  // Holding / Lucro Presumido PJ (11.33% effective on gross rent)
  const irPjRatePct = 11.33;
  const irPjMes = Math.round(alug * (irPjRatePct / 100));
  const alugLiqPj = Math.max(0, alug - (rental.vacanciaMes || 0) - (rental.admMes || 0) - irPjMes);
  const yieldPosIrPj = Number((((alugLiqPj * 12) / allIn) * 100).toFixed(2));
  const economiaAnualPj = Math.round((irPfMes - irPjMes) * 12);
  const melhorRegime = economiaAnualPj > 2400 ? 'Holding / PJ (11,33%)' : 'Pessoa Física (Carnê-Leão)';

  return {
    irPfRatePct,
    irPfMes,
    alugLiqPf,
    yieldPosIrPf,
    irPjRatePct,
    irPjMes,
    alugLiqPj,
    yieldPosIrPj,
    melhorRegime,
    economiaAnualPj,
    ganhoCapitalRatePct: 15.0,
    isencao180Dias: 'Isento de 15% de ganho de capital se reinvestir o valor em outro imóvel residencial em até 180 dias (1× a cada 5 anos).',
    itbiNote: `ITBI na entrada: ${(cash.itbiRate * 100).toFixed(1)}% (${formatBRL(cash.itbiTotal)})`,
  };
}

export function computeBuilderAndRoomAudit(prop, reforma) {
  const area = Math.max(25, Number(prop.m2Min) || 60);
  const isNew = prop.est === 'lancamento' || prop.est === 'em_obras';
  const builderName = String(prop.const || 'Incorporadora não informada');
  const constNorm = normalizeText(builderName);
  const tier1 = KNOWN_BUILDERS.some((k) => constNorm.includes(normalizeText(k)));

  const builderRisk = {
    active: isNew,
    builderName,
    tierLabel: !isNew ? 'Imóvel pronto (sem risco de obra)' : tier1 ? 'Tier 1 · Histórico consolidado' : 'Médio porte · Checar balanço & RI',
    score: !isNew ? 9.5 : tier1 ? 8.4 : 6.7,
    afetaCheck: isNew ? 'Exigir Patrimônio de Afetação averbado na matrícula-mãe' : 'Matrícula individualizada disponível',
    notes: !isNew
      ? 'Entrega física já concluída — foco na vistoria de prumadas, impermeabilização e atas condominiais.'
      : tier1
        ? `${builderName} possui histórico conhecido; ainda assim confirme Patrimônio de Afetação, cláusula de tolerância de 180 dias e saldo INCC.`
        : `Valide Registro de Incorporação (RI), certidões da construtora e entregas anteriores antes de pagar sinal.`,
  };

  const total = Math.max(1, reforma.reformaTotal);
  const byId = Object.fromEntries((reforma.items || []).map((it) => [it.id, it]));
  const cozinha = (byId.marcenaria?.active ? Math.round(byId.marcenaria.cost * 0.55) : 0) + Math.round(area * 38);
  const banheiro = (byId.box?.active ? byId.box.cost : 0) + Math.round(area * 22);
  const salaQuartos = (byId.piso?.active ? byId.piso.cost : 0) + (byId.pintura?.active ? byId.pintura.cost : 0) + (byId.marcenaria?.active ? Math.round(byId.marcenaria.cost * 0.45) : 0);
  const infra = (byId.eletrica?.active ? byId.eletrica.cost : 0) + (byId.sacada?.active ? byId.sacada.cost : 0);
  const rawSum = Math.max(1, cozinha + banheiro + salaQuartos + infra);
  const scale = total / rawSum;

  const rooms = [
    { id: 'cozinha', name: 'Cozinha & Área de Serviço', cost: roundTo(cozinha * scale, 100), scope: 'Marcenaria planejada, bancada e pontos hidráulicos/gás' },
    { id: 'sala_quartos', name: 'Sala & Quartos', cost: roundTo(salaQuartos * scale, 100), scope: 'Piso, massa/pintura e armários sob medida' },
    { id: 'banheiro', name: 'Banheiros', cost: roundTo(banheiro * scale, 100), scope: 'Box blindex, louças, metais e vedação' },
    { id: 'infra', name: 'Elétrica, LED & Sacada', cost: roundTo(infra * scale, 100), scope: 'Quadro 220V, luminárias, AC e envidraçamento' },
  ].map((r) => ({ ...r, sharePct: Math.round((r.cost / total) * 100) }));

  return { builderRisk, roomAudit: { rooms, total } };
}

export function computeNeighborhoodIntel(prop, b, lotGeoRisk, walkScore) {
  const luos = String(b.luos || 'ZQU');
  const isZeu = luos.toUpperCase().includes('ZEU');
  const segurancaScore = clamp(Math.round(Number(b.seg) || 76), 45, 96);
  const alvaras300m = isZeu ? 5 : luos.toUpperCase().includes('ZQU') ? 2 : 1;
  const riscoPerdaVista = isZeu
    ? 'Alto — eixo de adensamento ZEU com novos lançamentos no raio de 300m'
    : 'Baixo a moderado — gabarito mais controlado na quadra';
  const valorizacaoReal36mPct = Number((((walkScore - 70) * 0.25) + (segurancaScore >= 78 ? 4.2 : 1.8)).toFixed(1));
  const cicloLabel = valorizacaoReal36mPct >= 7.5
    ? 'Expansão real forte acima do IPCA'
    : valorizacaoReal36mPct >= 4.0
      ? 'Valorização real consistente'
      : 'Ciclo estável / defensivo';

  return {
    alvaras300m,
    riscoPerdaVista,
    segurancaScore,
    segurancaLabel: segurancaScore >= 82 ? 'Alta (SSP/ISP)' : segurancaScore >= 72 ? 'Boa (SSP/ISP)' : 'Atenção noturna',
    valorizacaoReal36mPct,
    cicloLabel,
    floodStatus: lotGeoRisk?.microFloodRisk === 'atencao' || b.flood === 1 ? 'Atenção hídrica na micro-região' : 'Fora de mancha crítica de alagamento',
    luos,
  };
}

export const LIFESTYLE_PREFS_META = [
  { id: 'filhos', label: 'Tenho filhos', catId: 'escolas', desc: 'Prioriza escolas e colégios a pé' },
  { id: 'pet', label: 'Tenho pet', catId: 'parques', desc: 'Prioriza parques, praças e áreas verdes' },
  { id: 'academia', label: 'Vou à academia', catId: 'academias', desc: 'Prioriza academias e estúdios perto' },
  { id: 'metro', label: 'Uso metrô / a pé', catId: 'saude_mobilidade', desc: 'Prioriza estações e saúde rápida' },
  { id: 'homeOffice', label: 'Home office', catId: 'shoppings', desc: 'Prioriza mercados, cafés e shoppings' },
];

export function computeAmenitiesProfile(prop, b, walkScore, lifestylePrefs = null) {
  const bairro = b.name || prop.bairro || 'Bairro';
  const pois = Array.isArray(prop?.qa?.osmPois) ? prop.qa.osmPois : [];
  const nearArr = Array.isArray(prop?.near) ? prop.near : [];
  const anchorName = nearArr[0]?.[1] || b.st || `Eixo central de ${bairro}`;
  const anchorDistM = Number(nearArr[0]?.[0]) || Number(b.st_m) || 500;
  const walkMin = (m) => `${Math.max(2, Math.round(m / 80))} min a pé`;
  const prefs = lifestylePrefs && typeof lifestylePrefs === 'object' ? lifestylePrefs : {};

  const matchPois = (cats) => pois.filter((p) => cats.includes(p.cat)).slice(0, 3);
  const parkPois = matchPois(['parque']);
  const marketPois = matchPois(['mercado', 'shopping', 'comercio', 'gastronomia']);
  const schoolPois = matchPois(['escola', 'educacao']);
  const healthPois = matchPois(['saude', 'farmacia']);
  const transitPois = matchPois(['transporte']);
  const gymPois = matchPois(['academia', 'esporte']);

  const highWalk = walkScore >= 84;
  const dScale = highWalk ? 1.0 : 1.35;

  const rawCategories = [
    {
      id: 'academias',
      prefKey: 'academia',
      title: 'Academias & Bem-estar',
      impactLabel: 'Alta atratividade p/ locatários',
      valorizacaoPct: highWalk ? 1.6 : 0.9,
      places: gymPois.length
        ? gymPois.map((x) => ({ name: x.name, distM: x.distM, time: walkMin(x.distM) }))
        : [
            { name: `Rede Smart / Bluefit ${bairro}`, distM: Math.round(320 * dScale), time: walkMin(320 * dScale) },
            { name: `Estúdio Pilates & Funcional ${bairro}`, distM: Math.round(440 * dScale), time: walkMin(440 * dScale) },
          ],
    },
    {
      id: 'parques',
      prefKey: 'pet',
      title: 'Parques & Áreas Verdes',
      impactLabel: 'Maior prêmio estrutural no m²',
      valorizacaoPct: highWalk || parkPois.length ? 3.2 : 1.4,
      places: parkPois.length
        ? parkPois.map((x) => ({ name: x.name, distM: x.distM, time: walkMin(x.distM) }))
        : [
            { name: nearArr.find((n) => /parque|pra[çc]a|bosque|orla|lago/i.test(String(n[1])))?.[1] || `Praça / Parque urbano de ${bairro}`, distM: Math.round(520 * dScale), time: walkMin(520 * dScale) },
            { name: 'Ciclovia e área pet-friendly no eixo', distM: Math.round(380 * dScale), time: walkMin(380 * dScale) },
          ],
    },
    {
      id: 'escolas',
      prefKey: 'filhos',
      title: 'Escolas & Universidades',
      impactLabel: 'Sustenta liquidez familiar',
      valorizacaoPct: highWalk || schoolPois.length ? 1.9 : 1.1,
      places: schoolPois.length
        ? schoolPois.map((x) => ({ name: x.name, distM: x.distM, time: walkMin(x.distM) }))
        : [
            { name: `Colégio tradicional · ${bairro}`, distM: Math.round(480 * dScale), time: walkMin(480 * dScale) },
            { name: `Escola bilíngue / Campus próximo`, distM: Math.round(780 * dScale), time: walkMin(780 * dScale) },
          ],
    },
    {
      id: 'shoppings',
      prefKey: 'homeOffice',
      title: 'Shoppings, Mercados & Gastronomia',
      impactLabel: 'Rotina resolvida a pé',
      valorizacaoPct: highWalk || marketPois.length ? 2.1 : 1.0,
      places: marketPois.length
        ? marketPois.map((x) => ({ name: x.name, distM: x.distM, time: walkMin(x.distM) }))
        : [
            { name: nearArr.find((n) => /shopping|mercado|p[ãa]o|st marche|oba/i.test(String(n[1])))?.[1] || `Supermercado & Hortifruti ${bairro}`, distM: Math.round(290 * dScale), time: walkMin(290 * dScale) },
            { name: `Shopping / Centro gastronômico regional`, distM: Math.round(850 * dScale), time: walkMin(850 * dScale) },
          ],
    },
    {
      id: 'saude_mobilidade',
      prefKey: 'metro',
      title: 'Saúde & Mobilidade',
      impactLabel: 'Protege valor de revenda',
      valorizacaoPct: anchorDistM <= 650 || transitPois.length ? 2.3 : 0.9,
      places: [
        ...(transitPois.length
          ? transitPois.slice(0, 1).map((x) => ({ name: x.name, distM: x.distM, time: walkMin(x.distM) }))
          : [{ name: anchorName, distM: anchorDistM, time: walkMin(anchorDistM) }]),
        ...(healthPois.length
          ? healthPois.slice(0, 1).map((x) => ({ name: x.name, distM: x.distM, time: walkMin(x.distM) }))
          : [{ name: `Farmácia 24h & Clínica · ${bairro}`, distM: Math.round(350 * dScale), time: walkMin(350 * dScale) }]),
      ],
    },
  ];

  const categories = rawCategories.map((cat) => {
    const prioritized = Boolean(prefs[cat.prefKey]);
    const closestM = Math.min(...cat.places.map((pl) => Number(pl.distM) || 600));
    const catScore = clamp(Number((10 - closestM / 180).toFixed(1)), 5.0, 9.8);
    return { ...cat, prioritized, closestM, catScore };
  });

  // Sort prioritized pillars to the top for instant visibility
  const activePrefs = LIFESTYLE_PREFS_META.filter((m) => Boolean(prefs[m.id]));
  if (activePrefs.length > 0) {
    categories.sort((a, bCat) => Number(bCat.prioritized) - Number(a.prioritized));
  }

  const totalPremiumPct = Number(categories.reduce((acc, c) => acc + c.valorizacaoPct, 0).toFixed(1));
  const baseScore = clamp(6.0 + (walkScore / 100) * 3.1 + (highWalk ? 0.5 : 0.1), 5.0, 9.7);

  // When user customizes lifestyle preferences, weight the selected pillars heavily (2.2x)
  let personalizedScore = baseScore;
  if (activePrefs.length > 0) {
    let wSum = 0;
    let vSum = 0;
    categories.forEach((c) => {
      const w = c.prioritized ? 2.4 : 0.7;
      wSum += w;
      vSum += c.catScore * w;
    });
    personalizedScore = clamp(0.45 * baseScore + 0.55 * (vSum / wSum), 4.8, 9.8);
  }
  const lifestyleScore = Number(personalizedScore.toFixed(1));

  const prefSummary = activePrefs.length
    ? ` Calibrado para o seu perfil (${activePrefs.map((x) => x.label.toLowerCase()).join(', ')}).`
    : '';

  return {
    lifestyleScore,
    totalPremiumPct,
    anchorName,
    anchorDistM,
    categories,
    activePrefs: activePrefs.map((x) => x.id),
    summary: `Em ${bairro}, a combinação de academias, parques, escolas, mercados/shoppings e ${anchorName} sustenta cerca de +${totalPremiumPct}% de valorização estrutural no m².${prefSummary}`,
  };
}

export function computeStressTest(prop, cetFinancing, rental) {
  const preco = Math.max(50000, Number(prop.preco) || 500000);
  const fin = Math.max(0, Number(prop.preco) * 0.8);
  const cetBase = Number(cetFinancing?.cetAa || 11.8);
  const fixo = Number(rental?.custoFixoMes || 900);
  const alug = Number(rental?.alugMes || preco * 0.0046);

  const sacAt = (cetAa) => {
    const rm = Math.pow(1 + cetAa / 100, 1 / 12) - 1;
    return Math.round(fin / 360 + fin * rm);
  };

  const specs = [
    { scenario: 'Otimista', subtitle: 'Selic -1,5% · 0m vacância', cetAa: Math.max(8.5, cetBase - 1.5), occ: 1.0 },
    { scenario: 'Base atual', subtitle: `CET ${cetBase.toFixed(1)}% · 1m vacância`, cetAa: cetBase, occ: 11 / 12 },
    { scenario: 'Estresse', subtitle: 'Juros +2% · 3m vacância', cetAa: cetBase + 2.0, occ: 9 / 12 },
  ];

  return specs.map((s) => {
    const parcSac = sacAt(s.cetAa);
    const alugEfetivo = Math.round(alug * s.occ);
    const netYieldAa = Number((((alugEfetivo * 12 - fixo * (12 * (1 - s.occ))) / preco) * 100).toFixed(2));
    const cashflowMes = Math.round(alugEfetivo - parcSac - fixo);
    const status = cashflowMes >= -800 ? 'folga' : cashflowMes >= -2600 ? 'atencao' : 'aperto';
    return {
      scenario: s.scenario,
      subtitle: s.subtitle,
      cetAa: Number(s.cetAa.toFixed(2)),
      parcSac,
      alugEfetivo,
      netYieldAa,
      cashflowMes,
      status,
    };
  });
}

export function computeTypologyLiquidity(prop, b, valuation, walkScore) {
  const area = Math.max(18, Number(prop.m2Min) || 60);
  const vagas = Number.isFinite(Number(prop.vagas)) ? Number(prop.vagas) : 1;
  const dorms = Number(prop.dormsMin) || (area <= 42 ? 1 : area <= 82 ? 2 : 3);
  let score = 8.2;
  let reason = `Tipologia aderente ao perfil de demanda de ${b.name || prop.bairro}`;

  if (dorms === 2 && area >= 50 && area <= 88 && vagas >= 1) {
    score += 0.9;
    reason = '2 dormitórios com vaga tem a maior profundidade de compradores na revenda';
  } else if (area <= 45 && walkScore >= 82) {
    score += 0.6;
    reason = 'Compacto em quadra caminhável tem giro rápido tanto para venda quanto locação';
  } else if (area >= 90 && vagas === 0) {
    score -= 1.8;
    reason = 'Metragem familiar sem vaga reduz muito o universo de compradores finais';
  } else if (area >= 130) {
    score -= 0.7;
    reason = 'Metragem ampla / ticket alto tende a exigir prazo maior de venda';
  }

  if (valuation.diffFairPct > 10) score -= 0.8;
  else if (valuation.diffFairPct < -3) score += 0.4;

  score = Number(clamp(score, 4.5, 9.6).toFixed(1));
  const monthsToSell = Number(clamp(12.5 - score * 0.95, 2.0, 11.0).toFixed(1));
  const fitLabel = score >= 8.2 ? 'Alta liquidez' : score >= 6.8 ? 'Liquidez moderada' : 'Giro mais lento';

  return {
    fitLabel,
    score,
    monthsToSell,
    typology: `${dorms} dorm(s) · ${Math.round(area)} m² · ${vagas} vaga(s)`,
    reason,
  };
}

/**
 * 5. Sistema de Scoring dos 8 Critérios + Veredito Ponderado + Selo de Confiança + Sinais
 */
export function evaluateProperty(rawProp, options = {}) {
  const goal = options.goal === 'investimento' ? 'investimento' : 'moradia';
  const macro = options.macro || null;
  const b = resolveNeighborhood(rawProp);
  const area = Math.max(15, Number(rawProp.m2Min) || 60);
  const regMed = Number(rawProp.regMed) || b.pm2 || 8000;
  const preco = Math.max(50000, Number(rawProp.preco) || roundTo(regMed * area, 1000));
  const pm2 = Math.round(preco / area);
  const itbiPm2 = Number(rawProp.itbi) || Math.round(regMed * 0.89);
  const delta = Number((((pm2 - regMed) / regMed) * 100).toFixed(1));
  const vagas = Number.isFinite(Number(rawProp.vagas)) ? Number(rawProp.vagas) : 1;
  const isNew = rawProp.est === 'lancamento' || rawProp.est === 'em_obras';

  const prop = {
    ...rawProp,
    m2Min: area,
    m2Max: Number(rawProp.m2Max) || area,
    preco,
    pm2,
    regMed,
    itbi: itbiPm2,
    delta,
    vagas,
    alug: Number(rawProp.alug) || b.alug,
    slug: rawProp.slug || b.slug,
    cidade: rawProp.cidade || b.cidade,
    bairro: rawProp.bairro || b.name,
    qa: {
      extractedFields: {
        preco: 'estimado',
        area: 'estimado',
        condominio: 'estimado',
        iptu: 'estimado',
        vagas: 'estimado',
        entorno: 'estimado',
      },
      ...(rawProp.qa || {}),
      itbiRate: Number(rawProp?.qa?.itbiRate) || resolveItbiRate(rawProp.cidade || b.cidade, rawProp.slug || b.slug),
    },
  };

  const valuation = computeHedonicValuation(prop, b);
  const reforma = computeRenovationBudget(prop, options.activeReformaIds);
  const cash = computeCashRequired(prop, reforma.reformaTotal, options);
  const incc = computeInccImpact(prop, cash, macro);
  const financing = computeFinancing(preco, cash.entradaBruta, options);
  const rental = computeRentalAndOpportunity(prop, b, cash, financing, macro);
  const shortStay = computeShortStay(prop, b, rental, valuation.nearDist);
  const negotiation = computeNegotiationStrategy(preco, valuation.diffFairPct, reforma.reformaTotal);
  const lotGeoRisk = computeLotGeoRisk(prop, b);

  // Walk Score (real OSM if provided, else deterministic formula)
  const walkScore = Number(prop.qa.walkScore) > 0
    ? clamp(Math.round(Number(prop.qa.walkScore)), 42, 95)
    : clamp(
        Math.round(b.score * 0.72 + (valuation.nearDist < 450 ? 22 : valuation.nearDist < 850 ? 15 : 7)),
        42,
        95
      );

  // 1. Preço & Valor Justo (finScore)
  const finScore = Number(clamp(7.6 - delta * 0.11 + (rental.yieldBrutoAa - 5.5) * 0.55, 4.5, 9.8).toFixed(1));

  // 2. Arquitetura & Obra (arqScore)
  const allInPm2 = (preco + reforma.reformaTotal + cash.cartorioTotal) / area;
  const tetoBairro = valuation.maxPm2 * 1.08;
  const arqMarginPct = ((tetoBairro - allInPm2) / tetoBairro) * 100;
  const arqScore = Number(
    clamp((isNew ? 8.6 : 7.5) + arqMarginPct * 0.05 - (reforma.reformaTotal > preco * 0.15 ? 0.5 : 0), 5.0, 9.6).toFixed(1)
  );

  // 3. Localização & Walk Score (geoScore)
  const geoScore = Number(
    clamp((b.score / 10) * 0.58 + (b.seg / 10) * 0.22 + (walkScore / 10) * 0.20 - (b.flood ? 0.7 : 0), 5.0, 9.7).toFixed(1)
  );

  // 4. Segurança Jurídica (jurScore) — incorpora auditorias de PDF (Matrícula / Atas / Memorial)
  const docAudits = Array.isArray(prop.qa?.docAudits) ? prop.qa.docAudits : [];
  const docRiskDelta = docAudits.reduce((s, d) => s + (Number(d.riskScoreDelta) || 0), 0);
  const docExtraCost = docAudits.reduce((s, d) => s + (Number(d.extraCostEstimate) || 0), 0);
  const shortStayBlocked = docAudits.some((d) => d.shortStayBlocked);

  const constNorm = normalizeText(prop.const || '');
  const construtoraReconhecida = KNOWN_BUILDERS.some((k) => constNorm.includes(normalizeText(k)));
  const estAdjJur = prop.est === 'pronto' ? 0.6 : prop.est === 'em_obras' ? 0.1 : -0.3;
  const jurScore = Number(
    clamp((construtoraReconhecida ? 8.8 : 7.6) + estAdjJur - (b.flood ? 0.5 : 0) + docRiskDelta, 3.5, 9.6).toFixed(1)
  );

  // 5. Condomínio & IPTU (cndScore)
  const cndScore = Number(
    clamp(9.6 - Math.max(0, rental.pesoSobreAlug - 20) * 0.17, 4.8, 9.5).toFixed(1)
  );

  // 6. Liquidez de Mercado (liqScore)
  const isZeu = String(b.luos || '').toUpperCase().includes('ZEU');
  const liqScore = Number(
    clamp(
      7.2 +
      (delta <= 0 ? 1.1 : delta <= 8 ? 0.4 : -0.6) +
      (isZeu ? 0.6 : 0) +
      (b.vac <= 0.2 ? 0.6 : -0.3) +
      (area <= 75 ? 0.5 : 0) -
      (vagas === 0 ? 0.6 : 0),
      5.0,
      9.6
    ).toFixed(1)
  );
  const liquidezVelocidade = liqScore >= 8.4 ? 'Alta (45–65d)' : liqScore >= 7.2 ? 'Boa (70–100d)' : 'Moderada (100d+)';

  // 7. Potencial Short-Stay (abnbScore) — penaliza se ata/convenção proibir Airbnb
  const rawAbnbScore = clamp(
    (area <= 65 ? 7.6 : 5.8) +
    (shortStay.central ? 1.1 : -0.4) +
    (shortStay.vsLongPct > 15 ? 0.8 : -0.4),
    4.5,
    9.5
  );
  const abnbScore = Number((shortStayBlocked ? Math.min(rawAbnbScore, 4.0) : rawAbnbScore).toFixed(1));

  // 8. Poder de Negociação (negScore)
  const negScore = Number(clamp(7.3 + negotiation.openDisc * 14, 6.0, 9.6).toFixed(1));

  // Weighted Final Score
  const scoreMoradia = Number(
    (0.22 * finScore + 0.26 * geoScore + 0.18 * arqScore + 0.14 * cndScore + 0.10 * liqScore + 0.10 * jurScore).toFixed(2)
  );
  const scoreInvestimento = Number(
    (0.30 * finScore + 0.22 * liqScore + 0.14 * abnbScore + 0.14 * arqScore + 0.10 * geoScore + 0.10 * jurScore).toFixed(2)
  );
  const finalScore = Number((goal === 'investimento' ? scoreInvestimento : scoreMoradia).toFixed(1));

  // Verdict Ladder + explicit "Vale comprar, mas não por este preço" synthesis
  let verdictTier = 'caution';
  let verdictShort = `Cautela · Teto ${formatBRL(negotiation.maxOffer)}`;
  let verdictHeadline = 'Cautela — só faz sentido com desconto relevante';
  let verdictAction = `Não feche no pedido. Só avance se conseguir negociar abaixo do teto de ${formatBRL(negotiation.maxOffer)}.`;

  if (finalScore >= 8.2) {
    verdictTier = 'priority';
    verdictShort = `Priorizar · Alvo ${formatBRL(negotiation.anchorOffer)}`;
    if (valuation.diffFairPct > 3) {
      verdictHeadline = 'Vale a pena comprar — mas não pelo preço pedido';
      verdictAction = `O imóvel tem fundamentos fortes (nota ${finalScore}/10), mas está ${valuation.diffFairPct}% acima do justo hedônico. Mire ${formatBRL(negotiation.anchorOffer)}.`;
    } else {
      verdictHeadline = 'Vale a pena comprar — oportunidade bem precificada';
      verdictAction = `Fundamentos sólidos e preço alinhado ao mercado. Ainda há margem para buscar ${formatBRL(negotiation.anchorOffer)} na mesa.`;
    }
  } else if (finalScore >= 7.2) {
    verdictTier = 'negotiate';
    verdictShort = `Bom · Negociar p/ ${formatBRL(negotiation.anchorOffer)}`;
    if (valuation.diffFairPct > 2) {
      verdictHeadline = 'Vale comprar — desde que negocie o preço';
      verdictAction = `Imóvel equilibrado, porém caro frente aos comparáveis (${valuation.diffFairPct > 0 ? '+' : ''}${valuation.diffFairPct}%). Abra em ${formatBRL(negotiation.openOffer)} para fechar em ${formatBRL(negotiation.anchorOffer)}.`;
    } else {
      verdictHeadline = 'Bom ativo — negocie margem de segurança';
      verdictAction = `Preço dentro da faixa justa, mas obra + escritura pedem margem. Busque fechar em ${formatBRL(negotiation.anchorOffer)}.`;
    }
  } else if (valuation.diffFairPct > 8) {
    verdictHeadline = 'Não vale pelo preço pedido — sobrepreço elevado';
    verdictAction = `O valor está ${valuation.diffFairPct}% acima do justo hedônico e comprime o retorno. Teto máximo defensável: ${formatBRL(negotiation.maxOffer)}.`;
  }

  // Selo de Confiança (6 key fields)
  const ef = prop.qa.extractedFields || {};
  const trackedKeys = ['preco', 'area', 'condominio', 'iptu', 'vagas', 'entorno'];
  const realCount = trackedKeys.reduce((acc, k) => acc + (ef[k] === 'real' ? 1 : 0), 0);
  const confidencePct = Math.round(32 + (realCount / 6) * 68);

  // Automatic Signals (max 8)
  const signals = [];
  if (vagas === 0) {
    signals.push({
      type: 'red',
      tag: 'Sem vaga de garagem',
      detail: 'Ausência de vaga penaliza revenda em 6%–9% e reduz liquidez para famílias.',
    });
  }
  if (rental.pesoSobreAlug >= 30) {
    signals.push({
      type: 'red',
      tag: `Fixo alto (${rental.pesoSobreAlug}% do aluguel)`,
      detail: `Condomínio + IPTU (${formatBRL(rental.custoFixoMes)}/mês) corrói liquidez e yield líquido.`,
    });
  }
  if (delta >= 10) {
    signals.push({
      type: 'red',
      tag: `Sobrepreço +${delta}% vs bairro`,
      detail: `Pedido de ${formatBRL(pm2)}/m² está bem acima da média regional (${formatBRL(regMed)}/m²).`,
    });
  }
  if (prop.qa.hasGas === false) {
    signals.push({
      type: 'warn',
      tag: 'Sem gás encanado',
      detail: 'Verificar carga elétrica para cooktop de indução e aquecimento de água.',
    });
  }
  if (prop.est !== 'pronto') {
    signals.push({
      type: 'warn',
      tag: prop.est === 'lancamento' ? 'Lançamento / Capex inicial' : 'Em obras / Capex inicial',
      detail: `Considere ${formatBRL(reforma.reformaTotal)} de piso, marcenaria e acabamento pós-chaves.`,
    });
  }
  if (b.flood === 1) {
    signals.push({
      type: 'warn',
      tag: 'Atenção hídrica na região',
      detail: 'Zona com histórico de atenção a drenagem/alagamento; checar cota de garagem e seguro.',
    });
  }
  if (delta <= -4) {
    signals.push({
      type: 'green',
      tag: `${delta}% abaixo do bairro`,
      detail: `R$/m² pedido (${formatBRL(pm2)}) está abaixo da média dos comparáveis (${formatBRL(regMed)}/m²).`,
    });
  }
  if (pm2 <= itbiPm2 * 1.04) {
    signals.push({
      type: 'green',
      tag: 'Próximo da referência ITBI',
      detail: `Preço por m² próximo do piso de escritura (${formatBRL(itbiPm2)}/m²).`,
    });
  }
  if (vagas >= 2) {
    signals.push({
      type: 'green',
      tag: `${vagas} vagas na garagem`,
      detail: 'Diferencial líquido forte para revenda e público familiar (+5% hedônico).',
    });
  }
  if (valuation.nearDist <= 550) {
    signals.push({
      type: 'green',
      tag: `Âncora a ${valuation.nearDist}m`,
      detail: `Acesso a pé a ${prop.near?.[0]?.[1] || b.st} sustenta valorização e liquidez.`,
    });
  }
  if (rental.yieldLiqAa >= 5.5) {
    signals.push({
      type: 'green',
      tag: `Yield líquido ${rental.yieldLiqAa}% a.a.`,
      detail: 'Retorno líquido all-in acima da média histórica residencial de capitais.',
    });
  }
  const priceHistory = options.priceHistory || prop.qa?.priceHistory || null;
  if (priceHistory && priceHistory.dropCount > 0 && priceHistory.priceDropPct < -0.5) {
    signals.push({
      type: 'green',
      tag: `Vendedor já baixou ${Math.abs(priceHistory.priceDropPct)}%`,
      detail: `${priceHistory.motivationSignal} (${priceHistory.dropCount} redução(ões) detectada(s) no histórico do anúncio).`,
    });
  }
  if (incc.active && incc.extraInccCost > 0) {
    signals.push({
      type: 'warn',
      tag: `Correção INCC +${formatBRL(incc.extraInccCost)}`,
      detail: `Saldo de obra corrigido pelo INCC (${incc.inccAa}% a.a.) em ~${incc.monthsToKeys} meses até as chaves.`,
    });
  }
  if (lotGeoRisk.flightCorridor) {
    signals.push({
      type: 'warn',
      tag: 'Rota aérea próxima',
      detail: lotGeoRisk.flightCorridor,
    });
  }
  const docAlertSignals = docAudits.flatMap((d) =>
    (d.findings || []).filter((f) => f.type === 'red' || f.type === 'warn').map((f) => ({
      type: f.type,
      tag: `[PDF] ${f.tag}`,
      detail: f.detail,
    }))
  );
  const cappedSignals = [...docAlertSignals, ...signals].slice(0, 8);

  const criteria = [
    {
      id: 'fin',
      title: 'Preço & Valor Justo',
      score: finScore,
      weightMoradia: 22,
      weightInvestimento: 30,
      summary: `${formatBRL(pm2)}/m² (${delta > 0 ? '+' : ''}${delta}% vs micro-região)`,
      detail: `Média regional: ${formatBRL(regMed)}/m². Preço justo hedônico: ${formatBRL(valuation.fairMid)} (faixa P25–P75 ${formatBRL(valuation.fairP25)} – ${formatBRL(valuation.fairP75)}). Referência de escritura ITBI: ${formatBRL(itbiPm2)}/m².`,
      metrics: [
        { label: 'Pedido / m²', value: `${formatBRL(pm2)}/m²` },
        { label: 'Justo hedônico', value: formatBRL(valuation.fairMid) },
        { label: 'Desvio vs justo', value: `${valuation.diffFairPct > 0 ? '+' : ''}${valuation.diffFairPct}%` },
        { label: 'Referência ITBI', value: `${formatBRL(itbiPm2)}/m²` },
      ],
    },
    {
      id: 'geo',
      title: 'Localização & Walk Score',
      score: geoScore,
      weightMoradia: 26,
      weightInvestimento: 10,
      summary: `Walk Score ${walkScore}/100 · ${b.name}`,
      detail: `Score urbano ${b.score}/100, segurança relativa ${b.seg}/100, zoneamento ${b.luos}. Âncora principal (${prop.near?.[0]?.[1] || b.st}) a ${valuation.nearDist}m (~${Math.max(1, Math.round(valuation.nearDist / 80))} min a pé).`,
      metrics: [
        { label: 'Walk Score', value: `${walkScore}/100` },
        { label: 'Segurança relativa', value: `${b.seg}/100` },
        { label: 'Zoneamento', value: b.luos },
        { label: 'Risco hídrico', value: b.flood ? 'Atenção' : 'Baixo' },
      ],
    },
    {
      id: 'arq',
      title: 'Arquitetura & Obra',
      score: arqScore,
      weightMoradia: 18,
      weightInvestimento: 14,
      summary: `All-in ${formatBRL(Math.round(allInPm2))}/m² · Obra ${formatBRL(reforma.reformaTotal)}`,
      detail: `Somando imóvel + escritura (${formatBRL(cash.cartorioTotal)}) + reforma selecionada (${formatBRL(reforma.reformaTotal)}), o custo all-in fica em ${formatBRL(Math.round(allInPm2))}/m² frente ao teto de bairro de ${formatBRL(Math.round(tetoBairro))}/m² (margem ${arqMarginPct >= 0 ? '+' : ''}${arqMarginPct.toFixed(1)}%).`,
      metrics: [
        { label: 'Custo All-In / m²', value: `${formatBRL(Math.round(allInPm2))}/m²` },
        { label: 'Teto do bairro / m²', value: `${formatBRL(Math.round(tetoBairro))}/m²` },
        { label: 'Orçamento de obra', value: formatBRL(reforma.reformaTotal) },
        { label: 'Margem all-in', value: `${arqMarginPct >= 0 ? '+' : ''}${arqMarginPct.toFixed(1)}%` },
      ],
    },
    {
      id: 'cnd',
      title: 'Condomínio & IPTU',
      score: cndScore,
      weightMoradia: 14,
      weightInvestimento: 0,
      summary: `${formatBRL(rental.custoFixoMes)}/mês (${rental.pesoSobreAlug}% do aluguel)`,
      detail: `Condomínio de ${formatBRL(rental.condMes)}/mês (${formatBRL(rental.condM2)}/m²) + IPTU de ${formatBRL(rental.iptuMes)}/mês. Acima de 20% do aluguel de mercado começa a penalizar a liquidez; acima de 30% acende alerta vermelho.`,
      metrics: [
        { label: 'Condomínio', value: `${formatBRL(rental.condMes)}/mês` },
        { label: 'Cond. / m²', value: `R$ ${rental.condM2.toFixed(2).replace('.', ',')}` },
        { label: 'IPTU mensal', value: `${formatBRL(rental.iptuMes)}/mês` },
        { label: 'Peso s/ aluguel', value: `${rental.pesoSobreAlug}%` },
      ],
    },
    {
      id: 'liq',
      title: 'Liquidez de Mercado',
      score: liqScore,
      weightMoradia: 10,
      weightInvestimento: 22,
      summary: `${liquidezVelocidade} · ${prop.comps || 24} comparáveis`,
      detail: `Perfil ${b.demandLabel || 'Residencial'}, vacância censitária IBGE de ${(b.vac * 100).toFixed(0)}%, tipologia ${area}m² com ${vagas} vaga(s) e eixo ${b.luos}. Estimativa de velocidade de venda: ${liquidezVelocidade}.`,
      metrics: [
        { label: 'Velocidade estimada', value: liquidezVelocidade },
        { label: 'Vacância IBGE', value: `${(b.vac * 100).toFixed(0)}%` },
        { label: 'Vagas', value: `${vagas}` },
        { label: 'Comparáveis no raio', value: `${prop.comps || 24}` },
      ],
    },
    {
      id: 'jur',
      title: 'Segurança Jurídica',
      score: jurScore,
      weightMoradia: 10,
      weightInvestimento: 10,
      summary: `${prop.est === 'pronto' ? 'Imóvel pronto (matrícula individualizada)' : prop.est === 'em_obras' ? 'Em obras (checar patrimônio de afetação)' : 'Lançamento (RI obrigatório)'}`,
      detail: `Origem: ${prop.const || prop.qa.source || 'Portal imobiliário'}. Imóvel pronto permite conferir matrícula atualizada e certidões negativas antes do sinal; em obras exige conferência do Registro de Incorporação (RI) e cronograma.`,
      metrics: [
        { label: 'Estágio', value: prop.ent || prop.est },
        { label: 'ITBI municipal', value: `${(cash.itbiRate * 100).toFixed(1).replace('.', ',')}%` },
        { label: 'Escritura + Registro', value: formatBRL(cash.cartorioRegistro) },
        { label: 'Risco hídrico GIS', value: b.flood ? 'Atenção' : 'Regular' },
      ],
    },
    {
      id: 'abnb',
      title: 'Potencial Short-Stay',
      score: abnbScore,
      weightMoradia: 0,
      weightInvestimento: 14,
      summary: `${formatBRL(shortStay.liquidoMes)}/mês líq. · Diária ${formatBRL(shortStay.diaria)}`,
      detail: `Perfil ${shortStay.demandLabel}: ocupação média anual de ${shortStay.ocupacaoPct}% (pico ${shortStay.peakOccPct}% / baixa ${shortStay.lowOccPct}%), receita bruta ${formatBRL(shortStay.brutoMes)}/mês. Após 28% de gestão/limpeza, fixos e utilities: ${formatBRL(shortStay.liquidoMes)}/mês (${shortStay.vsLongPct >= 0 ? '+' : ''}${shortStay.vsLongPct}% vs locação longa).`,
      metrics: [
        { label: 'Diária estimada', value: formatBRL(shortStay.diaria) },
        { label: 'Ocupação anual', value: `${shortStay.ocupacaoPct}%` },
        { label: 'Líquido Short-Stay', value: `${formatBRL(shortStay.liquidoMes)}/mês` },
        { label: 'Vs locação longa', value: `${shortStay.vsLongPct >= 0 ? '+' : ''}${shortStay.vsLongPct}%` },
      ],
    },
    {
      id: 'neg',
      title: 'Poder de Negociação',
      score: negScore,
      weightMoradia: 0,
      weightInvestimento: 0,
      summary: `Abertura -${negotiation.openDiscPct}% (${formatBRL(negotiation.openOffer)})`,
      detail: `Com base no desvio de ${valuation.diffFairPct > 0 ? '+' : ''}${valuation.diffFairPct}% vs valor justo e ${formatBRL(reforma.reformaTotal)} de obra estimada, há argumento técnico para abrir em ${formatBRL(negotiation.openOffer)}, mirar ${formatBRL(negotiation.anchorOffer)} e travar o teto em ${formatBRL(negotiation.maxOffer)}.`,
      metrics: [
        { label: 'Rodada 1 (Abertura)', value: formatBRL(negotiation.openOffer) },
        { label: 'Rodada 2 (Alvo)', value: formatBRL(negotiation.anchorOffer) },
        { label: 'Rodada 3 (Teto)', value: formatBRL(negotiation.maxOffer) },
        { label: 'Desconto alvo', value: `-${negotiation.anchorDiscPct}%` },
      ],
    },
  ];

  const comparables = generateMicroComparables(prop, b);
  const crossPortalRadar = computeCrossPortalRadar(prop, valuation);
  const cetFinancing = computeCetAndAmortization(preco, cash, financing, options);
  const taxAnalysis = computeTaxAnalysis(prop, rental, cash);
  const { builderRisk, roomAudit } = computeBuilderAndRoomAudit(prop, reforma);
  const neighborhoodIntel = computeNeighborhoodIntel(prop, b, lotGeoRisk, walkScore);
  const amenitiesProfile = computeAmenitiesProfile(prop, b, walkScore, options.lifestylePrefs);
  const stressTest = computeStressTest(prop, cetFinancing, rental);
  const typologyLiquidity = computeTypologyLiquidity(prop, b, valuation, walkScore);

  const evalResult = {
    property: prop,
    neighborhood: b,
    goal,
    macro: macro || DEFAULT_MACRO,
    valuation,
    reforma,
    cash,
    incc,
    financing,
    rental,
    shortStay,
    negotiation,
    lotGeoRisk,
    priceHistory,
    walkScore,
    comparables,
    crossPortalRadar,
    cetFinancing,
    taxAnalysis,
    builderRisk,
    roomAudit,
    neighborhoodIntel,
    amenitiesProfile,
    stressTest,
    typologyLiquidity,
    scores: {
      finScore,
      arqScore,
      geoScore,
      jurScore,
      cndScore,
      liqScore,
      abnbScore,
      negScore,
      scoreMoradia,
      scoreInvestimento,
      finalScore,
      liquidezVelocidade,
    },
    verdict: {
      tier: verdictTier,
      short: verdictShort,
      headline: verdictHeadline,
      action: verdictAction,
    },
    confidence: {
      pct: confidencePct,
      realCount,
      totalCount: 6,
      fields: ef,
    },
    signals: cappedSignals,
    criteria,
  };

  evalResult.affordability = computeBuyerAffordability(evalResult, options?.buyerBudget || null);
  return evalResult;
}

/**
 * 4.8 Termômetro "Cabe no meu bolso?" (Teto Pessoal do Comprador)
 * Calcula comprometimento real da renda (Parcela + Condomínio + IPTU),
 * folga/déficit de caixa hoje (Entrada + ITBI + Cartório + Reforma - FGTS)
 * e o Preço Máximo Pessoal defensável para conectar direto à aba Proposta.
 */
export function computeBuyerAffordability(evaluation, budget = null, priceOverride = null) {
  const rendaMes = Math.max(0, Number(budget?.rendaFamiliarMes) || 0);
  const caixaDisp = Math.max(0, Number(budget?.caixaDisponivel) || 0);
  const limiteRendaPct = clamp(Number(budget?.limiteRendaPct) || 30, 15, 45);
  const active = rendaMes > 0 || caixaDisp > 0;

  const prop = evaluation.property;
  const precoBase = priceOverride ? Math.max(50000, Number(priceOverride)) : prop.preco;
  const cashObj = priceOverride
    ? computeCashRequired({ ...prop, preco: precoBase }, evaluation.reforma.reformaTotal, {
      entradaPct: evaluation.cash.entradaPct,
      fgts: evaluation.cash.fgtsAplicado,
    })
    : evaluation.cash;
  const finObj = priceOverride
    ? computeFinancing(precoBase, cashObj.entradaBruta, {
      jurosAa: evaluation.financing.jurosAa,
      anos: evaluation.financing.anos,
      sistema: evaluation.financing.sistema,
    })
    : evaluation.financing;

  const custoFixoMes = evaluation.rental.custoFixoMes;
  const comprometimentoMes = finObj.parcAtiva + custoFixoMes;
  const comprometimentoPct = rendaMes > 0 ? Number(((comprometimentoMes / rendaMes) * 100).toFixed(1)) : 0;
  const folgaCaixa = caixaDisp > 0 ? Math.round(caixaDisp - cashObj.totalCaixaHoje) : 0;

  let statusRenda = 'neutro';
  if (rendaMes > 0) {
    statusRenda = comprometimentoPct <= 25 ? 'confortavel' : comprometimentoPct <= limiteRendaPct ? 'atencao' : 'sufoco';
  }
  let statusCaixa = 'neutro';
  if (caixaDisp > 0) {
    statusCaixa = folgaCaixa >= 25000 ? 'folga' : folgaCaixa >= 0 ? 'justo' : 'deficit';
  }

  // Exact algebraic inverse for Max Property Price by Income
  const entradaRatio = clamp(evaluation.cash.entradaPct, 10, 80) / 100;
  const finRatio = 1 - entradaRatio;
  const n = Math.max(12, evaluation.financing.anos * 12);
  const rm = Math.pow(1 + evaluation.financing.jurosAa / 100, 1 / 12) - 1;
  const monthlyFactorPerFinReal = evaluation.financing.sistema === 'price'
    ? (rm * Math.pow(1 + rm, n)) / (Math.pow(1 + rm, n) - 1)
    : (1 / n + rm); // SAC first installment factor

  let maxPriceByIncome = null;
  if (rendaMes > 0) {
    const maxParc = Math.max(0, rendaMes * (limiteRendaPct / 100) - custoFixoMes);
    const maxFin = monthlyFactorPerFinReal > 0 ? maxParc / monthlyFactorPerFinReal : 0;
    const rawMaxP = finRatio > 0 ? maxFin / finRatio : maxFin;
    maxPriceByIncome = Math.max(0, roundTo(rawMaxP, 1000));
  }

  // Exact algebraic inverse for Max Property Price by Available Cash Today
  // totalCaixaHoje(P) = P * (entradaRatio + itbiRate + 0.0135) + taxaBancaria + reformaTotal - fgts
  let maxPriceByCash = null;
  if (caixaDisp > 0) {
    const fixedUpfront = cashObj.taxaBancaria + evaluation.reforma.reformaTotal - cashObj.fgtsAplicado;
    const cashRatio = entradaRatio + cashObj.itbiRate + 0.0135;
    const rawMaxC = cashRatio > 0 ? Math.max(0, (caixaDisp - fixedUpfront) / cashRatio) : 0;
    maxPriceByCash = Math.max(0, roundTo(rawMaxC, 1000));
  }

  let personalMaxPrice = null;
  let limitingFactor = 'nenhum';
  if (maxPriceByIncome !== null && maxPriceByCash !== null) {
    personalMaxPrice = Math.min(maxPriceByIncome, maxPriceByCash);
    if (Math.abs(maxPriceByIncome - maxPriceByCash) <= 20000) limitingFactor = 'equilibrado';
    else limitingFactor = maxPriceByIncome < maxPriceByCash ? 'renda' : 'caixa';
  } else if (maxPriceByIncome !== null) {
    personalMaxPrice = maxPriceByIncome;
    limitingFactor = 'renda';
  } else if (maxPriceByCash !== null) {
    personalMaxPrice = maxPriceByCash;
    limitingFactor = 'caixa';
  }

  const requiredDiscountPct = personalMaxPrice !== null && prop.preco > 0
    ? Number((((prop.preco - personalMaxPrice) / prop.preco) * 100).toFixed(1))
    : 0;
  const sliderTargetDiscountPct = clamp(requiredDiscountPct, -2, 20);

  const incomeFits = rendaMes === 0 || comprometimentoPct <= limiteRendaPct;
  const cashFits = caixaDisp === 0 || folgaCaixa >= 0;
  const fitsPocket = active ? (incomeFits && cashFits) : null;

  let tier = 'neutral';
  let headline = 'Informe sua renda mensal e caixa hoje para testar seu teto pessoal';
  let advice = 'O imóvel pode ter boa nota técnica e ainda assim apertar seu orçamento mensal ou esgotar sua reserva de emergência.';

  if (active) {
    if (fitsPocket && statusRenda !== 'atencao') {
      tier = 'ok';
      headline = 'Cabe com folga no seu bolso';
      advice = `Comprometimento de ${comprometimentoPct}% da renda (limite ${limiteRendaPct}%)${caixaDisp > 0 ? ` e folga de ${formatBRL(folgaCaixa)} no caixa pós-compra` : ''}.`;
    } else if (fitsPocket) {
      tier = 'warn';
      headline = 'Cabe no limite — negocie para respirar';
      advice = `O custo mensal chega a ${comprometimentoPct}% da renda. Um desconto na negociação cria margem de segurança contra imprevistos.`;
    } else {
      tier = 'danger';
      const reasons = [];
      if (!incomeFits) reasons.push(`compromete ${comprometimentoPct}% da renda (acima de ${limiteRendaPct}%)`);
      if (!cashFits) reasons.push(`falta ${formatBRL(Math.abs(folgaCaixa))} no caixa inicial`);
      headline = requiredDiscountPct > 0 && requiredDiscountPct <= 20
        ? `Aperta hoje — cabe se negociar para ${formatBRL(personalMaxPrice)}`
        : 'Acima do seu teto pessoal atual';
      advice = `No preço atual (${formatBRL(precoBase)}), ${reasons.join(' e ')}. Seu teto pessoal calculado é ${formatBRL(personalMaxPrice)} (${limitingFactor === 'caixa' ? 'limitado pelo caixa hoje' : 'limitado pela renda mensal'}).`;
    }
  }

  return {
    active,
    rendaFamiliarMes: rendaMes,
    caixaDisponivel: caixaDisp,
    limiteRendaPct,
    comprometimentoMes,
    comprometimentoPct,
    statusRenda,
    caixaNecessario: cashObj.totalCaixaHoje,
    folgaCaixa,
    statusCaixa,
    maxPriceByIncome,
    maxPriceByCash,
    personalMaxPrice,
    limitingFactor,
    requiredDiscountPct,
    sliderTargetDiscountPct,
    fitsPocket,
    tier,
    headline,
    advice,
  };
}

/**
 * 6.1 Simulador de Negociação em Tempo Real (slider -2% a +20%)
 */
export function simulateNegotiationOffer(evaluation, discountPct, buyerBudget = null) {
  const disc = clamp(Number(discountPct) || 0, -2, 20);
  const prop = evaluation.property;
  const oldPrice = prop.preco;
  const newPrice = roundTo(oldPrice * (1 - disc / 100), 1000);
  const directSavings = oldPrice - newPrice;
  const newPm2 = Math.round(newPrice / prop.m2Min);
  const newDelta = Number((((newPm2 - prop.regMed) / prop.regMed) * 100).toFixed(1));

  const scoreBoost = clamp(disc * 0.095, -0.5, 1.6);
  const newScore = Number(clamp(evaluation.scores.finalScore + scoreBoost, 4.5, 9.8).toFixed(1));

  const newCash = computeCashRequired({ ...prop, preco: newPrice }, evaluation.reforma.reformaTotal, {
    entradaPct: evaluation.cash.entradaPct,
    fgts: evaluation.cash.fgtsAplicado,
  });
  const newFin = computeFinancing(newPrice, newCash.entradaBruta, {
    jurosAa: evaluation.financing.jurosAa,
    anos: evaluation.financing.anos,
    sistema: evaluation.financing.sistema,
  });

  const newMonthlyTotal = newFin.parcAtiva + evaluation.rental.custoFixoMes;
  const interestSavingsLifetime = Math.max(
    0,
    Math.round((evaluation.financing.parcAtiva - newFin.parcAtiva) * evaluation.financing.anos * 12)
  );

  const budget = buyerBudget || (evaluation.affordability?.active ? {
    rendaFamiliarMes: evaluation.affordability.rendaFamiliarMes,
    caixaDisponivel: evaluation.affordability.caixaDisponivel,
    limiteRendaPct: evaluation.affordability.limiteRendaPct,
  } : null);
  const affordabilityAtOffer = budget ? computeBuyerAffordability(evaluation, budget, newPrice) : null;

  const whatsappText = buildWhatsappMessage(evaluation, newPrice, disc);

  return {
    discountPct: disc,
    newPrice,
    directSavings,
    newPm2,
    newDelta,
    scoreBoost: Number(scoreBoost.toFixed(2)),
    newScore,
    newCaixaHoje: newCash.totalCaixaHoje,
    newParcAtiva: newFin.parcAtiva,
    newMonthlyTotal,
    interestSavingsLifetime,
    affordabilityAtOffer,
    whatsappText,
  };
}

export function buildWhatsappMessage(evaluation, offerPrice, discPct) {
  const p = evaluation.property;
  const v = evaluation.valuation;
  const c = evaluation.cash;
  const r = evaluation.reforma;
  const comps = p.comps || 24;
  const compList = Array.isArray(evaluation.comparables) ? evaluation.comparables : [];
  let compRangeTxt = `hoje há ${comps} imóveis comparáveis anunciados em ${p.bairro} disputando comprador`;
  if (compList.length >= 2) {
    const pm2s = compList.map((item) => item.pm2);
    const minComp = Math.min(...pm2s);
    const maxComp = Math.max(...pm2s);
    compRangeTxt = `mapeamos ${comps} comparáveis na micro-região de ${p.bairro} negociando entre ${formatBRL(minComp)}/m² e ${formatBRL(maxComp)}/m² (incluindo referências na ${compList[0].endereco})`;
  }
  const deltaText = v.diffFairPct > 0
    ? `o pedido (${formatBRL(p.pm2)}/m²) está ${v.diffFairPct}% acima do valor justo hedônico da micro-região (${formatBRL(v.midPm2)}/m²) e da referência de escritura ITBI (${formatBRL(p.itbi)}/m²)`
    : `a referência de escritura ITBI na micro-região opera perto de ${formatBRL(p.itbi)}/m²`;

  const docAudits = Array.isArray(p.qa?.docAudits) ? p.qa.docAudits : [];
  const docExtraCost = docAudits.reduce((s, d) => s + (Number(d.extraCostEstimate) || 0), 0);
  const extraCostLine = docExtraCost > 0
    ? ` (além de ${formatBRL(docExtraCost)} em rateios/chamadas extras identificados na ata condominial)`
    : '';
  const ph = evaluation.priceHistory || p.qa?.priceHistory;
  const historyNote = ph && ph.dropCount > 0 && ph.priceDropPct < -0.5
    ? ` Notamos também que o anúncio já passou por ajuste de preço (${ph.priceDropPct}% desde a primeira captura), o que reforça que o valor anterior estava acima da demanda.`
    : '';

  return [
    `Olá! Analisei o imóvel ${p.nome} (${p.bairro}) e tenho interesse real em avançar com proposta formal.`,
    '',
    `Para fechar com segurança financeira, consigo ofertar ${formatBRL(offerPrice)} (${discPct >= 0 ? `-${discPct.toFixed(1)}%` : `+${Math.abs(discPct).toFixed(1)}%`} sobre o pedido), considerando 3 pontos objetivos:`,
    `1. Precificação & Escrituras ITBI: ${deltaText}.${historyNote}`,
    `2. Caixa imediato pós-compra: além da entrada, precisarei desembolsar ${formatBRL(c.cartorioTotal)} de ITBI/escritura e cerca de ${formatBRL(r.reformaTotal)} de adequações iniciais${extraCostLine}.`,
    `3. Alternativas no raio: ${compRangeTxt}.`,
    '',
    `Tenho disponibilidade para formalizar a proposta e agendar a conferência de matrícula assim que o proprietário sinalizar abertura nesse patamar. Faz sentido levar essa condição?`,
  ].join('\n');
}

/**
 * 6.2 Comparador Lado a Lado (até 3 imóveis)
 */
export function compareEvaluations(evaluations) {
  const list = evaluations.slice(0, 3);
  const scored = list.map((ev, index) => {
    const valorScore = Number(
      (ev.scores.finalScore * 0.65 + (10 - clamp(ev.property.delta, -10, 20) * 0.15) * 0.35).toFixed(2)
    );
    return { index, ev, valorScore };
  });

  scored.sort((a, b) => b.valorScore - a.valorScore);
  const winnerIndex = scored.length > 0 ? scored[0].index : -1;

  const metricWinners = {};
  if (list.length > 0) {
    const pickBest = (fn, mode = 'min') => {
      let bestIdx = 0;
      let bestVal = fn(list[0]);
      for (let i = 1; i < list.length; i += 1) {
        const val = fn(list[i]);
        if ((mode === 'min' && val < bestVal) || (mode === 'max' && val > bestVal)) {
          bestVal = val;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    metricWinners.preco = pickBest((e) => e.property.preco, 'min');
    metricWinners.alvo = pickBest((e) => e.negotiation.anchorOffer, 'min');
    metricWinners.pm2 = pickBest((e) => e.property.pm2, 'min');
    metricWinners.caixaHoje = pickBest((e) => e.cash.totalCaixaHoje, 'min');
    metricWinners.custoMensal = pickBest((e) => e.rental.custoMensalTotal, 'min');
    metricWinners.fixoMes = pickBest((e) => e.rental.custoFixoMes, 'min');
    metricWinners.yieldLiq = pickBest((e) => e.rental.yieldLiqAa, 'max');
    metricWinners.score = pickBest((e) => e.scores.finalScore, 'max');
  }

  return {
    items: list,
    scored,
    winnerIndex,
    metricWinners,
  };
}

/**
 * 6.3 Checklist Presencial Dinâmico
 */
export function buildVisitChecklist(evaluation) {
  const p = evaluation.property;
  const b = evaluation.neighborhood;
  const items = [];

  const docAudits = Array.isArray(p.qa?.docAudits) ? p.qa.docAudits : [];
  docAudits.forEach((doc, dIdx) => {
    (doc.findings || []).filter((f) => f.type === 'red' || f.type === 'warn').slice(0, 3).forEach((f, fIdx) => {
      items.push({
        id: `doc_${dIdx}_${fIdx}`,
        cat: `Auditoria PDF · ${doc.docLabel}`,
        label: `${f.tag}: ${f.detail}`,
        priority: 'high',
      });
    });
  });

  if (p.qa?.hasGas === false) {
    items.push({
      id: 'gas_eletrica',
      cat: 'Infraestrutura',
      label: 'Conferir carga elétrica do quadro (220V / indução / chuveiro) já que não há gás encanado',
      priority: 'high',
    });
  }

  if (p.est !== 'pronto') {
    items.push({
      id: 'memorial',
      cat: 'Obra & Entrega',
      label: 'Exigir memorial descritivo, conferir se entrega no contrapiso e checar registro de incorporação (RI)',
      priority: 'high',
    });
  } else {
    items.push({
      id: 'hidraulica',
      cat: 'Vistoria Física',
      label: 'Testar pressão de água, ralos, sinais de infiltração em teto/rodapés e estado do quadro elétrico',
      priority: 'high',
    });
  }

  if (b.flood === 1) {
    items.push({
      id: 'drenagem',
      cat: 'Risco Hídrico',
      label: 'Checar histórico de alagamento na rua, cota de subsolo/garagem e bombas de drenagem do prédio',
      priority: 'high',
    });
  }

  items.push(
    {
      id: 'atas',
      cat: 'Condomínio',
      label: `Solicitar últimas 3 atas de assembleia, fundo de reserva, inadimplência e previsão de rateios extras (atual: ${formatBRL(evaluation.rental.condMes)}/mês)`,
      priority: 'high',
    },
    {
      id: 'capex',
      cat: 'Reforma',
      label: `Validar em visita o orçamento de ${formatBRL(evaluation.reforma.reformaTotal)} previsto para adequações iniciais`,
      priority: 'medium',
    },
    {
      id: 'insolacao',
      cat: 'Conforto',
      label: 'Medir face solar (sol da manhã vs tarde), ventilação cruzada e ruído urbano em horário de pico',
      priority: 'medium',
    },
    {
      id: 'garagem',
      cat: 'Garagem & Escritura',
      label: p.vagas === 0
        ? 'Confirmar custo mensal de estacionamento próximo e impacto na revenda sem vaga'
        : `Verificar se a(s) ${p.vagas} vaga(s) são livres/presas, cobertas e constam vinculadas na matrícula`,
      priority: 'medium',
    },
    {
      id: 'matricula',
      cat: 'Jurídico',
      label: 'Conferir matrícula atualizada (ônus/hipotecas), CND de condomínio, CND de IPTU e certidões dos vendedores',
      priority: 'high',
    }
  );

  return items;
}

export function formatBRL(value) {
  const n = Math.round(Number(value) || 0);
  const sign = n < 0 ? '-' : '';
  return `${sign}R$ ${Math.abs(n).toLocaleString('pt-BR')}`;
}
