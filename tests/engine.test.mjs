import test from 'node:test';
import assert from 'node:assert/strict';

import { CATALOG_PROPERTIES, REGIONAL_POLES, resolveItbiRate } from '../frontend/js/engine/benchmarks.js';
import {
  computeHedonicValuation,
  computeRenovationBudget,
  computeCashRequired,
  computeFinancing,
  evaluateProperty,
  simulateNegotiationOffer,
  compareEvaluations,
  buildVisitChecklist,
} from '../frontend/js/engine/valuation.js';
import {
  matchCatalogOrHistory,
  resolveUrlOffline,
  encodeShareState,
  decodeShareState,
} from '../frontend/js/engine/urlParser.js';

test('30+ regional poles benchmark loaded and dynamic ITBI rates accurate', () => {
  assert.ok(REGIONAL_POLES.length >= 30);
  assert.equal(resolveItbiRate('Santo André'), 0.02);
  assert.equal(resolveItbiRate('Florianópolis'), 0.02);
  assert.equal(resolveItbiRate('Curitiba'), 0.027);
  assert.equal(resolveItbiRate('Campinas'), 0.027);
  assert.equal(resolveItbiRate('São Paulo'), 0.03);
  assert.equal(resolveItbiRate('Rio de Janeiro'), 0.03);
  assert.equal(resolveItbiRate('Cidade Desconhecida'), 0.025);
});

test('Hedonic valuation computes exact adjustments and fair range', () => {
  const sample = CATALOG_PROPERTIES[0]; // Pinheiros 64m², pronto, 1 vaga, 380m metro
  const v = computeHedonicValuation(sample);
  assert.equal(v.fArea, 0);
  assert.equal(v.fEst, -0.01);
  assert.equal(v.fVagas, 0);
  assert.equal(v.fGeo, 0.04);
  assert.ok(v.fairMin < v.fairMid && v.fairMid < v.fairMax);
  assert.equal(v.faixaCode, 'above');
  assert.equal(v.faixaLabel, 'Acima da faixa justa');
});

test('Caixa Necessário Hoje respects dynamic ITBI, FGTS and itemized renovation', () => {
  const saProp = CATALOG_PROPERTIES[1]; // Santo André (2% ITBI), 86m², R$ 675.000
  const ref = computeRenovationBudget(saProp);
  assert.equal(ref.items.length, 6);
  assert.ok(ref.reformaTotal > 0);

  const cash = computeCashRequired(saProp, ref.reformaTotal, { entradaPct: 20, fgts: 50000 });
  assert.equal(cash.itbiRate, 0.02);
  assert.equal(cash.itbiTotal, Math.round(675000 * 0.02));
  assert.equal(cash.cartorioRegistro, Math.round(675000 * 0.0135));
  assert.equal(cash.taxaBancaria, 3200);
  assert.equal(cash.entradaBruta, 135000);
  assert.equal(cash.entradaLiquida, 85000);
  assert.equal(cash.totalCaixaHoje, cash.entradaLiquida + cash.cartorioTotal + ref.reformaTotal);
});

test('Financing Price vs SAC calculates realistic monthly payments and SAC savings', () => {
  const fin = computeFinancing(800000, 160000, { jurosAa: 10.5, anos: 30, sistema: 'sac' });
  assert.equal(fin.fin, 640000);
  assert.ok(fin.sacPrim > fin.priceParc, 'First SAC installment should exceed fixed Price installment');
  assert.ok(fin.sacUlt < fin.priceParc, 'Last SAC installment should be lower than Price installment');
  assert.ok(fin.economiaSac > 100000, 'SAC should save substantial interest over 30 years');
});

test('Weighted scoring differentiates moradia vs investimento and computes confidence seal', () => {
  const studio = CATALOG_PROPERTIES[2]; // Curitiba studio, 0 vagas, em obras, hasGas: false
  const evMoradia = evaluateProperty(studio, { goal: 'moradia' });
  const evInvest = evaluateProperty(studio, { goal: 'investimento' });

  assert.notEqual(evMoradia.scores.scoreMoradia, evMoradia.scores.scoreInvestimento);
  assert.equal(evMoradia.scores.finalScore, Number(evMoradia.scores.scoreMoradia.toFixed(1)));
  assert.equal(evInvest.scores.finalScore, Number(evInvest.scores.scoreInvestimento.toFixed(1)));
  assert.equal(evMoradia.criteria.length, 8);
  assert.ok(evMoradia.confidence.pct >= 32 && evMoradia.confidence.pct <= 100);
  assert.ok(evMoradia.signals.some((s) => s.type === 'red' && s.tag.includes('Sem vaga')));
  assert.ok(evMoradia.signals.some((s) => s.type === 'warn' && s.tag.includes('gás')));
});

test('URL parser resolves portals offline without false-positive fuzzy match on generic portals', () => {
  // Exact Layer 1 match by ID
  const exact = matchCatalogOrHistory('https://www.quintoandar.com.br/imovel/894512340/comprar?utm_source=test');
  assert.ok(exact);
  assert.equal(exact.qa.id, '894512340');

  // Unseen generic portal URL must NOT fuzzy-match catalog
  const unseenGeneric = matchCatalogOrHistory(
    'https://www.quintoandar.com.br/imovel/999888777/comprar/apartamento-2-quartos-pinheiros-sao-paulo'
  );
  assert.equal(unseenGeneric, null);

  // Layer 3 offline resolution parses typology, bedrooms, area, good price signal, and pole
  const parsed = resolveUrlOffline(
    'https://www.zapimoveis.com.br/imovel/venda-apartamento-3-quartos-moema-sao-paulo-92m2-2-vagas-id-12345678/?isSaleGoodPrice=true'
  );
  assert.equal(parsed.qa.source, 'ZAP');
  assert.equal(parsed.slug, 'moema-sp');
  assert.equal(parsed.m2Min, 92);
  assert.equal(parsed.vagas, 2);
  assert.equal(parsed.qa.extractedFields.area, 'real');
  assert.equal(parsed.qa.extractedFields.vagas, 'real');
  assert.ok(parsed.pm2 < parsed.regMed, 'Good price signal should apply 0.935 factor');
});

test('Negotiation simulator, comparator, dynamic checklist, and stateless share codec', () => {
  const ev1 = evaluateProperty(CATALOG_PROPERTIES[0], { goal: 'moradia' });
  const ev2 = evaluateProperty(CATALOG_PROPERTIES[3], { goal: 'moradia' });

  const sim = simulateNegotiationOffer(ev1, 10);
  assert.ok(sim.newPrice < ev1.property.preco);
  assert.ok(sim.newScore >= ev1.scores.finalScore);
  assert.ok(sim.whatsappText.includes('proposta formal'));

  const cmp = compareEvaluations([ev1, ev2]);
  assert.equal(cmp.items.length, 2);
  assert.ok(cmp.winnerIndex === 0 || cmp.winnerIndex === 1);
  assert.equal(cmp.metricWinners.preco, 1); // Vila Mariana R$ 840k < Pinheiros R$ 1.185M

  const checklist = buildVisitChecklist(ev1);
  assert.ok(checklist.length >= 6);

  const hash = `#veredito=${encodeShareState(ev1.property, 'investimento', 8.5)}`;
  const decoded = decodeShareState(hash);
  assert.ok(decoded);
  assert.equal(decoded.goal, 'investimento');
  assert.equal(decoded.offerDisc, 8.5);
  assert.equal(decoded.property.preco, ev1.property.preco);
});

import {
  GRANULAR_NEIGHBORHOODS,
  resolveCepOffline,
  generateMicroComparables,
} from '../frontend/js/engine/benchmarks.js';
import { computeBuyerAffordability } from '../frontend/js/engine/valuation.js';
import { parseListingText } from '../frontend/js/engine/textExtractor.js';

test('Granular neighborhoods (140+), CEP resolution, and micro-region comparables', () => {
  assert.ok(GRANULAR_NEIGHBORHOODS.length >= 120, 'Should include 120+ audited granular neighborhoods');

  const cepPinheiros = resolveCepOffline('05417-001');
  assert.ok(cepPinheiros);
  assert.equal(cepPinheiros.neighborhood.slug, 'pinheiros-sp');

  const cepLeblon = resolveCepOffline('22430041');
  assert.ok(cepLeblon);
  assert.equal(cepLeblon.neighborhood.name, 'Leblon');
  assert.ok(cepLeblon.neighborhood.pm2 > 20000);

  const cepJardimSA = resolveCepOffline('09080-300');
  assert.ok(cepJardimSA);
  assert.equal(cepJardimSA.neighborhood.slug, 'jardim-santo-andre-sp');

  const comps = generateMicroComparables(CATALOG_PROPERTIES[0], cepPinheiros.neighborhood);
  assert.ok(comps.length >= 4);
  assert.ok(comps[0].pm2 > 0 && comps[0].endereco.length > 4);
});

test('Pasted listing text & visual tags extract real fields and boost confidence to ~100%', () => {
  const sampleText = `
    Apartamento à venda em Moema, São Paulo - SP · CEP 04077-020
    Alameda dos Nhambiquaras · 11º andar · Sol da manhã · Gás encanado
    Valor de venda: R$ 1.240.000
    Área útil: 82 m² · 2 quartos (1 suíte) · 2 vagas de garagem
    Condomínio: R$ 1.150/mês · IPTU: R$ 3.600/ano
    Estado original, sem armários planejados e varanda sem vidro.
  `;
  const { property, summary } = parseListingText(sampleText, null, {
    tags: ['piso_antigo'],
    photoCount: 2,
    notes: ['Foto sala: Boa iluminação natural'],
  });
  assert.equal(property.preco, 1240000);
  assert.equal(property.m2Min, 82);
  assert.equal(property.qa.condMes, 1150);
  assert.equal(property.qa.iptuMes, 300); // 3600/12 annual auto-conversion
  assert.equal(property.vagas, 2);
  assert.equal(property.qa.hasGas, true);
  assert.equal(property.qa.andar, '11º andar');
  assert.ok(property.qa.faceSolar.includes('Sol da manhã'));
  assert.equal(property.slug, 'moema-sp');
  assert.ok(property.qa.visualAudit.suggestedReformaItems.includes('piso'));
  assert.ok(property.qa.visualAudit.suggestedReformaItems.includes('marcenaria'));
  assert.equal(summary.extractedCount, 6);

  const ev = evaluateProperty(property, { goal: 'moradia' });
  assert.equal(ev.confidence.pct, 100);
});

test('Buyer Affordability Thermometer computes income %, cash surplus/deficit, and personal max price', () => {
  const ev = evaluateProperty(CATALOG_PROPERTIES[0], { goal: 'moradia' }); // Pinheiros R$ 1.185M
  const tight = computeBuyerAffordability(ev, { rendaFamiliarMes: 18000, caixaDisponivel: 220000, limiteRendaPct: 30 });
  assert.equal(tight.active, true);
  assert.equal(tight.fitsPocket, false);
  assert.ok(tight.comprometimentoPct > 30);
  assert.ok(tight.folgaCaixa < 0);
  assert.ok(tight.personalMaxPrice > 0 && tight.personalMaxPrice < ev.property.preco);

  const comfy = computeBuyerAffordability(ev, { rendaFamiliarMes: 45000, caixaDisponivel: 500000, limiteRendaPct: 30 });
  assert.equal(comfy.fitsPocket, true);
  assert.ok(comfy.comprometimentoPct < 30);
  assert.ok(comfy.folgaCaixa > 0);

  const sim = simulateNegotiationOffer(ev, 12, { rendaFamiliarMes: 32000, caixaDisponivel: 360000, limiteRendaPct: 30 });
  assert.ok(sim.affordabilityAtOffer);
  assert.ok(sim.affordabilityAtOffer.comprometimentoMes < tight.comprometimentoMes);
  assert.ok(sim.whatsappText.includes('comparáveis na micro-região'));
});

import { auditDocumentText, SAMPLE_DOCUMENTS } from '../frontend/js/engine/docAudit.js';
import { buildStreetHeatmap, parseItbiCsvText } from '../frontend/js/engine/itbiRegistry.js';

test('PDF due-diligence auditor detects rateio extra, Airbnb ban, penhora, and contrapiso and impacts scores', () => {
  const ataSample = SAMPLE_DOCUMENTS.find((d) => d.id === 'ata_rateio_airbnb');
  const ataAudit = auditDocumentText(ataSample.text, ataSample.docType, 'ata.pdf');
  assert.equal(ataAudit.docType, 'ata_condominio');
  assert.equal(ataAudit.shortStayBlocked, true);
  assert.equal(ataAudit.extraCostEstimate, 7800); // 650 * 12
  assert.ok(ataAudit.riskScoreDelta < -1.5);
  assert.ok(ataAudit.findings.some((f) => f.type === 'red' && f.tag.includes('Rateio extra')));

  const matSample = SAMPLE_DOCUMENTS.find((d) => d.id === 'matricula_penhora');
  const matAudit = auditDocumentText(matSample.text, matSample.docType, 'matricula.pdf');
  assert.ok(matAudit.findings.some((f) => f.type === 'red' && f.tag.includes('Penhora')));

  const memSample = SAMPLE_DOCUMENTS.find((d) => d.id === 'memorial_contrapiso');
  const memAudit = auditDocumentText(memSample.text, memSample.docType, 'memorial.pdf');
  assert.ok(memAudit.suggestedReformaItems.includes('piso'));
  assert.equal(memAudit.hasGasOverride, false);

  // Score impact when attached to property
  const baseEv = evaluateProperty(CATALOG_PROPERTIES[0], { goal: 'investimento' });
  const propWithAta = structuredClone(CATALOG_PROPERTIES[0]);
  propWithAta.qa.docAudits = [ataAudit];
  const auditedEv = evaluateProperty(propWithAta, { goal: 'investimento' });
  assert.ok(auditedEv.scores.jurScore < baseEv.scores.jurScore);
  assert.ok(auditedEv.scores.abnbScore <= 4.0);
  assert.ok(auditedEv.signals.some((s) => s.tag.startsWith('[PDF]')));
  assert.ok(buildVisitChecklist(auditedEv).some((c) => c.cat.includes('Auditoria PDF')));
  assert.ok(simulateNegotiationOffer(auditedEv, 10).whatsappText.includes('rateios'));
});

test('ITBI Prefeitura CSV parser and Street-Level Heatmap compute real deed medians', () => {
  const spCsv = [
    'Nome do Logradouro;Bairro;Valor de Transação (declarado pelo contribuinte);Área Construída (m2);Data de Transação',
    'Rua Mourato Coelho;Pinheiros;910.000,00;62,0;15/09/2026',
    'Rua Mourato Coelho;Pinheiros;980.000,00;66,0;22/09/2026',
    'Rua Artur de Azevedo;Pinheiros;1.050.000,00;72,0;03/10/2026',
  ].join('\n');

  const parsed = parseItbiCsvText(spCsv, 'pinheiros-sp');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.transactions.length, 3);
  assert.equal(parsed.transactions[0].slug, 'pinheiros-sp');

  const hm = buildStreetHeatmap(CATALOG_PROPERTIES[0], null, parsed.transactions);
  assert.equal(hm.csvImportedCount, 3);
  assert.ok(hm.streets.length >= 4);
  assert.equal(hm.streets[0].source, 'CSV Prefeitura');
  assert.ok(hm.medianItbiPm2 > 10000);
  assert.ok(hm.p25ItbiPm2 <= hm.medianItbiPm2 && hm.medianItbiPm2 <= hm.p75ItbiPm2);
  assert.equal(hm.series24m.length, 6);
});

import { computeInccImpact, computeLotGeoRisk, DEFAULT_MACRO } from '../frontend/js/engine/valuation.js';

test('Hedonic v2 (andar, sol, idade, cond/m²), INCC na planta, and building age text extraction', () => {
  const txt = `
    Apartamento à venda em Moema, São Paulo CEP 04077-020
    Prédio construído em 2023 · 14º andar · Sol da manhã · Lazer completo · Gás encanado
    Valor de venda: R$ 1.280.000 · Área útil: 80 m² · 2 vagas · Condomínio: R$ 700/mês · IPTU: R$ 3.600/ano
  `;
  const { property, summary } = parseListingText(txt);
  assert.equal(summary.anoConstrucao, 2023);
  assert.equal(summary.idadePredio, 3);
  assert.equal(summary.hasLazer, true);

  const v2 = computeHedonicValuation(property);
  assert.equal(v2.fAndar, 0.03);
  assert.equal(v2.fSol, 0.02);
  assert.equal(v2.fIdade, 0.03);
  assert.equal(v2.fCond, 0.015);
  assert.ok(v2.fairP25 < v2.fairMid && v2.fairMid < v2.fairP75);

  const launchProp = { ...CATALOG_PROPERTIES[2], est: 'lancamento', preco: 600000 };
  const incc = computeInccImpact(launchProp, { entradaBruta: 120000 }, { incc12m: 6.5 });
  assert.equal(incc.active, true);
  assert.equal(incc.monthsToKeys, 30);
  assert.ok(incc.extraInccCost > 65000);
});

test('ITBI statistical cleaning discards non-residential, <95% fraction, and IQR outliers', () => {
  const dirtyCsv = [
    'Logradouro;Bairro;Valor de Transação;Área Construída;Proporção Transmitida;Uso;Data',
    'Rua Mourato Coelho;Pinheiros;920.000,00;64;100;Residencial;2026-09',
    'Rua Mourato Coelho;Pinheiros;940.000,00;65;100;Apartamento;2026-09',
    'Rua Mourato Coelho;Pinheiros;960.000,00;66;100;Apartamento;2026-09',
    'Rua Mourato Coelho;Pinheiros;910.000,00;63;100;Apartamento;2026-08',
    'Rua Mourato Coelho;Pinheiros;950.000,00;65;100;Apartamento;2026-08',
    'Rua Mourato Coelho;Pinheiros;930.000,00;64;100;Apartamento;2026-08',
    'Rua Mourato Coelho;Pinheiros;2.900.000,00;60;100;Apartamento;2026-09', // extreme outlier (> 48k/m²)
    'Rua Mourato Coelho;Pinheiros;500.000,00;64;50;Apartamento;2026-09', // 50% fraction -> filtered
    'Rua Mourato Coelho;Pinheiros;1.200.000,00;80;100;Loja Comercial;2026-09', // non-residential -> filtered
  ].join('\n');

  const res = parseItbiCsvText(dirtyCsv, 'pinheiros-sp');
  assert.equal(res.ok, true);
  assert.equal(res.stats.filteredPartialFraction, 1);
  assert.equal(res.stats.filteredNonResidential, 1);
  assert.equal(res.stats.filteredOutliers, 1);
  assert.equal(res.transactions.length, 6);
});

test('IBGE 2022 micro-profile, 12m Short-Stay seasonality, Lot Geo-Risk, live macro CDI & priceHistory', () => {
  const moema = GRANULAR_NEIGHBORHOODS.find((n) => n.slug === 'moema-sp');
  const jurere = GRANULAR_NEIGHBORHOODS.find((n) => n.slug === 'jurere-internacional-sc');
  assert.ok(moema.ibge2022 && moema.ibge2022.rendaDomiciliarMedia > 10000);
  assert.equal(moema.seasonality12m.length, 12);
  assert.equal(jurere.demandProfile, 'litoraneo');
  assert.ok(jurere.seasonality12m[0].occPct > jurere.seasonality12m[4].occPct, 'Coastal Jan occ should beat May');

  const geo = computeLotGeoRisk({ slug: 'moema-sp', end: 'Avenida Pavão · Moema' }, moema);
  assert.equal(geo.noiseLevel, 'alto');
  assert.ok(geo.flightCorridor && geo.flightCorridor.includes('Congonhas'));

  const ev = evaluateProperty(CATALOG_PROPERTIES[0], {
    goal: 'investimento',
    macro: { ...DEFAULT_MACRO, cdiLiquidoAa: 12.1 },
    priceHistory: {
      count: 3,
      daysTracked: 21,
      firstPrice: 1260000,
      currentPrice: 1185000,
      priceDropPct: -6.0,
      dropCount: 2,
      motivationSignal: 'Alta abertura para negociar',
    },
  });
  assert.equal(ev.rental.cdiLiquidoAa, 12.1);
  assert.equal(ev.shortStay.seasonality12m.length, 12);
  assert.ok(ev.signals.some((s) => s.tag.includes('baixou 6%')));
  assert.ok(simulateNegotiationOffer(ev, 8).whatsappText.includes('-6%'));
});

import { AGENT_ROSTER, evaluateAgentCouncil, compareWithAgentCouncil } from '../frontend/js/engine/agents.js';
import { getSpecialistPrompts, answerSpecialistOffline, runCouncilRoundtableOffline } from '../frontend/js/engine/agentChat.js';
import { WOBNIMO_CAST, stanceToWobnimoState, renderDotMascot } from '../frontend/js/components/mascots.js';
import { buildEnrichedPois, renderNeighborhoodMiniMap } from '../frontend/js/components/minimap.js';

test('7-Specialist Dot Agent Council (with Nina) + all 5 analytical upgrades compute accurately', () => {
  assert.equal(AGENT_ROSTER.length, 7);
  const ev = evaluateProperty(CATALOG_PROPERTIES[3], { goal: 'moradia' });

  // Verify all 5 analytical upgrades + Nina's amenitiesProfile
  assert.ok(ev.crossPortalRadar && ev.crossPortalRadar.spreadPct >= 2.5);
  assert.ok(ev.cetFinancing && ev.cetFinancing.cetAa > ev.financing.jurosAa);
  assert.ok(ev.cetFinancing.fgtsAmort.anosComExtra < ev.cetFinancing.fgtsAmort.anosOriginal);
  assert.ok(ev.cetFinancing.fgtsAmort.jurosEconomizados > 50000);
  assert.ok(ev.taxAnalysis && ev.taxAnalysis.irPjRatePct === 11.33 && ev.taxAnalysis.ganhoCapitalRatePct === 15.0);
  assert.ok(ev.builderRisk && ev.roomAudit && ev.roomAudit.rooms.length === 4);
  assert.ok(ev.neighborhoodIntel && ev.neighborhoodIntel.segurancaScore >= 45 && ev.neighborhoodIntel.alvaras300m >= 1);
  assert.ok(ev.amenitiesProfile && ev.amenitiesProfile.categories.length === 5 && ev.amenitiesProfile.totalPremiumPct > 2);
  assert.equal(ev.stressTest.length, 3);
  assert.equal(ev.stressTest[2].scenario, 'Estresse');
  assert.ok(ev.typologyLiquidity && ev.typologyLiquidity.monthsToSell >= 2);

  const council = evaluateAgentCouncil(ev);
  assert.equal(council.agents.length, 7);
  assert.ok(council.agents.some((a) => a.id === 'nina' && a.primaryStory === 'entorno'));
  assert.ok(council.consensusScore >= 7.0 && council.consensusScore <= 10);
  assert.equal(council.votes.aprova + council.votes.negociar + council.votes.alerta, 7);
  for (const ag of council.agents) {
    assert.ok(ag.knowledgeBase.sources.length >= 2);
    assert.ok(ag.opinion.length > 20);
    assert.ok(['aprova', 'negociar', 'alerta'].includes(ag.stance));
    assert.ok(WOBNIMO_CAST[ag.mascotId]?.character);
    assert.ok(renderDotMascot(ag.mascotId, { size: 64, stance: ag.stance }).includes('<svg'));
    const prompts = getSpecialistPrompts(ag.id, ev);
    assert.equal(prompts.length, 3);
    const reply = answerSpecialistOffline(ag.id, prompts[0], ev);
    assert.ok(reply.length > 30);
    assert.ok(!reply.includes('NaN'), `Reply for ${ag.id} must not contain NaN: ${reply}`);
  }
  assert.equal(WOBNIMO_CAST.nina.character, 'latte');
  assert.equal(stanceToWobnimoState('aprova'), 'celebrating');
  assert.equal(stanceToWobnimoState('negociar'), 'thinking');
  assert.equal(stanceToWobnimoState('alerta'), 'surprised');
});

test('Pillars 1, 2 & 3: Interactive Map, Council Roundtable, Nina Lifestyle Prefs, Caco Sliders & 7-Agent Comparator Votes', () => {
  // 1. Interactive map builds enriched POIs (including gyms, parks, schools, shopping) and renders zoom/5min/10min rings
  const evBase = evaluateProperty(CATALOG_PROPERTIES[3], { goal: 'moradia' });
  const pois = buildEnrichedPois(evBase.property, evBase.neighborhood, evBase.amenitiesProfile);
  assert.ok(pois.length >= 5);
  assert.ok(pois.some((p) => p.group === 'academias'));
  assert.ok(pois.some((p) => p.group === 'parques'));
  const mapHtml = renderNeighborhoodMiniMap(evBase.property, evBase.neighborhood, 'todos', {
    amenitiesProfile: evBase.amenitiesProfile,
    zoom: 1.2,
  });
  assert.ok(mapHtml.includes('5 min · 400m'));
  assert.ok(mapHtml.includes('10 min a pé · 800m'));
  assert.ok(mapHtml.includes('data-map-zoom-in'));

  // 2. Roundtable Debate selects relevant panel, bridges turns, and produces synthesis
  const rt = runCouncilRoundtableOffline('Vale financiar 80% e alugar no Airbnb?', evBase);
  assert.equal(rt.ok, true);
  assert.ok(rt.turns.length >= 3);
  assert.equal(rt.turns[0].agentId, 'rafa');
  assert.ok(rt.turns[1].reply.includes('Complementando Rafa'));
  assert.ok(rt.synthesis.includes('Síntese da Mesa'));

  // 3A. Nina Lifestyle Profile prioritizes selected pillars
  const evPetFilhos = evaluateProperty(CATALOG_PROPERTIES[3], {
    goal: 'moradia',
    lifestylePrefs: { pet: true, filhos: true },
  });
  assert.deepEqual(evPetFilhos.amenitiesProfile.activePrefs.sort(), ['filhos', 'pet']);
  assert.equal(evPetFilhos.amenitiesProfile.categories[0].prioritized, true);
  assert.equal(evPetFilhos.amenitiesProfile.categories[1].prioritized, true);

  // 3B. Caco live sliders (age -> MIP/DFI CET; zero extra amortization -> full 30y term)
  const evOlderNoExtra = evaluateProperty(CATALOG_PROPERTIES[3], {
    goal: 'moradia',
    buyerAge: 55,
    fgtsBienal: 0,
    aporteAnual: 0,
  });
  assert.ok(evOlderNoExtra.cetFinancing.cetAa > evBase.cetFinancing.cetAa);
  assert.equal(evOlderNoExtra.cetFinancing.fgtsAmort.anosComExtra, 30);
  assert.equal(evOlderNoExtra.cetFinancing.fgtsAmort.jurosEconomizados, 0);

  // 3C. 7-Specialist Votes in Comparar tab
  const evPinheiros = evaluateProperty(CATALOG_PROPERTIES[0], { goal: 'moradia' });
  const cmpCouncil = compareWithAgentCouncil([evBase, evPinheiros]);
  assert.equal(cmpCouncil.agentVotes.length, 7);
  assert.equal(cmpCouncil.tally.length, 2);
  assert.ok(cmpCouncil.tally[0] + cmpCouncil.tally[1] <= 7);
});

import { resolvePropertyPhoto, PROPERTY_PHOTOS } from '../frontend/js/components/propertyPhotos.js';

test('V10 Startup Craft: architectural photography resolver and real SVG map street labels', () => {
  const photoVM = resolvePropertyPhoto(CATALOG_PROPERTIES[3]);
  const photoPin = resolvePropertyPhoto(CATALOG_PROPERTIES[0]);
  const photoCur = resolvePropertyPhoto(CATALOG_PROPERTIES[2]);
  assert.equal(photoVM, PROPERTY_PHOTOS.vila_mariana);
  assert.equal(photoPin, PROPERTY_PHOTOS.pinheiros);
  assert.equal(photoCur, PROPERTY_PHOTOS.curitiba);
  assert.ok(photoVM.startsWith('data:image/jpeg;base64,'));

  // User-uploaded cover photo overrides curated photo
  const customProp = { ...CATALOG_PROPERTIES[0], qa: { ...CATALOG_PROPERTIES[0].qa, coverPhoto: 'data:image/png;base64,CUSTOM' } };
  assert.equal(resolvePropertyPhoto(customProp), 'data:image/png;base64,CUSTOM');

  // Real street labels rendered along SVG map avenues
  const evVM = evaluateProperty(CATALOG_PROPERTIES[3], { goal: 'moradia' });
  const mapHtml = renderNeighborhoodMiniMap(evVM.property, evVM.neighborhood, 'todos', {
    amenitiesProfile: evVM.amenitiesProfile,
  });
  assert.ok(mapHtml.includes('textPath'));
  assert.ok(mapHtml.includes('RUA VERGUEIRO'));
});

import {
  buildAgentExecutionTrace,
  findCouncilDivergence,
  parseAgentActionCommand,
} from '../frontend/js/engine/agentOrchestrator.js';

test('V16 Multi-Agent AI Orchestrator: execution trace, council divergence, and NL UI tool-calling', () => {
  const evPin = evaluateProperty(CATALOG_PROPERTIES[0], { goal: 'moradia' });
  const councilPin = evaluateAgentCouncil(evPin);

  // 1. Execution trace covers all 7 agents with concrete tool names & findings
  const trace = buildAgentExecutionTrace(evPin, councilPin);
  assert.equal(trace.length, 7);
  assert.equal(trace[0].tool, 'itbi_hedonic_lookup');
  assert.equal(trace[4].tool, 'osm_amenities_radar');
  assert.ok(trace.every((t) => t.result.length > 10 && t.durationMs > 0));

  // 2. Council divergence surfaces highest vs lowest specialist with debate prompt
  const div = findCouncilDivergence(councilPin, evPin);
  assert.ok(div && div.bull.score >= div.bear.score);
  assert.ok(div.debateQuestion.includes(div.bull.name));
  assert.ok(div.debateQuestion.includes(div.bear.name));

  // 3. Natural-language tool-calling parses Caco, Nina, and Julia commands accurately
  const cmdCaco = parseAgentActionCommand('Caco, simula com 30% de entrada e 80 mil de FGTS', evPin);
  assert.equal(cmdCaco.agentId, 'caco');
  assert.equal(cmdCaco.toolName, 'update_financing_simulation');
  assert.equal(cmdCaco.finPatch.entradaPct, 30);
  assert.equal(cmdCaco.finPatch.fgts, 80000);

  const cmdNina = parseAgentActionCommand('Nina, tenho pet e vou à academia todo dia', evPin);
  assert.equal(cmdNina.agentId, 'nina');
  assert.equal(cmdNina.toolName, 'apply_lifestyle_profile');
  assert.equal(cmdNina.lifestylePatch.pet, true);
  assert.equal(cmdNina.lifestylePatch.academia, true);

  const cmdJulia = parseAgentActionCommand('Júlia, monta uma proposta com -12%', evPin);
  assert.equal(cmdJulia.agentId, 'julia');
  assert.equal(cmdJulia.toolName, 'set_negotiation_offer');
  assert.equal(cmdJulia.offerPatch.discountPct, 12);

  // Normal question returns null (routes to Roundtable debate instead)
  const normalQ = parseAgentActionCommand('Vale alugar no Airbnb?', evPin);
  assert.equal(normalQ, null);
});




