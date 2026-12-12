/* KOMBO — catalogue : univers, jeux, illustrations SVG (une par univers, une par jeu).
 * Pour ajouter un jeu : une entrée dans GAMES (status 'ready' une fois son moteur branché côté serveur). */
(function () {
  const K = (window.KOMBO = window.KOMBO || {});
  let uidn = 0;
  const uid = () => 'k' + (++uidn);

  /* ---------- Illustrations d'univers (400×300) ---------- */
  const U = (c1, c2, body, defs = '') => {
    const id = uid();
    return `<svg class="art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>${defs}</defs><rect width="400" height="300" fill="url(#${id})"/>${body}</svg>`;
  };
  const stars = (n, seed = 3) => { let s = '', r = seed; for (let i = 0; i < n; i++) { r = (r * 9301 + 49297) % 233280; const x = r / 233280 * 400; r = (r * 9301 + 49297) % 233280; const y = r / 233280 * 170; s += `<circle class="tw" style="animation-delay:${(i % 7) * .35}s" cx="${x | 0}" cy="${y | 0}" r="${1 + (i % 3) * .6}" fill="#fff"/>`; } return s; };

  const UART = {
    famille: () => U('#ffb347', '#ff3f6c', `
      <g class="sunrays" style="transform-origin:300px 90px"><circle cx="300" cy="90" r="70" fill="#fff3b0" opacity=".25"/>${Array.from({ length: 12 }, (_, i) => `<rect x="297" y="8" width="6" height="26" rx="3" fill="#fff3b0" opacity=".6" transform="rotate(${i * 30} 300 90)"/>`).join('')}</g>
      <circle cx="300" cy="90" r="38" fill="#fff6c8"/>
      <path d="M0 230 Q100 190 200 225 T400 215 V300 H0Z" fill="#7a1d4f" opacity=".55"/>
      <path d="M0 260 Q120 225 230 255 T400 245 V300 H0Z" fill="#3b0f3a"/>
      <g class="fl"><rect x="110" y="160" width="120" height="90" rx="6" fill="#fff0dc"/><path d="M96 166 L170 108 L244 166Z" fill="#e2373f"/><rect x="195" y="124" width="18" height="30" fill="#b92a35"/>
      <rect x="156" y="198" width="30" height="52" rx="4" fill="#8a3a2a"/><rect x="124" y="180" width="26" height="26" rx="3" fill="#ffd36b"/><rect x="194" y="180" width="26" height="26" rx="3" fill="#ffd36b"/>
      <path class="pu" style="transform-origin:170px 140px" d="M170 150 c-16-12-14-26-2-26 6 0 2 6 2 6s-4-6 2-6c12 0 14 14-2 26z" fill="#fff"/></g>
      <g class="rise" style="animation-delay:.2s"><ellipse cx="60" cy="120" rx="20" ry="25" fill="#1fa2ff"/><path d="M60 145 V200" stroke="#fff" opacity=".6"/></g>
      <g class="rise" style="animation-delay:1.1s"><ellipse cx="350" cy="170" rx="16" ry="21" fill="#3ddc4a"/><path d="M350 191 V240" stroke="#fff" opacity=".6"/></g>
      <g class="rise" style="animation-delay:2s"><ellipse cx="30" cy="190" rx="14" ry="18" fill="#ff3fa4"/><path d="M30 208 V250" stroke="#fff" opacity=".6"/></g>`),
    couple: () => U('#2a0a5e', '#c2287a', `${stars(40, 7)}
      <circle cx="320" cy="70" r="34" fill="#fff4cf"/><circle cx="334" cy="62" r="30" fill="#4b1a82"/>
      <g class="pu" style="transform-origin:170px 160px"><path d="M170 215 C110 170 105 110 150 110 C165 110 170 125 170 125 C170 125 175 110 190 110 C235 110 230 170 170 215Z" fill="#ff3fa4" opacity=".9"/></g>
      <g class="pu" style="transform-origin:230px 170px;animation-delay:.5s"><path d="M236 225 C176 180 171 120 216 120 C231 120 236 135 236 135 C236 135 241 120 256 120 C301 120 296 180 236 225Z" fill="#ffb21e" opacity=".85" style="mix-blend-mode:screen"/></g>
      <g class="tw" fill="#fff"><path d="M70 110 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z"/><path d="M340 200 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/></g>
      <path d="M0 270 Q100 240 200 262 T400 250 V300 H0Z" fill="#14052e"/>`),
    couple_famille: () => U('#1fd1c1', '#1f4fd8', `${stars(18, 11)}
      <path d="M0 250 Q60 200 120 215 L120 300 H0Z" fill="#0b2a6b"/><path d="M400 250 Q340 200 280 215 L280 300 H400Z" fill="#0b2a6b"/>
      <path d="M0 285 Q100 262 200 285 T400 280 V300 H0Z" fill="#0a1e50"/>
      <path d="M110 218 Q200 130 290 218" stroke="#ffb21e" stroke-width="10" fill="none" stroke-linecap="round" class="dash2"/>
      <path d="M110 218 Q200 130 290 218" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="4 10" class="dash"/>
      <g class="fl"><circle cx="70" cy="190" r="15" fill="#ff3fa4"/><rect x="58" y="204" width="24" height="26" rx="10" fill="#ff3fa4"/><circle cx="95" cy="205" r="10" fill="#ffb21e"/><rect x="87" y="214" width="17" height="18" rx="7" fill="#ffb21e"/></g>
      <g class="fl" style="animation-delay:.8s"><circle cx="320" cy="188" r="15" fill="#fff"/><rect x="308" y="202" width="24" height="28" rx="10" fill="#fff"/><circle cx="347" cy="205" r="10" fill="#9ff3ff"/><rect x="339" y="214" width="17" height="18" rx="7" fill="#9ff3ff"/><circle cx="296" cy="208" r="8" fill="#ffd36b"/></g>
      <g class="tw" fill="#fff"><circle cx="200" cy="150" r="4"/><circle cx="160" cy="165" r="2.5"/><circle cx="240" cy="165" r="2.5"/></g>`),
    amis: () => U('#2b0a8a', '#ff2f8a', `
      <g class="sunrays" style="transform-origin:200px 150px;animation-duration:24s">${Array.from({ length: 16 }, (_, i) => `<path d="M200 150 L${200 + 260 * Math.cos(i * .3927)} ${150 + 260 * Math.sin(i * .3927)} L${200 + 260 * Math.cos(i * .3927 + .12)} ${150 + 260 * Math.sin(i * .3927 + .12)}Z" fill="#fff" opacity=".07"/>`).join('')}</g>
      <path class="pu" style="transform-origin:200px 150px" d="M215 55 L150 160 H195 L180 250 L260 130 H212Z" fill="#ffd21f" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      <g class="fl"><rect x="40" y="70" width="86" height="48" rx="16" fill="#fff"/><path d="M60 118 l-10 18 28-18z" fill="#fff"/><text x="83" y="105" font-size="30" font-weight="900" fill="#ff2f8a" text-anchor="middle" font-family="system-ui">HA!</text></g>
      <g class="fl" style="animation-delay:1s"><rect x="290" y="160" width="76" height="44" rx="14" fill="#1fe0d0"/><path d="M340 204 l10 16 -26-16z" fill="#1fe0d0"/><text x="328" y="192" font-size="26" font-weight="900" fill="#2b0a8a" text-anchor="middle" font-family="system-ui">GO</text></g>
      ${Array.from({ length: 22 }, (_, i) => { const c = ['#1fa2ff', '#ffd21f', '#3ddc4a', '#fff', '#ff3fa4'][i % 5]; return `<rect class="conf" style="animation-delay:${(i % 8) * .3}s;--x:${(i * 53) % 400}px" x="${(i * 53) % 400}" y="${(i * 37) % 120}" width="8" height="${i % 2 ? 8 : 14}" rx="2" fill="${c}" transform="rotate(${i * 31} ${(i * 53) % 400} ${(i * 37) % 120})"/>`; }).join('')}`),
    mixte: () => U('#0e2a78', '#15a66b', `${stars(14, 5)}
      <g style="mix-blend-mode:screen"><circle class="fl" cx="150" cy="140" r="86" fill="#1fa2ff" opacity=".8"/><circle class="fl" style="animation-delay:.7s" cx="250" cy="140" r="70" fill="#ffb21e" opacity=".8"/><circle class="fl" style="animation-delay:1.4s" cx="200" cy="205" r="54" fill="#ff3fa4" opacity=".8"/></g>
      <g fill="#fff"><circle cx="150" cy="110" r="14"/><rect x="136" y="126" width="28" height="36" rx="12"/><circle cx="262" cy="118" r="11"/><rect x="251" y="131" width="22" height="30" rx="10"/><circle cx="200" cy="190" r="8"/><rect x="192" y="200" width="16" height="22" rx="7"/><circle cx="224" cy="200" r="6"/><rect x="218" y="207" width="12" height="16" rx="5"/></g>`),
    collegues: () => U('#0b1c5c', '#2a6bff', `${stars(16, 9)}
      <g class="pu" style="transform-origin:200px 70px"><circle cx="200" cy="70" r="46" fill="#ffd96b" opacity=".25"/><path d="M200 38 a24 24 0 0 1 14 44 v12 h-28 v-12 a24 24 0 0 1 14-44z" fill="#ffd96b"/><rect x="187" y="98" width="26" height="8" rx="3" fill="#cfd8ff"/></g>
      <g fill="#0a1440">${[[20, 150, 60, 150], [86, 120, 50, 180], [142, 170, 60, 130], [208, 110, 56, 190], [270, 150, 50, 150], [326, 130, 60, 170]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>`).join('')}</g>
      <g>${[[20, 150, 60, 150], [86, 120, 50, 180], [142, 170, 60, 130], [208, 110, 56, 190], [270, 150, 50, 150], [326, 130, 60, 170]].map(([x, y, w, h], b) => { let s = ''; for (let r = 0; r < Math.floor((h - 14) / 22); r++) for (let c = 0; c < Math.floor((w - 8) / 16); c++) if ((r * 7 + c * 3 + b) % 3) s += `<rect class="tw" style="animation-delay:${((r + c + b) % 6) * .4}s" x="${x + 8 + c * 16}" y="${y + 10 + r * 22}" width="8" height="12" rx="1.5" fill="#ffd96b"/>`; return s; }).join('')}</g>`),
    aleatoire: () => U('#4a1d96', '#ff8a1f', `${stars(26, 13)}
      <g class="sunrays" style="transform-origin:200px 150px;animation-duration:30s"><circle cx="200" cy="150" r="118" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="3" stroke-dasharray="6 14"/></g>
      <g class="tumble" style="transform-origin:140px 160px"><rect x="90" y="110" width="100" height="100" rx="22" fill="#fff"/><g fill="#4a1d96"><circle cx="118" cy="138" r="9"/><circle cx="162" cy="138" r="9"/><circle cx="140" cy="160" r="9"/><circle cx="118" cy="182" r="9"/><circle cx="162" cy="182" r="9"/></g></g>
      <g class="tumble" style="transform-origin:270px 150px;animation-delay:-1.4s"><rect x="225" y="105" width="90" height="90" rx="20" fill="#ffd21f"/><g fill="#7a2a00"><circle cx="252" cy="132" r="8"/><circle cx="288" cy="168" r="8"/><circle cx="270" cy="150" r="8"/></g></g>
      <text class="pu" style="transform-origin:330px 70px" x="330" y="90" font-size="64" font-weight="900" fill="#fff" text-anchor="middle" font-family="system-ui">?</text>
      <text class="pu" style="transform-origin:60px 80px;animation-delay:.6s" x="60" y="100" font-size="44" font-weight="900" fill="#ffd21f" text-anchor="middle" font-family="system-ui">?</text>`),
  };

  /* ---------- Illustrations de jeux (160×120) ---------- */
  const G = (c1, c2, body) => {
    const id = uid();
    return `<svg class="art" viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="160" height="120" fill="url(#${id})"/>${body}</svg>`;
  };
  const W = 'rgba(255,255,255,.92)', D = 'rgba(0,0,20,.35)';
  const GART = {
    mission: () => G('#ff9a3c', '#d6336c', `<path d="M0 120 L48 48 L84 92 L116 58 L160 120Z" fill="${D}"/><path d="M20 108 Q60 80 80 92 T112 62" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 5" class="dash"/><path d="M116 58 V26" stroke="#fff" stroke-width="3"/><path class="wave" d="M116 26 l24 7 -24 9z" fill="#ffe066"/><circle cx="36" cy="26" r="9" fill="#fff6c8"/>`),
    code: () => G('#1f6bff', '#0b1a5a', `<text x="80" y="30" font-size="14" fill="#7fc6ff" text-anchor="middle" font-family="ui-monospace,monospace" class="tw">4 · 2 · 7 · ?</text><path d="M56 62 V48 a24 24 0 0 1 48 0 V62" fill="none" stroke="#cfe6ff" stroke-width="9" stroke-linecap="round"/><rect x="42" y="58" width="76" height="52" rx="12" fill="#ffb21e"/><circle cx="80" cy="82" r="8" fill="#5a3a00"/><rect x="77" y="86" width="6" height="14" rx="3" fill="#5a3a00"/>`),
    fabrique: () => G('#ff8a1f', '#7a2fe0', `<g class="fl"><rect x="30" y="70" width="34" height="34" rx="6" fill="#ffd21f"/><rect x="66" y="70" width="34" height="34" rx="6" fill="#1fe0d0"/><rect x="48" y="34" width="34" height="34" rx="6" fill="#ff3fa4" transform="rotate(-8 65 51)"/></g><g class="spin" style="transform-origin:122px 54px"><circle cx="122" cy="54" r="20" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="7 6"/><circle cx="122" cy="54" r="10" fill="#fff"/></g>`),
    synchro: () => G('#ff4fa3', '#6a2cf5', `<circle class="pu" style="transform-origin:62px 60px" cx="62" cy="60" r="34" fill="#fff" opacity=".85"/><circle class="pu" style="transform-origin:98px 60px" cx="98" cy="60" r="34" fill="#ffd21f" opacity=".8"/><path d="M80 32 a34 34 0 0 1 0 56 a34 34 0 0 1 0-56z" fill="#ff3fa4"/><path d="M10 100 q18-14 35 0 t35 0 t35 0 t35 0" fill="none" stroke="#fff" stroke-width="3" class="dash" stroke-dasharray="6 6"/>`),
    duo: () => G('#b01f8c', '#2a0a5e', `<circle cx="38" cy="60" r="20" fill="#fff"/><circle cx="122" cy="60" r="20" fill="#ffd21f"/>${[0, 1, 2, 3].map(i => `<ellipse cx="${62 + i * 12}" cy="60" rx="9" ry="5" fill="none" stroke="#fff" stroke-width="3" transform="rotate(${i % 2 ? 0 : 90} ${62 + i * 12} 60)"/>`).join('')}<path d="M72 20 l16 16 m0-16 l-16 16" stroke="#ff4d5e" stroke-width="5" stroke-linecap="round" class="pu" style="transform-origin:80px 28px"/>`),
    complice: () => G('#ff6b9a', '#8a2be2', `<path d="M16 96 Q50 30 90 70 T146 28" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" class="dash"/><circle class="fl" cx="30" cy="84" r="9" fill="#ffd21f"/><g class="fl" style="animation-delay:.5s"><circle cx="136" cy="34" r="11" fill="none" stroke="#fff" stroke-width="5"/><rect x="130" y="42" width="6" height="26" rx="3" fill="#fff"/><rect x="136" y="56" width="10" height="5" fill="#fff"/></g><ellipse cx="80" cy="96" rx="22" ry="12" fill="#fff"/><circle cx="80" cy="96" r="7" fill="#8a2be2"/>`),
    pont: () => G('#1f6bff', '#ff3fa4', `<path d="M0 120 V74 H44 L36 120Z M160 120 V74 H116 L124 120Z" fill="${D}"/><path d="M44 74 Q80 36 116 74" fill="none" stroke="#ffd21f" stroke-width="5"/>${Array.from({ length: 7 }, (_, i) => `<rect class="plank" style="animation-delay:${i * .12}s" x="${46 + i * 10}" y="72" width="8" height="5" fill="${i < 3 ? '#1fa2ff' : i > 3 ? '#ff3fa4' : '#ffd21f'}"/>`).join('')}<path d="M0 104 q20-8 40 0 t40 0 t40 0 t40 0" fill="none" stroke="#fff" opacity=".4" stroke-width="2" class="dash" stroke-dasharray="5 7"/>`),
    alliances: () => G('#00b8a9', '#1f4fd8', `<path class="fl" d="M28 28 h46 v40 q0 22-23 32 q-23-10-23-32z" fill="#fff"/><path class="fl" style="animation-delay:.7s" d="M86 28 h46 v40 q0 22-23 32 q-23-10-23-32z" fill="#ffd21f"/><path d="M51 44 l6 12 13 2 -10 9 3 13 -12-7 -12 7 3-13 -10-9 13-2z" fill="#1f4fd8" transform="translate(-1 -2) scale(.8)"/><path d="M80 52 l14 14" stroke="#1f4fd8" stroke-width="6" stroke-linecap="round"/>`),
    melange: () => G('#ff8a1f', '#d6336c', `<g class="spin" style="transform-origin:80px 60px"><circle cx="80" cy="24" r="14" fill="#fff"/><rect x="104" y="48" width="26" height="26" rx="4" fill="#ffd21f"/><path d="M80 112 l16-26 h-32z" fill="#1fe0d0"/><path d="M30 60 l5 10 11 2-8 8 2 11-10-6-10 6 2-11-8-8 11-2z" fill="#6a2cf5" transform="translate(-4 -14)"/></g>`),
    panique: () => G('#ff2f4f', '#4a0a1e', `<g class="pu" style="transform-origin:80px 70px"><circle cx="80" cy="70" r="52" fill="#fff" opacity=".1"/><circle cx="80" cy="70" r="36" fill="#fff" opacity=".12"/></g><path d="M52 84 a28 28 0 0 1 56 0z" fill="#ff4d5e" stroke="#fff" stroke-width="3"/><rect x="46" y="84" width="68" height="12" rx="4" fill="#ffd21f"/><path d="M80 44 V30 M52 54 l-10-8 M108 54 l10-8" stroke="#ffd21f" stroke-width="4" stroke-linecap="round" class="tw"/><text x="80" y="76" font-size="22" font-weight="900" fill="#fff" text-anchor="middle" font-family="system-ui">!</text>`),
    imposteur: () => G('#5a2fd6', '#1b0a4a', `${[0, 1, 2, 3].map(i => `<g class="${i === 2 ? 'shake' : ''}"><circle cx="${28 + i * 35}" cy="62" r="15" fill="${i === 2 ? '#ff4d5e' : '#fff'}"/><circle cx="${23 + i * 35}" cy="60" r="2.5" fill="#1b0a4a"/><circle cx="${33 + i * 35}" cy="60" r="2.5" fill="#1b0a4a"/><path d="M${22 + i * 35} 69 q6 ${i === 2 ? -4 : 4} 12 0" fill="none" stroke="#1b0a4a" stroke-width="2"/></g>`).join('')}<circle class="fl" cx="108" cy="46" r="20" fill="none" stroke="#ffd21f" stroke-width="5"/><path d="M122 60 l18 20" stroke="#ffd21f" stroke-width="6" stroke-linecap="round"/>`),
    marche: () => G('#ffb21e', '#d9480f', `<path d="M80 34 V100 M52 100 H108" stroke="#fff" stroke-width="5" stroke-linecap="round"/><g class="seesaw" style="transform-origin:80px 36px"><path d="M30 36 H130" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M30 36 l-12 32 h24z M130 36 l-12 32 h24z" fill="none" stroke="#fff" stroke-width="2.5"/><ellipse cx="30" cy="70" rx="16" ry="5" fill="#fff"/><ellipse cx="130" cy="70" rx="16" ry="5" fill="#fff"/><circle cx="24" cy="62" r="6" fill="#ffd21f" stroke="#7a3a00"/><circle cx="36" cy="62" r="6" fill="#ffd21f" stroke="#7a3a00"/></g>`),
    cameleon: () => G('#3ddc4a', '#0a7a6a', `<g class="hue"><path d="M118 70 q22 0 22 -22 q0-14-12-14 q-10 0-10 10 q0 8 8 8" fill="none" stroke="#c6ff7a" stroke-width="8" stroke-linecap="round"/><ellipse cx="72" cy="70" rx="46" ry="26" fill="#9be15d"/><path d="M40 70 q14-22 30 0 t30 0" fill="none" stroke="#ff3fa4" stroke-width="6"/><path d="M34 80 q14 12 30 0 t30 0" fill="none" stroke="#ffd21f" stroke-width="6"/><circle cx="46" cy="60" r="12" fill="#fff"/><circle cx="44" cy="60" r="5" fill="#0a3a2a"/></g><path d="M30 100 H130" stroke="#5a3a1a" stroke-width="6" stroke-linecap="round"/>`),
    connexions: () => G('#1fa2ff', '#6a2cf5', `<g stroke="#fff" stroke-width="2.5" opacity=".8"><path d="M30 34 L80 60 L130 30 M80 60 L60 100 M80 60 L124 96 M30 34 L60 100 M130 30 L124 96"/></g>${[[30, 34], [80, 60], [130, 30], [60, 100], [124, 96]].map(([x, y], i) => `<circle class="pu" style="transform-origin:${x}px ${y}px;animation-delay:${i * .3}s" cx="${x}" cy="${y}" r="${i === 1 ? 11 : 8}" fill="${['#ffd21f', '#fff', '#ff3fa4', '#3ddc4a', '#1fe0d0'][i]}"/>`).join('')}`),
    scenario: () => G('#8a2be2', '#ff6b9a', `<path d="M80 40 q-26-12-56-6 v62 q30-6 56 6z M80 40 q26-12 56-6 v62 q-30-6-56 6z" fill="#fff"/><path d="M80 40 V102" stroke="#8a2be2" stroke-width="2"/><g stroke="#c9b3ff" stroke-width="3" stroke-linecap="round"><path d="M34 54 h32 M34 66 h28 M34 78 h30 M94 54 h32 M94 66 h26 M94 78 h30"/></g><g class="fl"><rect x="96" y="8" width="52" height="26" rx="10" fill="#ffd21f"/><path d="M110 34 l-6 10 16-10z" fill="#ffd21f"/><text x="122" y="27" font-size="15" font-weight="900" fill="#7a3a00" text-anchor="middle" font-family="system-ui">…!</text></g>`),
    projet: () => G('#4f7bff', '#1c2a7a', `<g opacity=".25" stroke="#fff">${[20, 40, 60, 80, 100, 120, 140].map(x => `<path d="M${x} 0 V120"/>`).join('')}${[20, 40, 60, 80, 100].map(y => `<path d="M0 ${y} H160"/>`).join('')}</g><g class="tilt" style="transform-origin:60px 104px"><rect x="40" y="82" width="40" height="22" fill="#ffd21f"/><rect x="48" y="60" width="32" height="22" fill="#ff3fa4"/><path d="M44 60 L64 38 L84 60z" fill="#1fe0d0"/></g><g class="spin" style="transform-origin:122px 58px"><circle cx="122" cy="58" r="17" fill="none" stroke="#fff" stroke-width="8" stroke-dasharray="6 5"/></g><circle cx="122" cy="58" r="6" fill="#fff"/>`),
    negociation: () => G('#14b8a6', '#3b3ac9', `<circle cx="80" cy="60" r="38" fill="#fff"/><path d="M80 60 V22 A38 38 0 0 1 114 78Z" fill="#ffd21f" class="pu" style="transform-origin:80px 60px"/><path d="M80 60 L114 78 A38 38 0 0 1 46 78Z" fill="#ff3fa4"/><g stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M22 28 h20 m-7-7 l7 7 -7 7" /><path d="M138 28 h-20 m7-7 l-7 7 7 7"/></g>`),
    crise: () => G('#ff4d5e', '#7a1a8a', `<path class="shake" d="M80 16 L134 100 H26Z" fill="#ffd21f" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><rect x="76" y="44" width="8" height="30" rx="4" fill="#7a1a1a"/><circle cx="80" cy="86" r="5" fill="#7a1a1a"/><g class="spin" style="transform-origin:130px 34px"><circle cx="130" cy="34" r="16" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="10 10"/></g>`),
  };

  /* ---------- Univers ---------- */
  K.UNIVERSES = [
    { id: 'famille', name: 'Famille', tag: 'Rires, défis et complicité', pitch: 'De 7 à 77 ans, la maison devient une salle de jeu.', c: ['#ff9a3c', '#ff3f6c'], fx: ['🎈', '❤️', '⭐'], art: UART.famille },
    { id: 'couple', name: 'Couple', tag: 'À deux, tout devient un jeu', pitch: 'Complicité, intuition et défis à partager à deux.', c: ['#ff4fa3', '#7a2cff'], fx: ['💖', '✨', '💫'], art: UART.couple },
    { id: 'couple_famille', name: 'Couple & famille', tag: 'Deux équipes, un même élan', pitch: 'Deux foyers réunis : on se coordonne ou on coule !', c: ['#1fd1c1', '#1f4fd8'], fx: ['✨', '🌉', '💙'], art: UART.couple_famille },
    { id: 'amis', name: 'Amis', tag: 'Soirée garantie, chaos inclus', pitch: 'Des règles qui changent, des fous rires qui restent.', c: ['#ffd21f', '#ff2f8a'], fx: ['⚡', '🎉', '🔥'], art: UART.amis },
    { id: 'mixte', name: 'Groupe mixte', tag: 'Toutes générations, un seul jeu', pitch: 'Mamie, cousins, voisins : tout le monde a sa chance.', c: ['#7cf05a', '#1fa2ff'], fx: ['🫧', '🌈', '⭐'], art: UART.mixte },
    { id: 'collegues', name: 'Collègues', tag: 'L’esprit d’équipe, version défi', pitch: 'Casser la glace et souder l’équipe en s’amusant.', c: ['#4f7bff', '#1fe0d0'], fx: ['💡', '🚀', '✔️'], art: UART.collegues },
    { id: 'aleatoire', name: 'Découverte aléatoire', tag: 'Laissez le hasard choisir', pitch: 'Un jeu surprise parmi tous ceux disponibles.', c: ['#a855f7', '#ffb21e'], fx: ['🎲', '❓', '✨'], art: UART.aleatoire, random: true },
  ];

  /* ---------- Jeux ---------- */
  const opt = (key, label, choices, def) => ({ key, label, choices: choices.map(([v, l]) => ({ v, l })), def });
  K.GAMES = [
    // FAMILLE
    { id: 'mission', home: 'famille', name: 'La Mission', status: 'soon', c: ['#ff9a3c', '#d6336c'], art: GART.mission, players: '2–8', min: 2, max: 8, duration: '10–15 min', modes: ['Coopération'],
      tag: 'Des missions collectives avec contraintes', principle: 'Toute la famille accomplit des missions ensemble, chacun avec une contrainte secrète à respecter.', rules: [] },
    { id: 'code', home: 'famille', also: ['couple', 'couple_famille', 'amis', 'mixte', 'collegues'], name: 'Le Code secret', status: 'ready', c: ['#1f6bff', '#0b1a5a'], art: GART.code, players: '2–8', min: 2, max: 8, duration: '10–15 min', modes: ['Coopération'],
      tag: 'Des indices répartis, un code à trouver',
      principle: 'Chaque joueur détient des indices que lui seul voit. Seule la discussion à voix haute permet de reconstituer le code avant la fin du temps.',
      rules: ['Sur votre téléphone : vos indices secrets. Lisez-les à voix haute, sans montrer votre écran.', 'Ensemble, déduisez le code à chiffres, puis saisissez-le : le brouillon est partagé entre tous.', 'Trois vies pour toute la partie : une erreur en coûte une, mais vous indique combien de chiffres sont bien placés.', 'Déchiffrez 3 codes de plus en plus longs avant la fin du chrono.'],
      options: [opt('difficulty', 'Difficulté', [['easy', 'Facile'], ['normal', 'Normal'], ['hard', 'Difficile']], 'normal')] },
    { id: 'fabrique', home: 'famille', name: 'La Fabrique', status: 'soon', c: ['#ff8a1f', '#7a2fe0'], art: GART.fabrique, players: '2–8', min: 2, max: 8, duration: '15 min', modes: ['Coopération'],
      tag: 'Créer ensemble malgré l’imprévu', principle: 'Construisez une création commune pendant que des contraintes imprévues tombent en cours de route.', rules: [] },
    // COUPLE
    { id: 'synchro', home: 'couple', name: 'Synchro', status: 'soon', c: ['#ff4fa3', '#6a2cf5'], art: GART.synchro, players: '2', min: 2, max: 2, duration: '10 min', modes: ['Coopération'],
      tag: 'Faire les mêmes choix, sans se parler', principle: 'Deux joueurs répondent en secret : réussirez-vous à choisir exactement la même chose ?', rules: [] },
    { id: 'duo', home: 'couple', name: 'Duo impossible', status: 'soon', c: ['#b01f8c', '#2a0a5e'], art: GART.duo, players: '2', min: 2, max: 2, duration: '10–15 min', modes: ['Coopération'],
      tag: 'Des missions à règles de communication absurdes', principle: 'Réalisez des missions à deux avec des règles de communication de plus en plus étranges.', rules: [] },
    { id: 'complice', home: 'couple', name: 'Le Complice', status: 'soon', c: ['#ff6b9a', '#8a2be2'], art: GART.complice, players: '2', min: 2, max: 2, duration: '10 min', modes: ['Rôles secrets'],
      tag: 'Guider sans donner la solution', principle: 'Un joueur sait, l’autre cherche : guidez votre partenaire sans jamais lui donner la réponse.', rules: [] },
    // COUPLE & FAMILLE
    { id: 'pont', home: 'couple_famille', also: ['couple', 'famille', 'mixte', 'collegues'], name: 'Le Pont', status: 'ready', c: ['#1f6bff', '#ff3fa4'], art: GART.pont, players: '2–12', min: 2, max: 12, duration: '10–15 min', modes: ['2 équipes', 'Coopération'],
      tag: 'Deux rives, un pont à construire ensemble',
      principle: 'Deux groupes sur deux rives. À chaque planche, un groupe détient le secret, l’autre doit trouver la bonne clé : il faut se parler pour avancer.',
      rules: ['Chaque groupe choisit sa rive : bleue ou rose. Les rôles s’inversent à chaque planche.', 'Le groupe GUIDE voit des morceaux du verrou (couleur, forme, nombre) répartis entre ses membres. À lui de les décrire à voix haute.', 'Le groupe CONSTRUCTEUR voit plusieurs clés et doit choisir la bonne : la clé est jouée quand tous ses membres ont choisi la même.', 'Trois points de solidité : une mauvaise clé ou le temps écoulé fissure le pont. Posez toutes les planches avant l’effondrement.'],
      options: [opt('planks', 'Longueur du pont', [[6, '6 planches'], [8, '8 planches'], [10, '10 planches']], 8)] },
    { id: 'alliances', home: 'couple_famille', name: 'Les Alliances', status: 'soon', c: ['#00b8a9', '#1f4fd8'], art: GART.alliances, players: '4–10', min: 4, max: 10, duration: '15–20 min', modes: ['Équipes'],
      tag: 'Former des équipes, négocier des stratégies', principle: 'Formez des équipes, négociez et trahissez peut-être : les alliances décident de tout.', rules: [] },
    { id: 'melange', home: 'couple_famille', name: 'Le Mélange', status: 'soon', c: ['#ff8a1f', '#d6336c'], art: GART.melange, players: '4–10', min: 4, max: 10, duration: '15 min', modes: ['Équipes'],
      tag: 'Des duos inattendus pour relever des défis', principle: 'Les duos sont tirés au sort : saurez-vous réussir les défis avec des partenaires inattendus ?', rules: [] },
    // AMIS
    { id: 'panique', home: 'amis', also: ['famille', 'mixte', 'collegues'], name: 'Panique', status: 'ready', c: ['#ff2f4f', '#4a0a1e'], art: GART.panique, players: '2–10', min: 2, max: 10, duration: '8–12 min', modes: ['Solo', 'Équipes'],
      tag: 'Les règles changent pendant la partie',
      principle: 'Des épreuves éclair sur vos téléphones… et à chaque manche, une règle qui change tout : inversée, doublée, échangée. Gardez votre sang-froid.',
      rules: ['Chaque manche, une épreuve : mot et couleur, vote de la majorité, bombe à refiler ou séquence à mémoriser.', 'Avant chaque manche, une règle apparaît : points doublés, consigne inversée, temps réduit, scores échangés…', 'Le plus rapide et le plus juste marque le plus ; une erreur coûte des points.', 'La finale cumule double et ÉCHANGE : le premier et le dernier inversent leurs scores !'],
      options: [opt('rounds', 'Durée', [[8, '8 manches'], [10, '10 manches'], [14, '14 manches']], 10)] },
    { id: 'imposteur', home: 'amis', name: 'L’Imposteur', status: 'soon', c: ['#5a2fd6', '#1b0a4a'], art: GART.imposteur, players: '4–10', min: 4, max: 10, duration: '10–15 min', modes: ['Rôles secrets'],
      tag: 'Qui possède une information différente ?', principle: 'Tout le monde reçoit le même mot… sauf l’imposteur. Démasquez-le sans révéler le vôtre.', rules: [] },
    { id: 'marche', home: 'amis', name: 'Le Marché', status: 'soon', c: ['#ffb21e', '#d9480f'], art: GART.marche, players: '3–10', min: 3, max: 10, duration: '15 min', modes: ['Individuel'],
      tag: 'Négocier, échanger, conclure des alliances', principle: 'Échangez vos ressources, concluez des deals et faites fortune avant la fin du marché.', rules: [] },
    // GROUPE MIXTE
    { id: 'cameleon', home: 'mixte', name: 'Le Caméléon', status: 'soon', c: ['#3ddc4a', '#0a7a6a'], art: GART.cameleon, players: '3–10', min: 3, max: 10, duration: '10–15 min', modes: ['Individuel', 'Équipes'],
      tag: 'Les règles changent en cours de partie', principle: 'Adaptez-vous : le Caméléon change de couleur, et les règles avec lui.', rules: [] },
    { id: 'connexions', home: 'mixte', name: 'Connexions', status: 'soon', c: ['#1fa2ff', '#6a2cf5'], art: GART.connexions, players: '3–10', min: 3, max: 10, duration: '10–15 min', modes: ['Coopération'],
      tag: 'Trouver des liens inattendus', principle: 'Reliez des éléments qui n’ont rien à voir… en apparence.', rules: [] },
    { id: 'scenario', home: 'mixte', name: 'Le Scénario', status: 'soon', c: ['#8a2be2', '#ff6b9a'], art: GART.scenario, players: '3–10', min: 3, max: 10, duration: '15–20 min', modes: ['Coopération'],
      tag: 'Une histoire collective pleine de rebondissements', principle: 'Écrivez ensemble une histoire que les rebondissements vont faire dérailler.', rules: [] },
    // COLLÈGUES
    { id: 'projet', home: 'collegues', name: 'Projet impossible', status: 'soon', c: ['#4f7bff', '#1c2a7a'], art: GART.projet, players: '3–12', min: 3, max: 12, duration: '15–20 min', modes: ['Coopération'],
      tag: 'Concevoir une solution avec des contraintes absurdes', principle: 'Concevez la meilleure solution malgré des contraintes de plus en plus absurdes.', rules: [] },
    { id: 'negociation', home: 'collegues', name: 'La Négociation', status: 'soon', c: ['#14b8a6', '#3b3ac9'], art: GART.negociation, players: '3–10', min: 3, max: 10, duration: '15 min', modes: ['Individuel', 'Équipes'],
      tag: 'Répartir des ressources, décider ensemble', principle: 'Les ressources sont limitées : négociez pour les répartir et prenez les bonnes décisions.', rules: [] },
    { id: 'crise', home: 'collegues', name: 'La Crise', status: 'soon', c: ['#ff4d5e', '#7a1a8a'], art: GART.crise, players: '3–12', min: 3, max: 12, duration: '15 min', modes: ['Coopération'],
      tag: 'Résoudre des situations inattendues', principle: 'Une crise éclate : coordonnez-vous pour la résoudre avant qu’elle ne vous submerge.', rules: [] },
  ];

  K.gameById = id => K.GAMES.find(g => g.id === id);
  K.universeById = id => K.UNIVERSES.find(u => u.id === id);
  /* Jeux d'un univers : ceux de la maison d'abord, puis les jeux jouables adaptés à cet univers. */
  K.gamesFor = uid_ => {
    if (uid_ === 'aleatoire') return K.GAMES.filter(g => g.status === 'ready');
    const home = K.GAMES.filter(g => g.home === uid_);
    const extra = K.GAMES.filter(g => g.status === 'ready' && g.home !== uid_ && (g.also || []).includes(uid_)).map(g => Object.assign({}, g, { adapted: true }));
    return home.concat(extra);
  };
  K.MODE_LABELS = { solo: 'Chacun pour soi', teams: 'Équipes', coop: 'Coopération', secret: 'Rôles secrets' };
  K.TEAM_NAMES = ['Rive bleue', 'Rive rose'];
})();
