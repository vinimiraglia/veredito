/**
 * Veredito 3D Animated Specialist Mascots — powered by Wobnimo (MIT License, WebGL2 SDF 3D Engine)
 * with automatic graceful SVG fallback when WebGL2 is unavailable.
 *
 * Character Cast (7 specialists):
 * - Val   (Preço & Comparáveis)   -> mochi  (emerald translucent jelly drop)
 * - Caco  (Caixa, Crédito & Bolso)-> pip    (warm amber songbird chick)
 * - Bia   (Reforma & Obra)        -> cap    (glossy coral-red mushroom)
 * - Léo   (Geo-Risco & Ciclo 36m) -> drift  (sky-blue cloud with headphones)
 * - Nina  (Vida no Entorno)       -> latte  (cheerful coffee cup with heart foam)
 * - Rafa  (Yield & Tributação)    -> volt   (expressive analytics robot)
 * - Júlia (Jurídico & Barganha)   -> pebble (penguin chick in knitted scarf)
 */

let _mascotUid = 0;

export const WOBNIMO_CAST = {
  val: { character: 'mochi', seed: 11, framing: 1.08, palette: 'jelly:#10a37f' },
  caco: { character: 'pip', seed: 23, framing: 1.08, palette: '' },
  bia: { character: 'cap', seed: 37, framing: 1.06, palette: '' },
  leo: { character: 'drift', seed: 53, framing: 1.08, palette: '' },
  nina: { character: 'latte', seed: 61, framing: 1.08, palette: '' },
  rafa: { character: 'volt', seed: 71, framing: 1.1, palette: '' },
  julia: { character: 'pebble', seed: 89, framing: 1.08, palette: '' },
};

export function stanceToWobnimoState(stance, fallback = 'idle') {
  if (stance === 'aprova') return 'celebrating';
  if (stance === 'negociar') return 'thinking';
  if (stance === 'alerta') return 'surprised';
  if (stance === 'idle' || stance === 'listening' || stance === 'thinking' || stance === 'working' || stance === 'speaking' || stance === 'celebrating' || stance === 'surprised' || stance === 'error') {
    return stance;
  }
  return fallback;
}

export function isWobnimo3DReady() {
  return typeof window !== 'undefined' && Boolean(window.__VEREDITO_WOBNIMO__?.ready);
}

function renderMouth(stance, cx = 32, cy = 41) {
  if (stance === 'alerta') {
    return `<ellipse cx="${cx}" cy="${cy + 1}" rx="3.4" ry="4" fill="#18181B"/>`;
  }
  if (stance === 'negociar') {
    return `<path d="M ${cx - 5.5} ${cy + 1} Q ${cx} ${cy - 0.5} ${cx + 5.5} ${cy + 1}" fill="none" stroke="#18181B" stroke-width="2.3" stroke-linecap="round"/>`;
  }
  return `<path d="M ${cx - 6} ${cy - 0.5} Q ${cx} ${cy + 5.5} ${cx + 6} ${cy - 0.5}" fill="none" stroke="#18181B" stroke-width="2.4" stroke-linecap="round"/>`;
}

export function renderFallbackSvgMascot(mascotId, { size = 48, stance = 'aprova', className = '' } = {}) {
  const uid = `dot_${mascotId}_${++_mascotUid}`;
  const cls = `dot-mascot-svg ${className}`.trim();

  if (mascotId === 'val') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs><radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%"><stop offset="0%" stop-color="#6EE7B7"/><stop offset="55%" stop-color="#10A37F"/><stop offset="100%" stop-color="#047857"/></radialGradient></defs>
        <path d="M33 8C47.5 8 55 18.5 54 33.5C53 48 44.5 56 31.5 56C18.5 56 10 47.5 10.5 34C11 20.5 18.5 8 33 8Z" fill="url(#${uid}_g)"/>
        <circle cx="24.5" cy="31" r="3.4" fill="#111827"/><circle cx="39.5" cy="31" r="3.4" fill="#111827"/>
        ${renderMouth(stance, 32, 41.5)}
      </svg>
    `;
  }
  if (mascotId === 'caco') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs><radialGradient id="${uid}_g" cx="35%" cy="26%" r="72%"><stop offset="0%" stop-color="#FDE68A"/><stop offset="56%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#D97706"/></radialGradient></defs>
        <path d="M32 7C40.5 7 45.5 14 48 23.5C50.8 34 55 41 51.5 49C48.5 55.5 41 57 32 57C23 57 15.5 55.5 12.5 49C9 41 13.2 34 16 23.5C18.5 14 23.5 7 32 7Z" fill="url(#${uid}_g)"/>
        <circle cx="24" cy="31" r="3.2" fill="#111827"/><circle cx="40" cy="31" r="3.2" fill="#111827"/>
        ${renderMouth(stance, 32, 41.5)}
      </svg>
    `;
  }
  if (mascotId === 'bia') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs><radialGradient id="${uid}_g" cx="34%" cy="28%" r="72%"><stop offset="0%" stop-color="#FECDD3"/><stop offset="52%" stop-color="#FB7185"/><stop offset="100%" stop-color="#E11D48"/></radialGradient></defs>
        <rect x="10" y="14" width="44" height="42" rx="19" fill="url(#${uid}_g)"/>
        <circle cx="24.5" cy="34" r="3.3" fill="#111827"/><circle cx="39.5" cy="34" r="3.3" fill="#111827"/>
        ${renderMouth(stance, 32, 43.5)}
      </svg>
    `;
  }
  if (mascotId === 'leo') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs><radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%"><stop offset="0%" stop-color="#BAE6FD"/><stop offset="55%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#0284C7"/></radialGradient></defs>
        <path d="M21 53C13.5 53 9 47.8 9 41.2C9 36.2 12 31.8 16.5 30.2C16.2 21.8 22.8 15 31.5 15C38.5 15 44.5 19.3 46.5 25.5C51.8 26.8 55.5 31.8 55.5 37.8C55.5 46.2 49.2 53 41 53H21Z" fill="url(#${uid}_g)"/>
        <circle cx="25" cy="34.5" r="3.3" fill="#0F172A"/><circle cx="39" cy="34.5" r="3.3" fill="#0F172A"/>
        ${renderMouth(stance, 32, 43.5)}
      </svg>
    `;
  }
  if (mascotId === 'nina') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs><radialGradient id="${uid}_g" cx="35%" cy="28%" r="74%"><stop offset="0%" stop-color="#FEF3C7"/><stop offset="55%" stop-color="#D9A066"/><stop offset="100%" stop-color="#8C5A32"/></radialGradient></defs>
        <path d="M14 22H46V41C46 49.3 39.3 56 31 56H29C20.7 56 14 49.3 14 41V22Z" fill="url(#${uid}_g)"/>
        <path d="M46 27H50C53.3 27 56 29.7 56 33C56 36.3 53.3 39 50 39H46" stroke="#8C5A32" stroke-width="4.2" stroke-linecap="round"/>
        <ellipse cx="30" cy="22" rx="16" ry="5.5" fill="#FFFBEB"/>
        <circle cx="24" cy="36" r="3.1" fill="#18181B"/><circle cx="36" cy="36" r="3.1" fill="#18181B"/>
        ${renderMouth(stance, 30, 44.5)}
      </svg>
    `;
  }
  if (mascotId === 'rafa') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs><radialGradient id="${uid}_g" cx="34%" cy="26%" r="74%"><stop offset="0%" stop-color="#DDD6FE"/><stop offset="55%" stop-color="#8B5CF6"/><stop offset="100%" stop-color="#6D28D9"/></radialGradient></defs>
        <path d="M32 8C46 8 55 16.5 55 31.5C55 46.5 46.5 56 32 56C17.5 56 9 46.5 9 31.5C9 16.5 18 8 32 8Z" fill="url(#${uid}_g)"/>
        <rect x="14.5" y="25.5" width="15.5" height="10.5" rx="4.5" fill="#1E1B4B"/><rect x="34" y="25.5" width="15.5" height="10.5" rx="4.5" fill="#1E1B4B"/>
        ${renderMouth(stance, 32, 44)}
      </svg>
    `;
  }
  return `
    <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs><radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%"><stop offset="0%" stop-color="#99F6E4"/><stop offset="55%" stop-color="#14B8A6"/><stop offset="100%" stop-color="#0F766E"/></radialGradient></defs>
      <ellipse cx="32" cy="34" rx="23.5" ry="21.5" fill="url(#${uid}_g)"/>
      <circle cx="24" cy="31.5" r="3.4" fill="#0F172A"/><circle cx="40" cy="31.5" r="3.4" fill="#0F172A"/>
      ${renderMouth(stance, 32, 42)}
    </svg>
  `;
}

export function renderDotMascot(
  mascotId,
  { size = 64, stance = 'aprova', wobnimoState = null, interactive = false, className = '' } = {}
) {
  if (!isWobnimo3DReady()) {
    return renderFallbackSvgMascot(mascotId, { size, stance, className });
  }

  const cfg = WOBNIMO_CAST[mascotId] || WOBNIMO_CAST.val;
  const resolvedState = wobnimoState || stanceToWobnimoState(stance, 'idle');
  const paletteAttr = cfg.palette ? ` palette="${cfg.palette}"` : '';
  const interactiveAttr = interactive ? ' interactive="true"' : ' interactive="false"';
  const cls = `wobnimo-dot-host ${className}`.trim();

  return `<wobnimo-mascot class="${cls}" character="${cfg.character}" state="${resolvedState}" seed="${cfg.seed}" framing="${cfg.framing}" floor="0.18"${paletteAttr}${interactiveAttr} style="width:${size}px;height:${size}px;"></wobnimo-mascot>`;
}
