// নমুনা পণ্যের ছবি: স্টুডিও-স্টাইলে আঁকা ভেক্টর ছবি (ইন্টারনেট ছাড়াই চলে)।
// নিজের পণ্য যোগ করার সময় অ্যাডমিন থেকে আসল ছবি দিলে এগুলোর আর দরকার পড়ে না।

const lg = (id, a, b, vertical = false) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const frame = (c1, c2, defs, inner) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="bg" cx="50%" cy="36%" r="78%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>${defs}</defs>` +
      `<rect width="400" height="400" fill="url(#bg)"/><circle cx="200" cy="190" r="152" fill="#fff" opacity=".38"/>` +
      `<ellipse cx="200" cy="340" rx="118" ry="12" fill="#0a1230" opacity=".15"/>${inner}</svg>`
  );

const KINDS = {
  headphones: () =>
    frame(
      '#ffffff',
      '#c9d7ff',
      lg('band', '#3a4152', '#1b1f29', true) + lg('cup', '#454d62', '#161922'),
      `<path d="M108 240 C108 110 150 74 200 74 C250 74 292 110 292 240" fill="none" stroke="url(#band)" stroke-width="20" stroke-linecap="round"/>
       <path d="M121 236 C121 124 156 90 200 90 C244 90 279 124 279 236" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="3" stroke-linecap="round"/>
       <rect x="82" y="196" width="66" height="116" rx="32" fill="url(#cup)"/>
       <rect x="252" y="196" width="66" height="116" rx="32" fill="url(#cup)"/>
       <rect x="136" y="214" width="20" height="80" rx="10" fill="#0f1219"/>
       <rect x="244" y="214" width="20" height="80" rx="10" fill="#0f1219"/>
       <circle cx="112" cy="254" r="15" fill="none" stroke="#5b82ff" stroke-width="4"/>
       <circle cx="288" cy="254" r="15" fill="none" stroke="#5b82ff" stroke-width="4"/>
       <rect x="92" y="208" width="8" height="52" rx="4" fill="#fff" opacity=".2"/>
       <rect x="262" y="208" width="8" height="52" rx="4" fill="#fff" opacity=".2"/>`
    ),

  watch: () =>
    frame(
      '#ffffff',
      '#d9d4ff',
      lg('strap', '#2b3342', '#141922', true) + lg('case', '#eef1f7', '#aeb7c9', true),
      `<rect x="160" y="34" width="80" height="130" rx="18" fill="url(#strap)"/>
       <rect x="160" y="236" width="80" height="130" rx="18" fill="url(#strap)"/>
       <circle cx="200" cy="300" r="4" fill="#0b0e14"/><circle cx="200" cy="322" r="4" fill="#0b0e14"/><circle cx="200" cy="344" r="4" fill="#0b0e14"/>
       <rect x="274" y="176" width="14" height="38" rx="6" fill="#9aa4b8"/>
       <rect x="122" y="122" width="156" height="156" rx="42" fill="url(#case)"/>
       <rect x="134" y="134" width="132" height="132" rx="34" fill="#05070f"/>
       <circle cx="200" cy="200" r="52" fill="none" stroke="#1c2233" stroke-width="9"/>
       <path d="M200 148 A52 52 0 0 1 252 200" fill="none" stroke="#ff4d6d" stroke-width="9" stroke-linecap="round"/>
       <path d="M252 200 A52 52 0 0 1 214 250" fill="none" stroke="#3ddc97" stroke-width="9" stroke-linecap="round"/>
       <text x="200" y="212" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="700" fill="#fff" text-anchor="middle">10:09</text>
       <rect x="142" y="140" width="10" height="34" rx="5" fill="#fff" opacity=".12"/>`
    ),

  powerbank: () =>
    frame(
      '#ffffff',
      '#cfeedd',
      lg('pb', '#3d4d72', '#1a2340'),
      `<rect x="118" y="64" width="164" height="270" rx="28" fill="url(#pb)"/>
       <rect x="128" y="74" width="10" height="250" rx="5" fill="#fff" opacity=".14"/>
       <rect x="150" y="104" width="100" height="74" rx="14" fill="#fff" opacity=".09"/>
       <text x="200" y="146" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="700" fill="#fff" text-anchor="middle">20000</text>
       <text x="200" y="168" font-family="Arial, Helvetica, sans-serif" font-size="15" fill="#b8c4e8" text-anchor="middle">mAh</text>
       <circle cx="160" cy="216" r="7" fill="#3ddc97"/><circle cx="186" cy="216" r="7" fill="#3ddc97"/><circle cx="212" cy="216" r="7" fill="#3ddc97"/><circle cx="238" cy="216" r="7" fill="#33405f"/>
       <rect x="146" y="300" width="42" height="12" rx="4" fill="#0a0f20"/>
       <rect x="212" y="300" width="42" height="12" rx="4" fill="#0a0f20"/>
       <rect x="154" y="258" width="92" height="6" rx="3" fill="#fff" opacity=".12"/>`
    ),

  projector: () =>
    frame(
      '#ffffff',
      '#c9dcf0',
      lg('pj', '#f3f5fa', '#c3cbde', true) + `<radialGradient id="lens" cx="40%" cy="38%" r="70%"><stop offset="0" stop-color="#6f93ff"/><stop offset="0.5" stop-color="#1b2a66"/><stop offset="1" stop-color="#070b1d"/></radialGradient>`,
      `<rect x="68" y="160" width="264" height="136" rx="30" fill="url(#pj)"/>
       <rect x="232" y="142" width="44" height="26" rx="9" fill="#aab4ca"/>
       <circle cx="142" cy="228" r="50" fill="#222a44"/>
       <circle cx="142" cy="228" r="38" fill="url(#lens)"/>
       <circle cx="128" cy="214" r="9" fill="#fff" opacity=".55"/>
       <rect x="224" y="196" width="6" height="64" rx="3" fill="#9aa5bf"/><rect x="238" y="196" width="6" height="64" rx="3" fill="#9aa5bf"/><rect x="252" y="196" width="6" height="64" rx="3" fill="#9aa5bf"/><rect x="266" y="196" width="6" height="64" rx="3" fill="#9aa5bf"/><rect x="280" y="196" width="6" height="64" rx="3" fill="#9aa5bf"/>
       <circle cx="304" cy="182" r="5" fill="#3ddc97"/>
       <rect x="92" y="296" width="36" height="9" rx="4" fill="#7f8aa6"/><rect x="272" y="296" width="36" height="9" rx="4" fill="#7f8aa6"/>`
    ),

  charger: () =>
    frame(
      '#ffffff',
      '#ffe7bd',
      lg('ch', '#ffffff', '#dfe5f1', true),
      `<path d="M200 138 C200 86 290 104 296 54" fill="none" stroke="#1b2138" stroke-width="10" stroke-linecap="round"/>
       <rect x="284" y="38" width="26" height="28" rx="6" fill="#2d3552" transform="rotate(8 297 52)"/>
       <rect x="138" y="128" width="124" height="148" rx="24" fill="url(#ch)"/>
       <rect x="172" y="144" width="56" height="18" rx="9" fill="#151a30"/>
       <text x="200" y="224" font-family="Arial, Helvetica, sans-serif" font-size="38" font-weight="800" fill="#1747d1" text-anchor="middle">65W</text>
       <circle cx="200" cy="248" r="4" fill="#3ddc97"/>
       <rect x="170" y="276" width="14" height="34" rx="3" fill="#b6bfd2"/>
       <rect x="216" y="276" width="14" height="34" rx="3" fill="#b6bfd2"/>
       <rect x="146" y="136" width="8" height="130" rx="4" fill="#fff" opacity=".7"/>`
    ),

  mouse: () =>
    frame(
      '#ffffff',
      '#dde3f0',
      lg('ms', '#ffffff', '#c6cee0', true),
      `<path d="M200 66 C272 66 304 118 304 198 C304 292 262 342 200 342 C138 342 96 292 96 198 C96 118 128 66 200 66 Z" fill="url(#ms)" stroke="#aeb8cf" stroke-width="2"/>
       <path d="M98 190 H302" stroke="#a9b3ca" stroke-width="3" fill="none"/>
       <path d="M200 66 V190" stroke="#a9b3ca" stroke-width="3" fill="none"/>
       <rect x="188" y="104" width="24" height="52" rx="12" fill="#1747d1"/>
       <rect x="194" y="112" width="4" height="14" rx="2" fill="#fff" opacity=".6"/>
       <ellipse cx="146" cy="170" rx="22" ry="62" fill="#fff" opacity=".6" transform="rotate(12 146 170)"/>
       <circle cx="200" cy="288" r="9" fill="#d3d9e8"/>`
    ),

  speaker: () =>
    frame(
      '#ffffff',
      '#f6d3d8',
      lg('sp', '#f46477', '#a8132a', true) +
        '<pattern id="grille" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="2.6" fill="#5b0b18" opacity=".45"/></pattern>',
      `<path d="M150 150 C150 108 250 108 250 150" fill="none" stroke="#2a2f3a" stroke-width="12" stroke-linecap="round"/>
       <rect x="72" y="140" width="256" height="150" rx="75" fill="url(#sp)"/>
       <rect x="72" y="140" width="256" height="150" rx="75" fill="url(#grille)"/>
       <rect x="96" y="150" width="208" height="14" rx="7" fill="#fff" opacity=".22"/>
       <circle cx="200" cy="216" r="26" fill="#fff" opacity=".95"/>
       <path d="M192 203 L192 229 L214 216 Z" fill="#a8132a"/>
       <circle cx="116" cy="216" r="5" fill="#fff" opacity=".8"/><circle cx="284" cy="216" r="5" fill="#fff" opacity=".8"/>`
    ),

  fan: () => {
    const blades = [0, 90, 180, 270]
      .map((a) => `<ellipse cx="200" cy="112" rx="24" ry="44" fill="url(#bl)" transform="rotate(${a + 14} 200 170)"/>`)
      .join('');
    const spokes = Array.from({ length: 12 }, (_, i) => {
      const t = (i * Math.PI) / 6;
      return `<line x1="${200 + 14 * Math.cos(t)}" y1="${170 + 14 * Math.sin(t)}" x2="${200 + 96 * Math.cos(t)}" y2="${170 + 96 * Math.sin(t)}" stroke="#2b9db8" stroke-width="2" opacity=".55"/>`;
    }).join('');
    return frame(
      '#ffffff',
      '#cfeaf0',
      lg('bl', '#bfeaf5', '#4fb3cc', true) + lg('fb', '#3b4252', '#1c212c', true),
      `<rect x="186" y="262" width="28" height="56" rx="8" fill="#555e73"/>
       <rect x="138" y="308" width="124" height="28" rx="14" fill="url(#fb)"/>
       <circle cx="200" cy="170" r="98" fill="#eaf8fb" fill-opacity=".7" stroke="#2b9db8" stroke-width="8"/>
       <circle cx="200" cy="170" r="66" fill="none" stroke="#2b9db8" stroke-width="2.5" opacity=".6"/>
       <circle cx="200" cy="170" r="36" fill="none" stroke="#2b9db8" stroke-width="2.5" opacity=".6"/>
       ${spokes}${blades}
       <circle cx="200" cy="170" r="17" fill="#2b9db8"/><circle cx="200" cy="170" r="7" fill="#e8fbff"/>
       <circle cx="226" cy="322" r="4" fill="#3ddc97"/>`
    );
  },

  kettle: () =>
    frame(
      '#ffffff',
      '#ece3cf',
      lg('st', '#f4f6fa', '#a9b2c4') + lg('lid', '#8a93a8', '#555d72', true),
      `<path d="M128 176 C66 176 66 292 126 292" fill="none" stroke="#262b38" stroke-width="18" stroke-linecap="round"/>
       <path d="M268 178 L336 128 L346 146 L272 214 Z" fill="url(#st)"/>
       <path d="M132 150 L268 150 L286 300 Q287 322 264 322 L136 322 Q113 322 114 300 Z" fill="url(#st)"/>
       <rect x="176" y="198" width="32" height="96" rx="10" fill="#5ab6ff" opacity=".5"/>
       <rect x="144" y="158" width="9" height="150" rx="4" fill="#fff" opacity=".5"/>
       <rect x="146" y="120" width="108" height="34" rx="16" fill="url(#lid)"/>
       <circle cx="200" cy="112" r="11" fill="#262b38"/>
       <rect x="108" y="318" width="184" height="16" rx="8" fill="#262b38"/>
       <circle cx="262" cy="326" r="3.5" fill="#ff6b3d"/>`
    ),

  hoodie: () =>
    frame(
      '#ffffff',
      '#f7dfae',
      lg('hd', '#4f6bf0', '#2c3fb5', true) + lg('hs', '#3f5ae0', '#26379e', true),
      `<path d="M140 146 L80 204 L54 306 L96 320 L128 240 L146 212 Z" fill="url(#hs)"/>
       <path d="M260 146 L320 204 L346 306 L304 320 L272 240 L254 212 Z" fill="url(#hs)"/>
       <rect x="54" y="300" width="44" height="22" rx="8" fill="#1f2d86" transform="rotate(-14 76 311)"/>
       <rect x="302" y="300" width="44" height="22" rx="8" fill="#1f2d86" transform="rotate(14 324 311)"/>
       <path d="M138 142 L262 142 L276 330 L124 330 Z" fill="url(#hd)"/>
       <path d="M146 146 C140 76 260 76 254 146 C240 182 160 182 146 146 Z" fill="#2f45c6"/>
       <ellipse cx="200" cy="140" rx="34" ry="38" fill="#18246b"/>
       <path d="M188 172 L186 232" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
       <path d="M212 172 L214 232" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
       <rect x="182" y="228" width="8" height="14" rx="3" fill="#e9edff"/><rect x="210" y="228" width="8" height="14" rx="3" fill="#e9edff"/>
       <path d="M150 262 L250 262 L264 314 L136 314 Z" fill="#2539a8"/>
       <path d="M150 262 L250 262" stroke="#1b2a82" stroke-width="3"/>
       <rect x="124" y="322" width="152" height="14" rx="6" fill="#1f2d86"/>`
    ),

  tee: () =>
    frame(
      '#ffffff',
      '#cfe0f7',
      lg('te', '#8dbbf7', '#4f86d6', true) + lg('co', '#3f72c0', '#2f5da6', true),
      `<path d="M148 88 L106 108 L54 170 L98 208 L126 180 L126 346 L274 346 L274 180 L302 208 L346 170 L294 108 L252 88 Q200 130 148 88 Z" fill="url(#te)"/>
       <path d="M148 88 Q200 130 252 88 L242 80 Q200 112 158 80 Z" fill="url(#co)"/>
       <rect x="194" y="104" width="12" height="78" rx="4" fill="#3f72c0"/>
       <circle cx="200" cy="124" r="4.5" fill="#fff"/><circle cx="200" cy="146" r="4.5" fill="#fff"/><circle cx="200" cy="168" r="4.5" fill="#fff"/>
       <rect x="138" y="190" width="8" height="140" rx="4" fill="#fff" opacity=".22"/>
       <path d="M126 336 H274" stroke="#3f72c0" stroke-width="3" opacity=".5"/>`
    ),

  shawl: () => {
    const fringe = Array.from({ length: 26 }, (_, i) => {
      const x = 76 + i * 9.6;
      const y = 296 + 22 * Math.sin(((x - 70) / 260) * Math.PI) * 0.1 + 14 * (1 - Math.abs((x - 200) / 130)) * 0.35;
      return `<line x1="${x.toFixed(1)}" y1="${(y - 4).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + 26).toFixed(1)}" stroke="#f2d7a6" stroke-width="3" stroke-linecap="round"/>`;
    }).join('');
    return frame(
      '#ffffff',
      '#f3cfc8',
      lg('sh', '#c1495a', '#8f2438', true) +
        '<pattern id="plaid" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="none"/><rect x="0" y="16" width="40" height="6" fill="#f2d7a6" opacity=".75"/><rect x="16" y="0" width="6" height="40" fill="#f2d7a6" opacity=".75"/><rect x="0" y="4" width="40" height="2" fill="#2b0d14" opacity=".35"/><rect x="4" y="0" width="2" height="40" fill="#2b0d14" opacity=".35"/></pattern>',
      `<path d="M70 104 Q200 70 330 104 L338 298 Q200 328 62 298 Z" fill="url(#sh)"/>
       <path d="M70 104 Q200 70 330 104 L338 298 Q200 328 62 298 Z" fill="url(#plaid)"/>
       <path d="M70 104 Q200 70 330 104" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="4"/>
       <path d="M62 150 Q200 184 338 150 L334 176 Q200 212 66 176 Z" fill="#000" opacity=".08"/>
       ${fringe}`
    );
  },

  lipset: () =>
    frame(
      '#ffffff',
      '#f6d6e6',
      lg('bt', '#ffd3e3', '#ef7fae', true) + lg('cp', '#ffffff', '#e5e8f0') + lg('tb', '#ff6f9f', '#d02a68', true),
      `<rect x="214" y="124" width="92" height="196" rx="24" fill="url(#bt)"/>
       <rect x="228" y="84" width="64" height="48" rx="12" fill="url(#cp)"/>
       <rect x="222" y="190" width="76" height="82" rx="10" fill="#fff" opacity=".88"/>
       <path d="M260 206 C246 224 246 244 260 252 C274 244 274 224 260 206 Z" fill="#ef7fae"/>
       <rect x="226" y="262" width="68" height="4" rx="2" fill="#ef7fae" opacity=".6"/>
       <rect x="224" y="134" width="8" height="170" rx="4" fill="#fff" opacity=".45"/>
       <rect x="96" y="210" width="62" height="112" rx="14" fill="url(#tb)"/>
       <rect x="96" y="176" width="62" height="44" rx="12" fill="url(#cp)"/>
       <rect x="106" y="226" width="8" height="84" rx="4" fill="#fff" opacity=".35"/>
       <rect x="102" y="262" width="50" height="22" rx="6" fill="#fff" opacity=".85"/>`
    ),

  facewash: () =>
    frame(
      '#ffffff',
      '#d2efe8',
      lg('tu', '#18a5bd', '#0a6f86') + lg('jr', '#e9faf6', '#b9e4d9', true),
      `<path d="M132 304 L110 112 Q160 98 210 112 L188 304 Z" fill="url(#tu)" transform="translate(-6 0)"/>
       <rect x="100" y="94" width="104" height="24" rx="4" fill="#0a6f86" transform="translate(-6 0)"/>
       <path d="M110 100 V114 M122 100 V114 M134 100 V114 M146 100 V114 M158 100 V114 M170 100 V114 M182 100 V114 M194 100 V114" stroke="#fff" stroke-opacity=".35" stroke-width="2" transform="translate(-6 0)"/>
       <rect x="120" y="300" width="68" height="36" rx="8" fill="#095468" transform="translate(-6 0)"/>
       <path d="M154 176 C138 198 138 222 154 232 C170 222 170 198 154 176 Z" fill="#fff" opacity=".92"/>
       <rect x="126" y="250" width="56" height="5" rx="2.5" fill="#fff" opacity=".6"/>
       <rect x="126" y="262" width="40" height="5" rx="2.5" fill="#fff" opacity=".4"/>
       <rect x="232" y="258" width="110" height="68" rx="16" fill="url(#jr)"/>
       <rect x="226" y="232" width="122" height="34" rx="11" fill="#0a6f86"/>
       <rect x="240" y="240" width="8" height="72" rx="4" fill="#fff" opacity=".5"/>
       <ellipse cx="287" cy="290" rx="22" ry="8" fill="#0a6f86" opacity=".18"/>`
    )
};

export const productArt = (kind) => (KINDS[kind] || KINDS.headphones)();
export const ART_KINDS = Object.keys(KINDS);
