/**
 * Veredito — Mini-Mapa do Entorno (Light Botanical Glass Palette — Raios 500m & 800m + Risco Hídrico)
 * Consome POIs do `/api/osm-pois` ou fallback GIS regional com interatividade total.
 */

const CAT_META = {
  transporte: { label: 'Transporte', color: '#2d7033', bg: 'rgba(71,156,77,0.16)', short: 'M' },
  parque: { label: 'Parque', color: '#3b8c42', bg: 'rgba(128,205,130,0.22)', short: 'P' },
  mercado: { label: 'Mercado', color: '#1f6f82', bg: 'rgba(126,204,224,0.24)', short: 'S' },
  saude: { label: 'Saúde', color: '#b53f2f', bg: 'rgba(211,76,59,0.14)', short: '+' },
  farmacia: { label: 'Saúde', color: '#b53f2f', bg: 'rgba(211,76,59,0.14)', short: '+' },
  educacao: { label: 'Escola', color: '#a85f14', bg: 'rgba(220,138,44,0.16)', short: 'E' },
  comercio: { label: 'Comércio', color: '#456b74', bg: 'rgba(69,107,116,0.15)', short: 'C' },
  cultura: { label: 'Cultura', color: '#6b4c8c', bg: 'rgba(107,76,140,0.14)', short: 'A' },
  gastronomia: { label: 'Gastronomia', color: '#9c5a18', bg: 'rgba(156,90,24,0.14)', short: 'G' },
};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeCat(cat = '') {
  const c = String(cat).toLowerCase();
  if (c === 'farmacia') return 'saude';
  return CAT_META[c] ? c : 'comercio';
}

export function buildEnrichedPois(prop, neighborhood) {
  const raw = Array.isArray(prop?.qa?.osmPois) ? prop.qa.osmPois : [];
  const list = raw.map((p, idx) => ({
    name: p.name,
    cat: normalizeCat(p.cat),
    distM: Math.max(80, Math.min(820, Number(p.distM) || 350)),
    walkMin: Math.max(1, Number(p.walkMin) || Math.round((Number(p.distM) || 350) / 80)),
    bearingDeg: Number.isFinite(Number(p.bearingDeg)) ? Number(p.bearingDeg) : (40 + idx * 67) % 360,
  }));

  // Ensure at least 4 useful neighborhood anchors exist on the mini-map even in pure offline mode
  const existingCats = new Set(list.map((p) => p.cat));
  const nbName = neighborhood?.name || prop?.bairro || 'Bairro';
  const baseDist = Math.min(680, Math.max(240, Number(neighborhood?.st_m) || 460));

  const defaults = [
    { cat: 'transporte', name: neighborhood?.st || 'Eixo de transporte', distM: baseDist, bearingDeg: 38 },
    { cat: 'mercado', name: `Mercado & Padaria · ${nbName}`, distM: Math.max(180, baseDist - 140), bearingDeg: 132 },
    { cat: 'parque', name: `Praça / Área Verde · ${nbName}`, distM: Math.min(760, baseDist + 85), bearingDeg: 224 },
    { cat: 'saude', name: `Farmácia & Clínica · ${nbName}`, distM: Math.max(210, baseDist - 70), bearingDeg: 306 },
    { cat: 'educacao', name: `Escola & Serviços · ${nbName}`, distM: Math.min(790, baseDist + 135), bearingDeg: 176 },
  ];

  for (const d of defaults) {
    if (list.length >= 6) break;
    if (!existingCats.has(d.cat)) {
      list.push({ ...d, walkMin: Math.max(1, Math.round(d.distM / 80)) });
      existingCats.add(d.cat);
    }
  }
  return list.slice(0, 10);
}

/**
 * Render interactive SVG Light Botanical Glass Mini-Map with 500m & 800m rings.
 */
export function renderNeighborhoodMiniMap(prop, neighborhood, activeFilter = 'todos') {
  const pois = buildEnrichedPois(prop, neighborhood);
  const filtered = activeFilter === 'todos' ? pois : pois.filter((p) => p.cat === activeFilter);
  const flood = neighborhood?.flood === 1;
  const osmSource = prop?.qa?.osmSource === 'osm_live' ? 'OSM Live' : 'GIS Auditado';

  const W = 440;
  const H = 264;
  const cx = W / 2;
  const cy = H / 2 + 4;
  const maxR = 104; // represents 850m
  const r500 = (500 / 850) * maxR;
  const r800 = (800 / 850) * maxR;

  const pinsSvg = filtered.map((poi, idx) => {
    const meta = CAT_META[poi.cat] || CAT_META.comercio;
    const rad = ((poi.bearingDeg - 90) * Math.PI) / 180;
    const distR = Math.min(maxR - 8, Math.max(22, (poi.distM / 850) * maxR));
    const px = Number((cx + Math.cos(rad) * distR).toFixed(1));
    const py = Number((cy + Math.sin(rad) * distR).toFixed(1));
    const shortName = poi.name.length > 22 ? `${poi.name.slice(0, 21)}…` : poi.name;

    return `
      <g class="minimap-pin" data-poi-idx="${idx}" data-poi-name="${esc(poi.name)}" data-poi-meta="${esc(`${meta.label} · ${poi.distM}m (~${poi.walkMin} min a pé)`)}">
        <line x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="${meta.color}" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="3 3" />
        <circle cx="${px}" cy="${py}" r="12" fill="${meta.bg}" />
        <circle cx="${px}" cy="${py}" r="7.5" fill="#ffffff" stroke="${meta.color}" stroke-width="2" />
        <text x="${px}" y="${py + 3}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${meta.color}">${meta.short}</text>
        <title>${esc(poi.name)} (${poi.distM}m · ${poi.walkMin} min a pé)</title>
        ${idx < 3 ? `<text x="${px}" y="${py > cy ? py + 20 : py - 13}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#233026" class="minimap-pin-lbl">${esc(shortName)}</text>` : ''}
      </g>
    `;
  }).join('');

  const floodSvg = flood
    ? `
      <g opacity="0.85">
        <path d="M ${cx + 28} ${cy + 42} Q ${cx + 84} ${cy + 16}, ${cx + 126} ${cy + 64} Q ${cx + 92} ${cy + 104}, ${cx + 36} ${cy + 88} Z"
              fill="rgba(59, 148, 178, 0.16)" stroke="rgba(31, 111, 130, 0.45)" stroke-width="1.2" stroke-dasharray="4 3" />
        <text x="${cx + 82}" y="${cy + 68}" text-anchor="middle" font-size="9" font-weight="700" fill="#1f6f82">Zona atenção hídrica</text>
      </g>
    `
    : '';

  const filterChips = [
    { key: 'todos', label: `Todos (${pois.length})` },
    { key: 'transporte', label: 'Transporte' },
    { key: 'mercado', label: 'Mercado' },
    { key: 'parque', label: 'Parque' },
    { key: 'saude', label: 'Saúde' },
    { key: 'educacao', label: 'Escola' },
  ];

  return `
    <div class="minimap-shell" data-minimap-root>
      <div class="minimap-toolbar">
        <div class="minimap-chips" role="tablist" aria-label="Filtrar pontos de interesse">
          ${filterChips.map((c) => `
            <button type="button" class="minimap-chip ${activeFilter === c.key ? 'is-active' : ''}" data-minimap-filter="${c.key}">
              ${c.label}
            </button>
          `).join('')}
        </div>
        <span class="minimap-source-pill">${esc(osmSource)} · 500m / 800m</span>
      </div>

      <div class="minimap-canvas-box">
        <svg viewBox="0 0 ${W} ${H}" class="minimap-svg" role="img" aria-label="Mapa de entorno do imóvel com raios de 500m e 800m">
          <defs>
            <radialGradient id="mmBg" cx="50%" cy="50%" r="58%">
              <stop offset="0%" stop-color="rgba(255,255,255,0.92)" />
              <stop offset="68%" stop-color="rgba(235,244,234,0.62)" />
              <stop offset="100%" stop-color="rgba(221,240,242,0.45)" />
            </radialGradient>
            <pattern id="mmGrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(45,112,51,0.065)" stroke-width="1" />
            </pattern>
          </defs>

          <rect x="0" y="0" width="${W}" height="${H}" rx="18" fill="url(#mmBg)" />
          <rect x="0" y="0" width="${W}" height="${H}" rx="18" fill="url(#mmGrid)" />

          <!-- Subtle diagonal urban avenues -->
          <path d="M 24 ${H - 36} Q ${cx - 40} ${cy + 12}, ${W - 22} 38" fill="none" stroke="rgba(45,112,51,0.11)" stroke-width="3" stroke-linecap="round" />
          <path d="M 52 24 Q ${cx + 22} ${cy - 8}, ${W - 44} ${H - 22}" fill="none" stroke="rgba(31,111,130,0.09)" stroke-width="2.2" stroke-linecap="round" />

          ${floodSvg}

          <!-- 800m walking ring (~10 min) -->
          <circle cx="${cx}" cy="${cy}" r="${r800.toFixed(1)}" fill="rgba(71,156,77,0.035)" stroke="rgba(45,112,51,0.22)" stroke-width="1.2" stroke-dasharray="5 4" />
          <text x="${cx + r800 - 4}" y="${cy - 6}" text-anchor="end" font-size="9.5" font-weight="600" fill="#4f6354">800m · 10 min</text>

          <!-- 500m walking ring (~6 min) -->
          <circle cx="${cx}" cy="${cy}" r="${r500.toFixed(1)}" fill="rgba(71,156,77,0.06)" stroke="rgba(45,112,51,0.34)" stroke-width="1.4" />
          <text x="${cx + r500 - 4}" y="${cy - 6}" text-anchor="end" font-size="9.5" font-weight="700" fill="#2d7033">500m · 6 min</text>

          <!-- POI pins -->
          ${pinsSvg}

          <!-- Property Center Pin -->
          <circle cx="${cx}" cy="${cy}" r="16" fill="rgba(71,156,77,0.18)" />
          <circle cx="${cx}" cy="${cy}" r="8" fill="#479c4d" stroke="#ffffff" stroke-width="2.5" />
        </svg>

        <div class="minimap-hud" data-minimap-hud>
          <span class="minimap-hud-dot"></span>
          <span data-minimap-hud-text>
            ${esc(filtered[0] ? `${filtered[0].name} · ${filtered[0].distM}m (~${filtered[0].walkMin} min a pé)` : 'Clique ou passe o cursor em um pino do entorno')}
          </span>
        </div>
      </div>

      ${flood ? '<div class="minimap-flood-note">Atenção hídrica sinalizada no GIS regional — verifique cota de garagem e histórico de drenagem na visita.</div>' : ''}
    </div>
  `;
}
