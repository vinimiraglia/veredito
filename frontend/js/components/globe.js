/**
 * Veredito — Full-Bleed Dotted Brazil & Americas Live Map (Vercel BFCM Stage Style)
 * Preenche 100vw x 100vh atrás do hero, com continente em matriz de pontos nítidos,
 * arcos animados sutis entre os principais polos e marcadores safira #52B2FF clicáveis.
 */

const WORLD_POLYS = [
  // South America (high-detail outline for crisp dotted silhouette)
  [
    [-81, 10], [-76, 11], [-71, 12], [-62, 10.5], [-53, 5], [-50, 1],
    [-44, -2.5], [-38.5, -3.7], [-35, -6], [-34.8, -8.5], [-37, -11],
    [-38.5, -13], [-39, -17.5], [-40.3, -20.3], [-41, -22.5], [-43.2, -23],
    [-46.3, -24], [-48.5, -26.5], [-48.6, -28.5], [-51.5, -31.5], [-53.4, -33.7],
    [-56, -35], [-58, -38.5], [-63, -41], [-65, -45], [-68.5, -52.5], [-67, -55],
    [-73, -53], [-75, -46], [-73, -38], [-71.5, -30], [-70.5, -18], [-77, -12],
    [-81.3, -4.8], [-80, 1], [-78, 8],
  ],
  // Central / North America (horizon context)
  [
    [-125, 49], [-122, 37], [-117, 32], [-105, 20], [-96, 19], [-87, 21],
    [-83, 10], [-90, 15], [-97, 26], [-82, 25], [-80, 32], [-75, 36],
    [-70, 42], [-60, 46], [-78, 52], [-95, 58],
  ],
  // Africa western edge (horizon context)
  [
    [-17, 15], [-6, 35], [10, 37], [32, 31], [43, 12], [51, 11],
    [40, -10], [33, -26], [18, -34], [14, -22], [9, 4], [-8, 5],
  ],
];

// Brazil inner highlight polygon so Brazil glows crisper than surrounding continents
const BRAZIL_POLY = [
  [-73.8, -7.2], [-70, 1.5], [-60, 5.2], [-51.5, 4.4], [-50, 1],
  [-44, -2.5], [-38.5, -3.7], [-35, -6], [-34.8, -8.5], [-37, -11],
  [-38.5, -13], [-39, -17.5], [-40.3, -20.3], [-41, -22.5], [-43.2, -23],
  [-46.3, -24], [-48.5, -26.5], [-48.6, -28.5], [-51.5, -31.5], [-53.4, -33.7],
  [-57.6, -30.2], [-54.6, -25.5], [-57.8, -20], [-60, -16], [-65, -11], [-70, -10],
];

const ARCS = [
  ['sao-paulo-sp', 'rio-de-janeiro-rj'],
  ['sao-paulo-sp', 'curitiba-pr'],
  ['sao-paulo-sp', 'belo-horizonte-mg'],
  ['sao-paulo-sp', 'florianopolis-sc'],
  ['sao-paulo-sp', 'brasilia-df'],
  ['rio-de-janeiro-rj', 'salvador-ba'],
  ['brasilia-df', 'fortaleza-ce'],
  ['salvador-ba', 'recife-pe'],
  ['curitiba-pr', 'porto-alegre-rs'],
];

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function buildDottedMap() {
  const dots = [];
  for (let lat = -58; lat <= 56; lat += 1.45) {
    const cosL = Math.max(0.35, Math.cos((lat * Math.PI) / 180));
    const stepLon = 1.45 / cosL;
    for (let lon = -125; lon <= 45; lon += stepLon) {
      const inBrazil = pointInPoly(lon, lat, BRAZIL_POLY);
      if (inBrazil) {
        dots.push({ lat, lon, br: true });
      } else if (WORLD_POLYS.some((p) => pointInPoly(lon, lat, p))) {
        dots.push({ lat, lon, br: false });
      }
    }
  }
  return dots;
}

export class TelemetryGlobe {
  constructor(canvas, poles, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.poles = poles || [];
    this.poleMap = Object.fromEntries(this.poles.map((p) => [p.slug, p]));
    this.onSelectPole = options.onSelectPole || (() => {});
    this.onHoverPole = options.onHoverPole || (() => {});
    this.selectedSlug = options.selectedSlug || null;

    this.dots = buildDottedMap();
    this.projectedPoles = [];
    this.hoveredPole = null;
    this.rafId = null;
    this.tick = 0;

    // Center view nicely on Brazil with generous top breathing room for headline + URL bar
    this.centerLon = -52;
    this.centerLat = -15.5;
    this.panX = 0;
    this.panY = 0;
    this.targetPanX = 0;
    this.targetPanY = 0;

    this._bindEvents();
    this.resize();
    this.start();
  }

  setSelectedSlug(slug) {
    this.selectedSlug = slug;
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(320, Math.round(rect.height));
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.width = w;
    this.height = h;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _bindEvents() {
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    // Subtle mouse parallax + hit testing on full-bleed stage (listens on window so overlay text doesn't block hover!)
    this._onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (y < 0 || y > rect.height || x < 0 || x > rect.width) {
        if (this.hoveredPole) {
          this.hoveredPole = null;
          this.onHoverPole(null);
        }
        return;
      }

      // Gentle Vercel-like camera parallax
      this.targetPanX = ((x / rect.width) - 0.5) * -18;
      this.targetPanY = ((y / rect.height) - 0.5) * -12;

      let closest = null;
      let minDist = 20;
      for (const pp of this.projectedPoles) {
        const d = Math.hypot(pp.x - x, pp.y - y);
        if (d < minDist) {
          minDist = d;
          closest = pp;
        }
      }
      this.hoveredPole = closest ? closest.pole : null;
      this.canvas.style.cursor = closest ? 'pointer' : 'default';
      this.onHoverPole(closest ? { pole: closest.pole, x: closest.x, y: closest.y } : null);
    };

    this._onClick = (e) => {
      if (!this.hoveredPole) return;
      // Only trigger if click wasn't on a button or input
      if (e.target.closest('button, input, form, a, select, textarea')) return;
      this.selectedSlug = this.selectedSlug === this.hoveredPole.slug ? null : this.hoveredPole.slug;
      this.onSelectPole(this.selectedSlug ? this.hoveredPole : null);
    };

    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('click', this._onClick);
  }

  _project(lat, lon) {
    // Crisp Mercator-like equirectangular projection scaled cleanly to full viewport
    const scale = Math.min(this.width / 82, this.height / 54);
    const cx = this.width * 0.52 + this.panX;
    const cy = this.height * 0.54 + this.panY;
    const x = cx + (lon - this.centerLon) * scale * 0.94;
    const y = cy - (lat - this.centerLat) * scale;
    return { x, y };
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (!w || !h) return;

    this.tick += 0.016;
    this.panX += (this.targetPanX - this.panX) * 0.06;
    this.panY += (this.targetPanY - this.panY) * 0.06;

    ctx.clearRect(0, 0, w, h);

    // Soft botanical glow behind Brazil on luminous light canvas
    const spPos = this._project(-20, -48);
    const glow = ctx.createRadialGradient(spPos.x, spPos.y, 10, spPos.x, spPos.y, Math.max(w, h) * 0.42);
    glow.addColorStop(0, 'rgba(115, 197, 120, 0.18)');
    glow.addColorStop(0.55, 'rgba(128, 193, 225, 0.08)');
    glow.addColorStop(1, 'rgba(248, 245, 236, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Crisp dotted continents for light canvas
    for (const d of this.dots) {
      const p = this._project(d.lat, d.lon);
      if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) continue;
      ctx.fillStyle = d.br ? 'rgba(41, 109, 48, 0.24)' : 'rgba(20, 28, 21, 0.09)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, d.br ? 1.65 : 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle animated botanical arcs connecting major Brazilian hubs
    ctx.lineWidth = 1.1;
    ARCS.forEach(([aSlug, bSlug], idx) => {
      const a = this.poleMap[aSlug];
      const b = this.poleMap[bSlug];
      if (!a || !b) return;
      const p1 = this._project(a.lat, a.lon);
      const p2 = this._project(b.lat, b.lon);
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2 - Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.16;

      ctx.strokeStyle = 'rgba(59, 141, 66, 0.20)';
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.quadraticCurveTo(mx, my, p2.x, p2.y);
      ctx.stroke();

      const t = (this.tick * 0.22 + idx * 0.19) % 1;
      const omt = 1 - t;
      const px = omt * omt * p1.x + 2 * omt * t * mx + t * t * p2.x;
      const py = omt * omt * p1.y + 2 * omt * t * my + t * t * p2.y;
      ctx.fillStyle = 'rgba(41, 109, 48, 0.85)';
      ctx.beginPath();
      ctx.arc(px, py, 2.0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw all 31 Brazilian poles as crisp forest-green beacons
    this.projectedPoles = [];
    this.poles.forEach((pole, i) => {
      const p = this._project(pole.lat, pole.lon);
      this.projectedPoles.push({ pole, x: p.x, y: p.y });

      const isSelected = this.selectedSlug === pole.slug;
      const isHovered = this.hoveredPole && this.hoveredPole.slug === pole.slug;
      const pulse = (Math.sin(this.tick * 2.2 + i * 0.65) + 1) * 0.5;

      if (isSelected || isHovered || i < 8) {
        const ringR = (isSelected || isHovered ? 11 : 6.5) + pulse * 5;
        ctx.strokeStyle = isSelected || isHovered
          ? 'rgba(41, 109, 48, 0.85)'
          : `rgba(59, 141, 66, ${(0.34 - pulse * 0.24).toFixed(2)})`;
        ctx.lineWidth = isSelected || isHovered ? 1.6 : 1.1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = isSelected || isHovered ? '#141C15' : '#3B8D42';
      ctx.beginPath();
      ctx.arc(p.x, p.y, isSelected || isHovered ? 4.6 : 3.1, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  start() {
    const loop = () => {
      this.draw();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('click', this._onClick);
  }
}
