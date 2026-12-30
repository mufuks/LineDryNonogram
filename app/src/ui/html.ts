const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch);
}

/** Hand-inked Ghibli sepia-ink back arrow matching the atelier line weight. */
export function backArrowSvg(): string {
  return `
    <svg class="back-arrow-svg" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path d="M19.5 12.2 C15.2 11.9 10.6 12.1 5.4 12.1" stroke="#483223" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M11.2 6.6 C8.9 8.7 7.1 10.4 5.2 12.1 C7.2 13.8 9.0 15.5 11.2 17.5" stroke="#483223" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

/** Standalone pointed Ghibli arrowhead-leaf directional button (no circular badge). */
export function leafArrowSvg(direction: 'left' | 'right'): string {
  const flip = direction === 'left' ? ' transform="translate(38 0) scale(-1 1)"' : '';
  return `
    <svg class="leaf-arrow-svg" viewBox="0 0 38 28" width="36" height="26" fill="none" aria-hidden="true">
      <g${flip}>
        <!-- Tiny woody stem tucked into the notched leaf base -->
        <path d="M2.2 14.7 C4.4 14.0 6.8 13.9 9.8 14.0" stroke="#5a3f28" stroke-width="2.2" stroke-linecap="round"/>
        <!-- Unmistakable arrowhead-shaped Ghibli leaf silhouette (notched wide base, crisp pointed tip) -->
        <path d="M9.6 14.0 C8.2 10.0 6.6 6.8 7.8 4.6 C9.2 2.4 13.6 3.2 19.2 6.0 C24.6 8.6 29.8 11.2 35.6 14.0 C29.8 16.8 24.6 19.4 19.2 22.0 C13.6 24.8 9.2 25.6 7.8 23.4 C6.6 21.2 8.2 18.0 9.6 14.0 Z" fill="#638e5c" stroke="#283d2c" stroke-width="1.7" stroke-linejoin="round"/>
        <!-- Bright sunlit upper watercolor half for clear contrast against stone parapet -->
        <path d="M10.4 13.6 C9.0 9.9 7.8 7.1 8.8 5.4 C10.0 3.7 13.8 4.4 18.8 6.9 C23.8 9.4 28.6 11.7 33.4 13.8 Z" fill="#9bc377"/>
        <!-- Sunlit upper rim gleam -->
        <path d="M9.8 6.1 C12.4 4.8 16.8 6.2 22.8 9.2" stroke="#dceec4" stroke-width="1.15" stroke-linecap="round" opacity="0.85"/>
        <!-- Central midrib + forward-angled directional veins -->
        <path d="M9.6 14.0 C16.4 13.8 23.8 13.9 32.6 14.0" stroke="#eef6df" stroke-width="1.35" stroke-linecap="round"/>
        <path d="M15.6 13.8 L19.4 9.6 M21.4 13.9 L24.8 10.6 M16.0 14.2 L19.6 18.3 M21.8 14.1 L25.0 17.3" stroke="#e4f0d2" stroke-width="1.05" stroke-linecap="round" opacity="0.9"/>
      </g>
    </svg>
  `;
}

/** Hand-inked Ghibli terracotta wool heart icon for the puzzle lives HUD. */
export function lifeHeartSvg(filled: boolean): string {
  if (filled) {
    return `
      <svg class="life-heart-svg" viewBox="0 0 24 22" width="18" height="17" aria-hidden="true">
        <path d="M12 19.6 C12 19.6 3.2 14.1 2.4 7.9 C1.8 4.1 4.6 1.8 7.8 2.1 C9.8 2.3 11.2 3.6 12 5.1 C12.8 3.6 14.2 2.3 16.2 2.1 C19.4 1.8 22.2 4.1 21.6 7.9 C20.8 14.1 12 19.6 12 19.6 Z" fill="#bc4b39" stroke="#682219" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M6.4 5.8 C7.3 4.8 8.7 4.7 9.6 5.4" stroke="#f6d5c4" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
    `;
  }
  return `
    <svg class="life-heart-svg" viewBox="0 0 24 22" width="18" height="17" aria-hidden="true">
      <path d="M12 19.6 C12 19.6 3.2 14.1 2.4 7.9 C1.8 4.1 4.6 1.8 7.8 2.1 C9.8 2.3 11.2 3.6 12 5.1 C12.8 3.6 14.2 2.3 16.2 2.1 C19.4 1.8 22.2 4.1 21.6 7.9 C20.8 14.1 12 19.6 12 19.6 Z" fill="#e6dac4" stroke="#a68a6a" stroke-width="1.4" stroke-dasharray="2.4 2" stroke-linejoin="round"/>
    </svg>
  `;
}

/** Hand-inked Ghibli magnifying-glass icon for the large-board zoom pill. */
export function zoomLensSvg(zoomed: boolean): string {
  return `
    <svg class="zoom-lens-svg" viewBox="0 0 22 22" width="15" height="15" fill="none" aria-hidden="true">
      <circle cx="9.5" cy="9.5" r="6.2" stroke="currentColor" stroke-width="1.9" />
      <path d="M14.2 14.2 L19.2 19.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
      <path d="M6.8 9.5 H12.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
      ${zoomed ? '' : '<path d="M9.5 6.8 V12.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />'}
    </svg>
  `;
}

/** Delicate hand-inked Ghibli clothesline, kerchief & olive-geranium divider crest for sheets & modals. */
export function ghibliCrestSvg(): string {
  return `
    <div class="ghibli-crest-wrap" aria-hidden="true">
      <svg class="ghibli-crest" viewBox="0 0 240 30" width="212" height="26" fill="none" xmlns="http://www.w3.org/2000/svg">
        <!-- Curved rooftop twine -->
        <path d="M16 10.5 Q120 19.5 224 10.5" stroke="#856343" stroke-width="1.35" stroke-linecap="round"/>
        <circle cx="16" cy="10.5" r="2" fill="#c89b52" stroke="#5d422c" stroke-width="0.9"/>
        <circle cx="224" cy="10.5" r="2" fill="#c89b52" stroke="#5d422c" stroke-width="0.9"/>

        <!-- Left olive sprig & geranium bud -->
        <path d="M54 13.5 C46 11 39 11.5 32 14.5" stroke="#5e766a" stroke-width="1.15" stroke-linecap="round"/>
        <path d="M47 12.2 C43 7.5 37 7.8 35 11.2 C39 12.8 44 13 47 12.2 Z" fill="#708b7e" stroke="#3c5147" stroke-width="0.85"/>
        <path d="M62 14.4 C58 18.8 51 19 48 15.8 C52 14 58 13.8 62 14.4 Z" fill="#5b7569" stroke="#3c5147" stroke-width="0.85"/>
        <path d="M76 15.2 C71 10.4 64 11 62 14.2 C66 15.8 72 16 76 15.2 Z" fill="#7a9586" stroke="#3c5147" stroke-width="0.85"/>
        <circle cx="85" cy="15.5" r="3" fill="#b84836" stroke="#5f241b" stroke-width="0.8"/>
        <circle cx="84.2" cy="14.7" r="1" fill="#e69e87"/>
        <circle cx="94" cy="15.8" r="1.6" fill="#d49e46"/>

        <!-- Right olive sprig & geranium bud (mirrored) -->
        <path d="M186 13.5 C194 11 201 11.5 208 14.5" stroke="#5e766a" stroke-width="1.15" stroke-linecap="round"/>
        <path d="M193 12.2 C197 7.5 203 7.8 205 11.2 C201 12.8 196 13 193 12.2 Z" fill="#708b7e" stroke="#3c5147" stroke-width="0.85"/>
        <path d="M178 14.4 C182 18.8 189 19 192 15.8 C188 14 182 13.8 178 14.4 Z" fill="#5b7569" stroke="#3c5147" stroke-width="0.85"/>
        <path d="M164 15.2 C169 10.4 176 11 178 14.2 C174 15.8 168 16 164 15.2 Z" fill="#7a9586" stroke="#3c5147" stroke-width="0.85"/>
        <circle cx="155" cy="15.5" r="3" fill="#b84836" stroke="#5f241b" stroke-width="0.8"/>
        <circle cx="154.2" cy="14.7" r="1" fill="#e69e87"/>
        <circle cx="146" cy="15.8" r="1.6" fill="#d49e46"/>

        <!-- Center fluttering woven linen kerchief -->
        <path d="M108 15.2 L132 15.2 C133.5 20.5 134 24.8 131.5 27.2 C125 25.5 117 28.4 109.2 26.8 C107.6 23.6 107.4 19.6 108 15.2 Z" fill="#fbf4e3" stroke="#543d2c" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M108.8 23.2 C116 24.4 124 22.4 132.2 23.5" stroke="#b54736" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M113 18.8 C117.5 19.5 122.5 18.7 127 19.4" stroke="#d49e46" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="2.5 2.5"/>

        <!-- Twin miniature wooden clothespins -->
        <rect x="110.2" y="10.2" width="3.2" height="7.4" rx="1" transform="rotate(-6 111.8 13.9)" fill="#d6a357" stroke="#5e4128" stroke-width="0.85"/>
        <rect x="126.6" y="10.2" width="3.2" height="7.4" rx="1" transform="rotate(6 128.2 13.9)" fill="#d6a357" stroke="#5e4128" stroke-width="0.85"/>
      </svg>
    </div>
  `;
}
