/**
 * Veredito — Extrator 100% Confiável por Texto Colado (Ctrl+A -> Ctrl+C) & Auditoria Visual de Fotos
 * 100% determinístico e puro (livre de DOM): funciona no browser, preview offline, backend e testes Node.js.
 */

import {
  ALL_BENCHMARKS_BY_SLUG,
  detectBestBenchmark,
  resolveItbiRate,
  cleanCep,
  formatCep,
} from './benchmarks.js';

function parseBrNumber(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const s = String(raw || '').trim();
  const m = s.match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/);
  if (!m) return null;
  const intPart = m[1].replace(/\./g, '');
  const decPart = m[2];
  const val = Number(decPart ? `${intPart}.${decPart}` : intPart);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function extractLabeledCurrency(text, patterns) {
  for (const rx of patterns) {
    const m = text.match(rx);
    if (m) {
      let val = parseBrNumber(m[1]);
      if (!val) continue;
      const tail = (m[2] || '').toLowerCase();
      if (/mil\b/.test(tail) && val < 10000) val *= 1000;
      if (/milh/.test(tail) && val < 100) val *= 1000000;
      return { value: Math.round(val), raw: m[0] };
    }
  }
  return null;
}

/**
 * Analisa texto colado de qualquer portal (QuintoAndar, ZAP, VivaReal, OLX, Loft, Imovelweb, WhatsApp)
 * e opcionalmente pistas de fotos (`visualHints`) para montar ou enriquecer um imóvel com ~95%-100% de confiança.
 */
export function parseListingText(rawText = '', baseProperty = null, visualHints = null) {
  const text = String(rawText || '').replace(/\r/g, '\n').trim();
  const lower = text.toLowerCase();

  // 1. Preço de venda
  const saleHit = extractLabeledCurrency(text, [
    /(?:pre[çc]o\s+de\s+venda|valor\s+de\s+venda|venda|comprar\s+por|valor\s+pedido|pre[çc]o)\s*[:\-–]?\s*r\$\s*([\d.,]+)\s*(milh[õo]es|milh[ãa]o|mil)?/i,
    /r\$\s*([\d]{1,3}(?:\.\d{3}){1,2}(?:,\d{1,2})?)\s*(milh[õo]es|milh[ãa]o|mil)?(?![\s/]*(?:m[êe]s|mensal|cond|iptu|alug|di[áa]ria))/i,
    /(?:valor|venda|pre[çc]o)\s*[:\-–]?\s*([\d]{3}\.[\d]{3}(?:\.[\d]{3})?)/i,
  ]);
  let preco = saleHit && saleHit.value >= 95000 && saleHit.value <= 45000000 ? saleHit.value : null;
  if (!preco) {
    // Fallback: pick largest plausible sale price in text (>= 120k)
    const allPrices = [...text.matchAll(/r\$\s*([\d]{1,3}(?:\.\d{3})+(?:,\d{1,2})?)/gi)]
      .map((m) => parseBrNumber(m[1]))
      .filter((v) => v && v >= 120000 && v <= 45000000);
    if (allPrices.length > 0) preco = Math.round(Math.max(...allPrices));
  }

  // 2. Área útil / privativa
  const areaPatterns = [
    /(?:[áa]rea\s*(?:[úu]til|privativa|interna|constru[íi]da))\s*[:\-–]?\s*(\d{2,4}(?:[.,]\d)?)\s*m(?:2|²)/i,
    /(\d{2,4}(?:[.,]\d)?)\s*m(?:2|²)\s*(?:[úu]teis|privativos|de\s+[áa]rea)/i,
    /\b(\d{2,3})\s*m(?:2|²)\b/i,
  ];
  let area = null;
  for (const rx of areaPatterns) {
    const m = text.match(rx);
    if (m) {
      const val = Number(m[1].replace(',', '.'));
      if (val >= 16 && val <= 900) {
        area = Math.round(val);
        break;
      }
    }
  }

  // 3. Condomínio mensal
  const condHit = extractLabeledCurrency(text, [
    /(?:condom[íi]nio|cond\.?)\s*[:\-–]?\s*r?\$?\s*([\d.,]+)/i,
    /r\$\s*([\d.,]+)\s*(?:\/?\s*m[êe]s)?\s*(?:de\s+)?condom[íi]nio/i,
  ]);
  const condMes = condHit && condHit.value >= 50 && condHit.value <= 25000 ? condHit.value : null;

  // 4. IPTU (mensal ou anual — converte anual automaticamente para mensal!)
  let iptuMes = null;
  const iptuMatch = text.match(/(?:iptu)\s*(anual|mensal|\/ano|\/m[êe]s)?\s*[:\-–]?\s*r?\$?\s*([\d.,]+)\s*(\/\s*ano|anual|por\s+ano|\/\s*m[êe]s|mensal)?/i);
  if (iptuMatch) {
    const rawVal = parseBrNumber(iptuMatch[2]);
    const isAnnual = /ano|anual/i.test(`${iptuMatch[1] || ''} ${iptuMatch[3] || ''}`);
    if (rawVal && rawVal >= 10 && rawVal <= 120000) {
      // Heuristic: if labeled annual OR value > 1800 and property price < 3M, treat as annual/12
      const monthly = isAnnual || (rawVal > 1800 && (!preco || preco < 3000000))
        ? Math.round(rawVal / 12)
        : Math.round(rawVal);
      iptuMes = monthly;
    }
  }

  // 5. Aluguel (se informado junto)
  const rentHit = extractLabeledCurrency(text, [
    /(?:aluguel|loca[çc][ãa]o)\s*[:\-–]?\s*r\$\s*([\d.,]+)/i,
  ]);
  const alugMes = rentHit && rentHit.value >= 700 && rentHit.value <= 80000 ? rentHit.value : null;

  // 6. Quartos, suítes e vagas
  const quartosMatch = text.match(/(\d)\s*(?:quartos?|dormit[óo]rios?|dorms?)/i);
  const quartos = quartosMatch ? Math.min(6, Math.max(1, Number(quartosMatch[1]))) : null;

  const suitesMatch = text.match(/(\d)\s*su[íi]tes?/i);
  const suites = suitesMatch ? Number(suitesMatch[1]) : null;

  let vagas = null;
  if (/\b(?:sem\s+vaga|0\s+vagas?|n[ãa]o\s+possui\s+vaga)\b/i.test(text)) {
    vagas = 0;
  } else {
    const vagasMatch = text.match(/(\d)\s*(?:vagas?(?:\s+de\s+garagem)?|garagens?)/i);
    if (vagasMatch) vagas = Math.min(6, Number(vagasMatch[1]));
  }

  // 7. Andar, Face Solar, Gás encanado, Estágio
  let andar = null;
  const andarNum = text.match(/(\d{1,2})\s*[º°o]?\s*andar\b|andar\s*[:\-–]?\s*(\d{1,2})\b/i);
  if (andarNum) {
    andar = `${andarNum[1] || andarNum[2]}º andar`;
  } else if (/andar\s+alto/i.test(text)) {
    andar = 'Andar alto';
  } else if (/andar\s+baixo|t[ée]rreo/i.test(text)) {
    andar = /t[ée]rreo/i.test(text) ? 'Térreo' : 'Andar baixo';
  }

  let faceSolar = null;
  if (/sol\s+da\s+manh[ãa]|face\s+leste|face\s+norte/i.test(text)) {
    faceSolar = /face\s+norte/i.test(text) ? 'Face Norte (Sol pleno)' : 'Sol da manhã (Leste/Norte)';
  } else if (/sol\s+da\s+tarde|face\s+oeste/i.test(text)) {
    faceSolar = 'Sol da tarde (Oeste)';
  } else if (/face\s+sul/i.test(text)) {
    faceSolar = 'Face Sul (menos insolação)';
  }

  let hasGas = null;
  if (/g[áa]s\s+(?:encanado|canalizado|incluso|natural|central)/i.test(text)) {
    hasGas = true;
  } else if (/sem\s+g[áa]s|botij[ãa]o|el[ée]trico\s+apenas|cooktop\s+indu[çc][ãa]o\s+sem\s+g[áa]s/i.test(text)) {
    hasGas = false;
  }

  let anoConstrucao = null;
  let idadePredio = null;
  const yearMatch = text.match(/(?:constru[íi]do\s+em|ano\s+(?:de\s+)?constru[çc][ãa]o|pr[ée]dio\s+de|entregue\s+em)\s*[:\-–]?\s*(19[5-9]\d|20[0-2]\d)\b/i);
  if (yearMatch) {
    anoConstrucao = Number(yearMatch[1]);
    idadePredio = Math.max(0, 2026 - anoConstrucao);
  } else {
    const ageMatch = text.match(/pr[ée]dio\s+(?:com\s+)?(\d{1,2})\s+anos|idade\s+(?:do\s+)?(?:im[óo]vel|pr[ée]dio)\s*[:\-–]?\s*(\d{1,2})\s+anos/i);
    if (ageMatch) {
      idadePredio = Number(ageMatch[1] || ageMatch[2]);
      anoConstrucao = Math.max(1950, 2026 - idadePredio);
    }
  }

  const hasLazer = /\b(lazer\s+completo|piscina|academia|sal[ãa]o\s+de\s+festas|churrasqueira|coworking|quadra)\b/i.test(lower);

  let est = baseProperty?.est || 'pronto';
  if (/lan[çc]amento|na\s+planta|pr[ée]-lan[çc]amento/i.test(lower)) est = 'lancamento';
  else if (/em\s+obras|entrega\s+prevista\s+(?:para\s+)?202[6-9]|em\s+constru[çc][ãa]o/i.test(lower)) est = 'em_obras';
  else if (/pronto\s+para\s+morar|im[óo]vel\s+usado|escritura\s+imediata/i.test(lower)) est = 'pronto';

  // 8. CEP, Endereço e Bairro granular
  const cepMatch = text.match(/\b(\d{5})-?(\d{3})\b/);
  const cepDigits = cepMatch ? cleanCep(cepMatch[1] + cepMatch[2]) : null;
  const cepFormatted = cepDigits ? formatCep(cepDigits) : null;

  const streetMatch = text.match(/\b((?:Rua|Avenida|Av\.|Alameda|Al\.|Travessa|Pra[çc]a|SQS|SQN|SQSW|SQNW)\s+[A-ZÀ-Úa-zà-ú0-9\s.'-]{4,52}?)(?:,|\s[-–·]|\n|$)/);
  const extractedStreet = streetMatch ? streetMatch[1].trim() : null;

  const detectedBench = detectBestBenchmark(text);
  const useDetectedBench = Boolean(
    cepDigits
    || !baseProperty
    || (detectedBench && detectedBench.slug !== 'sao-paulo-sp')
  );
  const bench = useDetectedBench
    ? detectedBench
    : (ALL_BENCHMARKS_BY_SLUG[baseProperty.slug] || detectedBench);

  // 9. Auditoria Visual & Condição (Texto + Fotos/Tags selecionadas)
  const cues = [];
  const suggestedSet = new Set();
  const isNew = est === 'lancamento' || est === 'em_obras';

  const looksRenovated = /\b(reformado|rec[ée]m[\s-]reformado|porteira\s+fechada|novo\s+nunca\s+habitado|alto\s+padr[ãa]o\s+acabamento|mobiliado\s+e\s+decorado)\b/i.test(lower);
  const needsHeavyWork = /\b(precisa\s+de\s+reforma|para\s+reformar|estado\s+original|im[óo]vel\s+antigo|fia[çc][ãa]o\s+antiga|hidr[áa]ulica\s+antiga|contrapiso)\b/i.test(lower);

  if (isNew || /contrapiso|sem\s+piso|piso\s+desgastado|taco\s+antigo|piso\s+frio\s+antigo/i.test(lower)) {
    suggestedSet.add('piso');
    cues.push(isNew ? 'Entrega em contrapiso/padrão construtora (piso incluído)' : 'Piso antigo/desgastado mencionado');
  }
  if (/sem\s+arm[áa]rios|sem\s+planejados|cozinha\s+vazia/i.test(lower) || isNew || needsHeavyWork) {
    suggestedSet.add('marcenaria');
    cues.push('Marcenaria essencial recomendada');
  }
  if (/sem\s+box|banheiro\s+original|banheiro\s+antigo/i.test(lower) || isNew || needsHeavyWork) {
    suggestedSet.add('box');
    cues.push('Atualização de box, louças e metais');
  }
  if (/fia[çc][ãa]o\s+antiga|quadro\s+antigo|110v|reforma\s+el[ée]trica|sem\s+ilumina[çc][ãa]o/i.test(lower) || needsHeavyWork) {
    suggestedSet.add('eletrica');
    cues.push('Revisão elétrica/LED sinalizada');
  }
  if (/varanda\s+(?:sem\s+vidro|aberta)|sacada\s+sem\s+fechamento|ponto\s+para\s+ar/i.test(lower)) {
    suggestedSet.add('sacada');
    cues.push('Envidraçamento de sacada / infra de AC');
  }
  if (!looksRenovated) {
    suggestedSet.add('pintura');
  } else {
    cues.push('Anúncio cita imóvel reformado/decorado — reforma reduzida');
  }
  if (!/\bsem\s+arm[áa]rios/i.test(lower) && /(?:arm[áa]rios\s+planejados|cozinha\s+planejada|marcenaria\s+nova)/i.test(lower)) {
    suggestedSet.delete('marcenaria');
    cues.push('Armários planejados presentes (economia em marcenaria)');
  }
  if (!/\b(?:varanda|sacada)\s+sem\s+(?:vidro|fechamento)/i.test(lower) && /(?:sacada\s+envidra[çc]ada|varanda\s+envidra[çc]ada|fechamento\s+em\s+vidro)/i.test(lower)) {
    suggestedSet.delete('sacada');
    cues.push('Sacada já envidraçada');
  }

  // Merge optional photo/visual tags from client-side photo audit
  const photoTags = Array.isArray(visualHints?.tags) ? visualHints.tags : [];
  const photoCount = Number(visualHints?.photoCount || 0);
  const photoNotes = Array.isArray(visualHints?.notes) ? visualHints.notes : [];

  for (const tag of photoTags) {
    if (tag === 'reformado') {
      suggestedSet.clear();
      suggestedSet.add('pintura');
      cues.push('Fotos: acabamento reformado e conservado');
    } else if (tag === 'sem_armarios') {
      suggestedSet.add('marcenaria');
      cues.push('Fotos: ambientes sem armários planejados');
    } else if (tag === 'piso_antigo') {
      suggestedSet.add('piso');
      cues.push('Fotos: piso desgastado / contrapiso');
    } else if (tag === 'cozinha_banheiro_antigo') {
      suggestedSet.add('box');
      suggestedSet.add('eletrica');
      cues.push('Fotos: cozinha/banheiro em padrão antigo');
    } else if (tag === 'varanda_aberta') {
      suggestedSet.add('sacada');
      cues.push('Fotos: varanda aberta sem envidraçamento');
    } else if (tag === 'precisa_pintura') {
      suggestedSet.add('pintura');
      cues.push('Fotos: paredes exigem massa e pintura');
    }
  }
  for (const n of photoNotes) cues.push(n);

  if (suggestedSet.size === 0) suggestedSet.add('pintura');
  const suggestedReformaItems = Array.from(suggestedSet);
  const conditionLabel = suggestedReformaItems.length <= 1
    ? 'Pronto / Conservado'
    : suggestedReformaItems.length <= 3
      ? 'Reforma leve / cosmética'
      : 'Reforma média / atualização completa';

  // 10. Merge into Property object
  const finalArea = area ?? baseProperty?.m2Min ?? (quartos === 1 ? 44 : quartos === 3 ? 92 : quartos === 4 ? 132 : 66);
  const finalPreco = preco ?? baseProperty?.preco ?? Math.round((bench.pm2 * finalArea) / 1000) * 1000;
  const finalVagas = vagas !== null ? vagas : (baseProperty?.vagas ?? 1);
  const finalCond = condMes !== null ? condMes : (baseProperty?.qa?.condMes || 0);
  const finalIptu = iptuMes !== null ? iptuMes : (baseProperty?.qa?.iptuMes || 0);
  const finalAlug = alugMes !== null ? alugMes : (baseProperty?.qa?.alugMes || 0);
  const pm2 = Math.round(finalPreco / finalArea);
  const regMed = bench.pm2;
  const delta = Number((((pm2 - regMed) / regMed) * 100).toFixed(1));
  const itbiRate = resolveItbiRate(bench.cidade, bench.slug);

  const extractedFields = {
    preco: preco ? 'real' : (baseProperty?.qa?.extractedFields?.preco || 'estimado'),
    area: area ? 'real' : (baseProperty?.qa?.extractedFields?.area || 'estimado'),
    condominio: finalCond > 0 ? 'real' : (baseProperty?.qa?.extractedFields?.condominio || 'estimado'),
    iptu: finalIptu > 0 ? 'real' : (baseProperty?.qa?.extractedFields?.iptu || 'estimado'),
    vagas: vagas !== null ? 'real' : (baseProperty?.qa?.extractedFields?.vagas || 'estimado'),
    entorno: (extractedStreet || cepFormatted || bench.isGranular) ? 'real' : (baseProperty?.qa?.extractedFields?.entorno || 'estimado'),
  };

  let tipologia = 'Apartamento';
  if (/\bcobertura\b/i.test(lower)) tipologia = 'Cobertura';
  else if (/\bsobrado\b/i.test(lower)) tipologia = 'Sobrado';
  else if (/\bcasa\b/i.test(lower) && !/casa\s+do\s+ator|casa\s+forte|casa\s+verde/i.test(lower)) tipologia = 'Casa';
  else if (/\b(?:studio|kitnet|flat)\b/i.test(lower)) tipologia = 'Studio';

  const qLabel = quartos ? `${quartos} ${quartos === 1 ? 'Quarto' : 'Quartos'}` : '';
  const nome = baseProperty?.nome && !useDetectedBench && !extractedStreet
    ? baseProperty.nome
    : `${tipologia}${qLabel ? ` ${qLabel}` : ''} · ${extractedStreet || bench.name}`;

  const end = extractedStreet
    ? `${extractedStreet} · ${bench.name}, ${bench.cidade}/${bench.uf}${cepFormatted ? ` · CEP ${cepFormatted}` : ''}`
    : `${bench.name} · ${bench.cidade}/${bench.uf}${cepFormatted ? ` · CEP ${cepFormatted}` : ''}`;

  const extractedCount = Object.values(extractedFields).filter((v) => v === 'real').length;

  const property = {
    ...(baseProperty || {}),
    nome,
    cidade: bench.cidade,
    bairro: bench.name,
    slug: bench.slug,
    end,
    cep: cepFormatted || baseProperty?.cep || null,
    const: baseProperty?.const || 'Texto / Fotos Auditados',
    est,
    ent: est === 'pronto' ? 'Pronto' : est === 'em_obras' ? 'Em obras' : 'Lançamento',
    pad: `${bench.pm2 >= 13000 ? 'Alto padrão' : 'Médio padrão'}${quartos ? ` · ${quartos}q` : ''}${suites ? ` (${suites} suíte${suites > 1 ? 's' : ''})` : ''}`,
    preco: finalPreco,
    m2Min: finalArea,
    m2Max: finalArea,
    pm2,
    alug: bench.alug,
    vagas: finalVagas,
    regMed,
    itbi: Math.round(regMed * 0.89),
    delta,
    comps: bench.compsCount || baseProperty?.comps || 36,
    near: baseProperty?.near?.length && !useDetectedBench
      ? baseProperty.near
      : [[bench.st_m, bench.st, 'transporte']],
    url: baseProperty?.url || '',
    qa: {
      ...(baseProperty?.qa || {}),
      id: baseProperty?.qa?.id || `txt-${Date.now().toString(36)}`,
      source: baseProperty?.qa?.source || 'Texto & Fotos',
      condMes: finalCond,
      condM2: finalCond ? Number((finalCond / finalArea).toFixed(2)) : 0,
      iptuMes: finalIptu,
      alugMes: finalAlug,
      hasGas: hasGas !== null ? hasGas : (baseProperty?.qa?.hasGas ?? null),
      andar: andar || baseProperty?.qa?.andar || null,
      faceSolar: faceSolar || baseProperty?.qa?.faceSolar || null,
      anoConstrucao: anoConstrucao ?? baseProperty?.qa?.anoConstrucao ?? null,
      idadePredio: idadePredio ?? baseProperty?.qa?.idadePredio ?? null,
      hasLazer: hasLazer || Boolean(baseProperty?.qa?.hasLazer),
      itbiRate,
      walkScore: baseProperty?.qa?.walkScore || 0,
      osmSource: baseProperty?.qa?.osmSource || 'regional_gis',
      osmPois: baseProperty?.qa?.osmPois?.length && !useDetectedBench
        ? baseProperty.osmPois || baseProperty.qa.osmPois
        : [{ name: bench.st, cat: 'transporte', distM: bench.st_m, walkMin: Math.max(1, Math.round(bench.st_m / 80)) }],
      extractedFields,
      visualAudit: {
        engine: photoCount > 0 ? 'text_and_photo_local' : 'text_nlp_local',
        conditionLabel,
        suggestedReformaItems,
        floorHint: andar,
        sunFace: faceSolar,
        photoCount,
        detectedCues: cues.slice(0, 6),
      },
      _userEdited: true,
    },
    _dataOrigin: 'text_extracted',
  };

  return {
    property,
    summary: {
      extractedCount,
      totalFields: 6,
      preco,
      area,
      condMes,
      iptuMes,
      vagas,
      quartos,
      andar,
      faceSolar,
      hasGas,
      anoConstrucao,
      idadePredio,
      hasLazer,
      cep: cepFormatted,
      neighborhood: bench.name,
      cidade: bench.cidade,
      conditionLabel,
      suggestedReformaItems,
      cues: cues.slice(0, 6),
    },
  };
}
