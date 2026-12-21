// Ilustrasi & ikon SVG (semua digambar sendiri, tanpa aset luar).

const BERRY = '#5B1F3D';
export const HEART_PATH =
  'M110 196 C 52 150, 14 116, 14 74 C 14 42, 38 20, 68 20 C 86 20, 101 30, 110 44 C 119 30, 134 20, 152 20 C 182 20, 206 42, 206 74 C 206 116, 168 150, 110 196 Z';

function eyes(mood) {
  if (mood === 'sleepy') {
    return `
      <path d="M78 101 q8 7 16 0" fill="none" stroke="${BERRY}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M126 101 q8 7 16 0" fill="none" stroke="${BERRY}" stroke-width="4.5" stroke-linecap="round"/>`;
  }
  if (mood === 'wink') {
    return `
      <ellipse cx="86" cy="100" rx="7.5" ry="10" fill="${BERRY}"/>
      <circle cx="88.6" cy="96.4" r="2.6" fill="#fff"/>
      <path d="M126 102 q8 -8 16 0" fill="none" stroke="${BERRY}" stroke-width="4.5" stroke-linecap="round"/>`;
  }
  return `
    <ellipse cx="86" cy="100" rx="7.5" ry="10" fill="${BERRY}"/>
    <ellipse cx="134" cy="100" rx="7.5" ry="10" fill="${BERRY}"/>
    <circle cx="88.6" cy="96.4" r="2.6" fill="#fff"/>
    <circle cx="136.6" cy="96.4" r="2.6" fill="#fff"/>`;
}

// Maskot "Dokter Degdeg": hati dengan cermin kepala dokter.
export function mascot({ mood = 'happy', className = '', label = 'Dokter Degdeg, maskot Klinik Cinta' } = {}) {
  const mouth =
    mood === 'sleepy'
      ? `<ellipse cx="110" cy="124" rx="5" ry="4" fill="${BERRY}"/>`
      : `<path d="M99 117 Q110 133 121 117" fill="none" stroke="${BERRY}" stroke-width="4.5" stroke-linecap="round"/>`;
  return `
  <svg class="mascot ${className}" viewBox="0 0 220 216" role="img" aria-label="${label}">
    <g stroke-linecap="round" stroke-linejoin="round">
      <path d="M26 124 q-18 -4 -18 -26" fill="none" stroke="${BERRY}" stroke-width="13"/>
      <path d="M26 124 q-18 -4 -18 -26" fill="none" stroke="#FF8FAB" stroke-width="6.5"/>
      <path d="M194 124 q18 -6 16 -30" fill="none" stroke="${BERRY}" stroke-width="13"/>
      <path d="M194 124 q18 -6 16 -30" fill="none" stroke="#FF8FAB" stroke-width="6.5"/>
      <ellipse cx="98" cy="205" rx="10" ry="6" fill="${BERRY}"/>
      <ellipse cx="122" cy="205" rx="10" ry="6" fill="${BERRY}"/>
      <path d="${HEART_PATH}" fill="#FF8FAB" stroke="${BERRY}" stroke-width="5"/>
      <ellipse cx="56" cy="62" rx="15" ry="9" transform="rotate(-32 56 62)" fill="#FFC9D7"/>
      <path d="M22 72 C 56 50, 164 50, 198 72" fill="none" stroke="#7C64E8" stroke-width="7"/>
      <circle cx="110" cy="58" r="17" fill="#EEF2FF" stroke="${BERRY}" stroke-width="4"/>
      <circle cx="110" cy="58" r="6.5" fill="#C9D3FF" stroke="${BERRY}" stroke-width="3"/>
      ${eyes(mood)}
      <ellipse cx="68" cy="120" rx="12" ry="7" fill="#FF4F80" opacity=".33"/>
      <ellipse cx="152" cy="120" rx="12" ry="7" fill="#FF4F80" opacity=".33"/>
      ${mouth}
    </g>
  </svg>`;
}

export function logoMark() {
  return `
  <svg class="logo-mark" viewBox="0 0 220 210" aria-hidden="true">
    <path d="${HEART_PATH}" fill="#FF8FAB" stroke="${BERRY}" stroke-width="14" stroke-linejoin="round"/>
    <path d="M28 104 H74 l12 -30 l18 62 l16 -48 l10 16 H192" fill="none" stroke="${BERRY}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

// Garis detak jantung (EKG).
export function ekgLine({ className = '', flat = false } = {}) {
  const beat = 'l12 -4 l10 8 l14 -46 l16 80 l12 -48 l10 10';
  const d = flat
    ? 'M0 60 H800'
    : `M0 60 H150 ${beat} H430 ${beat} H710 ${beat} H800`;
  return `
  <svg class="ekg ${className}" viewBox="0 0 800 120" preserveAspectRatio="none" aria-hidden="true">
    <path d="${d}" pathLength="1" fill="none" stroke="currentColor" stroke-width="4"
      stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

function wavePath() {
  let d = 'M-220 0';
  for (let x = -220; x < 440; x += 110) d += ' q27.5 -9 55 0 q27.5 9 55 0';
  return `${d} V240 H-220 Z`;
}

export const GAUGE_TOP = 20;
export const GAUGE_BOTTOM = 196;
export function gaugeLevel(score) {
  return GAUGE_BOTTOM - ((GAUGE_BOTTOM - GAUGE_TOP + 6) * score) / 100;
}

// Hati "tabung lab" yang terisi sesuai skor.
export function heartGauge({ id, score = 0, animate = true, start = null } = {}) {
  const level = gaugeLevel(start === null ? score : start);
  const wave = wavePath();
  return `
  <svg class="gauge" viewBox="0 0 220 210" aria-hidden="true">
    <defs><clipPath id="clip-${id}"><path d="${HEART_PATH}"/></clipPath></defs>
    <path d="${HEART_PATH}" fill="#FFF1F5"/>
    <g clip-path="url(#clip-${id})">
      <g class="gauge-level" transform="translate(0 ${level.toFixed(1)})">
        <path d="${wave}" fill="#FFB3C6" transform="translate(-40 -5)">
          ${animate ? '<animateTransform attributeName="transform" type="translate" from="-40 -5" to="70 -5" dur="3.2s" repeatCount="indefinite"/>' : ''}
        </path>
        <path d="${wave}" fill="#FF7FA0">
          ${animate ? '<animateTransform attributeName="transform" type="translate" from="0 0" to="110 0" dur="2.4s" repeatCount="indefinite"/>' : ''}
        </path>
        <circle cx="70" cy="40" r="6" fill="#FFD3DF" opacity=".8"/>
        <circle cx="150" cy="62" r="4" fill="#FFD3DF" opacity=".8"/>
        <circle cx="118" cy="30" r="3" fill="#FFD3DF" opacity=".8"/>
      </g>
    </g>
    <ellipse cx="58" cy="62" rx="14" ry="8" transform="rotate(-32 58 62)" fill="#fff" opacity=".7"/>
    <path d="${HEART_PATH}" fill="none" stroke="${BERRY}" stroke-width="6" stroke-linejoin="round"/>
  </svg>`;
}

const ICONS = {
  chat: '<path d="M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H10l-5 4v-4H4A1.5 1.5 0 0 1 2.5 16V6A1.5 1.5 0 0 1 4 4.5z"/><path d="M8 11h.01M12 11h.01M16 11h.01" stroke-width="3"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="11" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path d="M12 18.4s-2.6-1.5-2.6-3.1a1.3 1.3 0 0 1 2.6-.4 1.3 1.3 0 0 1 2.6.4c0 1.6-2.6 3.1-2.6 3.1z"/>',
  storm: '<path d="M7 16.5a4 4 0 1 1 .9-7.9A5.5 5.5 0 0 1 18.4 9.6a3.5 3.5 0 0 1-.4 6.9"/><path d="M12.5 13l-2.5 4h3.5l-2.5 4"/>',
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10.5h13V10"/><path d="M12 18.2s-2.4-1.4-2.4-2.9a1.2 1.2 0 0 1 2.4-.4 1.2 1.2 0 0 1 2.4.4c0 1.5-2.4 2.9-2.4 2.9z"/>',
  flower: '<circle cx="12" cy="9" r="2.2"/><path d="M12 6.8c0-2 1-3.3 2.3-3.3s2 1.6 1 3.2c1.8-.6 3.2.3 3 1.6s-1.8 1.8-3.4 1.4c1.2 1.3 1 3-.3 3.4s-2.3-.8-2.6-2.4c-.3 1.6-1.3 2.8-2.6 2.4s-1.5-2.1-.3-3.4c-1.6.4-3.2-.1-3.4-1.4s1.2-2.2 3-1.6c-1-1.6-.3-3.2 1-3.2S12 4.8 12 6.8z"/><path d="M12 13.5V21M12 18c-2.5 0-4-1.3-4.5-3 2.3-.2 3.8.8 4.5 3zM12 17c2.4 0 3.8-1.2 4.3-2.8-2.2-.1-3.6.8-4.3 2.8z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
  share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>',
  chatSend: '<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.6-2-1-1 .8a3.6 3.6 0 0 1-2-2l.8-1-1-2z"/>',
  download: '<path d="M12 3.5v12M7 10.5l5 5 5-5"/><path d="M4 17.5v1A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-1"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3.5V8h4.5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20.5V16h-4.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  lockSmall: '<rect x="5" y="10.5" width="14" height="10.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
};

export function icon(name, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}

/** Hati kecil untuk menandai pilihan yang sama-sama dipilih. */
export function heartMini(className = '') {
  return `<svg class="heart-mini ${className}" viewBox="0 0 220 210" aria-hidden="true"><path d="${HEART_PATH}" fill="currentColor" stroke="${BERRY}" stroke-width="20" stroke-linejoin="round"/></svg>`;
}
