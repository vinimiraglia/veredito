/**
 * Veredito — Benchmarks Regionais (30 Polos BR FipeZAP + ITBI) & Catálogo de Referência
 * Base de dados pura e determinística, reutilizável no browser e em testes Node.js.
 */

export const REGIONAL_POLES = [
  { slug: 'itaim-brooklin-sp', name: 'Itaim / Brooklin', cidade: 'São Paulo', uf: 'SP', macro: 'Zona Sul SP', pm2: 17600, alug: 94.0, itbiRate: 0.03, score: 91, seg: 82, flood: 0, luos: 'ZEU', vac: 0.11, renda: 18500, mediana: 14200, pop: 112000, dom: 49000, lat: -23.5865, lon: -46.6789, st: 'Estação Berrini / Faria Lima', st_m: 620, central: true, aliases: ['itaim', 'itaim-bibi', 'brooklin', 'vila-olimpia', 'faria-lima'] },
  { slug: 'pinheiros-sp', name: 'Pinheiros', cidade: 'São Paulo', uf: 'SP', macro: 'Zona Oeste SP', pm2: 16400, alug: 88.0, itbiRate: 0.03, score: 92, seg: 80, flood: 0, luos: 'ZEU', vac: 0.10, renda: 16800, mediana: 13100, pop: 65364, dom: 31200, lat: -23.5665, lon: -46.6908, st: 'Metrô Fradique Coutinho', st_m: 410, central: true, aliases: ['pinheiros', 'vila-madalena', 'jardins', 'cerqueira-cesar'] },
  { slug: 'moema-sp', name: 'Moema', cidade: 'São Paulo', uf: 'SP', macro: 'Zona Sul SP', pm2: 15800, alug: 82.0, itbiRate: 0.03, score: 90, seg: 85, flood: 0, luos: 'ZEU', vac: 0.12, renda: 17400, mediana: 13800, pop: 83368, dom: 38400, lat: -23.6012, lon: -46.6656, st: 'Metrô Moema', st_m: 480, central: true, aliases: ['moema', 'indianopolis', 'ibirapuera'] },
  { slug: 'balneario-camboriu-sc', name: 'Balneário Camboriú', cidade: 'Balneário Camboriú', uf: 'SC', macro: 'Litoral Norte SC', pm2: 14450, alug: 72.0, itbiRate: 0.02, score: 87, seg: 86, flood: 0, luos: 'ZEU', vac: 0.22, renda: 11200, mediana: 8400, pop: 139155, dom: 68200, lat: -26.9926, lon: -48.6352, st: 'Av. Atlântica / Barra Sul', st_m: 380, central: true, aliases: ['balneario-camboriu', 'camboriu', 'barra-sul'] },
  { slug: 'vila-mariana-sp', name: 'Vila Mariana', cidade: 'São Paulo', uf: 'SP', macro: 'Zona Sul SP', pm2: 13850, alug: 74.0, itbiRate: 0.03, score: 89, seg: 81, flood: 0, luos: 'ZEU', vac: 0.12, renda: 14200, mediana: 11100, pop: 130484, dom: 58900, lat: -23.5895, lon: -46.6347, st: 'Metrô Ana Rosa', st_m: 440, central: true, aliases: ['vila-mariana', 'paraiso', 'aclimacao', 'saude'] },
  { slug: 'perdizes-pompeia-sp', name: 'Perdizes / Pompeia', cidade: 'São Paulo', uf: 'SP', macro: 'Zona Oeste SP', pm2: 13400, alug: 70.0, itbiRate: 0.03, score: 88, seg: 83, flood: 0, luos: 'ZQU', vac: 0.13, renda: 14600, mediana: 11400, pop: 111161, dom: 49200, lat: -23.5364, lon: -46.6805, st: 'Futura Estação Perdizes / Metrô Barra Funda', st_m: 780, central: true, aliases: ['perdizes', 'pompeia', 'vila-pompeia', 'sumare'] },
  { slug: 'rio-de-janeiro-rj', name: 'Rio de Janeiro (Zona Sul / Barra)', cidade: 'Rio de Janeiro', uf: 'RJ', macro: 'Zona Sul RJ', pm2: 12450, alug: 64.0, itbiRate: 0.03, score: 84, seg: 68, flood: 0, luos: 'ZEU', vac: 0.16, renda: 12900, mediana: 9200, pop: 6211223, dom: 2420000, lat: -22.9711, lon: -43.1822, st: 'Metrô Siqueira Campos / Jardim Oceânico', st_m: 510, central: true, aliases: ['rio-de-janeiro', 'copacabana', 'ipanema', 'botafogo', 'leblon', 'barra-da-tijuca', 'flamengo', 'tijuca'] },
  { slug: 'vitoria-es', name: 'Vitória (Praia do Canto)', cidade: 'Vitória', uf: 'ES', macro: 'Grande Vitória', pm2: 12400, alug: 54.0, itbiRate: 0.02, score: 86, seg: 79, flood: 0, luos: 'ZQU', vac: 0.15, renda: 11800, mediana: 8900, pop: 322869, dom: 129000, lat: -20.2976, lon: -40.2958, st: 'Av. Saturnino de Brito / Ponte Camburi', st_m: 540, central: true, aliases: ['vitoria', 'praia-do-canto', 'jardim-da-penha', 'enseada-do-sua'] },
  { slug: 'florianopolis-sc', name: 'Florianópolis', cidade: 'Florianópolis', uf: 'SC', macro: 'Ilha de SC', pm2: 12350, alug: 64.5, itbiRate: 0.02, score: 87, seg: 84, flood: 0, luos: 'ZQU', vac: 0.18, renda: 11400, mediana: 8600, pop: 537211, dom: 221000, lat: -27.5949, lon: -48.5482, st: 'Beira-Mar Norte / TICEN', st_m: 680, central: true, aliases: ['florianopolis', 'agronomica', 'trindade', 'campeche', 'jurere', 'itacorubi'] },
  { slug: 'sao-paulo-sp', name: 'São Paulo (Média Capital)', cidade: 'São Paulo', uf: 'SP', macro: 'Capital SP', pm2: 12254, alug: 66.2, itbiRate: 0.03, score: 82, seg: 73, flood: 0, luos: 'ZEU', vac: 0.14, renda: 10900, mediana: 7900, pop: 11451999, dom: 4300000, lat: -23.5505, lon: -46.6333, st: 'Metrô Paulista / Consolação', st_m: 590, central: true, aliases: ['sao-paulo', 'bela-vista', 'consolacao', 'higienopolis', 'santa-cecilia', 'liberdade', 'santana', 'lapa', 'butanta'] },
  { slug: 'alphaville-barueri-sp', name: 'Alphaville / Barueri', cidade: 'Barueri', uf: 'SP', macro: 'Oeste Metropolitano SP', pm2: 11400, alug: 62.0, itbiRate: 0.02, score: 84, seg: 88, flood: 0, luos: 'ZQU', vac: 0.15, renda: 15800, mediana: 12100, pop: 316473, dom: 114000, lat: -23.4954, lon: -46.8489, st: 'Alameda Rio Negro / CPTM Barueri', st_m: 980, central: false, aliases: ['alphaville', 'barueri', 'tambore'] },
  { slug: 'curitiba-pr', name: 'Curitiba (Batel / Água Verde)', cidade: 'Curitiba', uf: 'PR', macro: 'Região Sul', pm2: 11250, alug: 53.5, itbiRate: 0.027, score: 88, seg: 82, flood: 0, luos: 'ZEU', vac: 0.13, renda: 11600, mediana: 8800, pop: 1773718, dom: 695000, lat: -25.4411, lon: -49.2869, st: 'Eixo Biarticulado Sete de Setembro', st_m: 390, central: true, aliases: ['curitiba', 'batel', 'agua-verde', 'bigorrilho', 'ecoville', 'cabral'] },
  { slug: 'tatuape-ipiranga-sp', name: 'Tatuapé / Ipiranga', cidade: 'São Paulo', uf: 'SP', macro: 'Leste / Sudeste SP', pm2: 10600, alug: 56.0, itbiRate: 0.03, score: 83, seg: 76, flood: 0, luos: 'ZEU', vac: 0.13, renda: 10800, mediana: 8300, pop: 198000, dom: 82000, lat: -23.5404, lon: -46.5764, st: 'Metrô Tatuapé / Sacomã', st_m: 560, central: true, aliases: ['tatuape', 'analia-franco', 'ipiranga', 'mooca', 'vila-prudente'] },
  { slug: 'brasilia-df', name: 'Brasília (Plano Piloto)', cidade: 'Brasília', uf: 'DF', macro: 'Centro-Oeste', pm2: 10350, alug: 52.0, itbiRate: 0.03, score: 85, seg: 81, flood: 0, luos: 'ZQU', vac: 0.14, renda: 15200, mediana: 11600, pop: 2817381, dom: 980000, lat: -15.7939, lon: -47.8828, st: 'Estação Central / Asa Sul', st_m: 720, central: true, aliases: ['brasilia', 'asa-sul', 'asa-norte', 'sudoeste', 'noroeste', 'aguas-claras'] },
  { slug: 'belo-horizonte-mg', name: 'Belo Horizonte (Savassi / Lourdes)', cidade: 'Belo Horizonte', uf: 'MG', macro: 'Centro-Sul BH', pm2: 9850, alug: 50.5, itbiRate: 0.03, score: 86, seg: 78, flood: 0, luos: 'ZEU', vac: 0.15, renda: 11900, mediana: 8700, pop: 2315560, dom: 912000, lat: -19.9386, lon: -43.9345, st: 'Praça da Savassi / Av. Contorno', st_m: 460, central: true, aliases: ['belo-horizonte', 'savassi', 'lourdes', 'funcionarios', 'buritis', 'sion'] },
  { slug: 'sao-caetano-do-sul-sp', name: 'São Caetano do Sul', cidade: 'São Caetano do Sul', uf: 'SP', macro: 'ABC Paulista', pm2: 9650, alug: 49.5, itbiRate: 0.02, score: 88, seg: 87, flood: 0, luos: 'ZQU', vac: 0.12, renda: 11500, mediana: 9100, pop: 165655, dom: 64200, lat: -23.6129, lon: -46.5707, st: 'Estação CPTM São Caetano', st_m: 690, central: false, aliases: ['sao-caetano', 'sao-caetano-do-sul', 'santa-paula', 'ceramica', 'barcelona'] },
  { slug: 'santos-sp', name: 'Santos (Gonzaga)', cidade: 'Santos', uf: 'SP', macro: 'Baixada Santista', pm2: 9450, alug: 49.0, itbiRate: 0.02, score: 85, seg: 80, flood: 0, luos: 'ZQU', vac: 0.17, renda: 10200, mediana: 7800, pop: 418608, dom: 172000, lat: -23.9679, lon: -46.3322, st: 'Orla do Gonzaga / VLT Ana Costa', st_m: 430, central: true, aliases: ['santos', 'gonzaga', 'boqueirao', 'aparecida', 'ponta-da-praia'] },
  { slug: 'fortaleza-ce', name: 'Fortaleza (Meireles / Aldeota)', cidade: 'Fortaleza', uf: 'CE', macro: 'Nordeste', pm2: 8950, alug: 46.0, itbiRate: 0.03, score: 81, seg: 70, flood: 0, luos: 'ZEU', vac: 0.18, renda: 9800, mediana: 6900, pop: 2428708, dom: 855000, lat: -3.7327, lon: -38.4970, st: 'Av. Beira Mar / VLT Papicu', st_m: 580, central: true, aliases: ['fortaleza', 'meireles', 'aldeota', 'cocó', 'coco', 'mucuripe'] },
  { slug: 'campinas-sp', name: 'Campinas (Cambuí / Taquaral)', cidade: 'Campinas', uf: 'SP', macro: 'Interior SP', pm2: 8850, alug: 46.5, itbiRate: 0.027, score: 84, seg: 79, flood: 0, luos: 'ZQU', vac: 0.14, renda: 11200, mediana: 8400, pop: 1139047, dom: 442000, lat: -22.8939, lon: -47.0545, st: 'Centro de Convivência / Lagoa Taquaral', st_m: 640, central: true, aliases: ['campinas', 'cambui', 'taquaral', 'nova-campinas', 'mansoes-santo-antonio'] },
  { slug: 'recife-pe', name: 'Recife (Boa Viagem / Casa Forte)', cidade: 'Recife', uf: 'PE', macro: 'Nordeste', pm2: 8750, alug: 54.0, itbiRate: 0.03, score: 80, seg: 69, flood: 1, luos: 'ZEU', vac: 0.17, renda: 9600, mediana: 6700, pop: 1488920, dom: 542000, lat: -8.1201, lon: -34.9016, st: 'Metrô Shopping / Orla Boa Viagem', st_m: 610, central: true, aliases: ['recife', 'boa-viagem', 'casa-forte', 'espinheiro', 'gracas'] },
  { slug: 'goiania-go', name: 'Goiânia (Bueno / Marista)', cidade: 'Goiânia', uf: 'GO', macro: 'Centro-Oeste', pm2: 8550, alug: 44.5, itbiRate: 0.02, score: 83, seg: 78, flood: 0, luos: 'ZEU', vac: 0.15, renda: 10500, mediana: 7900, pop: 1437366, dom: 538000, lat: -16.7069, lon: -49.2667, st: 'Parque Vaca Brava / BRT T-63', st_m: 520, central: true, aliases: ['goiania', 'setor-bueno', 'bueno', 'marista', 'setor-marista', 'jardim-goias'] },
  { slug: 'osasco-sp', name: 'Osasco (Vila Yara)', cidade: 'Osasco', uf: 'SP', macro: 'Oeste Metropolitano SP', pm2: 8450, alug: 45.0, itbiRate: 0.02, score: 79, seg: 74, flood: 0, luos: 'ZEU', vac: 0.14, renda: 8900, mediana: 6800, pop: 728615, dom: 264000, lat: -23.5419, lon: -46.7662, st: 'CPTM Presidente Altino / Osasco', st_m: 780, central: false, aliases: ['osasco', 'vila-yara', 'campesina', 'bela-vista-osasco'] },
  { slug: 'sao-jose-dos-campos-sp', name: 'São José dos Campos', cidade: 'São José dos Campos', uf: 'SP', macro: 'Vale do Paraíba', pm2: 8350, alug: 44.0, itbiRate: 0.02, score: 84, seg: 82, flood: 0, luos: 'ZQU', vac: 0.14, renda: 10100, mediana: 7600, pop: 697054, dom: 261000, lat: -23.2048, lon: -45.9009, st: 'Jardim Aquarius / Linha Verde', st_m: 670, central: false, aliases: ['sao-jose-dos-campos', 'sjc', 'aquarius', 'vila-ema', 'urbanova'] },
  { slug: 'porto-alegre-rs', name: 'Porto Alegre (Moinhos)', cidade: 'Porto Alegre', uf: 'RS', macro: 'Região Sul', pm2: 8250, alug: 43.0, itbiRate: 0.03, score: 83, seg: 74, flood: 1, luos: 'ZQU', vac: 0.16, renda: 11100, mediana: 8200, pop: 1332845, dom: 548000, lat: -30.0268, lon: -51.2044, st: 'Parcão / Av. Padre Chagas', st_m: 480, central: true, aliases: ['porto-alegre', 'moinhos', 'moinhos-de-vento', 'bela-vista-poa', 'petropolis', 'auxiliadora'] },
  { slug: 'santo-andre-sp', name: 'Santo André', cidade: 'Santo André', uf: 'SP', macro: 'ABC Paulista', pm2: 8032, alug: 44.7, itbiRate: 0.02, score: 82, seg: 78, flood: 0, luos: 'ZEU', vac: 0.13, renda: 9400, mediana: 7200, pop: 748919, dom: 281000, lat: -23.6639, lon: -46.5383, st: 'Estação CPTM Prefeito Celso Daniel', st_m: 640, central: false, aliases: ['santo-andre', 'jardim-santo-andre', 'campestre', 'vila-bastos', 'vila-assuncao', 'vila-gilda', 'parque-das-nacoes'] },
  { slug: 'salvador-ba', name: 'Salvador (Barra / Pituba)', cidade: 'Salvador', uf: 'BA', macro: 'Nordeste', pm2: 7650, alug: 45.5, itbiRate: 0.03, score: 79, seg: 67, flood: 0, luos: 'ZEU', vac: 0.19, renda: 9100, mediana: 6400, pop: 2417678, dom: 902000, lat: -13.0056, lon: -38.5267, st: 'Orla da Barra / Metrô Rodoviária', st_m: 690, central: true, aliases: ['salvador', 'pituba', 'barra-salvador', 'caminho-das-arvores', 'horto-florestal', 'graca'] },
  { slug: 'sao-bernardo-do-campo-sp', name: 'São Bernardo do Campo', cidade: 'São Bernardo do Campo', uf: 'SP', macro: 'ABC Paulista', pm2: 7540, alug: 40.6, itbiRate: 0.02, score: 80, seg: 77, flood: 0, luos: 'ZQU', vac: 0.14, renda: 8900, mediana: 6800, pop: 810729, dom: 298000, lat: -23.6944, lon: -46.5654, st: 'Paço Municipal / Corredor ABD', st_m: 710, central: false, aliases: ['sao-bernardo', 'sao-bernardo-do-campo', 'rudge-ramos', 'nova-petropolis', 'baeta-neves', 'jardim-do-mar'] },
  { slug: 'guarulhos-sp', name: 'Guarulhos (Vila Augusta)', cidade: 'Guarulhos', uf: 'SP', macro: 'Leste Metropolitano SP', pm2: 7250, alug: 39.0, itbiRate: 0.02, score: 77, seg: 73, flood: 0, luos: 'ZEU', vac: 0.15, renda: 7900, mediana: 6100, pop: 1291771, dom: 454000, lat: -23.4687, lon: -46.5333, st: 'Bosque Maia / Internacional Shopping', st_m: 740, central: false, aliases: ['guarulhos', 'vila-augusta', 'maia', 'gopoúva', 'gopouva', 'macedo'] },
  { slug: 'ribeirao-preto-sp', name: 'Ribeirão Preto (Fiúsa)', cidade: 'Ribeirão Preto', uf: 'SP', macro: 'Interior SP', pm2: 7200, alug: 38.5, itbiRate: 0.02, score: 82, seg: 80, flood: 0, luos: 'ZQU', vac: 0.15, renda: 9800, mediana: 7400, pop: 698642, dom: 268000, lat: -21.2145, lon: -47.8105, st: 'Av. Prof. João Fiúsa / Parque Raya', st_m: 620, central: false, aliases: ['ribeirao-preto', 'fiusa', 'jardim-botanico', 'nova-alianca'] },
  { slug: 'diadema-sp', name: 'Diadema', cidade: 'Diadema', uf: 'SP', macro: 'ABC Paulista', pm2: 6250, alug: 34.0, itbiRate: 0.02, score: 73, seg: 69, flood: 0, luos: 'ZEU', vac: 0.15, renda: 6500, mediana: 5100, pop: 393237, dom: 144000, lat: -23.6861, lon: -46.6228, st: 'Terminal Diadema ABD', st_m: 720, central: false, aliases: ['diadema', 'conceicao-diadema', 'centro-diadema'] },
  { slug: 'maua-sp', name: 'Mauá', cidade: 'Mauá', uf: 'SP', macro: 'ABC Paulista', pm2: 5650, alug: 30.5, itbiRate: 0.02, score: 71, seg: 68, flood: 1, luos: 'ZQU', vac: 0.16, renda: 6100, mediana: 4800, pop: 418261, dom: 152000, lat: -23.6678, lon: -46.4614, st: 'Estação CPTM Mauá', st_m: 810, central: false, aliases: ['maua', 'matriz-maua', 'vila-bocaina'] },
];

import {
  GRANULAR_NEIGHBORHOODS,
  NEIGHBORHOOD_BY_SLUG,
  cleanCep,
  formatCep,
  resolveCepOffline,
  generateMicroComparables,
} from './neighborhoods.js';

export {
  GRANULAR_NEIGHBORHOODS,
  NEIGHBORHOOD_BY_SLUG,
  cleanCep,
  formatCep,
  resolveCepOffline,
  generateMicroComparables,
};

export const POLE_BY_SLUG = Object.fromEntries(REGIONAL_POLES.map((p) => [p.slug, p]));
export const ALL_BENCHMARKS_BY_SLUG = {
  ...POLE_BY_SLUG,
  ...Object.fromEntries(
    GRANULAR_NEIGHBORHOODS.map((n) => [
      n.slug,
      {
        ...n,
        itbiRate: POLE_BY_SLUG[n.poleSlug]?.itbiRate ?? 0.025,
      },
    ])
  ),
};

/**
 * Resolve dynamic municipal ITBI rate by city name or slug (Section 4.3).
 */
export function resolveItbiRate(cidade = '', slug = '') {
  const norm = normalizeText(`${cidade} ${slug}`);
  const rate20 = [
    'santo andre', 'sao caetano', 'sao bernardo', 'diadema', 'maua',
    'santos', 'sao jose dos campos', 'sjc', 'ribeirao preto',
    'guarulhos', 'osasco', 'barueri', 'alphaville',
    'florianopolis', 'balneario camboriu', 'goiania', 'vitoria',
  ];
  const rate27 = ['curitiba', 'campinas'];
  const rate30 = [
    'sao paulo', 'rio de janeiro', 'belo horizonte', 'porto alegre',
    'brasilia', 'salvador', 'recife', 'fortaleza',
  ];
  if (rate20.some((k) => norm.includes(k))) return 0.02;
  if (rate27.some((k) => norm.includes(k))) return 0.027;
  if (rate30.some((k) => norm.includes(k))) return 0.03;
  const entry = ALL_BENCHMARKS_BY_SLUG[slug];
  if (entry && entry.itbiRate) return entry.itbiRate;
  return 0.025;
}

export function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Detect best benchmark (CEP -> Granular Neighborhood -> Regional Pole -> City fallback).
 */
export function detectBestBenchmark(rawText = '') {
  const raw = String(rawText || '');
  const cepMatch = raw.match(/\b(\d{5})-?(\d{3})\b/);
  if (cepMatch) {
    const resolved = resolveCepOffline(cepMatch[1] + cepMatch[2]);
    if (resolved?.neighborhood) {
      return ALL_BENCHMARKS_BY_SLUG[resolved.neighborhood.slug] || resolved.neighborhood;
    }
  }

  const norm = normalizeText(raw);
  if (!norm) return POLE_BY_SLUG['sao-paulo-sp'];
  const padded = ` ${norm} `;
  const candidates = [];

  // 1) Granular neighborhoods (highest priority: 3.0+, boosted if city also matches)
  for (const nb of GRANULAR_NEIGHBORHOODS) {
    const nCity = normalizeText(nb.cidade);
    const cityHit = nCity.length >= 3 && padded.includes(` ${nCity} `);
    const parts = nb.name.split('/').map((s) => s.replace(/\(.*?\)/g, '').trim()).filter((s) => s.length >= 4);
    for (const part of parts) {
      const np = normalizeText(part);
      if (np.length >= 4 && padded.includes(` ${np} `)) {
        // Avoid matching generic "centro" or "jardim" without city context
        if ((np === 'centro' || np === 'jardim' || np === 'barra' || np === 'lagoa' || np === 'saude' || np === 'serra') && !cityHit) {
          continue;
        }
        const enriched = ALL_BENCHMARKS_BY_SLUG[nb.slug] || nb;
        candidates.push({
          entry: enriched,
          priority: cityHit ? 3.5 : 3.0,
          weight: np.length,
        });
      }
    }
  }

  // 2) Macro poles & aliases
  for (const pole of REGIONAL_POLES) {
    const normCity = normalizeText(pole.cidade);
    const isCityMain = pole.slug.startsWith(normCity.replace(/ /g, '-'));
    for (const alias of [pole.name, ...pole.aliases]) {
      const na = normalizeText(alias);
      if (na.length >= 3 && padded.includes(` ${na} `)) {
        const isCityLevel = na === normCity;
        const prio = isCityLevel ? (isCityMain ? 1.5 : 1.0) : 2.0;
        candidates.push({ entry: pole, priority: prio, weight: na.length });
      }
    }
    if (normCity.length >= 3 && padded.includes(` ${normCity} `)) {
      candidates.push({ entry: pole, priority: isCityMain ? 1.5 : 1.0, weight: normCity.length });
    }
  }

  candidates.sort((a, b) => (b.priority - a.priority) || (b.weight - a.weight));
  return candidates.length > 0 ? candidates[0].entry : POLE_BY_SLUG['sao-paulo-sp'];
}

/**
 * Curated sample listings across Brazil so the user can test 1-click evaluation
 * immediately and see clear contrasts:
 * - Worth buying AT a negotiated price (asking overpriced vs fair value)
 * - Strong opportunity below fair price
 * - Caution / high condo + zero parking warning
 */
export const CATALOG_PROPERTIES = [
  {
    nome: 'Apartamento 2 Quartos · Rua Mourato Coelho',
    cidade: 'São Paulo',
    bairro: 'Pinheiros',
    slug: 'pinheiros-sp',
    end: 'Rua Mourato Coelho, 480 · Pinheiros',
    const: 'QuintoAndar',
    est: 'pronto',
    ent: 'Pronto',
    pad: 'Alto padrão · 2 quartos',
    preco: 1185000,
    m2Min: 64,
    m2Max: 64,
    pm2: 18516,
    alug: 88.0,
    vagas: 1,
    regMed: 16400,
    itbi: 14596,
    delta: 12.9,
    comps: 42,
    near: [
      [380, 'Metrô Fradique Coutinho', 'transporte'],
      [210, 'Pão de Açúcar Pinheiros', 'mercado'],
      [490, 'Instituto Tomie Ohtake', 'cultura'],
    ],
    url: 'https://www.quintoandar.com.br/imovel/894512340/comprar/apartamento-2-quartos-pinheiros-sao-paulo',
    qa: {
      id: '894512340',
      source: 'QuintoAndar',
      condMes: 1120,
      condM2: 17.5,
      iptuMes: 340,
      alugMes: 5750,
      hasGas: true,
      daysListed: 74,
      itbiRate: 0.03,
      walkScore: 93,
      osmSource: 'regional_gis',
      osmPois: [
        { name: 'Metrô Fradique Coutinho', cat: 'transporte', distM: 380, walkMin: 5 },
        { name: 'Pão de Açúcar', cat: 'mercado', distM: 210, walkMin: 3 },
        { name: 'Drogasil Teodoro Sampaio', cat: 'farmacia', distM: 290, walkMin: 4 },
        { name: 'Praça Benedito Calixto', cat: 'parque', distM: 420, walkMin: 5 },
      ],
      extractedFields: {
        preco: 'real',
        area: 'real',
        condominio: 'real',
        iptu: 'real',
        vagas: 'real',
        entorno: 'real',
      },
      signals: [],
      visualAudit: { engine: 'heuristic', suggestedReformaItems: ['pintura', 'box', 'marcenaria'] },
      _userEdited: false,
    },
    _dataOrigin: 'catalog',
  },
  {
    nome: 'Apartamento 3 Quartos · Rua das Figueiras',
    cidade: 'Santo André',
    bairro: 'Bairro Jardim',
    slug: 'santo-andre-sp',
    end: 'Rua das Figueiras, 1120 · Bairro Jardim',
    const: 'ZAP Imóveis',
    est: 'pronto',
    ent: 'Pronto',
    pad: 'Médio-alto · 3 quartos',
    preco: 675000,
    m2Min: 86,
    m2Max: 86,
    pm2: 7849,
    alug: 44.7,
    vagas: 2,
    regMed: 8032,
    itbi: 7148,
    delta: -2.3,
    comps: 38,
    near: [
      [420, 'Parque Celso Daniel', 'parque'],
      [310, 'Pão de Açúcar Figueiras', 'mercado'],
      [680, 'Estação CPTM Prefeito Celso Daniel', 'transporte'],
    ],
    url: 'https://www.zapimoveis.com.br/imovel/venda-apartamento-3-quartos-jardim-santo-andre-sp-86m2-id-2749182301/',
    qa: {
      id: '2749182301',
      source: 'ZAP',
      condMes: 890,
      condM2: 10.35,
      iptuMes: 210,
      alugMes: 4100,
      hasGas: true,
      daysListed: 31,
      itbiRate: 0.02,
      walkScore: 86,
      osmSource: 'regional_gis',
      osmPois: [
        { name: 'Parque Celso Daniel', cat: 'parque', distM: 420, walkMin: 5 },
        { name: 'Pão de Açúcar Figueiras', cat: 'mercado', distM: 310, walkMin: 4 },
        { name: 'Hospital Brasil', cat: 'saude', distM: 590, walkMin: 7 },
      ],
      extractedFields: {
        preco: 'real',
        area: 'real',
        condominio: 'real',
        iptu: 'real',
        vagas: 'real',
        entorno: 'real',
      },
      signals: [],
      visualAudit: { engine: 'heuristic', suggestedReformaItems: ['pintura', 'box', 'marcenaria'] },
      _userEdited: false,
    },
    _dataOrigin: 'catalog',
  },
  {
    nome: 'Studio Compacto · Av. Sete de Setembro',
    cidade: 'Curitiba',
    bairro: 'Batel / Água Verde',
    slug: 'curitiba-pr',
    end: 'Av. Sete de Setembro, 4210 · Batel',
    const: 'VivaReal',
    est: 'em_obras',
    ent: '2026',
    pad: 'Compacto · 1 quarto',
    preco: 445000,
    m2Min: 38,
    m2Max: 38,
    pm2: 11711,
    alug: 53.5,
    vagas: 0,
    regMed: 11250,
    itbi: 10012,
    delta: 4.1,
    comps: 29,
    near: [
      [260, 'Estação-Tubo Bento Viana', 'transporte'],
      [340, 'Shopping Curitiba', 'comercio'],
      [480, 'Praça do Japão', 'parque'],
    ],
    url: 'https://www.vivareal.com.br/imovel/studio-1-quarto-batel-curitiba-38m2-venda-RS445000-id-2691045210/',
    qa: {
      id: '2691045210',
      source: 'VivaReal',
      condMes: 520,
      condM2: 13.68,
      iptuMes: 95,
      alugMes: 2650,
      hasGas: false,
      daysListed: 52,
      itbiRate: 0.027,
      walkScore: 90,
      osmSource: 'regional_gis',
      osmPois: [
        { name: 'Estação-Tubo Bento Viana', cat: 'transporte', distM: 260, walkMin: 3 },
        { name: 'Shopping Curitiba', cat: 'comercio', distM: 340, walkMin: 4 },
        { name: 'Praça do Japão', cat: 'parque', distM: 480, walkMin: 6 },
      ],
      extractedFields: {
        preco: 'real',
        area: 'real',
        condominio: 'real',
        iptu: 'estimado',
        vagas: 'real',
        entorno: 'real',
      },
      signals: [],
      visualAudit: { engine: 'heuristic', suggestedReformaItems: ['pintura', 'box', 'piso', 'marcenaria'] },
      _userEdited: false,
    },
    _dataOrigin: 'catalog',
  },
  {
    nome: 'Apartamento 2 Quartos · Rua Vergueiro',
    cidade: 'São Paulo',
    bairro: 'Vila Mariana',
    slug: 'vila-mariana-sp',
    end: 'Rua Vergueiro, 2890 · Vila Mariana',
    const: 'Loft',
    est: 'pronto',
    ent: 'Pronto',
    pad: 'Médio-alto · 2 quartos',
    preco: 840000,
    m2Min: 68,
    m2Max: 68,
    pm2: 12353,
    alug: 74.0,
    vagas: 1,
    regMed: 13850,
    itbi: 12326,
    delta: -10.8,
    comps: 51,
    near: [
      [310, 'Metrô Vila Mariana', 'transporte'],
      [250, 'Hortifruti Natural da Terra', 'mercado'],
      [620, 'Parque da Aclimação', 'parque'],
    ],
    url: 'https://loft.com.br/imovel/apartamento-vila-mariana-sao-paulo-2-quartos-68m2/1928374',
    qa: {
      id: '1928374',
      source: 'Loft',
      condMes: 920,
      condM2: 13.53,
      iptuMes: 230,
      alugMes: 4950,
      hasGas: true,
      daysListed: 19,
      itbiRate: 0.03,
      walkScore: 91,
      osmSource: 'regional_gis',
      osmPois: [
        { name: 'Metrô Vila Mariana', cat: 'transporte', distM: 310, walkMin: 4 },
        { name: 'Natural da Terra', cat: 'mercado', distM: 250, walkMin: 3 },
        { name: 'Parque da Aclimação', cat: 'parque', distM: 620, walkMin: 8 },
      ],
      extractedFields: {
        preco: 'real',
        area: 'real',
        condominio: 'real',
        iptu: 'real',
        vagas: 'real',
        entorno: 'real',
      },
      signals: [],
      visualAudit: { engine: 'heuristic', suggestedReformaItems: ['pintura', 'box', 'marcenaria'] },
      _userEdited: false,
    },
    _dataOrigin: 'catalog',
  },
  {
    nome: 'Apartamento 3 Quartos · Rua Pernambuco',
    cidade: 'Belo Horizonte',
    bairro: 'Savassi / Lourdes',
    slug: 'belo-horizonte-mg',
    end: 'Rua Pernambuco, 1080 · Savassi',
    const: 'Imovelweb',
    est: 'pronto',
    ent: 'Pronto',
    pad: 'Alto padrão · 3 quartos',
    preco: 1120000,
    m2Min: 102,
    m2Max: 102,
    pm2: 10980,
    alug: 50.5,
    vagas: 2,
    regMed: 9850,
    itbi: 8766,
    delta: 11.5,
    comps: 34,
    near: [
      [350, 'Praça da Savassi', 'comercio'],
      [290, 'Supernosso Savassi', 'mercado'],
      [540, 'Praça da Liberdade', 'cultura'],
    ],
    url: 'https://www.imovelweb.com.br/propriedades/apartamento-3-quartos-savassi-belo-horizonte-102m2-2984120312.html',
    qa: {
      id: '2984120312',
      source: 'Imovelweb',
      condMes: 1580,
      condM2: 15.49,
      iptuMes: 410,
      alugMes: 5200,
      hasGas: true,
      daysListed: 88,
      itbiRate: 0.03,
      walkScore: 89,
      osmSource: 'regional_gis',
      osmPois: [
        { name: 'Praça da Savassi', cat: 'comercio', distM: 350, walkMin: 4 },
        { name: 'Supernosso Savassi', cat: 'mercado', distM: 290, walkMin: 4 },
        { name: 'Praça da Liberdade', cat: 'cultura', distM: 540, walkMin: 7 },
      ],
      extractedFields: {
        preco: 'real',
        area: 'real',
        condominio: 'real',
        iptu: 'real',
        vagas: 'real',
        entorno: 'real',
      },
      signals: [],
      visualAudit: { engine: 'heuristic', suggestedReformaItems: ['pintura', 'box', 'marcenaria'] },
      _userEdited: false,
    },
    _dataOrigin: 'catalog',
  },
  {
    nome: 'Apartamento 2 Quartos · Agronômica Beira-Mar',
    cidade: 'Florianópolis',
    bairro: 'Agronômica',
    slug: 'florianopolis-sc',
    end: 'Rua Rui Barbosa, 640 · Agronômica',
    const: 'OLX',
    est: 'pronto',
    ent: 'Pronto',
    pad: 'Médio-alto · 2 quartos',
    preco: 870000,
    m2Min: 74,
    m2Max: 74,
    pm2: 11757,
    alug: 64.5,
    vagas: 1,
    regMed: 12350,
    itbi: 10991,
    delta: -4.8,
    comps: 26,
    near: [
      [440, 'Beira-Mar Norte', 'parque'],
      [380, 'Angeloni Beira-Mar', 'mercado'],
      [610, 'Hospital Infantil Joana de Gusmão', 'saude'],
    ],
    url: 'https://sc.olx.com.br/florianopolis-e-regiao/imoveis/apartamento-2-quartos-agronomica-florianopolis-74m2-1342987612',
    qa: {
      id: '1342987612',
      source: 'OLX',
      condMes: 790,
      condM2: 10.68,
      iptuMes: 185,
      alugMes: 4850,
      hasGas: true,
      daysListed: 24,
      itbiRate: 0.02,
      walkScore: 85,
      osmSource: 'regional_gis',
      osmPois: [
        { name: 'Beira-Mar Norte', cat: 'parque', distM: 440, walkMin: 5 },
        { name: 'Angeloni Beira-Mar', cat: 'mercado', distM: 380, walkMin: 5 },
      ],
      extractedFields: {
        preco: 'real',
        area: 'real',
        condominio: 'real',
        iptu: 'real',
        vagas: 'real',
        entorno: 'real',
      },
      signals: [],
      visualAudit: { engine: 'heuristic', suggestedReformaItems: ['pintura', 'box', 'marcenaria'] },
      _userEdited: false,
    },
    _dataOrigin: 'catalog',
  },
  {
    nome: 'Portugal 740 · Av. Portugal (Próx. Shopping ABC)',
    cidade: 'Santo André',
    bairro: 'Jardim Bela Vista',
    slug: 'santo-andre-sp',
    end: 'Av. Portugal, 740 · Jardim Bela Vista',
    const: 'Chaves na Mão',
    est: 'lancamento',
    ent: 'Lançamento 2029',
    pad: 'Alto padrão · 3 a 4 suítes',
    preco: 2250000,
    m2Min: 150,
    m2Max: 343,
    pm2: 15000,
    alug: 58.0,
    vagas: 3,
    regMed: 11200,
    itbi: 9968,
    delta: 33.9,
    comps: 32,
    near: [
      [320, 'Shopping ABC', 'comercio'],
      [480, 'Parque Central de Santo André', 'parque'],
      [410, 'Hospital e Maternidade Brasil', 'saude'],
    ],
    url: 'https://www.chavesnamao.com.br/lancamento/lancamento-na-av-portugal-proximo-ao-shopping-abc-apartamentos-de-150-a-343-m-com-ate-4-suites-e-6-vagas/id-48257576/',
    qa: {
      id: '48257576',
      source: 'Chaves na Mão',
      condMes: 1650,
      condM2: 11.0,
      iptuMes: 480,
      alugMes: 8700,
      hasGas: true,
      daysListed: 14,
      itbiRate: 0.02,
      walkScore: 88,
      osmSource: 'regional_gis',
      osmPois: [
        { name: 'Shopping ABC', cat: 'comercio', distM: 320, walkMin: 4 },
        { name: 'Hospital Brasil', cat: 'saude', distM: 410, walkMin: 5 },
        { name: 'Parque Central', cat: 'parque', distM: 480, walkMin: 6 },
        { name: 'Smart Fit Av. Portugal', cat: 'academia', distM: 260, walkMin: 3 },
      ],
      extractedFields: {
        preco: 'real',
        area: 'real',
        condominio: 'estimado',
        iptu: 'estimado',
        vagas: 'real',
        entorno: 'real',
      },
      signals: [],
      visualAudit: { engine: 'heuristic', suggestedReformaItems: ['piso', 'marcenaria', 'box', 'eletrica'] },
      _userEdited: false,
    },
    _dataOrigin: 'catalog',
  },
];
