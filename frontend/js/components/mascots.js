/**
 * OpenAI Dots-inspired expressive SVG mascots for Veredito's 6 Specialist Agents.
 * Each Dot has a distinct tactile silhouette, soft shading, signature accessory, and stance-reactive expression.
 */

let _mascotUid = 0;

function renderMouth(stance, cx = 32, cy = 41) {
  if (stance === 'alerta') {
    return `<ellipse cx="${cx}" cy="${cy + 1}" rx="3.4" ry="4" fill="#18181B"/>`;
  }
  if (stance === 'negociar') {
    return `<path d="M ${cx - 5.5} ${cy + 1} Q ${cx} ${cy - 0.5} ${cx + 5.5} ${cy + 1}" fill="none" stroke="#18181B" stroke-width="2.3" stroke-linecap="round"/>`;
  }
  // aprova (default warm smile)
  return `<path d="M ${cx - 6} ${cy - 0.5} Q ${cx} ${cy + 5.5} ${cx + 6} ${cy - 0.5}" fill="none" stroke="#18181B" stroke-width="2.4" stroke-linecap="round"/>`;
}

export function renderDotMascot(mascotId, { size = 48, stance = 'aprova', className = '' } = {}) {
  const uid = `dot_${mascotId}_${++_mascotUid}`;
  const cls = `dot-mascot-svg ${className}`.trim();

  // 1. VAL — Soft emerald bean (Dottie-inspired) with golden loupe/monocle
  if (mascotId === 'val') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#6EE7B7"/>
            <stop offset="55%" stop-color="#10A37F"/>
            <stop offset="100%" stop-color="#047857"/>
          </radialGradient>
        </defs>
        <path d="M33 8C47.5 8 55 18.5 54 33.5C53 48 44.5 56 31.5 56C18.5 56 10 47.5 10.5 34C11 20.5 18.5 8 33 8Z" fill="url(#${uid}_g)"/>
        <ellipse cx="23" cy="18" rx="6.5" ry="3.2" transform="rotate(-24 23 18)" fill="#FFFFFF" opacity="0.35"/>
        <!-- Rosy cheeks -->
        <ellipse cx="19" cy="37.5" rx="3.8" ry="2.2" fill="#FFFFFF" opacity="0.28"/>
        <ellipse cx="45" cy="37.5" rx="3.8" ry="2.2" fill="#FFFFFF" opacity="0.28"/>
        <!-- Eyes -->
        <circle cx="24.5" cy="31" r="3.4" fill="#111827"/>
        <circle cx="23.5" cy="29.8" r="1.2" fill="#FFFFFF"/>
        <circle cx="39.5" cy="31" r="3.4" fill="#111827"/>
        <circle cx="38.5" cy="29.8" r="1.2" fill="#FFFFFF"/>
        <!-- Golden loupe / monocle on right eye -->
        <circle cx="39.5" cy="31" r="6.8" stroke="#FDE68A" stroke-width="2.1" fill="rgba(255,255,255,0.16)"/>
        <path d="M44.5 36.2L48.5 40.5" stroke="#FDE68A" stroke-width="2.1" stroke-linecap="round"/>
        ${renderMouth(stance, 32, 41.5)}
      </svg>
    `;
  }

  // 2. CACO — Warm amber-gold pear (Alfred-inspired) with round glasses & emerald bow tie
  if (mascotId === 'caco') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${uid}_g" cx="35%" cy="26%" r="72%">
            <stop offset="0%" stop-color="#FDE68A"/>
            <stop offset="56%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#D97706"/>
          </radialGradient>
        </defs>
        <path d="M32 7C40.5 7 45.5 14 48 23.5C50.8 34 55 41 51.5 49C48.5 55.5 41 57 32 57C23 57 15.5 55.5 12.5 49C9 41 13.2 34 16 23.5C18.5 14 23.5 7 32 7Z" fill="url(#${uid}_g)"/>
        <ellipse cx="25" cy="17" rx="5.5" ry="2.8" transform="rotate(-22 25 17)" fill="#FFFFFF" opacity="0.42"/>
        <!-- Round glasses -->
        <circle cx="24" cy="31" r="6.2" fill="rgba(255,255,255,0.34)" stroke="#1F2937" stroke-width="2"/>
        <circle cx="40" cy="31" r="6.2" fill="rgba(255,255,255,0.34)" stroke="#1F2937" stroke-width="2"/>
        <path d="M30.2 31H33.8" stroke="#1F2937" stroke-width="2" stroke-linecap="round"/>
        <circle cx="24" cy="31" r="2.7" fill="#111827"/>
        <circle cx="23.2" cy="30.1" r="0.95" fill="#FFFFFF"/>
        <circle cx="40" cy="31" r="2.7" fill="#111827"/>
        <circle cx="39.2" cy="30.1" r="0.95" fill="#FFFFFF"/>
        ${renderMouth(stance, 32, 41.5)}
        <!-- Tiny emerald bow tie -->
        <path d="M24 51.5L32 54.5L24 57.5V51.5Z" fill="#10A37F"/>
        <path d="M40 51.5L32 54.5L40 57.5V51.5Z" fill="#10A37F"/>
        <circle cx="32" cy="54.5" r="2.3" fill="#047857"/>
      </svg>
    `;
  }

  // 3. BIA — Soft coral-rose rounded cushion (Jojo-inspired) with pastel architect cap
  if (mascotId === 'bia') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${uid}_g" cx="34%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#FECDD3"/>
            <stop offset="52%" stop-color="#FB7185"/>
            <stop offset="100%" stop-color="#E11D48"/>
          </radialGradient>
        </defs>
        <rect x="10" y="14" width="44" height="42" rx="19" fill="url(#${uid}_g)"/>
        <!-- Soft pastel architect hard-hat / cap -->
        <path d="M18 19C18 11.5 24 7 32 7C40 7 46 11.5 46 19H18Z" fill="#FEF08A" stroke="#CA8A04" stroke-width="1.4"/>
        <rect x="14.5" y="17.5" width="35" height="4.2" rx="2.1" fill="#FACC15"/>
        <rect x="29.5" y="8" width="5" height="10" rx="2.5" fill="#FFFFFF" opacity="0.45"/>
        <!-- Cheeks & eyes -->
        <ellipse cx="19" cy="40" rx="4" ry="2.3" fill="#FFFFFF" opacity="0.3"/>
        <ellipse cx="45" cy="40" rx="4" ry="2.3" fill="#FFFFFF" opacity="0.3"/>
        <circle cx="24.5" cy="34" r="3.3" fill="#111827"/>
        <circle cx="23.5" cy="32.9" r="1.15" fill="#FFFFFF"/>
        <circle cx="39.5" cy="34" r="3.3" fill="#111827"/>
        <circle cx="38.5" cy="32.9" r="1.15" fill="#FFFFFF"/>
        ${renderMouth(stance, 32, 43.5)}
      </svg>
    `;
  }

  // 4. LÉO — Puffy sky-blue cloud (Felipe-inspired) with navy beret
  if (mascotId === 'leo') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#BAE6FD"/>
            <stop offset="55%" stop-color="#38BDF8"/>
            <stop offset="100%" stop-color="#0284C7"/>
          </radialGradient>
        </defs>
        <path d="M21 53C13.5 53 9 47.8 9 41.2C9 36.2 12 31.8 16.5 30.2C16.2 21.8 22.8 15 31.5 15C38.5 15 44.5 19.3 46.5 25.5C51.8 26.8 55.5 31.8 55.5 37.8C55.5 46.2 49.2 53 41 53H21Z" fill="url(#${uid}_g)"/>
        <!-- Classic navy beret -->
        <ellipse cx="33" cy="14.5" rx="14.5" ry="5.5" transform="rotate(-10 33 14.5)" fill="#1E3A8A"/>
        <path d="M32 9.5L33.5 6.5" stroke="#1E3A8A" stroke-width="2.4" stroke-linecap="round"/>
        <!-- Cheeks & eyes -->
        <ellipse cx="19.5" cy="40.5" rx="3.6" ry="2.1" fill="#FFFFFF" opacity="0.34"/>
        <ellipse cx="44.5" cy="40.5" rx="3.6" ry="2.1" fill="#FFFFFF" opacity="0.34"/>
        <circle cx="25" cy="34.5" r="3.3" fill="#0F172A"/>
        <circle cx="24" cy="33.4" r="1.15" fill="#FFFFFF"/>
        <circle cx="39" cy="34.5" r="3.3" fill="#0F172A"/>
        <circle cx="38" cy="33.4" r="1.15" fill="#FFFFFF"/>
        ${renderMouth(stance, 32, 43.5)}
      </svg>
    `;
  }

  // 5. RAFA — Soft lavender-violet pebble with cool tinted sunglasses
  if (mascotId === 'rafa') {
    return `
      <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${uid}_g" cx="34%" cy="26%" r="74%">
            <stop offset="0%" stop-color="#DDD6FE"/>
            <stop offset="55%" stop-color="#8B5CF6"/>
            <stop offset="100%" stop-color="#6D28D9"/>
          </radialGradient>
        </defs>
        <path d="M32 8C46 8 55 16.5 55 31.5C55 46.5 46.5 56 32 56C17.5 56 9 46.5 9 31.5C9 16.5 18 8 32 8Z" fill="url(#${uid}_g)"/>
        <ellipse cx="23" cy="17.5" rx="6" ry="3" transform="rotate(-24 23 17.5)" fill="#FFFFFF" opacity="0.36"/>
        <!-- Stylish dark-violet tinted sunglasses -->
        <rect x="14.5" y="25.5" width="15.5" height="10.5" rx="4.5" fill="#1E1B4B"/>
        <rect x="34" y="25.5" width="15.5" height="10.5" rx="4.5" fill="#1E1B4B"/>
        <path d="M30 29.5H34" stroke="#1E1B4B" stroke-width="2.6"/>
        <path d="M18 28.5L22.5 28.5" stroke="#C4B5FD" stroke-width="1.8" stroke-linecap="round" opacity="0.7"/>
        <path d="M37.5 28.5L42 28.5" stroke="#C4B5FD" stroke-width="1.8" stroke-linecap="round" opacity="0.7"/>
        ${renderMouth(stance, 32, 44)}
      </svg>
    `;
  }

  // 6. JÚLIA — Soft teal-mint plump oval (Todd-inspired) with golden check-shield pin
  return `
    <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stop-color="#99F6E4"/>
          <stop offset="55%" stop-color="#14B8A6"/>
          <stop offset="100%" stop-color="#0F766E"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="34" rx="23.5" ry="21.5" fill="url(#${uid}_g)"/>
      <ellipse cx="22.5" cy="21" rx="6" ry="2.8" transform="rotate(-24 22.5 21)" fill="#FFFFFF" opacity="0.38"/>
      <!-- Attentive eyes -->
      <circle cx="24" cy="31.5" r="3.4" fill="#0F172A"/>
      <circle cx="23" cy="30.3" r="1.2" fill="#FFFFFF"/>
      <circle cx="40" cy="31.5" r="3.4" fill="#0F172A"/>
      <circle cx="39" cy="30.3" r="1.2" fill="#FFFFFF"/>
      <ellipse cx="18" cy="38" rx="3.5" ry="2" fill="#FFFFFF" opacity="0.3"/>
      <ellipse cx="46" cy="38" rx="3.5" ry="2" fill="#FFFFFF" opacity="0.3"/>
      ${renderMouth(stance, 32, 42)}
      <!-- Tiny golden shield/check pin -->
      <path d="M47 10L54 12.5V18C54 22 51 24.8 47 26.2C43 24.8 40 22 40 18V12.5L47 10Z" fill="#FEF08A" stroke="#0F766E" stroke-width="1.4"/>
      <path d="M44.3 18.1L46.3 20.1L50 16" stroke="#0F766E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}
