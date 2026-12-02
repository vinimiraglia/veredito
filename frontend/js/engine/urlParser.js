/**
 * Veredito — Camada 1 (Match em catálogo/histórico), Camada 3 (Resolução offline instantânea por URL)
 * e Codec Stateless Base64 (#veredito= / #ark=).
 */

import {
  REGIONAL_POLES,
  POLE_BY_SLUG,
  ALL_BENCHMARKS_BY_SLUG,
  CATALOG_PROPERTIES,
  resolveItbiRate,
  normalizeText,
  detectBestBenchmark,
  resolveCepOffline,
} from './benchmarks.js';

const PORTAL_PATTERNS = [
  { key: 'QuintoAndar', hosts: ['quintoandar.com.br'] },
  { key: 'ZAP', hosts: ['zapimoveis.com.br'] },
  { key: 'VivaReal', hosts: ['vivareal.com.br'] },
  { key: 'Imovelweb', hosts: ['imovelweb.com.br'] },
  { key: 'OLX', hosts: ['olx.com.br'] },
  { key: 'Loft', hosts: ['loft.com.br'] },
  { key: 'Lopes', hosts: ['lopes.com.br'] },
  { key: 'MercadoLivre', hosts: ['mercadolivre.com.br', 'mercadolibre.com'] },
  { key: 'ChavesNaMao', hosts: ['chavesnamao.com.br'] },
];

const GENERIC_PORTALS = new Set([
  'QuintoAndar', 'ZAP', 'VivaReal', 'Imovelweb', 'OLX', 'Loft', 'Lopes', 'MercadoLivre', 'ChavesNaMao',
]);

export function cleanUrl(rawUrl) {
  try {
    const u = new URL(rawUrl.trim());
    return `${u.protocol}//${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return String(rawUrl || '').trim();
  }
}

export function extractExternalId(rawUrl) {
  const s = String(rawUrl || '');
  const m = s.match(/(?:\/imovel\/|id[-=]|propriedades\/[^/]*?-)(\d{6,12})/i)
    || s.match(/[-/](\d{7,12})(?:\.html|\/|\?|$)/);
  return m ? m[1] : null;
}

export function detectPortal(rawUrl) {
  let hostname = '';
  try {
    hostname = new URL(rawUrl.trim()).hostname.toLowerCase();
  } catch {
    hostname = String(rawUrl || '').toLowerCase();
  }
  for (const p of PORTAL_PATTERNS) {
    if (p.hosts.some((h) => hostname.includes(h))) {
      return { source: p.key, isGenericPortal: GENERIC_PORTALS.has(p.key), hostname };
    }
  }
  const label = hostname.replace(/^www\./, '').split('.')[0] || 'Site Direto';
  return {
    source: label.charAt(0).toUpperCase() + label.slice(1),
    isGenericPortal: false,
    hostname,
  };
}

/**
 * Camada 1 — Match exato em catálogo ou histórico local por ID ou URL normalizada.
 * Regra anti-falso-positivo: nunca faz fuzzy-matching de catálogo para portais genéricos.
 */
export function matchCatalogOrHistory(rawUrl, historyList = []) {
  const cleaned = cleanUrl(rawUrl);
  const extId = extractExternalId(rawUrl);
  const portal = detectPortal(rawUrl);
  const pool = [...(historyList || []), ...CATALOG_PROPERTIES];

  for (const item of pool) {
    if (item.url && cleanUrl(item.url) === cleaned) {
      return { ...item, _matchLayer: 'layer1_exact_url' };
    }
    if (extId && item?.qa?.id && String(item.qa.id) === String(extId)) {
      return { ...item, _matchLayer: 'layer1_exact_id' };
    }
  }

  // Fuzzy match ONLY for direct builder / real-estate websites (never generic portals)
  if (!portal.isGenericPortal) {
    const tokens = normalizeText(rawUrl).split(' ').filter((t) => t.length >= 4);
    let best = null;
    let bestScore = 0;
    for (const item of CATALOG_PROPERTIES) {
      const target = normalizeText(`${item.nome} ${item.bairro} ${item.end}`);
      let score = 0;
      for (const tok of tokens) {
        if (target.includes(tok)) score += 3;
      }
      if (score >= 11 && score > bestScore) {
        bestScore = score;
        best = item;
      }
    }
    if (best) return { ...best, _matchLayer: 'layer1_builder_fuzzy' };
  }

  return null;
}

/**
 * Detect regional pole from URL slug / path / query string.
 */
export function detectPoleFromUrl(rawUrl) {
  let decoded = String(rawUrl || '');
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // keep raw
  }
  return detectBestBenchmark(decoded);
}

/**
 * Camada 3 — Resolução inteligente instantânea no cliente (fallback offline / imediato).
 */
export function resolveUrlOffline(rawUrl) {
  let decoded = String(rawUrl || '').trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // keep raw
  }

  const lower = decoded.toLowerCase();
  const portal = detectPortal(rawUrl);
  const extId = extractExternalId(rawUrl);
  const pole = detectPoleFromUrl(decoded);

  // Tipologia
  let tipologia = 'Apartamento';
  if (/cobertura|penthouse/.test(lower)) tipologia = 'Cobertura';
  else if (/sobrado/.test(lower)) tipologia = 'Sobrado';
  else if (/casa(?:-de-condominio)?/.test(lower)) tipologia = 'Casa';
  else if (/studio|kitnet|flat|loft/.test(lower)) tipologia = 'Studio';
  else if (/terreno|lote/.test(lower)) tipologia = 'Terreno';

  // Quartos
  const quartosMatch = lower.match(/(\d)-?(?:quartos?|dorms?|dormitorios?|suites?)/);
  const quartos = quartosMatch ? Number(quartosMatch[1]) : tipologia === 'Studio' ? 1 : 2;

  // Área
  const areaMatch = lower.match(/(?:^|[-/_])(\d{2,3})-?m(?:2|²)/);
  const areaReal = Boolean(areaMatch);
  const isHouse = tipologia === 'Casa' || tipologia === 'Sobrado';
  const defaultAreaTable = isHouse
    ? { 1: 68, 2: 96, 3: 142, 4: 210 }
    : { 1: 42, 2: 60, 3: 90, 4: 134 };
  const area = areaMatch
    ? Math.max(20, Math.min(600, Number(areaMatch[1])))
    : defaultAreaTable[Math.min(4, Math.max(1, quartos))] || 60;

  // Vagas
  const vagasMatch = lower.match(/(\d)-?vagas?/);
  const vagasReal = Boolean(vagasMatch);
  const vagas = vagasMatch ? Number(vagasMatch[1]) : tipologia === 'Studio' ? 0 : 1;

  // Estágio
  let est = 'pronto';
  let ent = 'Pronto';
  if (/lancamento|na-planta|planta|isnew=true|em-lancamento/.test(lower)) {
    est = 'lancamento';
    ent = 'Lançamento';
  } else if (/em-obras|obra/.test(lower)) {
    est = 'em_obras';
    ent = 'Em obras';
  }

  // Preço explícito na URL ou sinais de bom preço na query
  const explicitPriceMatch = lower.match(/(?:rs|r\$|preco[-=]|valor[-=]|venda-rs)(\d{5,8})/);
  const goodPriceSignal = /issalegoodprice|good_price|bom-preco|oportunidade/.test(lower);
  const priceReal = Boolean(explicitPriceMatch);

  let preco;
  if (explicitPriceMatch) {
    preco = Number(explicitPriceMatch[1]);
  } else {
    const priceFactor = goodPriceSignal ? 0.935 : 1.03;
    preco = Math.round((pole.pm2 * area * priceFactor) / 1000) * 1000;
  }

  const pm2 = Math.round(preco / area);
  const itbiPm2 = Math.round(pole.pm2 * 0.89);
  const delta = Number((((pm2 - pole.pm2) / pole.pm2) * 100).toFixed(1));
  const itbiRate = resolveItbiRate(pole.cidade, pole.slug);

  // Extract a clean neighborhood/street hint from URL path if present
  const titleHint = `${tipologia} ${quartos} ${quartos === 1 ? 'Quarto' : 'Quartos'} · ${pole.name}`;

  return {
    nome: titleHint,
    cidade: pole.cidade,
    bairro: pole.name,
    slug: pole.slug,
    end: `${pole.name} · ${pole.cidade}/${pole.uf}`,
    const: portal.source,
    est,
    ent,
    pad: `${tipologia === 'Studio' ? 'Compacto' : pole.pm2 >= 13000 ? 'Alto padrão' : 'Médio padrão'} · ${quartos}q`,
    preco,
    m2Min: area,
    m2Max: area,
    pm2,
    alug: pole.alug,
    vagas,
    regMed: pole.pm2,
    itbi: itbiPm2,
    delta,
    comps: 24,
    near: [[pole.st_m, pole.st, 'transporte']],
    url: rawUrl.trim(),
    qa: {
      id: extId || `url-${Math.abs(hashString(cleanUrl(rawUrl)))}`,
      source: portal.source,
      condMes: 0,
      condM2: 0,
      iptuMes: 0,
      alugMes: 0,
      hasGas: null,
      daysListed: null,
      itbiRate,
      walkScore: 0,
      osmSource: 'regional_gis',
      osmPois: [{ name: pole.st, cat: 'transporte', distM: pole.st_m, walkMin: Math.max(1, Math.round(pole.st_m / 80)) }],
      extractedFields: {
        preco: priceReal ? 'real' : 'estimado',
        area: areaReal ? 'real' : 'estimado',
        condominio: 'estimado',
        iptu: 'estimado',
        vagas: vagasReal ? 'real' : 'estimado',
        entorno: 'estimado',
      },
      signals: [],
      visualAudit: { engine: 'heuristic', suggestedReformaItems: [] },
      _userEdited: false,
    },
    _dataOrigin: 'url_estimated',
  };
}

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return h;
}

/**
 * 6.3 Codec Stateless Base64 para link compartilhável (#veredito=... ou #ark=...)
 */
export function encodeShareState(prop, goal = 'moradia', offerDisc = null) {
  const payload = {
    n: prop.nome,
    s: prop.slug,
    p: prop.preco,
    m: prop.m2Min,
    est: prop.est,
    c: prop.qa?.condMes || 0,
    i: prop.qa?.iptuMes || 0,
    v: prop.vagas,
    g: goal,
    u: prop.url || '',
    o: offerDisc,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShareState(hashOrToken) {
  const raw = String(hashOrToken || '').trim();
  const m = raw.match(/#(?:veredito|ark)=([A-Za-z0-9_-]+)/);
  const token = m ? m[1] : (/^[A-Za-z0-9_-]{16,}$/.test(raw) ? raw : null);
  if (!token) return null;
  try {
    let b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    const pole = ALL_BENCHMARKS_BY_SLUG[payload.s] || POLE_BY_SLUG['sao-paulo-sp'];
    const area = Math.max(15, Number(payload.m) || 60);
    const preco = Math.max(50000, Number(payload.p) || pole.pm2 * area);
    const pm2 = Math.round(preco / area);
    const prop = {
      nome: payload.n || `Imóvel · ${pole.name}`,
      cidade: pole.cidade,
      bairro: pole.name,
      slug: pole.slug,
      end: `${pole.name} · ${pole.cidade}/${pole.uf}`,
      const: payload.u ? detectPortal(payload.u).source : 'Link Compartilhado',
      est: payload.est || 'pronto',
      ent: payload.est === 'pronto' ? 'Pronto' : payload.est === 'em_obras' ? 'Em obras' : 'Lançamento',
      pad: `${pole.pm2 >= 13000 ? 'Alto padrão' : 'Médio padrão'}`,
      preco,
      m2Min: area,
      m2Max: area,
      pm2,
      alug: pole.alug,
      vagas: Number.isFinite(Number(payload.v)) ? Number(payload.v) : 1,
      regMed: pole.pm2,
      itbi: Math.round(pole.pm2 * 0.89),
      delta: Number((((pm2 - pole.pm2) / pole.pm2) * 100).toFixed(1)),
      comps: 24,
      near: [[pole.st_m, pole.st, 'transporte']],
      url: payload.u || '',
      qa: {
        id: `share-${Math.abs(hashString(payload.n || 'share'))}`,
        source: payload.u ? detectPortal(payload.u).source : 'Compartilhado',
        condMes: Number(payload.c) || 0,
        condM2: payload.c ? Number((Number(payload.c) / area).toFixed(2)) : 0,
        iptuMes: Number(payload.i) || 0,
        alugMes: 0,
        hasGas: null,
        daysListed: null,
        itbiRate: resolveItbiRate(pole.cidade, pole.slug),
        walkScore: 0,
        osmSource: 'regional_gis',
        osmPois: [{ name: pole.st, cat: 'transporte', distM: pole.st_m, walkMin: Math.max(1, Math.round(pole.st_m / 80)) }],
        extractedFields: {
          preco: 'real',
          area: 'real',
          condominio: payload.c ? 'real' : 'estimado',
          iptu: payload.i ? 'real' : 'estimado',
          vagas: 'real',
          entorno: 'estimado',
        },
        signals: [],
        visualAudit: { engine: 'heuristic', suggestedReformaItems: [] },
        _userEdited: true,
      },
      _dataOrigin: 'user_edited',
    };
    return {
      property: prop,
      goal: payload.g === 'investimento' ? 'investimento' : 'moradia',
      offerDisc: typeof payload.o === 'number' ? payload.o : null,
    };
  } catch {
    return null;
  }
}
