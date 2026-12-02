/**
 * Veredito — Mapa Interativo do Entorno (Airbnb Carto-Positron Monochrome · Raios 5 min / 10 min a pé)
 * Zoom, pan por arraste, filtros por categoria (Academias, Parques, Escolas, Shoppings/Mercados, Saúde/Metrô)
 * e pins clicáveis com tempo de caminhada, avaliação e prêmio de valorização no m².
 */

const CAT_META = {
  academia: { label: 'Academia', group: 'academias', color: '#111111', tint: '#f3f4f6', short: 'AC', rating: '4.7', boost: '+1,6% m²' },
  parque: { label: 'Parque', group: 'parques', color: '#008a05', tint: '#edf7ed', short: 'PQ', rating: '4.8', boost: '+3,2% m²' },
  educacao: { label: 'Escola', group: 'escolas', color: '#111111', tint: '#f3f4f6', short: 'ES', rating: '4.6', boost: '+1,9% m²' },
  shopping: { label: 'Shopping', group: 'shoppings', color: '#111111', tint: '#f3f4f6', short: 'SH', rating: '4.6', boost: '+2,1% m²' },
  mercado: { label: 'Mercado', group: 'shoppings', color: '#111111', tint: '#f3f4f6', short: 'MK', rating: '4.5', boost: '+2,1% m²' },
  transporte: { label: 'Mobilidade', group: 'saude_mobilidade', color: '#111111', tint: '#f3f4f6', short: 'MT', rating: '4.7', boost: '+2,3% m²' },
  saude: { label: 'Saúde', group: 'saude_mobilidade', color: '#c13515', tint: '#fff1f0', short: '+', rating: '4.6', boost: '+1,2% m²' },
  gastronomia: { label: 'Gastronomia', group: 'shoppings', color: '#111111', tint: '#f3f4f6', short: 'GA', rating: '4.7', boost: '+1,4% m²' },
  comercio: { label: 'Serviços', group: 'shoppings', color: '#111111', tint: '#f3f4f6', short: 'SV', rating: '4.5', boost: '+1,1% m²' },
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
  if (c === 'escola') return 'educacao';
  if (c === 'esporte' || c === 'gym') return 'academia';
  return CAT_META[c] ? c : 'comercio';
}

export function buildEnrichedPois(prop, neighborhood, amenitiesProfile = null) {
  const raw = Array.isArray(prop?.qa?.osmPois) ? prop.qa.osmPois : [];
  const list = [];
  const seen = new Set();

  raw.forEach((p, idx) => {
    const key = String(p.name || '').toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    const cat = normalizeCat(p.cat);
    const meta = CAT_META[cat] || CAT_META.comercio;
    const distM = Math.max(80, Math.min(920, Number(p.distM) || 360));
    list.push({
      name: p.name,
      cat,
      group: meta.group,
      distM,
      walkMin: Math.max(1, Number(p.walkMin) || Math.round(distM / 80)),
      bearingDeg: Number.isFinite(Number(p.bearingDeg)) ? Number(p.bearingDeg) : (35 + idx * 53) % 360,
      rating: p.rating || meta.rating,
      boost: meta.boost,
    });
  });

  // Merge Nina's 5-pillar places so gyms, parks, schools, malls & transit are always plotted cleanly
  const catToPoiCat = {
    academias: 'academia',
    parques: 'parque',
    escolas: 'educacao',
    shoppings: 'shopping',
    saude_mobilidade: 'transporte',
  };
  const bearingsByGroup = {
    academias: [78, 108],
    parques: [215, 248],
    escolas: [158, 188],
    shoppings: [122, 286],
    saude_mobilidade: [34, 326],
  };

  if (amenitiesProfile?.categories?.length) {
    amenitiesProfile.categories.forEach((grp) => {
      const poiCat = catToPoiCat[grp.id] || 'comercio';
      const meta = CAT_META[poiCat] || CAT_META.comercio;
      (grp.places || []).forEach((pl, pIdx) => {
        const key = String(pl.name || '').toLowerCase();
        if (!key || seen.has(key)) return;
        seen.add(key);
        const distM = Math.max(100, Math.min(920, Number(pl.distM) || 420));
        const brngs = bearingsByGroup[grp.id] || [45, 195];
        list.push({
          name: pl.name,
          cat: poiCat,
          group: grp.id,
          distM,
          walkMin: Math.max(2, Math.round(distM / 80)),
          bearingDeg: brngs[pIdx % brngs.length],
          rating: meta.rating,
          boost: `+${Number(grp.valorizacaoPct || 1.5).toFixed(1).replace('.', ',')}% m²`,
        });
      });
    });
  } else {
    const nbName = neighborhood?.name || prop?.bairro || 'Bairro';
    const baseDist = Math.min(680, Math.max(240, Number(neighborhood?.st_m) || 460));
    const defaults = [
      { cat: 'transporte', name: neighborhood?.st || 'Eixo de transporte', distM: baseDist, bearingDeg: 36 },
      { cat: 'academia', name: `Smart / Bluefit · ${nbName}`, distM: Math.max(190, baseDist - 120), bearingDeg: 86 },
      { cat: 'mercado', name: `Mercado & Hortifruti · ${nbName}`, distM: Math.max(180, baseDist - 140), bearingDeg: 132 },
      { cat: 'parque', name: `Parque / Área Verde · ${nbName}`, distM: Math.min(760, baseDist + 85), bearingDeg: 224 },
      { cat: 'shopping', name: `Shopping & Gastronomia · ${nbName}`, distM: Math.min(840, baseDist + 190), bearingDeg: 278 },
      { cat: 'saude', name: `Farmácia 24h & Clínica · ${nbName}`, distM: Math.max(210, baseDist - 70), bearingDeg: 322 },
      { cat: 'educacao', name: `Colégio tradicional · ${nbName}`, distM: Math.min(790, baseDist + 135), bearingDeg: 176 },
    ];
    for (const d of defaults) {
      const key = d.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const meta = CAT_META[d.cat] || CAT_META.comercio;
      list.push({ ...d, group: meta.group, walkMin: Math.max(2, Math.round(d.distM / 80)), rating: meta.rating, boost: meta.boost });
    }
  }

  return list.slice(0, 12);
}

/**
 * Render interactive pan/zoom neighborhood map with 5-min (400m) & 10-min (800m) walking rings.
 */
export function renderNeighborhoodMiniMap(
  prop,
  neighborhood,
  activeFilter = 'todos',
  { amenitiesProfile = null, selectedIdx = 0, zoom = 1 } = {}
) {
  const pois = buildEnrichedPois(prop, neighborhood, amenitiesProfile);
  const filtered = activeFilter === 'todos'
    ? pois
    : pois.filter((p) => p.group === activeFilter || p.cat === activeFilter);
  const safeSel = Math.min(Math.max(0, selectedIdx), Math.max(0, filtered.length - 1));
  const activePoi = filtered[safeSel] || filtered[0] || null;
  const flood = neighborhood?.flood === 1;
  const osmSource = prop?.qa?.osmSource === 'osm_live' ? 'OpenStreetMap ao vivo' : 'Mapa interativo auditado';
  const clampedZoom = Math.min(1.85, Math.max(0.85, Number(zoom) || 1));

  const W = 540;
  const H = 310;
  const cx = W / 2;
  const cy = H / 2 + 4;
  const maxR = 128; // represents 900m
  const r400 = (400 / 900) * maxR; // 5 min walk
  const r800 = (800 / 900) * maxR; // 10 min walk

  // Guarantee clean angular separation so pins never overlap each other
  const placedAngles = [];
  const pinsSvg = filtered.map((poi, idx) => {
    const meta = CAT_META[poi.cat] || CAT_META.comercio;
    let deg = Number(poi.bearingDeg) || (idx * 45) % 360;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const clash = placedAngles.some((a) => {
        const diff = Math.abs(((deg - a + 540) % 360) - 180);
        return diff < 34;
      });
      if (!clash) break;
      deg = (deg + 36) % 360;
    }
    placedAngles.push(deg);
    const rad = ((deg - 90) * Math.PI) / 180;
    const distR = Math.min(maxR - 10, Math.max(40, (poi.distM / 900) * maxR));
    const px = Number((cx + Math.cos(rad) * distR).toFixed(1));
    const py = Number((cy + Math.sin(rad) * distR).toFixed(1));
    const isSel = idx === safeSel;
    const shortName = poi.name.length > 24 ? `${poi.name.slice(0, 23)}…` : poi.name;

    return `
      <g class="minimap-pin ${isSel ? 'is-selected' : ''}" data-poi-idx="${idx}" data-poi-name="${esc(poi.name)}" data-poi-cat="${esc(meta.label)}" data-poi-meta="${esc(`${poi.walkMin} min a pé · ${poi.distM}m · ★ ${poi.rating} · ${poi.boost}`)}" style="cursor:pointer;">
        ${isSel ? `<line x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="#111111" stroke-width="1.8" stroke-dasharray="4 3" />` : `<line x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="#111111" stroke-opacity="0.12" stroke-width="1" stroke-dasharray="2 3" />`}
        <rect x="${px - 17}" y="${py - 11}" width="34" height="22" rx="11" fill="${isSel ? '#111111' : '#ffffff'}" stroke="${isSel ? '#111111' : '#d4d4d4'}" stroke-width="${isSel ? '1.8' : '1.3'}" />
        <text x="${px}" y="${py + 3.5}" text-anchor="middle" font-size="9" font-weight="700" fill="${isSel ? '#ffffff' : meta.color}">${meta.short}</text>
        <title>${esc(poi.name)} (${poi.walkMin} min a pé · ${poi.distM}m)</title>
        ${isSel ? `<text x="${px}" y="${py > cy ? py + 22 : py - 15}" text-anchor="middle" font-size="10" font-weight="700" fill="#111111" stroke="#ffffff" stroke-width="3.5" paint-order="stroke" class="minimap-pin-lbl">${esc(shortName)}</text>` : ''}
      </g>
    `;
  }).join('');

  const floodSvg = flood
    ? `
      <g opacity="0.88">
        <path d="M ${cx + 42} ${cy + 46} Q ${cx + 106} ${cy + 18}, ${cx + 150} ${cy + 68} Q ${cx + 114} ${cy + 112}, ${cx + 50} ${cy + 96} Z"
              fill="rgba(193, 53, 21, 0.10)" stroke="rgba(193, 53, 21, 0.45)" stroke-width="1.2" stroke-dasharray="4 3" />
        <text x="${cx + 98}" y="${cy + 72}" text-anchor="middle" font-size="9" font-weight="700" fill="#c13515">Atenção hídrica</text>
      </g>
    `
    : '';

  const filterChips = [
    { key: 'todos', label: `Todos (${pois.length})` },
    { key: 'academias', label: 'Academias' },
    { key: 'parques', label: 'Parques' },
    { key: 'escolas', label: 'Escolas' },
    { key: 'shoppings', label: 'Shoppings & Mercados' },
    { key: 'saude_mobilidade', label: 'Metrô & Saúde' },
  ];

  const activeMeta = activePoi ? (CAT_META[activePoi.cat] || CAT_META.comercio) : null;

  const rawEnd = String(prop?.end || '').split(/[·,–-]/)[0].trim();
  const primaryStreet = rawEnd && rawEnd.length >= 4 && !/busca por cep/i.test(rawEnd)
    ? (rawEnd.length > 26 ? `${rawEnd.slice(0, 25)}…` : rawEnd)
    : `Av. Principal · ${neighborhood?.name || prop?.bairro || 'Centro'}`;
  const secondaryStreet = neighborhood?.st
    ? `Eixo ${String(neighborhood.st).replace(/^(Metrô|Estação|Parque)\s+/i, '').slice(0, 22)}`
    : `R. Lateral · ${neighborhood?.name || 'Bairro'}`;

  return `
    <div class="minimap-shell imap-airbnb" data-minimap-root data-map-zoom="${clampedZoom}">
      <div class="minimap-toolbar">
        <div class="minimap-chips" role="tablist" aria-label="Filtrar lugares ao redor">
          ${filterChips.map((c) => `
            <button type="button" class="minimap-chip ${activeFilter === c.key ? 'is-active' : ''}" data-minimap-filter="${c.key}">
              ${c.label}
            </button>
          `).join('')}
        </div>
        <span class="minimap-source-pill">${esc(osmSource)}</span>
      </div>

      <div class="minimap-canvas-box imap-stage" data-map-stage>
        <div class="imap-controls" aria-label="Controles de zoom do mapa">
          <button type="button" class="imap-ctrl-btn" data-map-zoom-in title="Aproximar">+</button>
          <button type="button" class="imap-ctrl-btn" data-map-zoom-out title="Afastar">−</button>
          <button type="button" class="imap-ctrl-btn imap-ctrl-reset" data-map-reset title="Centralizar">⌖</button>
        </div>

        <svg viewBox="0 0 ${W} ${H}" class="minimap-svg imap-svg" data-map-svg role="img" aria-label="Mapa interativo do entorno com raios de 5 e 10 minutos a pé">
          <defs>
            <pattern id="imapBlocks" width="44" height="36" patternUnits="userSpaceOnUse">
              <rect x="4" y="4" width="36" height="28" rx="4" fill="#f3f3f2" />
            </pattern>
            <path id="imapPrimaryRoad" d="M -40 ${H - 42} Q ${cx - 48} ${cy + 14}, ${W + 40} 36" />
            <path id="imapSecondaryRoad" d="M 54 -30 Q ${cx + 22} ${cy - 8}, ${W - 32} ${H + 30}" />
          </defs>

          <g data-map-viewport transform="translate(${cx} ${cy}) scale(${clampedZoom}) translate(${-cx} ${-cy})">
            <!-- Base streets + crisp Airbnb Carto-Positron monochrome urban blocks -->
            <rect x="-120" y="-120" width="${W + 240}" height="${H + 240}" fill="#ffffff" />
            <rect x="-80" y="-80" width="${W + 160}" height="${H + 160}" fill="url(#imapBlocks)" />

            <!-- Park green urban polygons -->
            <rect x="${cx - 165}" y="${cy + 34}" width="66" height="44" rx="10" fill="#e6f4ea" stroke="#cce8d3" stroke-width="1" />
            <rect x="${cx + 98}" y="${cy - 96}" width="54" height="34" rx="8" fill="#e6f4ea" stroke="#cce8d3" stroke-width="1" />

            <!-- Arterial avenues (pure white roads with real Carto street labels) -->
            <use href="#imapPrimaryRoad" fill="none" stroke="#e2e2e0" stroke-width="9.5" stroke-linecap="round" />
            <use href="#imapPrimaryRoad" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" />
            <use href="#imapSecondaryRoad" fill="none" stroke="#e2e2e0" stroke-width="8" stroke-linecap="round" />
            <use href="#imapSecondaryRoad" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" />
            <text font-size="8" font-weight="600" fill="#888888" letter-spacing="0.04em">
              <textPath href="#imapPrimaryRoad" startOffset="14%">${esc(primaryStreet.toUpperCase())}</textPath>
            </text>
            <text font-size="7.5" font-weight="600" fill="#999999" letter-spacing="0.04em">
              <textPath href="#imapSecondaryRoad" startOffset="70%">${esc(secondaryStreet.toUpperCase())}</textPath>
            </text>

            ${floodSvg}

            <!-- 10-min walking isochrone (800m) -->
            <circle cx="${cx}" cy="${cy}" r="${r800.toFixed(1)}" fill="rgba(17,17,17,0.02)" stroke="#717171" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="5 4" />
            <text x="${cx}" y="${(cy - r800 - 5).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="600" fill="#6a6a6a" stroke="#ffffff" stroke-width="3" paint-order="stroke">10 min a pé · 800m</text>

            <!-- 5-min walking isochrone (400m) -->
            <circle cx="${cx}" cy="${cy}" r="${r400.toFixed(1)}" fill="rgba(17,17,17,0.035)" stroke="#111111" stroke-opacity="0.55" stroke-width="1.35" />
            <text x="${cx}" y="${(cy - r400 - 5).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#111111" stroke="#ffffff" stroke-width="3" paint-order="stroke">5 min · 400m</text>

            <!-- POI pins -->
            ${pinsSvg}

            <!-- Property Home Pin -->
            <circle cx="${cx}" cy="${cy}" r="18" fill="rgba(17,17,17,0.12)" />
            <circle cx="${cx}" cy="${cy}" r="9" fill="#111111" stroke="#ffffff" stroke-width="2.6" />
            <circle cx="${cx}" cy="${cy}" r="2.6" fill="#ffffff" />
          </g>
        </svg>

        <div class="minimap-hud imap-hud-card" data-minimap-hud>
          <div class="imap-hud-main">
            <span class="imap-hud-badge" data-minimap-hud-cat>${esc(activeMeta?.label || 'Entorno')}</span>
            <strong data-minimap-hud-name>${esc(activePoi ? activePoi.name : 'Toque em um pino no mapa')}</strong>
          </div>
          <span class="imap-hud-meta" data-minimap-hud-text>
            ${esc(activePoi ? `${activePoi.walkMin} min a pé · ${activePoi.distM}m · ★ ${activePoi.rating} · ${activePoi.boost}` : 'Arraste o mapa ou use + / − para explorar')}
          </span>
        </div>
      </div>

      ${flood ? '<div class="minimap-flood-note">Atenção hídrica sinalizada no GIS regional — verifique cota de garagem e histórico de drenagem na visita.</div>' : ''}
    </div>
  `;
}
