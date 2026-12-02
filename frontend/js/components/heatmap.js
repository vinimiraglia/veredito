/**
 * Veredito — Mapa de Calor por Rua (ITBI Real vs Pedido) em Light Botanical Glass
 * Visualiza os principais eixos/ruas do bairro por faixa real de escritura ITBI/m².
 */

const HEAT_STYLE = {
  oportunidade: { label: 'Oportunidade', stroke: '#3b8d42', glow: 'rgba(59,141,66,0.22)', pillBg: 'rgba(223,242,220,0.9)', pillColor: '#225827' },
  justo: { label: 'Faixa justa', stroke: '#66b36a', glow: 'rgba(102,179,106,0.20)', pillBg: 'rgba(232,246,232,0.9)', pillColor: '#2d7033' },
  aquecido: { label: 'Aquecido', stroke: '#d98a1c', glow: 'rgba(217,138,28,0.20)', pillBg: 'rgba(254,242,216,0.92)', pillColor: '#8c5308' },
  premium: { label: 'Micro-eixo premium', stroke: '#c9543b', glow: 'rgba(201,84,59,0.20)', pillBg: 'rgba(253,230,224,0.92)', pillColor: '#992e1b' },
};

function escHeat(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtBrlHeat(v) {
  return `R$ ${Math.round(Number(v) || 0).toLocaleString('pt-BR')}`;
}

export function renderStreetHeatmapWidget(heatmap, selectedIdx = 0) {
  if (!heatmap || !Array.isArray(heatmap.streets) || heatmap.streets.length === 0) return '';
  const streets = heatmap.streets;
  const activeIdx = Math.max(0, Math.min(streets.length - 1, selectedIdx));
  const activeSt = streets[activeIdx];
  const activeMeta = HEAT_STYLE[activeSt.heatTier] || HEAT_STYLE.justo;

  const W = 460;
  const H = 248;

  const corridorsSvg = streets.map((st, idx) => {
    const meta = HEAT_STYLE[st.heatTier] || HEAT_STYLE.justo;
    const x2 = st.x + st.dx;
    const y2 = st.y + st.dy;
    const mx = (st.x + x2) / 2;
    const my = (st.y + y2) / 2;
    const isSel = idx === activeIdx;
    const shortName = st.name.length > 26 ? `${st.name.slice(0, 25)}…` : st.name;

    return `
      <g class="heat-corridor ${isSel ? 'is-selected' : ''}" data-heat-idx="${idx}">
        <line x1="${st.x}" y1="${st.y}" x2="${x2}" y2="${y2}" stroke="${meta.glow}" stroke-width="${isSel ? 22 : 16}" stroke-linecap="round" />
        <line x1="${st.x}" y1="${st.y}" x2="${x2}" y2="${y2}" stroke="${meta.stroke}" stroke-width="${isSel ? 6 : 4}" stroke-linecap="round" stroke-opacity="${isSel ? 1 : 0.84}" />
        <rect x="${(mx - 62).toFixed(1)}" y="${(my - 13).toFixed(1)}" width="124" height="24" rx="12" fill="rgba(255,255,255,0.92)" stroke="${isSel ? meta.stroke : 'rgba(20,28,21,0.12)'}" stroke-width="${isSel ? 1.8 : 1}" />
        <text x="${mx.toFixed(1)}" y="${(my - 2).toFixed(1)}" text-anchor="middle" font-size="8.6" font-weight="700" fill="#18201a">${escHeat(shortName)}</text>
        <text x="${mx.toFixed(1)}" y="${(my + 8).toFixed(1)}" text-anchor="middle" font-size="8.3" font-weight="700" fill="${meta.pillColor}">ITBI ${fmtBrlHeat(st.itbiPm2)}/m²</text>
        ${st.isPropertyStreet ? `<circle cx="${(st.x + 12).toFixed(1)}" cy="${st.y}" r="6" fill="#479c4d" stroke="#ffffff" stroke-width="2" />` : ''}
      </g>
    `;
  }).join('');

  return `
    <div class="heatmap-shell" data-heatmap-root>
      <div class="heatmap-legend-row">
        <div class="heatmap-legend-dots">
          <span><i style="background:#3b8d42"></i>Oportunidade</span>
          <span><i style="background:#66b36a"></i>Justo</span>
          <span><i style="background:#d98a1c"></i>Aquecido</span>
          <span><i style="background:#c9543b"></i>Premium</span>
        </div>
        <span class="minimap-source-pill">
          ${heatmap.csvImportedCount > 0 ? `✓ ${heatmap.csvImportedCount} escrituras CSV Prefeitura` : `${heatmap.totalTx12m} escrituras ITBI (12m)`}
        </span>
      </div>

      <div class="heatmap-canvas-box">
        <svg viewBox="0 0 ${W} ${H}" class="heatmap-svg" role="img" aria-label="Mapa de calor por rua baseado em escrituras ITBI">
          <defs>
            <linearGradient id="hmBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="rgba(255,255,255,0.92)" />
              <stop offset="100%" stop-color="rgba(241,237,225,0.78)" />
            </linearGradient>
            <pattern id="hmBlocks" width="32" height="32" patternUnits="userSpaceOnUse">
              <rect x="4" y="4" width="24" height="24" rx="5" fill="rgba(45,112,51,0.035)" stroke="rgba(20,28,21,0.045)" stroke-width="0.8" />
            </pattern>
          </defs>
          <rect width="${W}" height="${H}" rx="18" fill="url(#hmBg)" />
          <rect width="${W}" height="${H}" rx="18" fill="url(#hmBlocks)" />
          ${corridorsSvg}
        </svg>

        <div class="heatmap-hud">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <strong style="font-size:14px;color:var(--fg);">${escHeat(activeSt.name)}</strong>
              ${activeSt.isPropertyStreet ? '<span class="comp-status-pill" style="margin-left:6px;">Rua deste imóvel</span>' : ''}
            </div>
            <span class="comp-status-pill" style="background:${activeMeta.pillBg};color:${activeMeta.pillColor};">${activeMeta.label}</span>
          </div>
          <div class="heatmap-hud-metrics">
            <div><span>ITBI Escritura</span><strong>${fmtBrlHeat(activeSt.itbiPm2)}/m²</strong></div>
            <div><span>Pedido Anúncio</span><strong>${fmtBrlHeat(activeSt.askPm2)}/m²</strong></div>
            <div><span>Spread real</span><strong class="text-primary">${activeSt.spreadPct}%</strong></div>
            <div><span>12 meses</span><strong>${activeSt.txCount} tx · +${activeSt.trend12mPct}%</strong></div>
          </div>
        </div>
      </div>

      <div class="itbi-stats-strip">
        <div class="itbi-quartiles-row">
          <div class="topic-metric-pill"><span>ITBI P25 (Piso real)</span><strong>${fmtBrlHeat(heatmap.p25ItbiPm2)}/m²</strong></div>
          <div class="topic-metric-pill"><span>Mediana ITBI (P50)</span><strong class="text-primary">${fmtBrlHeat(heatmap.medianItbiPm2)}/m²</strong></div>
          <div class="topic-metric-pill"><span>ITBI P75 (Teto real)</span><strong>${fmtBrlHeat(heatmap.p75ItbiPm2)}/m²</strong></div>
        </div>
        ${Array.isArray(heatmap.series24m) && heatmap.series24m.length ? (() => {
          const vals = heatmap.series24m.map((s) => s.itbiPm2);
          const minV = Math.min(...vals) * 0.94;
          const maxV = Math.max(...vals);
          const span = Math.max(1, maxV - minV);
          return `
            <div class="itbi-spark24">
              <div class="itbi-spark24-head">
                <span>Evolução Escritura ITBI (24m · sem outliers IQR)</span>
                <strong class="text-primary">${fmtBrlHeat(vals[0])} → ${fmtBrlHeat(vals[vals.length - 1])}/m²</strong>
              </div>
              <div class="itbi-spark24-bars">
                ${heatmap.series24m.map((pt, i) => {
                  const h = Math.max(22, Math.round(((pt.itbiPm2 - minV) / span) * 100));
                  const isLast = i === heatmap.series24m.length - 1;
                  return `
                    <div class="itbi-spark24-col">
                      <div class="itbi-spark24-bar ${isLast ? 'is-latest' : ''}" style="height:${h}%;" title="${escHeat(pt.period)}: ${fmtBrlHeat(pt.itbiPm2)}/m²"></div>
                      <span>${escHeat(pt.period.replace('202', '2'))}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        })() : ''}
      </div>

      <div class="comps-box">
        <div class="comps-head">
          <span>Escrituras ITBI recentes · ${escHeat(heatmap.bairro)}</span>
          <label class="itbi-csv-upload-btn" title="Importar planilha CSV de ITBI da Prefeitura (ex: Prefeitura de SP)">
            <input type="file" id="itbi-csv-input" accept=".csv,text/csv" hidden />
            <span>+ Importar CSV Prefeitura</span>
          </label>
        </div>
        <table class="comps-table">
          <thead>
            <tr><th>Logradouro / Data</th><th>Área</th><th>Escritura ITBI</th><th>vs Pedido</th></tr>
          </thead>
          <tbody>
            ${(heatmap.transactions || []).slice(0, 5).map((tx) => `
              <tr>
                <td><strong>${escHeat(tx.street)}</strong><div style="font-size:11px;color:var(--muted-fg);">${escHeat(tx.date)} · ${escHeat(tx.source)}</div></td>
                <td class="mono">${tx.area}m²</td>
                <td class="mono"><strong>${fmtBrlHeat(tx.deedPm2)}/m²</strong><div style="font-size:11px;color:var(--muted-fg);">${fmtBrlHeat(tx.deedValue)}</div></td>
                <td class="mono" style="font-weight:700;color:${(tx.vsPropPct || 0) <= 0 ? 'var(--primary-deep)' : 'var(--muted-fg)'};">${(tx.vsPropPct || 0) > 0 ? '+' : ''}${tx.vsPropPct ?? 0}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
