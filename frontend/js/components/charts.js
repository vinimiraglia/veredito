/**
 * Veredito — Visualizações adaptadas ao Design System Magie
 */

import { formatBRL, clamp } from '../engine/valuation.js';

export function renderFairPriceGauge(evaluation) {
  const { valuation, property, negotiation } = evaluation;
  const minDomain = Math.min(valuation.fairMin, property.preco, negotiation.openOffer) * 0.94;
  const maxDomain = Math.max(valuation.fairMax, property.preco) * 1.05;
  const span = Math.max(1, maxDomain - minDomain);

  const pct = (v) => clamp(((v - minDomain) / span) * 100, 2, 98).toFixed(2);
  const fairLeft = pct(valuation.fairMin);
  const fairWidth = Math.max(4, Number(pct(valuation.fairMax)) - Number(fairLeft)).toFixed(2);
  const midPos = pct(valuation.fairMid);
  const askPos = pct(property.preco);
  const targetPos = pct(negotiation.anchorOffer);

  const askColor = valuation.faixaCode === 'above'
    ? 'var(--destructive)'
    : valuation.faixaCode === 'below'
      ? 'var(--leaf-deep)'
      : 'var(--ink)';

  return `
    <div class="gauge-wrap">
      <div class="gauge-track">
        <div class="gauge-fair-band" style="left:${fairLeft}%;width:${fairWidth}%;"></div>
        <div class="gauge-mid-tick" style="left:${midPos}%;"></div>
        <div class="gauge-marker gauge-marker-target" style="left:${targetPos}%;">
          <span class="gauge-tag gauge-tag-bottom">Alvo ${formatBRL(negotiation.anchorOffer)}</span>
        </div>
        <div class="gauge-marker gauge-marker-ask" style="left:${askPos}%;--marker-color:${askColor};">
          <span class="gauge-tag gauge-tag-top">Pedido ${formatBRL(property.preco)}</span>
        </div>
      </div>
      <div class="gauge-legend">
        <span>Mínimo justo <strong>${formatBRL(valuation.fairMin)}</strong></span>
        <span>Justo hedônico <strong>${formatBRL(valuation.fairMid)}</strong></span>
        <span>Teto justo <strong>${formatBRL(valuation.fairMax)}</strong></span>
      </div>
    </div>
  `;
}

export function renderCashBreakdownBar(cash) {
  const total = Math.max(1, cash.totalCaixaHoje);
  const parts = [
    { label: 'Entrada líquida', val: cash.entradaLiquida, color: '#3B8D42' },
    { label: `ITBI (${(cash.itbiRate * 100).toFixed(1).replace('.', ',')}%)`, val: cash.itbiTotal, color: '#2573A8' },
    { label: 'Cartório & Banco', val: cash.cartorioRegistro + cash.taxaBancaria, color: '#73C578' },
    { label: 'Reforma inicial', val: cash.reformaTotal, color: '#C5BEAC' },
  ].filter((p) => p.val > 0);

  return `
    <div>
      <div class="seg-bar">
        ${parts.map((p) => `<div class="seg-bar-slice" style="width:${((p.val / total) * 100).toFixed(2)}%;background:${p.color};"></div>`).join('')}
      </div>
      <div class="seg-legend">
        ${parts.map((p) => `
          <div class="seg-legend-item">
            <span class="seg-dot" style="background:${p.color};"></span>
            <span>${p.label}</span>
            <span class="seg-val">${formatBRL(p.val)}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

export function renderBuyVsRentChart(rental) {
  const maxVal = Math.max(1, rental.equity5y, rental.rentInv5y);
  const eqPct = Math.round((rental.equity5y / maxVal) * 100);
  const rentPct = Math.round((rental.rentInv5y / maxVal) * 100);
  const buyWins = rental.equity5y >= rental.rentInv5y;

  return `
    <div class="bvr-bars">
      <div>
        <div class="bvr-head">
          <span>Patrimônio comprando (5a)</span>
          <strong class="${buyWins ? 'text-primary' : ''}">${formatBRL(rental.equity5y)}</strong>
        </div>
        <div class="bvr-track"><div class="bvr-fill ${buyWins ? 'bvr-fill-accent' : ''}" style="width:${eqPct}%;"></div></div>
      </div>
      <div>
        <div class="bvr-head">
          <span>Alugando + CDI 10,5% líq. (5a)</span>
          <strong class="${!buyWins ? 'text-primary' : ''}">${formatBRL(rental.rentInv5y)}</strong>
        </div>
        <div class="bvr-track"><div class="bvr-fill ${!buyWins ? 'bvr-fill-accent' : ''}" style="width:${rentPct}%;"></div></div>
      </div>
      <div class="bvr-foot">
        <span>Break-even: <strong>${rental.breakEvenYears} anos</strong></span>
        <span>Valorização base: <strong>5,5% a.a.</strong></span>
      </div>
    </div>
  `;
}

export function renderMarketBreakdownBar(poles) {
  const total = Math.max(1, poles.length);
  const buckets = [
    { label: 'Prime (> R$ 13k/m²)', count: poles.filter((p) => p.pm2 > 13000).length, color: '#308639' },
    { label: 'Alto (R$ 10k–13k)', count: poles.filter((p) => p.pm2 >= 10000 && p.pm2 <= 13000).length, color: '#80CD82' },
    { label: 'Intermediário (8k–10k)', count: poles.filter((p) => p.pm2 >= 8000 && p.pm2 < 10000).length, color: '#80C1E1' },
    { label: 'Entrada (< R$ 8k/m²)', count: poles.filter((p) => p.pm2 < 8000).length, color: '#CFC8B6' },
  ];

  return `
    <div>
      <div class="seg-bar">
        ${buckets.map((b) => `<div class="seg-bar-slice" style="width:${((b.count / total) * 100).toFixed(2)}%;background:${b.color};"></div>`).join('')}
      </div>
      <div class="market-legend">
        ${buckets.map((b) => `
          <div class="market-legend-item">
            <span class="seg-dot" style="background:${b.color};"></span>
            <span>${b.label}</span>
            <strong>${Math.round((b.count / total) * 100)}% (${b.count})</strong>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}
