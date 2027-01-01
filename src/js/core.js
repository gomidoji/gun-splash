/* ガン・スプラッシュ 復刻版 — ROM core
 * Plain classic script. Registers everything on window.GS.
 * Layers: bg1 / bg2 / obj / hud (256x224 each) -> composite (fx) -> #rom canvas (scaled by shell).
 */
(function () {
  'use strict';
  const GS = (window.GS = window.GS || {});
  const W = 256, H = 224;
  const R = Math.round, F = Math.floor;

  // =====================================================================
  // constants
  // =====================================================================
  const PAL = {
    ink: '#101828', night: '#081828', band: '#182848', win: '#183040', frameHi: '#A8D0C8', frameLo: '#486878',
    white: '#F8F8F0', gray: '#8898A8', grayDk: '#586878', dim: '#384858',
    blue: '#6898F8', blueDk: '#284898', blueHi: '#B0D0F8',
    orange: '#F89048', orangeDk: '#A84828', orangeHi: '#F8C898',
    gold: '#F8D860', goldDk: '#A07020', goldHi: '#F8F0C0',
    danger: '#F85078', dangerDk: '#702030', dangerHi: '#F8C0C8',
    water: '#50D0C0', waterDk: '#287880', waterHi: '#B8F8E8',
    self: '#D0F090', neutral: '#E0D8A0', neutralDk: '#787860',
    self2: '#F890E0', self2Dk: '#983878',   // the second player's (two players)
    waterShallow: '#88D8C0', waterDeep: '#185060', foam: '#E0F0D8',
    g1a: '#507068', g1b: '#98A878', g2a: '#406878', g2b: '#A0B8A0',
    g3a: '#706870', g3b: '#C0A080', g4a: '#485878', g4b: '#88A098', g5a: '#5E5848', g5b: '#86786A',
    // sand blocks (the special stage): top face, its grains and light edge, the front face, cracks
    sandTop: '#D8B878', sandGrain: '#B89458', sandHi: '#F0DCA8', sandSide: '#A07848', sandCrack: '#6A4828',
    // the forest (the forest lab stage): its floor, the moss and fallen leaves on it, the sunlit glade round the zone;
    // a tree's leaves (light, body, shade), the shadow under it, its bark and the cut top of a stump
    floorA: '#4A5034', floorB: '#5C683C', litter: '#8A6A3A', glade: '#5A6038',
    leafHi: '#9CD062', leaf: '#4E9A40', leafDk: '#2C602E', treeShade: '#283420',
    bark: '#7A5230', barkDk: '#4A3220', stumpTop: '#D0AC70',
    outside: '#183030', wallTop: '#809078', wallSide: '#404850', wallEdge: '#C0C8B0', wallShadow: '#304848',
    // the mansion (the rooms lab stage): floor boards, their seams, grain and shade; plaster walls, their light edge,
    // their wooden base and its light joints; posts and chests, their light edge; a sliding door's paper, its lattice
    // and the sill under it
    boardA: '#785A40', boardB: '#64492F', boardC: '#876A4C', boardD: '#46321F',
    plaster: '#D2C8AC', plasterHi: '#F0EAD6', beam: '#4A3626', beamHi: '#6A5038', wood: '#A07C50', woodHi: '#C4A070',
    paper: '#F4F0E0', lattice: '#8A6238', sill: '#5A4530',
    // the checkpoint (the gate lab stage): the meadow, its dots and the shade cast on it; the highway, the back paths
    // and the sill through the gate (earth, ruts, pebbles); the wall's stone footing; its roof tiles (body, rows,
    // ridge); the hedge
    meadowA: '#6A8444', meadowB: '#84A052', meadowDk: '#455A2C', road: '#AE9062', roadDk: '#84683E', roadHi: '#CDB486',
    stoneDk: '#6C6A60', roof: '#505A6C', roofDk: '#323846', roofHi: '#8A96A8',
    hedge: '#2E5A2E', hedgeHi: '#4C8040', hedgeDk: '#1E3A20',
    // the spring (the spring lab stage): the moss, its dots and the lush moss round a basin; the basin's wet bed and
    // its pebbles; the stones of its rim
    mossA: '#3F6B48', mossB: '#5C8A54', mossDk: '#2C5038', basin: '#4A4A38', basinHi: '#6A6650',
    stone: '#9A9A8C', stoneHi: '#C8C8B8',
    // the rain: soaked ground, a pool's hollow, standing water
    wetA: '#3C5C58', wetB: '#728866', hollow: '#30504C', sheen: '#5A8486', sheenHi: '#A0C8C0',
    // the cake (the cake lab stage): cream, icing and sponge; strawberries; the chocolate plate; the tablecloth; Santa's
    // sleeve and hat; the fork
    cake: '#F0E4D0', cakeHi: '#FFFAF0', cakeLo: '#DCC8AA', cakeDk: '#BCA07C', icing: '#FFFDF8',
    sponge: '#ECBC5C', spongeHi: '#F8DC90', spongeDk: '#B87E38',
    berry: '#E0283C', berryHi: '#FF8C98', berryDk: '#8E1430', berryInk: '#5A0C22', seed: '#FFE8A8',
    choco: '#74442C', chocoHi: '#A46A44', chocoLo: '#5C3422', chocoDk: '#472418',
    cloth: '#A41C34', clothHi: '#C23A4E', clothDk: '#7E1229',
    santa: '#D42438', santaHi: '#F0586A', santaDk: '#8E1428', silver: '#D8E0E8', silverDk: '#8494A8',
    // the fukuwarai (the fukuwarai lab stage): the mats, the face, its hair, its lips; an eggplant
    tatami: '#A8B074', tatamiLo: '#9CA468', tatamiDk: '#6C7444',
    skin: '#FFF2E2', skinLo: '#F0D8C0', skinDk: '#D0A890', cheek: '#F8B4AC', cheekDk: '#F07878', hair: '#2A2438', hairHi: '#5C5078',
    lip: '#D8303C', lipHi: '#F88088', lipDk: '#7C1428', nasu: '#5C2C84', nasuHi: '#A878D0',
    sand: '#B8B880', dry: '#485850', dry2: '#586858',
    pumpMetal: '#A8B0B8', pumpDk: '#586878', lever: '#F8D088', footOn: '#F8D860', footOff: '#485868',
    sky1: '#182850', sky2: '#303860', sky3: '#505078', sky4: '#907090', sky5: '#D89890', sun: '#F8C890',
    win1: '#3870C0', win2: '#A8E0F8', lose1: '#304048', lose2: '#687880', rain: '#98A8B8',
    // the title logo's face colour (a light gold, between gold and goldHi)
    cream: '#F8E8A0',
  };
  // HUD 3-colour sets [body, edge, light]
  const HUD = {
    H0: ['#F8F8F0', '#101828', '#8898A8'], H1: ['#6898F8', '#101828', '#B0D0F8'],
    H2: ['#F89048', '#101828', '#F8C898'], H3: ['#F8D860', '#101828', '#A07020'],
    H4: ['#F85078', '#101828', '#F8C0C8'], H5: ['#50D0C0', '#101828', '#B8F8E8'],
    H6: ['#183040', '#486878', '#A8D0C8'], H7: ['#D0F090', '#101828', '#E0D8A0'],
    H8: ['#F890E0', '#101828', '#F8D0F0'],   // the second player's (two players)
    HL: ['#8898A8', '#101828', '#586878'],   // light-gray text (©, defeated rows)
    HK: ['#101828', '#101828', '#384858'],   // ink text (e.g. "×2" on a danger plate; use style:'plain')
  };
  // Band colours for B16 / B32 / D16 (top=hi, middle=body, bottom=lo).
  const HUDBAND = {
    H0: [PAL.white, PAL.white, PAL.gray], H1: [PAL.blueHi, PAL.blue, PAL.blueDk],
    H2: [PAL.orangeHi, PAL.orange, PAL.orangeDk], H3: [PAL.goldHi, PAL.gold, PAL.goldDk],
    H4: [PAL.dangerHi, PAL.danger, PAL.dangerDk], H5: [PAL.waterHi, PAL.water, PAL.waterDk],
    H6: [PAL.frameHi, PAL.frameLo, PAL.win], H7: [PAL.white, PAL.self, PAL.neutralDk],
    H8: [PAL.white, PAL.self2, PAL.self2Dk],
    HL: [PAL.gray, PAL.gray, PAL.grayDk], HK: [PAL.dim, PAL.ink, PAL.ink],
  };

  const OBJ_BLUE = [null, '#102040', '#4880E0', '#88B8F8', '#2850A0', '#283048', '#D8F8F8', '#F8D088', '#F8E8B0',
    '#C8D8D8', '#485868', '#50D0C0', '#B8F8E8', '#E8E8E0', '#8898A8', '#101828'];
  const OBJPAL = {};
  function palIndex(k) { return /^[a-f]$/i.test(k) ? parseInt(k, 16) : +k; }
  function makePal(base, over) {
    const b = Array.isArray(base) ? base.slice() : (OBJPAL[base] || OBJ_BLUE).slice();
    if (over) for (const k in over) b[palIndex(k)] = col(over[k]);
    return b;
  }
  OBJPAL.blue = OBJ_BLUE.slice();
  OBJPAL.orange = makePal('blue', { 2: '#E87048', 3: '#F8B888', 4: '#A84030' });
  OBJPAL.blueGold = makePal('blue', { 1: '#F8D860' });
  OBJPAL.orangeGold = makePal('orange', { 1: '#F8D860' });
  OBJPAL.flash = OBJ_BLUE.map((c, i) => (i ? '#F8F8F0' : null));
  const GRAY_RAMP = ['#101828', '#384858', '#586878', '#8898A8', '#A8B0B8', '#C8D8D8'];
  OBJPAL.gray = OBJ_BLUE.map((c, i) => {
    if (!i) return null;
    const [r, g, b] = rgb(c); const y = 0.299 * r + 0.587 * g + 0.114 * b;
    return GRAY_RAMP[Math.min(5, F(y / 256 * 6))];
  });
  // UI tints: slots 1 outline / 2 body / 3 highlight / 4 shade (rest = blue palette).
  const tint = (c2, c3, c4, c1) => makePal('blue', { 1: c1 || PAL.ink, 2: c2, 3: c3, 4: c4 });
  OBJPAL.gold = tint(PAL.gold, PAL.goldHi, PAL.goldDk);
  OBJPAL.white = tint(PAL.white, PAL.waterHi, PAL.gray);
  OBJPAL.cursor = OBJPAL.white;
  OBJPAL.water = tint(PAL.water, PAL.waterHi, PAL.waterDk, PAL.waterDeep);
  OBJPAL.danger = tint(PAL.danger, PAL.dangerHi, PAL.dangerDk);
  OBJPAL.neutral = tint(PAL.neutral, PAL.goldHi, PAL.neutralDk);
  OBJPAL.self = tint(PAL.self, PAL.white, PAL.neutralDk);
  OBJPAL.self2 = tint(PAL.self2, PAL.white, PAL.self2Dk);
  OBJPAL.blueUI = tint(PAL.blue, PAL.blueHi, PAL.blueDk);
  OBJPAL.orangeUI = tint(PAL.orange, PAL.orangeHi, PAL.orangeDk);
  OBJPAL.grayUI = tint(PAL.gray, PAL.white, PAL.grayDk);
  OBJPAL.dimUI = tint(PAL.grayDk, PAL.gray, PAL.dim);
  OBJPAL.pump = makePal('blue', { 1: PAL.ink, 2: PAL.pumpMetal, 3: PAL.white, 4: PAL.pumpDk, 7: PAL.lever });
  OBJPAL.footOn = tint(PAL.footOn, PAL.goldHi, PAL.goldDk);
  OBJPAL.footOff = tint(PAL.footOff, PAL.grayDk, PAL.dim);

  const KANJI = '雨水中央陣地確保秒庭辺斜路貯区道左右大小半上下交代立北南東西枯体力通常弾発選択決着一戦先';
  // action-safe / title-safe areas (drawn by the MOCK panel's grid overlay, see composite())
  const SAFE = { action: { x: 8, y: 8, w: 240, h: 208 }, title: { x: 16, y: 16, w: 224, h: 192 } };

  Object.assign(GS, {
    W, H,
    PAL, HUD, KANJI,
    NAME8: ['YOU', 'AO', 'MIO', 'KAI', 'REN', 'NAGI'],
    NAME16: ['YOU', 'アオ', 'ミオ', 'カイ', 'レン', 'ナギ'],
    DEBUG: /[?&]debug=1/.test(location.search),
    makePal,
  });
  GS.state = Object.assign({
    frame: 0, reduced: false, sound: 0, bgm: true, warnSound: true, stereo: true, display: 'dot', scaleMode: 'auto',
    layout: 'pc', touch: false, freeze: false, fontFallback: false,
    grid: false, manualOpen: false, settingsOpen: false, bootOpen: false, nameOpen: false, subtitles: false,
  }, GS.state || {});

  // ---------------------------------------------------------------------
  // Boot gate. Every page that loads this script brings the game rules (index.html and manual.html): the ES-module
  // bridge app.mjs (or manual.html's own module; deferred, so after every classic script) calls GS.installApp(app). Until then the ROM loop (GS.boot), the launcher's power-on and the hash
  // routes wait. Classic scripts that need the real rules (e.g. stage data from game.mjs) register
  // GS.whenReady(fn): fn(app) runs once, in registration order, inside installApp — before GS.boot resolves and
  // before the first ROM frame. A fn registered after installApp runs at once.
  // ---------------------------------------------------------------------
  let appReady = false, appResolve = null;
  const appReadyP = new Promise(r => { appResolve = r; });
  const readyQueue = [];
  GS.isReady = () => appReady;
  GS.appReady = appReadyP;   // resolves with GS.app once installed (for scripts / automation that must wait)
  GS.whenReady = function (fn) {
    if (appReady) fn(GS.app);
    else readyQueue.push(fn);
  };
  GS.installApp = function (app) {
    if (appReady && GS.app) { console.warn('[GS] installApp called twice; replacing GS.app'); GS.app = app; return app; }
    GS.app = app; appReady = true;
    while (readyQueue.length) { const fn = readyQueue.shift(); try { fn(app); } catch (e) { console.error('[GS] whenReady', e); } }
    if (appResolve) { appResolve(app); appResolve = null; }
    GS.dirty = true;
    return app;
  };

  // =====================================================================
  // colour helpers
  // =====================================================================
  function col(c) { return (c && PAL[c]) || c; }
  function rgb(hex) {
    const h = String(col(hex)).replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hex(r, g, b) { return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase(); }
  function q8(v) { return Math.max(0, Math.min(248, R(v / 8) * 8)); }
  function quant(c) { const [r, g, b] = rgb(c); return hex(q8(r), q8(g), q8(b)); }
  GS.rgb = rgb;

  const ALLOWED = new Set();
  function collectAllowed() {
    ALLOWED.clear();
    Object.values(PAL).forEach(c => ALLOWED.add(c.toUpperCase()));
    Object.values(HUD).forEach(a => a.forEach(c => ALLOWED.add(c.toUpperCase())));
    Object.values(OBJPAL).forEach(a => a.forEach(c => c && ALLOWED.add(c.toUpperCase())));
  }
  collectAllowed();
  const warned = new Set();
  function warnOnce(key, ...msg) { if (warned.has(key)) return; warned.add(key); console.warn('[GS]', ...msg); }
  GS.warnOnce = warnOnce;
  function chk(c) {
    if (!GS.DEBUG || typeof c !== 'string') return;
    if (!ALLOWED.has(c.toUpperCase())) warnOnce('pal:' + c, 'colour outside PAL / HUD / OBJPAL (core.js):', c);
  }

  // =====================================================================
  // canvases
  // =====================================================================
  function mk(w, h) {
    const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c;
  }
  function ctx2d(c, read) {
    const x = c.getContext('2d', read ? { willReadFrequently: true } : undefined);
    x.imageSmoothingEnabled = false; return x;
  }
  GS.makeCanvas = mk;

  const layerCanvas = {};
  const L = {};
  ['bg1', 'bg2', 'obj', 'hud'].forEach(k => { layerCanvas[k] = mk(W, H); L[k] = ctx2d(layerCanvas[k]); });
  GS.layers = L;
  GS.layerCanvas = layerCanvas;
  const bgBuf = mk(W, H), bgx = ctx2d(bgBuf);
  const tmpBuf = mk(W, H), tmpx = ctx2d(tmpBuf);
  const frameBuf = mk(W, H), framex = ctx2d(frameBuf);
  GS.frameCanvas = frameBuf;

  function clearLayers() {
    for (const k in L) { L[k].setTransform(1, 0, 0, 1, 0, 0); L[k].globalAlpha = 1; L[k].globalCompositeOperation = 'source-over'; L[k].clearRect(0, 0, W, H); L[k].imageSmoothingEnabled = false; }
    L.bg1.fillStyle = PAL.ink; L.bg1.fillRect(0, 0, W, H);
  }

  // =====================================================================
  // effects and time helpers
  // =====================================================================
  function defaultFx() { return { bright: 15, mosaic: 1, iris: null, wave: null, dim: false, dimTarget: 'bgobj', dimRows: null, flash: 0, shake: [0, 0] }; }
  GS.fx = defaultFx();
  function resetFx() { Object.assign(GS.fx, defaultFx()); shakeT = 0; }

  GS.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  GS.step = (t, start, dur) => (dur <= 0 ? (t >= start ? 1 : 0) : GS.clamp((t - start) / dur, 0, 1));
  GS.ease = { out: x => 1 - (1 - x) * (1 - x) };
  // Blinking (on/off phases >= 10f). Reduced motion: always "on".
  GS.blink = function (t, on, off, phase) {
    if (GS.DEBUG && (on < 10 || off < 10)) warnOnce('blink' + on + '/' + off, 'blink phase < 10f:', on, off);
    if (GS.state.reduced) return true;
    const p = on + off; return ((((t + (phase || 0)) % p) + p) % p) < on;
  };
  // Alternation between two states every `period` frames (contest colours etc.). Not disabled by reduced motion.
  GS.alt = (t, period, phase) => (F((t + (phase || 0)) / period) & 1) === 0;
  // a stable 0..1 from two whole numbers (the forest floor's litter; title.js's street, rain and static)
  GS.hash2 = function (a, b) {
    let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // --- transitions --------------------------------------------------------
  let trs = [];
  function maxRadius(x, y) { return Math.ceil(Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y))) + 1; }
  // kinds: fadeOut / fadeIn / pageOut / pageIn (brightness), mosaicOut (mosaic + fade to black), irisClose (circle
  // closing on opts.x / opts.y, default 128 / 112, from radius opts.r0, default the farthest corner).
  // opts.frames overrides the length. Reduced motion: mosaicOut and irisClose become a 16f fadeOut.
  GS.transition = function (kind, opts) {
    opts = Object.assign({}, opts || {});
    let k = kind;
    if (GS.state.reduced && (k === 'mosaicOut' || k === 'irisClose')) { k = 'fadeOut'; opts.frames = 16; }
    const fx = GS.fx;
    const defs = { fadeOut: 32, fadeIn: 32, mosaicOut: 32, irisClose: 32, pageOut: 8, pageIn: 8 };
    if (!(k in defs)) { console.warn('[GS] unknown transition', kind); return Promise.resolve(); }
    const frames = Math.max(1, opts.frames || defs[k]);
    const ix = opts.x == null ? 128 : opts.x, iy = opts.y == null ? 112 : opts.y;
    // initial state (applied synchronously so no wrong frame is shown)
    if (k === 'fadeIn' || k === 'pageIn') fx.bright = 0;
    return new Promise(resolve => {
      const tr = { t: 0, frames, resolve, tick() {
        this.t++;
        const p = Math.min(1, this.t / frames), s = F(15 * p + 1e-6);
        switch (k) {
          case 'fadeOut': case 'pageOut': fx.bright = 15 - s; break;
          case 'fadeIn': case 'pageIn': fx.bright = s; break;
          case 'mosaicOut': fx.mosaic = 1 + s; fx.bright = 15 - s; break;
          case 'irisClose': { const r0 = opts.r0 == null ? maxRadius(ix, iy) : opts.r0; fx.iris = { x: ix, y: iy, r: R(r0 * (1 - p)) }; break; }
        }
        return p >= 1;
      } };
      trs.push(tr);
    });
  };
  // Screen shake for bg + obj. Skipped with reduced motion.
  let shakeT = 0, shakeA = 2;
  GS.shake = function (px, frames) { if (GS.state.reduced) return; shakeA = px || 2; shakeT = frames || 4; };
  function tickFx() {
    if (trs.length) {
      const list = trs; trs = [];
      for (const tr of list) { if (tr.tick()) tr.resolve(); else trs.push(tr); }
    }
    if (shakeT > 0) { shakeT--; GS.fx.shake = shakeT > 0 ? [(shakeT & 1) ? shakeA : -shakeA, 0] : [0, 0]; }
  }

  // =====================================================================
  // primitives (integer coordinates)
  // =====================================================================
  GS.rect = function (c, x, y, w, h, cl) {
    x = R(x); y = R(y); w = R(w); h = R(h);
    if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
    if (!w || !h) return; const cc = col(cl); chk(cc); c.fillStyle = cc; c.fillRect(x, y, w, h);
  };
  GS.px = function (c, x, y, cl) { const cc = col(cl); chk(cc); c.fillStyle = cc; c.fillRect(R(x), R(y), 1, 1); };
  GS.half = function (c, x, y, w, h, cl) {
    const a = c.globalAlpha; c.globalAlpha = a * 0.5; GS.rect(c, x, y, w, h, cl || 'ink'); c.globalAlpha = a;
  };
  function dashOf(d) { if (!d) return null; return Array.isArray(d) ? [d[0], d[1] == null ? d[0] : d[1]] : [d, d]; }
  GS.line = function (c, x0, y0, x1, y1, cl, opts) {
    opts = opts || {};
    x0 = R(x0); y0 = R(y0); x1 = R(x1); y1 = R(y1);
    const dash = dashOf(opts.dash), off = opts.dashOffset || 0, w = Math.max(1, opts.w | 0 || 1), h0 = (w - 1) >> 1;
    const cc = col(cl); chk(cc); c.fillStyle = cc;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, i = 0;
    for (let guard = 0; guard < 4096; guard++) {
      if (!dash || (((i + off) % (dash[0] + dash[1])) + (dash[0] + dash[1])) % (dash[0] + dash[1]) < dash[0]) c.fillRect(x0 - h0, y0 - h0, w, w);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
      i++;
    }
  };
  // Half widths per row (dy = -ry..ry) of a midpoint-style ellipse.
  function spans(rx, ry) {
    const out = [];
    for (let dy = -ry; dy <= ry; dy++) {
      const v = 1 - (dy * dy) / ((ry + 0.5) * (ry + 0.5));
      out.push(F((rx + 0.5) * Math.sqrt(Math.max(0, v))));
    }
    return out;
  }
  // The outline pixels of that ellipse, each once: fn(x, dy), offsets from the centre.
  function rim(rx, ry, fn) {
    const s = spans(rx, ry);
    for (let j = 0; j < s.length; j++) {
      const hw = s[j], prev = j > 0 ? s[j - 1] : -1, next = j < s.length - 1 ? s[j + 1] : -1;
      for (let x = Math.max(0, Math.min(hw, Math.min(prev, next) + 1)); x <= hw; x++) { fn(x, j - ry); if (x) fn(-x, j - ry); }
    }
  }
  function shapeE(c, cx, cy, rx, ry, cl, opts) {
    opts = opts || {};
    cx = R(cx); cy = R(cy); rx = Math.max(0, R(rx)); ry = Math.max(0, R(ry));
    const cc = col(cl); chk(cc); c.fillStyle = cc;
    const a0 = c.globalAlpha; if (opts.half) c.globalAlpha = a0 * 0.5;
    if (opts.fill) {
      const s = spans(rx, ry);
      for (let j = 0; j < s.length; j++) c.fillRect(cx - s[j], cy - ry + j, s[j] * 2 + 1, 1);
    } else {
      const dash = dashOf(opts.dash), per = dash ? dash[0] + dash[1] : 0, off = opts.dashOffset || 0, rm = (rx + ry) / 2 || 1;
      rim(rx, ry, (x, dy) => {
        if (dash) { let a = Math.atan2(dy, x); if (a < 0) a += Math.PI * 2; if (((F(a * rm + off) % per) + per) % per >= dash[0]) return; }
        c.fillRect(cx + x, cy + dy, 1, 1);
      });
    }
    c.globalAlpha = a0;
  }
  GS.circle = (c, cx, cy, r, cl, opts) => shapeE(c, cx, cy, r, r, cl, opts);
  GS.ellipse = (c, cx, cy, rx, ry, cl, opts) => shapeE(c, cx, cy, rx, ry, cl, opts);

  function lerpCol(a, b, t) { const A = rgb(a), B = rgb(b); return hex(R(A[0] + (B[0] - A[0]) * t), R(A[1] + (B[1] - A[1]) * t), R(A[2] + (B[2] - A[2]) * t)); }
  function stopsAt(stops, p) {
    const st = stops.map((s, i) => (Array.isArray(s) ? [s[0], col(s[1])] : [stops.length === 1 ? 0 : i / (stops.length - 1), col(s)]));
    if (p <= st[0][0]) return st[0][1];
    for (let i = 1; i < st.length; i++) if (p <= st[i][0]) { const a = st[i - 1], b = st[i]; return lerpCol(a[1], b[1], (p - a[0]) / ((b[0] - a[0]) || 1)); }
    return st[st.length - 1][1];
  }
  // Vertical gradient in 8-line bands, rows y0..y1 INCLUSIVE, each band colour quantised to 15-bit.
  GS.gradRows = function (c, y0, y1, stops, opts) {
    opts = opts || {}; const x = opts.x || 0, w = opts.w == null ? W : opts.w, band = opts.band || 8;
    y0 = R(y0); y1 = R(y1); const total = y1 - y0 + 1; const nb = Math.ceil(total / band);
    for (let i = 0; i < nb; i++) {
      const y = y0 + i * band, h = Math.min(band, y1 - y + 1);
      c.fillStyle = quant(stopsAt(stops, nb > 1 ? i / (nb - 1) : 0)); c.fillRect(x, y, w, h);
    }
  };
  // Pixelate a region in place (block origin = region top-left; top-left sampling).
  function mosaicInto(srcCanvas, sctx, x, y, w, h, m) {
    m = Math.max(1, m | 0); if (m <= 1) return;
    tmpx.clearRect(0, 0, W, H);
    for (let bx = 0; bx < w; bx += m) tmpx.drawImage(srcCanvas, x + bx, y, 1, h, bx, 0, Math.min(m, w - bx), h);
    sctx.clearRect(x, y, w, h);
    for (let by = 0; by < h; by += m) sctx.drawImage(tmpBuf, 0, by, w, 1, x, y + by, w, Math.min(m, h - by));
  }
  GS.mosaicRegion = function (c, x, y, w, h, m) { x = R(x); y = R(y); w = Math.min(W, R(w)); h = Math.min(H, R(h)); mosaicInto(c.canvas, c, x, y, w, h, m); };

  // =====================================================================
  // fonts
  // =====================================================================
  // ---- F8: hand-made 8x8 bitmap (glyph 7x7, right/bottom column empty) ----
  const F8SRC = {
    ' ': ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    A: ['..###..', '.##.##.', '##...##', '##...##', '#######', '##...##', '##...##'],
    B: ['######.', '##...##', '##...##', '######.', '##...##', '##...##', '######.'],
    C: ['.#####.', '##...##', '##.....', '##.....', '##.....', '##...##', '.#####.'],
    D: ['#####..', '##..##.', '##...##', '##...##', '##...##', '##..##.', '#####..'],
    E: ['#######', '##.....', '##.....', '######.', '##.....', '##.....', '#######'],
    F: ['#######', '##.....', '##.....', '######.', '##.....', '##.....', '##.....'],
    G: ['.#####.', '##...##', '##.....', '##.####', '##...##', '##...##', '.######'],
    H: ['##...##', '##...##', '##...##', '#######', '##...##', '##...##', '##...##'],
    I: ['######.', '..##...', '..##...', '..##...', '..##...', '..##...', '######.'],
    J: ['..#####', '....##.', '....##.', '....##.', '##..##.', '##..##.', '.####..'],
    K: ['##...##', '##..##.', '##.##..', '####...', '##.##..', '##..##.', '##...##'],
    L: ['##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '#######'],
    M: ['##...##', '###.###', '#######', '##.#.##', '##...##', '##...##', '##...##'],
    N: ['##...##', '###..##', '####.##', '##.####', '##..###', '##...##', '##...##'],
    O: ['.#####.', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
    P: ['######.', '##...##', '##...##', '######.', '##.....', '##.....', '##.....'],
    Q: ['.#####.', '##...##', '##...##', '##...##', '##.#.##', '##..##.', '.###.##'],
    R: ['######.', '##...##', '##...##', '######.', '##.##..', '##..##.', '##...##'],
    S: ['.#####.', '##...##', '##.....', '.#####.', '.....##', '##...##', '.#####.'],
    T: ['######.', '..##...', '..##...', '..##...', '..##...', '..##...', '..##...'],
    U: ['##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
    V: ['##...##', '##...##', '##...##', '##...##', '.##.##.', '..###..', '...#...'],
    W: ['##...##', '##...##', '##...##', '##.#.##', '#######', '###.###', '##...##'],
    X: ['##...##', '.##.##.', '..###..', '...#...', '..###..', '.##.##.', '##...##'],
    Y: ['##...##', '##...##', '.##.##.', '..###..', '..###..', '..###..', '..###..'],
    Z: ['#######', '....##.', '...##..', '..##...', '.##....', '##.....', '#######'],
    0: ['.#####.', '##...##', '##..###', '##.#.##', '###..##', '##...##', '.#####.'],
    1: ['..##...', '.###...', '..##...', '..##...', '..##...', '..##...', '.####..'],
    2: ['.#####.', '##...##', '.....##', '..####.', '.##....', '##.....', '#######'],
    3: ['.#####.', '##...##', '.....##', '..####.', '.....##', '##...##', '.#####.'],
    4: ['...###.', '..####.', '.##.##.', '##..##.', '#######', '....##.', '....##.'],
    5: ['#######', '##.....', '######.', '.....##', '.....##', '##...##', '.#####.'],
    6: ['.#####.', '##.....', '##.....', '######.', '##...##', '##...##', '.#####.'],
    7: ['#######', '##...##', '....##.', '...##..', '..##...', '..##...', '..##...'],
    8: ['.#####.', '##...##', '##...##', '.#####.', '##...##', '##...##', '.#####.'],
    9: ['.#####.', '##...##', '##...##', '.######', '.....##', '.....##', '.#####.'],
    '!': ['..##...', '..##...', '..##...', '..##...', '..##...', '.......', '..##...'],
    '?': ['.#####.', '##...##', '....##.', '...##..', '...##..', '.......', '...##..'],
    '.': ['.......', '.......', '.......', '.......', '.......', '..##...', '..##...'],
    ',': ['.......', '.......', '.......', '.......', '..##...', '..##...', '.##....'],
    ':': ['.......', '..##...', '..##...', '.......', '..##...', '..##...', '.......'],
    ';': ['.......', '..##...', '..##...', '.......', '..##...', '..##...', '.##....'],
    '/': ['.....##', '....##.', '...##..', '..##...', '.##....', '##.....', '#......'],
    '-': ['.......', '.......', '.......', '.#####.', '.......', '.......', '.......'],
    '+': ['.......', '..##...', '..##...', '######.', '..##...', '..##...', '.......'],
    '×': ['.......', '##...##', '.##.##.', '..###..', '.##.##.', '##...##', '.......'],
    "'": ['..##...', '..##...', '.##....', '.......', '.......', '.......', '.......'],
    '"': ['##.##..', '##.##..', '#..#...', '.......', '.......', '.......', '.......'],
    '(': ['...##..', '..##...', '.##....', '.##....', '.##....', '..##...', '...##..'],
    ')': ['.##....', '..##...', '...##..', '...##..', '...##..', '..##...', '.##....'],
    '[': ['.####..', '.##....', '.##....', '.##....', '.##....', '.##....', '.####..'],
    ']': ['.####..', '...##..', '...##..', '...##..', '...##..', '...##..', '.####..'],
    '%': ['##....#', '##...##', '....##.', '...##..', '..##...', '.##..##', '##...##'],
    '©': ['.#####.', '#.....#', '#.###.#', '#.#...#', '#.###.#', '#.....#', '.#####.'],
    '★': ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '##...##'],
    '☆': ['...#...', '..#.#..', '##...##', '.#...#.', '..###..', '.##.##.', '##...##'],
    '●': ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'],
    '○': ['..###..', '.#...#.', '#.....#', '#.....#', '#.....#', '.#...#.', '..###..'],
    '△': ['...#...', '..#.#..', '..#.#..', '.#...#.', '.#...#.', '#.....#', '#######'],
    '▲': ['...#...', '..###..', '..###..', '.#####.', '.#####.', '#######', '#######'],
    '▼': ['#######', '#######', '.#####.', '.#####.', '..###..', '..###..', '...#...'],
    '▶': ['##.....', '####...', '######.', '#######', '######.', '####...', '##.....'],
    '◀': ['.....##', '...####', '.######', '#######', '.######', '...####', '.....##'],
    '…': ['.......', '.......', '.......', '.......', '.......', '#..#..#', '#..#..#'],
    '─': ['........', '........', '........', '########', '........', '........', '........'],
    '・': ['.......', '.......', '.......', '..##...', '..##...', '.......', '.......'],
    '=': ['.......', '.......', '.#####.', '.......', '.#####.', '.......', '.......'],
    '<': ['....##.', '...##..', '..##...', '.##....', '..##...', '...##..', '....##.'],
    '>': ['.##....', '..##...', '...##..', '....##.', '...##..', '..##...', '.##....'],
    '#': ['.##.##.', '#######', '.##.##.', '.##.##.', '.##.##.', '#######', '.##.##.'],
    '_': ['.......', '.......', '.......', '.......', '.......', '.......', '#######'],
    '*': ['.......', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '.......'],
    '›': ['.......', '.##....', '..##...', '...##..', '..##...', '.##....', '.......'],
    '□': ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######'], // □ (unknown glyph)
  };
  const F8 = {};
  for (const k in F8SRC) {
    const rows = F8SRC[k].map(r => (r + '........').slice(0, 8)); rows.push('........');
    F8[k] = rows.map(r => Array.from(r, ch => ch === '#'));
  }
  function f8glyph(ch) {
    let g = F8[ch];
    if (!g) { const u = ch.toUpperCase(); g = F8[u]; }
    if (!g) { warnOnce('f8:' + ch, 'F8 has no glyph for', JSON.stringify(ch)); g = F8['□']; }
    return g;
  }

  function resolveSet(set) {
    if (Array.isArray(set)) return { body: col(set[0]), edge: col(set[1] || PAL.ink), light: col(set[2] || set[0]), band: [col(set[3] || set[2] || set[0]), col(set[0]), col(set[4] || set[1] || set[0])], key: set.join(',') };
    const k = set || 'H0';
    if (HUD[k]) return { body: HUD[k][0], edge: HUD[k][1], light: HUD[k][2], band: HUDBAND[k], key: k };
    const c = col(k);
    return { body: c, edge: PAL.ink, light: c, band: [c, c, c], key: c };
  }

  const glyphCache = new Map();
  // Paint a boolean bitmap (w x h, rows of booleans or a fn) with style into a new canvas with 1px (or m px) margin.
  // outsideOnly: the shadow / outline is only drawn on pixels 4-connected to the glyph's outside, never inside a
  // closed counter (used for thin glyphs such as ©, whose 1px counters would otherwise fill up with ink).
  function paintBitmap(w, h, on, colorAt, edge, style, margin, outsideOnly) {
    const m = margin == null ? 1 : margin;
    const CW = w + m * 2, CH = h + m * 2;
    const c = mk(CW, CH), x = c.getContext('2d');
    let edgeOk = () => true;
    if (edge && outsideOnly) {
      const out = new Uint8Array(CW * CH), isOn = (X, Y) => X >= m && Y >= m && X < w + m && Y < h + m && on(X - m, Y - m);
      const stack = [];
      for (let X = 0; X < CW; X++) stack.push([X, 0], [X, CH - 1]);
      for (let Y = 0; Y < CH; Y++) stack.push([0, Y], [CW - 1, Y]);
      while (stack.length) {
        const [X, Y] = stack.pop();
        if (X < 0 || Y < 0 || X >= CW || Y >= CH || out[Y * CW + X] || isOn(X, Y)) continue;
        out[Y * CW + X] = 1; stack.push([X + 1, Y], [X - 1, Y], [X, Y + 1], [X, Y - 1]);
      }
      edgeOk = (X, Y) => X >= 0 && Y >= 0 && X < CW && Y < CH && out[Y * CW + X] === 1;
    }
    const dot = (X, Y) => { if (edgeOk(X, Y)) x.fillRect(X, Y, 1, 1); };
    if (edge && style === 'shadow') { x.fillStyle = edge; for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (on(i, y)) dot(i + m + 1, y + m + 1); }
    if (edge && style === 'outline') {
      x.fillStyle = edge;
      for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (on(i, y)) { dot(i + m - 1, y + m); dot(i + m + 1, y + m); dot(i + m, y + m - 1); dot(i + m, y + m + 1); }
    }
    if (edge && style === 'outline2') {
      x.fillStyle = edge;
      for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (on(i, y)) x.fillRect(i + m - 2, y + m - 2, 5, 5);
    }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (on(i, y)) { x.fillStyle = colorAt(i, y); x.fillRect(i + m, y + m, 1, 1); }
    return c;
  }
  const F8THIN = new Set(['©']); // 1px strokes with 1px counters: edge only on the outside
  function textAlignX(x, w, align) { return align === 'center' ? x - (w >> 1) : align === 'right' ? x - w : x; }

  // One fixed-pitch run (text8 / digits16 / banner): spaces are skipped, each glyph is painted once by
  // paint(ch, st, arg) and kept in glyphCache (1px margin, hence the -1). Returns the width.
  function glyphRun(c, str, x, y, adv, align, tag, st, arg, paint) {
    const s = Array.from(String(str)), w = s.length * adv; let dx = R(textAlignX(x, w, align)); y = R(y);
    for (const ch of s) {
      if (ch !== ' ') {
        const key = tag + ch + '|' + st.key + '|' + arg;
        let g = glyphCache.get(key);
        if (!g) { g = paint(ch, st, arg); glyphCache.set(key, g); }
        c.drawImage(g, dx - 1, y - 1);
      }
      dx += adv;
    }
    return w;
  }
  const paintF8 = (ch, st, style) => { const bm = f8glyph(ch); return paintBitmap(8, 8, (i, j) => bm[j][i], () => st.body, style === 'plain' ? null : st.edge, style, 1, F8THIN.has(ch)); };
  GS.text8 = function (c, str, x, y, opts) { opts = opts || {}; return glyphRun(c, str, x, y, 8, opts.align, 'f8|', resolveSet(opts.set), opts.style || 'shadow', paintF8); };

  // D16: 8x16 digits (F8 doubled vertically; top half hi colour, bottom half body, 1px shadow).
  // Punctuation is not stretched: '.' / ':' / ',' keep 2x2 dots (on the digit baseline / at 1/3 and 2/3) in the body colour,
  // so "30.0" never reads as "30,0" or "30!0".
  const D16PUNCT = {
    '.': [[12, 2], [13, 2]],
    ',': [[11, 2], [12, 2], [13, 1]],
    ':': [[4, 2], [5, 2], [10, 2], [11, 2]],
  };
  function d16on(ch) {
    const p = D16PUNCT[ch];
    if (p) { const rows = new Map(p.map(([r, x0]) => [r, x0])); return (i, j) => rows.has(j) && i >= rows.get(j) && i < rows.get(j) + 2; }
    const bm = f8glyph(ch); return (i, j) => bm[j >> 1][i];
  }
  const paintD16 = (ch, st) => { const punct = !!D16PUNCT[ch]; return paintBitmap(8, 16, d16on(ch), (i, j) => (punct || j >= 7 ? st.band[1] : st.band[0]), st.edge, 'shadow', 1); };
  GS.digits16 = function (c, str, x, y, set, opts) { return glyphRun(c, str, x, y, 8, opts && opts.align, 'd16|', resolveSet(set), '', paintD16); };
  // B16 (size 16) / B32 (size 32) banner letters.
  const paintBanner = (ch, st, size) => {
    const k = size / 8, bm = f8glyph(ch), band = j => { const r = F(j / k); return r <= 1 ? st.band[0] : r <= 4 ? st.band[1] : st.band[2]; };
    if (size === 16) return paintBitmap(16, 16, (i, j) => bm[F(j / 2)][F(i / 2)], (i, j) => band(j), st.edge, 'shadow', 1);
    return paintBitmap(32, 32, (i, j) => { const a = i - 2, b = j - 2; return a >= 0 && b >= 0 && a < 28 && b < 28 && bm[F(b / 4)][F(a / 4)]; }, (i, j) => band(j - 2), st.edge, 'outline2', 1);
  };
  GS.banner = function (c, str, x, y, opts) { opts = opts || {}; const size = opts.size === 32 ? 32 : 16; return glyphRun(c, str, x, y, size, opts.align, 'b|', resolveSet(opts.set), size, paintBanner); };

  // ---- J16: DotGothic16 as 1-bit glyphs (js/j16-atlas.js, else binarised from the font at run time) ----
  const J16 = { family: '"DotGothic16"', masks: new Map(), ready: false, dy: 0 };
  const jScratch = mk(32, 32), jctx = ctx2d(jScratch, true);
  // the characters the web font is asked for up front (loadDot): kana, the kanji whitelist, punctuation, ASCII
  let REP = '';
  (function () {
    for (let c = 0x3041; c <= 0x3096; c++) REP += String.fromCharCode(c);
    for (let c = 0x30A1; c <= 0x30FC; c++) REP += String.fromCharCode(c);
    REP += KANJI + '、。…！？「」×';
    for (let c = 0x21; c < 0x7F; c++) REP += String.fromCharCode(c);
  })();
  function jAdv(ch) { const cp = ch.codePointAt(0); return cp < 0x80 || (cp >= 0xFF61 && cp <= 0xFF9F) ? 8 : 16; }
  // Step 1: draw at 16px with y offsets 0/.25/.5/.75, keep the offset with the fewest
  // alpha 64..191 pixels. If that result is not crisp (mid > J16.crisp) — e.g. Windows DirectWrite adds
  // a half-pixel fringe to every dot — Step 2: draw at 4x (64px) and sample 4x4 blocks on the dot grid
  // (global y phase calibrated once, x phase per glyph), threshold 50% coverage. Both give a 1-bit mask.
  const SS = 4, SN = 24 * SS;
  const ssCanvas = mk(SN, SN), ssctx = ctx2d(ssCanvas, true);
  J16.crisp = 2; J16.py = null; J16.method = '';
  function ssRender(ch) {
    ssctx.clearRect(0, 0, SN, SN); ssctx.font = 16 * SS + 'px ' + J16.family; ssctx.textBaseline = 'top'; ssctx.fillStyle = '#ffffff';
    ssctx.fillText(ch, 4 * SS, 4 * SS);
    return ssctx.getImageData(0, 0, SN, SN).data;
  }
  function ssSample(d, w, px, py, out) {
    let amb = 0;
    for (let by = 0; by < 16; by++) for (let bx = 0; bx < w; bx++) {
      let s = 0; const X0 = 4 * SS + bx * SS + px, Y0 = 4 * SS + by * SS + py;
      for (let j = 0; j < SS; j++) { const row = (Y0 + j) * SN; for (let i = 0; i < SS; i++) s += d[(row + X0 + i) * 4 + 3]; }
      const a = s / (SS * SS * 255); amb += Math.min(a, 1 - a);
      if (out) out[by * w + bx] = a >= 0.5 ? 1 : 0;
    }
    return amb;
  }
  function bestPx(d, w, py) { let b = null; for (let px = -SS + 1; px <= 0; px++) { const a = ssSample(d, w, px, py); if (!b || a < b.a) b = { a, px }; } return b; }
  function calibrate() {
    const sample = 'あいかさなまらアイカサナマラ水中央陣地確保秒';
    let best = null;
    const imgs = Array.from(sample, ch => ssRender(ch).slice());
    for (let py = -SS + 1; py <= 0; py++) {
      let tot = 0; imgs.forEach(d => { tot += bestPx(d, 16, py).a; });
      if (!best || tot < best.tot) best = { tot, py };
    }
    J16.py = best.py;
  }
  // The prebuilt glyphs (js/j16-atlas.js, made by fonts.mjs from DotGothic16's outlines): the same dots on every
  // browser, with no canvas read back (Safari 26 adds anti-fingerprinting noise to canvas readback, which broke the
  // rendering below). Characters it does not have fall back to that rendering.
  let atlas = null;   // char -> { w, bits, method }, decoded on first use
  function atlasMask(ch) {
    if (!atlas) {
      atlas = new Map();
      const A = GS.J16_ATLAS;
      if (A && typeof A.chars === 'string' && typeof A.data === 'string') {
        const raw = atob(A.data);
        let p = 0;
        for (const c of A.chars) {
          const w = jAdv(c), bits = new Uint8Array(w * 16);
          for (let i = 0; i < w * 16; i += 8) {
            const byte = raw.charCodeAt(p++);
            for (let k = 0; k < 8; k++) bits[i + k] = (byte >> (7 - k)) & 1;
          }
          atlas.set(c, { w, bits, method: 'atlas' });
        }
        if (p !== raw.length) { console.error('[GS] js/j16-atlas.js: the data does not match its characters'); atlas.clear(); }
      }
    }
    return atlas.get(ch);
  }
  // DotGothic16 draws × half-width, at a small letter's height, and the ROM gives it a full-width cell (jAdv): as the
  // font has it, it sits in the left half of its cell, low beside a digit. J16_MOVE: the dots of such a character
  // are moved [right, down] inside its cell, × to the middle of the cell and of a digit's height. A glyph that is
  // not half-width (a fallback font's), or that the move would cut, stays as it is. (tests/fonts.test.mjs reads the
  // table and checks it against the atlas.)
  const J16_MOVE = { '×': [4, -2] };
  function movedMask(ch, m) {
    const mv = J16_MOVE[ch];
    if (!mv) return m;
    const w = m.w, bits = new Uint8Array(w * 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < w; x++) if (m.bits[y * w + x]) {
      const nx = x + mv[0], ny = y + mv[1];
      if (x >= w >> 1 || nx < 0 || nx >= w || ny < 0 || ny > 15) return m;
      bits[ny * w + nx] = 1;
    }
    return Object.assign({}, m, { bits });
  }
  // a character's 16-dot mask: the atlas's, else drawn with the font; moved by J16_MOVE, then kept
  function jMask(ch) {
    let m = J16.masks.get(ch);
    if (!m) { m = movedMask(ch, atlasMask(ch) || fontMask(ch)); J16.masks.set(ch, m); }
    return m;
  }
  // a character the atlas lacks, drawn with the font and made 1-bit (Step 1, else Step 2, above)
  function fontMask(ch) {
    let m;
    const cw = jAdv(ch);
    jctx.font = '16px ' + J16.family; jctx.textBaseline = 'top'; jctx.fillStyle = '#ffffff';
    let best = null;
    for (const oy of [0, 0.25, 0.5, 0.75]) {
      jctx.clearRect(0, 0, 32, 32); jctx.fillText(ch, 8, 8 + oy + J16.dy);
      const d = jctx.getImageData(0, 0, 32, 32).data;
      let mid = 0; for (let i = 3; i < d.length; i += 4) { const a = d[i]; if (a >= 64 && a <= 191) mid++; }
      if (!best || mid < best.mid) best = { mid, d: new Uint8ClampedArray(d), oy };
    }
    const bits = new Uint8Array(cw * 16);
    if (best.mid <= J16.crisp) {
      for (let y = 0; y < 16; y++) for (let x = 0; x < cw; x++) bits[y * cw + x] = best.d[((8 + y) * 32 + 8 + x) * 4 + 3] >= 128 ? 1 : 0;
      m = { w: cw, bits, method: '16px', oy: best.oy, mid: best.mid };
    } else {
      if (J16.py == null) calibrate();
      const d = ssRender(ch), b = bestPx(d, cw, J16.py);
      ssSample(d, cw, b.px, J16.py, bits);
      m = { w: cw, bits, method: '4x', px: b.px, py: J16.py, mid: best.mid };
    }
    J16.method = m.method;
    return m;
  }
  GS.measure16 = function (str) { let w = 0; for (const ch of String(str)) w += jAdv(ch); return w; };
  const CJK = /[㐀-鿿豈-﫿]/;
  GS.text16 = function (c, str, x, y, opts) {
    opts = opts || {};
    const s = String(str), st = resolveSet(opts.set), style = opts.style || 'shadow', maxW = opts.maxW == null ? 224 : opts.maxW;
    const lines = s.split('\n'); let wmax = 0;
    lines.forEach((line, li) => {
      for (const ch of line) if (CJK.test(ch) && KANJI.indexOf(ch) < 0) warnOnce('kanji:' + ch, 'kanji not in the 44-character whitelist:', ch, 'in', JSON.stringify(line));
      const w = GS.measure16(line); wmax = Math.max(wmax, w);
      if (w > maxW) warnOnce('w16:' + line, 'J16 line wider than ' + maxW + 'px (' + w + 'px):', line);
      if (!J16.ready) return;
      let dx = R(textAlignX(x, w, opts.align)); const yy = R(y) + li * 16;
      for (const ch of line) {
        const adv = jAdv(ch);
        if (ch !== ' ' && ch !== '　') {
          const key = 'j|' + ch + '|' + st.key + '|' + style;
          let g = glyphCache.get(key);
          if (!g) { const m = jMask(ch); g = paintBitmap(m.w, 16, (i, j) => m.bits[j * m.w + i], () => st.body, style === 'plain' ? null : st.edge, style, 1); glyphCache.set(key, g); }
          c.drawImage(g, dx - 1, yy - 1);
        }
        dx += adv;
      }
    });
    return wmax;
  };

  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
  function clearJ16() { J16.masks.clear(); J16.py = null; for (const k of Array.from(glyphCache.keys())) if (k.startsWith('j|')) glyphCache.delete(k); }
  async function loadDot() {
    if (!document.fonts || !document.fonts.load) return false;
    const faces = await document.fonts.load('16px "DotGothic16"', REP);
    return !!(faces && faces.length) && document.fonts.check('16px "DotGothic16"', 'あ');
  }
  // With the prebuilt glyphs (js/j16-atlas.js, loaded before this file) the ROM text does not need the web font, so
  // nothing waits for it and no fallback is announced: the font keeps loading in the background, and the few glyphs
  // that come from it (characters the atlas lacks) are drawn again once it is there. Without the atlas: wait up to
  // 3 s, else a system font, upgraded when the web font arrives late.
  const hasAtlas = !!(GS.J16_ATLAS && GS.J16_ATLAS.chars);
  const fontReady = (async function () {
    let ok = false;
    const p = loadDot().catch(() => false);
    if (hasAtlas) {
      p.then(loaded => { if (loaded === true) { clearJ16(); GS.dirty = true; } });
      J16.ready = true; GS.dirty = true;
      return 'DotGothic16';
    }
    try { ok = await Promise.race([p, sleep(3000).then(() => 'timeout')]); } catch (e) { ok = false; }
    if (ok !== true) {
      J16.family = '"MS Gothic","Osaka-Mono",monospace'; GS.state.fontFallback = true;
      if (ok === 'timeout') p.then(late => { // upgrade when the web font arrives late
        if (late === true) { J16.family = '"DotGothic16"'; GS.state.fontFallback = false; clearJ16(); GS.dirty = true; if (GS.shell.onFontChange) GS.shell.onFontChange(); }
      });
    }
    J16.ready = true; GS.dirty = true;
    return GS.state.fontFallback ? 'fallback' : 'DotGothic16';
  })();
  GS.fontReady = fontReady;   // resolves with the ROM font in use ('DotGothic16' | 'fallback')

  // =====================================================================
  // windows, cursor, menu
  // =====================================================================
  function ring(c, x, y, w, h, cl, cut) {
    c.fillStyle = cl; const k = cut ? 1 : 0;
    if (w <= 0 || h <= 0) return;
    c.fillRect(x + k, y, w - 2 * k, 1);
    if (h > 1) c.fillRect(x + k, y + h - 1, w - 2 * k, 1);
    if (h > 2) { c.fillRect(x, y + 1, 1, h - 2); c.fillRect(x + w - 1, y + 1, 1, h - 2); }
  }
  // The stage description window (title.js) and the versus message bar (play.js) are deliberately off the 8px grid:
  // exempt from the DEBUG grid check.
  const WIN_SPEC_OFFGRID = new Set(['8,116,240,60', '8,100,240,24']);
  GS.win = function (c, x, y, w, h, opts) {
    opts = opts || {};
    const fill = opts.fill || 'solid', tone = opts.tone || 'std', open = opts.open == null ? 1 : opts.open;
    if (open <= 0) return;
    x = R(x); y = R(y); w = R(w); h = R(h);
    if (GS.DEBUG && (x % 8 || y % 8 || w % 8 || h % 8) && !WIN_SPEC_OFFGRID.has([x, y, w, h].join(','))) warnOnce('win' + [x, y, w, h], 'GS.win not on the 8px grid:', x, y, w, h);
    let hh = h, yy = y;
    if (open < 1) { hh = Math.max(2, R((h * open) / 2) * 2); yy = y + ((h - hh) >> 1); }
    const hi = tone === 'std' ? PAL.frameHi : PAL[tone] || PAL.frameHi;
    if (hh > 6) {
      if (fill === 'solid') { c.fillStyle = PAL.win; c.fillRect(x + 3, yy + 3, w - 6, hh - 6); }
      else if (fill === 'half') GS.half(c, x + 3, yy + 3, w - 6, hh - 6, 'ink');
    }
    ring(c, x, yy, w, hh, PAL.ink, true);
    if (hh > 2) ring(c, x + 1, yy + 1, w - 2, hh - 2, hi);
    if (hh > 4) ring(c, x + 2, yy + 2, w - 4, hh - 4, PAL.frameLo);
    if (hh >= 16 && w >= 16) {
      c.fillStyle = hi;
      c.fillRect(x + 3, yy + 3, 2, 2); c.fillRect(x + w - 5, yy + 3, 2, 2);
      c.fillRect(x + 3, yy + hh - 5, 2, 2); c.fillRect(x + w - 5, yy + hh - 5, 2, 2);
    }
  };
  // The menus' ground (title: option and stage select; result: pages 2-3): band on bg1; a dotted frameLo grid (16px)
  // and blueDk wave lines on bg2, flowing with fx.wave 1 line every 4f (動きをへらす: the wobble is off, they stand
  // still). Low contrast, so the windows on top carry the page.
  let groundCv = null;
  GS.menuGround = function (L, f) {
    if (!groundCv) {
      groundCv = mk(256, 224); const c = groundCv.getContext('2d');
      for (let x = 0; x < 256; x += 16) for (let y = 0; y < 224; y += 2) GS.px(c, x, y, 'frameLo');
      for (let y = 0; y < 224; y += 16) for (let x = 0; x < 256; x += 2) GS.px(c, x, y, 'frameLo');
      for (let y0 = 8; y0 < 224; y0 += 32) for (let x = 0; x < 256; x++) GS.px(c, x, y0 + R(2 * Math.sin((x / 32) * Math.PI * 2)), 'blueDk');
    }
    GS.rect(L.bg1, 0, 0, 256, 224, 'band');
    L.bg2.drawImage(groundCv, 0, 0);
    GS.fx.wave = GS.state.reduced ? null : { y0: 0, y1: 223, amp: 1, period: 32, phase: F(f / 4) };
  };
  function cursor(c, x, y, t) {
    const dx = GS.state.reduced ? 0 : (F((t || 0) / 8) & 1);
    GS.spr(c, 'cursor', R(x) + dx, R(y), { pal: 'cursor' });
  }

  GS.activeMenu = null;
  let menuEpoch = 0;
  let drawingStill = false;   // true while GS.still draws: menus drawn into a still never announce
  GS.invalidateMenus = () => { menuEpoch++; };   // shell calls this when the deck changes; next m.update() re-syncs
  function menuSig(m) { return m.items.map(i => i.id + ':' + (i.deckLabel || i.label || '') + (i.disabled ? '!' : '')).join('|') + '#' + m.index; }
  function syncDeck(m) {
    const sig = menuSig(m); if (sig === m._sig && m._ep === menuEpoch) return; m._sig = sig; m._ep = menuEpoch;
    GS.shell.setDeck({ type: 'menu', fromMenu: true, index: m.index, items: m.items.map(i => ({ id: i.id, label: i.deckLabel || i.label || String(i.id), disabled: !!i.disabled })) });
  }
  GS.menu = function (opts) {
    opts = opts || {};
    const m = { items: opts.items || [], index: opts.index || 0, cols: opts.cols || 1, sound: opts.sound !== false, _pick: null, _sig: '' };
    const cx = it => (it.cx == null ? it.x - 16 : it.cx);
    m.rect = function (k) {
      const it = m.items[k], x0 = cx(it);
      return { x: x0, y: it.y, w: it.w != null ? it.w : it.x - x0 + (it.label ? GS.measure16(it.label) : 64), h: it.h != null ? it.h : 16 };
    };
    function ok(i) { return i >= 0 && i < m.items.length && !m.items[i].disabled; }
    function move(i, d) { const n = m.items.length; for (let s = 0; s < n; s++) { i = (i + d + n) % n; if (ok(i)) return i; } return m.index; }
    // opts.spatial: arrows move to the nearest enabled item in that direction by (x, y) — for grids with unequal
    // column lengths (e.g. [A, C] / [B]). Wraps to the far side when nothing lies in that direction.
    function moveSpatial(i, ax, ay) {
      const a = m.items[i]; let best = -1, bd = Infinity;
      for (let pass = 0; pass < 2 && best < 0; pass++) {
        m.items.forEach((b, k) => {
          if (k === i || !ok(k)) return;
          const dx = b.x - a.x, dy = b.y - a.y, along = ax ? dx * ax : dy * ay, across = ax ? Math.abs(dy) : Math.abs(dx);
          if (pass === 0 ? along <= 0 : along >= 0) return;
          const d = along + across * 2; // pass 0: nearest ahead; pass 1 (wrap): farthest behind
          if (d < bd) { bd = d; best = k; }
        });
      }
      return best < 0 ? i : best;
    }
    // Screen-reader announcement of the selected item.
    // Uses item.say, else the deck label (which carries option values), else the label. No subtitle is shown.
    function announce() {
      const it = m.items[m.index]; if (!it || drawingStill) return;
      const text = it.say || it.deckLabel || it.label || String(it.id);
      if (text !== m._said) { m._said = text; if (GS.shell.say) GS.shell.say(text, { sub: false }); }
    }
    m.announce = announce;
    m.setIndex = function (i) { if (ok(i)) { m.index = i; syncDeck(m); if (GS.activeMenu === m) announce(); } };
    m.update = function (input) {
      if (GS.activeMenu !== m) { GS.activeMenu = m; m._said = null; announce(); }
      if (m._pick != null) { const i = m._pick; m._pick = null; if (ok(i)) { m.index = i; syncDeck(m); return m.items[i].id; } }
      syncDeck(m); announce();
      input = input || GS.input;
      const n = m.items.length, cols = m.cols; if (!n) return null;
      let i = m.index;
      if (opts.spatial) {
        if (input.pressed('up')) i = moveSpatial(i, 0, -1);
        else if (input.pressed('down')) i = moveSpatial(i, 0, 1);
        else if (input.pressed('left')) i = moveSpatial(i, -1, 0);
        else if (input.pressed('right')) i = moveSpatial(i, 1, 0);
      } else if (input.pressed('up')) i = move(i, -cols);
      else if (input.pressed('down')) i = move(i, cols);
      else if (cols > 1 && input.pressed('left')) i = move(i, -1);
      else if (cols > 1 && input.pressed('right')) i = move(i, 1);
      for (let k = 0; k < n; k++) {
        if (!ok(k)) continue;
        const r = m.rect(k), h = input.hit(r.x, r.y, r.w, r.h);
        if (h === 'tap') {
          if (input.pointer.type === 'mouse' || k === m.index) { m.index = k; syncDeck(m); return m.items[k].id; }
          i = k; break;
        }
        if (h === 'hover' && input.pointer.moved) { i = k; break; }
      }
      if (i !== m.index) { m.index = i; if (m.sound) GS.sfx('cursor'); syncDeck(m); announce(); }
      if (input.pressed('ok')) return m.items[m.index].id;
      return null;
    };
    m.draw = function (c, t) {
      m.items.forEach((it, k) => {
        const sel = k === m.index;
        if (it.draw) it.draw(c, sel, t);
        else if (it.label != null) GS.text16(c, it.label, it.x, it.y, { set: it.disabled ? 'HL' : sel ? 'H3' : 'H0' });
        if (sel) cursor(c, cx(it), it.y + 4, t);
      });
    };
    return m;
  };
  GS.menuPick = function (i) { if (GS.activeMenu) GS.activeMenu._pick = i; };

  // =====================================================================
  // sprites
  // =====================================================================
  const SPR = new Map();
  const sprCache = new Map();
  let sprVer = 0;
  GS.defSprite = function (name, rows, opts) {
    opts = opts || {};
    const h = opts.h || rows.length, w = opts.w || Math.max(...rows.map(r => r.length));
    rows.forEach((r, i) => { if (r.length !== w) warnOnce('sprw:' + name + i, 'sprite', name, 'row', i, 'has', r.length, 'px (expected ' + w + ')'); });
    if (rows.length !== h) warnOnce('sprh:' + name, 'sprite', name, 'has', rows.length, 'rows (expected ' + h + ')');
    SPR.set(name, { w, h, rows: rows.map(r => (r + '.'.repeat(w)).slice(0, w)), ver: ++sprVer });
  };
  GS.hasSprite = name => SPR.has(name);
  GS.sprSize = name => { const s = SPR.get(name); return s ? { w: s.w, h: s.h } : null; };
  function palArr(pal) { if (Array.isArray(pal)) return pal; return OBJPAL[pal || 'blue'] || (warnOnce('pal:' + pal, 'unknown OBJPAL', pal), OBJPAL.blue); }
  function sprCanvas(name, pal, fx, fy) {
    const s = SPR.get(name); if (!s) return null;
    const pa = palArr(pal), pk = Array.isArray(pal) ? pal.join(',') : (pal || 'blue');
    const key = name + '|' + s.ver + '|' + pk + '|' + (fx ? 1 : 0) + (fy ? 1 : 0);
    let c = sprCache.get(key);
    if (c) return c;
    c = mk(s.w, s.h); const x = c.getContext('2d');
    for (let j = 0; j < s.h; j++) {
      const row = s.rows[j];
      for (let i = 0; i < s.w; i++) {
        const ch = row[i]; if (ch === '.' || ch === ' ') continue;
        const idx = parseInt(ch, 16); if (!(idx > 0)) continue;
        const cc = pa[idx]; if (!cc) continue;
        x.fillStyle = cc; x.fillRect(fx ? s.w - 1 - i : i, fy ? s.h - 1 - j : j, 1, 1);
      }
    }
    sprCache.set(key, c); return c;
  }
  GS.spr = function (c, name, x, y, opts) {
    opts = opts || {};
    const cv = sprCanvas(name, opts.pal, opts.flipX, opts.flipY);
    if (!cv) { warnOnce('spr:' + name, 'sprite not defined:', name); return false; }
    c.drawImage(cv, R(x), R(y)); return true;
  };
  GS.spriteCanvas = function (name, opts) {
    opts = opts || {};
    const cv = sprCanvas(name, opts.pal, opts.flipX, opts.flipY); const k = Math.max(1, opts.scale | 0 || 1);
    if (!cv) return mk(1, 1);
    const o = mk(cv.width * k, cv.height * k), x = ctx2d(o); x.drawImage(cv, 0, 0, o.width, o.height); return o;
  };

  // ---- actor composition (offsets fit the sprites in sprites-field.js) ----
  GS.ACTOR_LAYOUT = {
    body: [-8, -8],             // body sprite top-left relative to (sx,sy) = actor centre
    tankBack: [-10, -3],        // tank (4x8) top-left when facing right, at torso height (mirrored when facing left)
    gunR: 7, gunDy: 3,          // gun centre = (sx + cos*gunR, sy + gunDy + sin*gunR)
    orbR: 13,                   // charge orb centre distance
    marker: [-4, -19],          // marker_self top-left
    hpY: 9,                     // hp bar y offset
    corners: 12,                // corner brackets: top-left at (sx-12, sy-12) etc.
    recoil: { dy: 8, rx: 10, ry: 3 },
    ripple: [-4, 4],
  };
  GS.tankLevel = water => (water <= 0 ? 0 : GS.clamp(Math.ceil((water / 100) * 7), 1, 7));
  GS.poolLevel = (water, capacity) => { const r = water / capacity; return r <= 0 ? 0 : Math.min(5, Math.ceil(r * 5 - 1e-9)); };
  GS.pumpLevel = water => (water <= 0 ? 0 : Math.min(4, Math.ceil(water / 25 - 1e-9)));
  GS.dir16 = (dx, dy) => ((R(Math.atan2(dy, dx) / (Math.PI / 8)) % 16) + 16) % 16;

  function drawTank(c, x, y, level, pal) {
    const p = palArr(pal); x = R(x); y = R(y); level = GS.clamp(level | 0, 0, 7);
    c.fillStyle = p[10]; c.fillRect(x, y, 4, 8);            // frame
    c.fillStyle = p[9]; c.fillRect(x + 1, y + 1, 2, 7);     // glass
    if (level > 0) {
      c.fillStyle = p[11]; c.fillRect(x + 1, y + 8 - level, 2, level);
      c.fillStyle = p[12]; c.fillRect(x + 1, y + 8 - level, 2, 1);
    }
  }
  // gun_0..gun_4 point from 0deg (right) toward 90deg (screen-down). (x,y) = centre of the 8x8 gun.
  function drawGun(c, x, y, dir16, pal, dim) {
    const d = ((dir16 | 0) % 16 + 16) % 16;
    let k, fx = false, fy = false;
    if (d <= 4) k = d; else if (d <= 8) { k = 8 - d; fx = true; } else if (d <= 12) { k = d - 8; fx = true; fy = true; } else { k = 16 - d; fy = true; }
    GS.spr(c, 'gun_' + k, R(x) - 4, R(y) - 4, { pal: dim ? 'gray' : pal, flipX: fx, flipY: fy });
  }
  function drawRecoil(c, cx, cy, amount) {
    const Lo = GS.ACTOR_LAYOUT.recoil, rx = Lo.rx, ry = Lo.ry, lit = Math.ceil(GS.clamp(amount, 0, 5));
    c.fillStyle = PAL.orange;
    rim(rx, ry, (x, dy) => {
      let a = Math.atan2(dy, x) + Math.PI / 2; if (a < 0) a += Math.PI * 2; // sector 0 starts at top
      if (F(a / (Math.PI * 2) * 5) % 5 >= lit) return;
      const jag = ((x + dy + ry) & 1) ? 0 : (dy <= 0 ? -1 : 1);  // jagged edge
      c.fillRect(cx + x, cy + dy + jag, 1, 1);
    });
  }
  GS.actor = function (c, sx, sy, a) {
    a = a || {};
    const Lo = GS.ACTOR_LAYOUT; sx = R(sx); sy = R(sy);
    const team = a.team === 1 || a.team === 'orange' ? 'orange' : 'blue';
    const down = a.pose === 'down';
    const pal = a.flash ? 'flash' : down ? 'gray' : team + (a.gold ? 'Gold' : '');
    const faceLeft = !!a.faceLeft;
    if (a.slow) GS.spr(c, 'ripple', sx + Lo.ripple[0], sy + Lo.ripple[1], { pal: 'water' });
    if (a.recoil > 0 && !down) drawRecoil(c, sx, sy + Lo.recoil.dy, a.recoil);
    if (down) {
      GS.spr(c, 'body_down', sx + Lo.body[0], sy + Lo.body[1], { pal, flipX: faceLeft });
      return;
    }
    const pump = a.pose === 'pump';
    const dir = a.aimDir16 != null ? a.aimDir16 : faceLeft ? 8 : 0;
    const ang = (dir * Math.PI) / 8;
    const gx = sx + R(Math.cos(ang) * Lo.gunR), gy = sy + Lo.gunDy + R(Math.sin(ang) * Lo.gunR);
    const gunBehind = dir >= 9 && dir <= 15;
    const tx = faceLeft ? sx - Lo.tankBack[0] - 4 : sx + Lo.tankBack[0], ty = sy + Lo.tankBack[1];
    if (!pump && gunBehind) drawGun(c, gx, gy, dir, pal, a.gunDim);
    const body = pump ? 'body_pump_' + ((a.frame | 0) & 1) : 'body_field';
    GS.spr(c, body, sx + Lo.body[0], sy + Lo.body[1], { pal, flipX: faceLeft });
    drawTank(c, tx, ty, a.tank == null ? 4 : a.tank, pal);
    if (!pump && !gunBehind) drawGun(c, gx, gy, dir, pal, a.gunDim);
    if (a.charge > 0 && !pump) {
      const k = GS.clamp(a.charge | 0, 1, 4), s = GS.sprSize('orb_' + k) || { w: 8, h: 8 };
      const ox = sx + R(Math.cos(ang) * Lo.orbR), oy = sy + Lo.gunDy + R(Math.sin(ang) * Lo.orbR);
      GS.spr(c, 'orb_' + k, ox - (s.w >> 1), oy - (s.h >> 1), { pal: a.charge >= 4 && a.lockGold ? 'gold' : 'water' });
    }
    if (a.corners) {
      const d = Lo.corners;
      GS.spr(c, 'corner', sx - d, sy - d, { pal: 'danger' });
      GS.spr(c, 'corner', sx + d - 8, sy - d, { pal: 'danger', flipX: true });
      GS.spr(c, 'corner', sx - d, sy + d - 8, { pal: 'danger', flipY: true });
      GS.spr(c, 'corner', sx + d - 8, sy + d - 8, { pal: 'danger', flipX: true, flipY: true });
    }
    if (a.hpBar != null) {
      const w = a.self ? 14 : 12, x0 = sx - (w >> 1), y0 = sy + Lo.hpY, f = R(w * GS.clamp(a.hpBar, 0, 1));
      c.fillStyle = PAL.ink; c.fillRect(x0 - 1, y0 - 1, w + 2, 4);
      c.fillStyle = a.self ? PAL.danger : team === 'blue' ? PAL.blue : PAL.orange; c.fillRect(x0, y0, f, 2);
    }
    if (a.self && a.marker !== false) GS.spr(c, 'marker_self', sx + Lo.marker[0], sy + Lo.marker[1], { pal: 'self' });   // (marker: false: the caller marks it)
  };

  // ---- map ----------------------------------------------------------------
  // a stage by id or number (1..5), or a lab stage by id (?lab=<id>, data.js GS.LAB_STAGES); else the first stage
  GS.stage = function (id) {
    const S = GS.STAGES || [];
    return S.find(s => s.id === id || s.no === id) || (GS.LAB_STAGES || []).find(s => s.id === id) || S[0] || null;
  };
  const mapCache = new Map();
  // the front face of a wall, a sand block or a doorway's panels h px deep (from 1/4 up): 2 to 5 px
  const sideOf = h => Math.min(5, Math.max(2, F(h / 4)));
  // A rect in world units on a map drawn at (ox, oy) with `scale`, both its edges rounded: rects that meet in the
  // world meet on the map. The mansion's walls and its doors below 1/4 (GS.drawDoors), so that a door fills its
  // doorway to the pixel.
  function edgeRect(o, scale, ox = 0, oy = 0) {
    const x = R(ox + o.x * scale), y = R(oy + o.y * scale);
    return { x, y, w: Math.max(1, R(ox + (o.x + o.w) * scale) - x), h: Math.max(1, R(oy + (o.y + o.h) * scale) - y) };
  }
  const TILE16 = [
    'b...b...b...b...', '................', '................', '...........b....',
    'b...............', '....b...........', '................', '................',
    'b...b...b...b...', '................', '................', '..b.............',
    '........b.......', '..............b.', '................', '................'];
  GS.mapCanvas = function (stageId, scale) {
    const st = GS.stage(stageId); if (!st) return mk(1, 1);
    const key = st.id + '@' + scale; let cv = mapCache.get(key); if (cv) return cv;
    const w = R(1200 * scale), h = R(720 * scale);
    cv = mk(w, h); const c = ctx2d(cv);
    const radar = scale <= 1 / 29;
    const big = scale >= 1 / 4;
    if (radar) {
      c.fillStyle = st.look === 'cake' ? PAL.barkDk : PAL.night; c.fillRect(0, 0, w, h);   // (a cake: its holes are the night)
      c.fillStyle = PAL.wallSide;
      for (const o of st.obstacles) {
        if (st.look === 'house') { const r = edgeRect(o, scale); c.fillRect(r.x, r.y, r.w, r.h); }   // as its doors are
        else c.fillRect(F(o.x * scale), F(o.y * scale), Math.max(1, R(o.w * scale)), Math.max(1, R(o.h * scale)));
      }
    } else if (st.look === 'house') drawHouse(c, st, scale, w, h);
    else if (st.look === 'gate') drawGate(c, st, scale, w, h);
    else if (st.look === 'cake') GS.cake.map(c, st, scale, w, h);
    else if (st.look === 'fukuwarai') GS.fuku.map(c, st, scale, w, h);
    else {
      const ga = col(st.ground[0]), gb = col(st.ground[1]), forest = big && st.look === 'forest';
      c.fillStyle = ga; c.fillRect(0, 0, w, h);
      if (forest) forestGlade(c, scale);
      c.fillStyle = gb;
      if (big) {
        for (let ty = 0; ty < h; ty += 16) for (let tx = 0; tx < w; tx += 16)
          for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (TILE16[j][i] === 'b') c.fillRect(tx + i, ty + j, 1, 1);
      } else {
        for (let y = 0; y < h; y += 4) for (let x = (y & 4) ? 2 : 0; x < w; x += 4) c.fillRect(x, y, 1, 1);
      }
      if (forest) forestLitter(c, w, h);
      if (st.look === 'spring') springBasins(c, st, scale, big);
      if (st.look === 'rain') rainHollows(c, st, scale, big);
      for (const o of st.obstacles) {
        const x = R(o.x * scale), y = R(o.y * scale), ow = Math.max(1, R(o.w * scale)), oh = Math.max(1, R(o.h * scale));
        if (big) {
          const side = sideOf(oh);
          c.fillStyle = PAL.wallShadow; c.fillRect(x + 2, y + 3, ow, oh);
          c.fillStyle = PAL.ink; c.fillRect(x - 1, y - 1, ow + 2, oh + 2);
          c.fillStyle = PAL.wallTop; c.fillRect(x, y, ow, oh - side);
          c.fillStyle = PAL.wallSide; c.fillRect(x, y + oh - side, ow, side);
          c.fillStyle = PAL.wallEdge; c.fillRect(x, y, ow, 1); c.fillRect(x, y, 1, oh - side);
          c.fillStyle = PAL.wallShadow;
          for (let i = 3; i < ow - 1; i += 6) c.fillRect(x + i, y + oh - side + 1, 1, side - 2 > 0 ? side - 2 : 1);
          if (forest) {   // a mossy rock: moss over its top edge, a tuft running down its left side
            c.fillStyle = PAL.leafDk; c.fillRect(x, y, ow, 2); c.fillRect(x, y, 2, oh - side - 2);
            c.fillStyle = PAL.leaf; for (let i = 1; i < ow - 1; i += 3) c.fillRect(x + i, y, 1, 1);
          }
        } else {
          c.fillStyle = PAL.wallShadow; c.fillRect(x + 1, y + 1, ow, oh);
          c.fillStyle = PAL.wallTop; c.fillRect(x, y, ow, oh);
          c.fillStyle = PAL.wallEdge; c.fillRect(x, y, ow, 1);
          if (oh > 2) { c.fillStyle = PAL.wallSide; c.fillRect(x, y + oh - 1, ow, 1); }
        }
      }
    }
    mapCache.set(key, cv); return cv;
  };
  // The forest floor (a stage with look 'forest': the forest lab stage), from 1/4 up, on its ground (dark earth and
  // moss dots, data.js): a sunlit glade round the zone (a dithered rim), drawn under the moss.
  function forestGlade(c, scale) {
    const Z = GS.ZONE, zx = Z.x * scale, zy = Z.y * scale, r1 = 118 * scale, r2 = 132 * scale;
    c.fillStyle = PAL.glade;
    for (let y = F(zy - r2); y < zy + r2; y++) for (let x = F(zx - r2); x < zx + r2; x++) {
      const d = Math.hypot(x + .5 - zx, y + .5 - zy);
      if (d < r1 || (d < r2 && ((x + y) & 1) === 0)) c.fillRect(x, y, 1, 1);
    }
  }
  // ... and over the moss, fallen leaves and tufts of grass strewn by a fixed hash (strew).
  function forestLitter(c, w, h) {
    strew(w, h, 0, (x, y, a) => {
      if (a < .45) { c.fillStyle = PAL.litter; c.fillRect(x, y, 2, 1); }   // a fallen leaf
      else if (a < .6) { c.fillStyle = PAL.leafDk; tuft(c, x, y); }
    });
  }
  // A spot in each 12 px cell of a w x h map, strewn by a fixed hash (GS.hash2; `seed` shifts the pattern): draw(x, y,
  // a), a the spot's own 0..1 to pick what lies there (the forest's litter, the checkpoint's grass).
  function strew(w, h, seed, draw) {
    for (let ty = 0; ty < h; ty += 12) for (let tx = 0; tx < w; tx += 12) {
      const a = GS.hash2(tx + seed, ty);
      draw(tx + F(GS.hash2(ty, tx + seed) * 10), ty + F(a * 10), a);
    }
  }
  // a tuft of grass, 3 x 2 px, in the current fill
  function tuft(c, x, y) { c.fillRect(x, y, 1, 2); c.fillRect(x + 2, y, 1, 2); c.fillRect(x + 1, y + 1, 1, 1); }
  // The spring look of a map (a stage with look 'spring': the spring lab stage), on its moss before the walls: under
  // each spring (a pool that wells up: data.js well) a basin the pool's full size, a bed of wet earth and pebbles that
  // shows as the water goes down, rimmed with stones (two 2 px cells deep from 1/4 up, staggered like a dry-stone wall;
  // a row of 1 px below) and lush moss round the rim. GS.drawPuddles draws the water over the bed, play.js the welling.
  function springBasins(c, st, scale, big) {
    const g = big ? 2 : 1, rim = big ? 2 : 1, moss = big ? 2 : 1;
    for (const p of st.pools) {
      if (!p.well) continue;
      // all in cells (g px; g is 1 or 2, so the outline in cells rasterises exactly as it does in px): the pool's full
      // outline, a box round it with room for the rings, the cell (x0, y0) at its top left
      const poly = poolOutline(p, 1, scale / g);
      let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
      for (const [x, y] of poly) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); }
      const m = rim + moss + 1, x0 = F(mnx) - m, y0 = F(mny) - m, cw = Math.ceil(mxx) - x0 + m + 1, ch = Math.ceil(mxy) - y0 + m + 1;
      // D: a cell's ring round the bed (0: the bed; 1, 2, ...: rings out from it, by any of its 8 neighbours)
      const D = rasterPoly(poly, x0, y0, cw, ch, 1).map(b => (b ? 0 : 255));
      const N8 = [-cw - 1, -cw, -cw + 1, -1, 1, cw - 1, cw, cw + 1];   // a cell's 8 neighbours (offsets in D)
      for (let r = 1; r <= rim + moss; r++) for (let j = 1; j < ch - 1; j++) for (let i = 1; i < cw - 1; i++) {
        const k = j * cw + i;
        if (D[k] === 255 && N8.some(d => D[k + d] === r - 1)) D[k] = r;
      }
      const isRim = (i, j) => i >= 0 && j >= 0 && i < cw && j < ch && D[j * cw + i] >= 1 && D[j * cw + i] <= rim;
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const d = D[j * cw + i], x = (x0 + i) * g, y = (y0 + j) * g;
        if (d === 0) c.fillStyle = big && GS.hash2(x, y + 3) < .16 ? PAL.basinHi : PAL.basin;   // the bed, its pebbles
        else if (d <= rim) {
          // a stone of the rim: 2 x 2 cells, every other row of them shifted by a cell (sj: its row, si: its place in
          // the row); from 1/4 up some catch the light, and a joint (a dark line) runs along each one's last column
          // and last row, and where the rim ends
          const sj = j >> 1, si = (i + (sj & 1)) >> 1;
          c.fillStyle = big && GS.hash2(sj, si) < .45 ? PAL.stoneHi : PAL.stone;
          c.fillRect(x, y, g, g);
          if (!big) continue;
          c.fillStyle = PAL.stoneDk;
          if ((i + sj) & 1 || !isRim(i + 1, j)) c.fillRect(x + g - 1, y, 1, g);
          if (j & 1 || !isRim(i, j + 1)) c.fillRect(x, y + g - 1, g, 1);
          continue;
        } else if (d < rim + moss || (d === rim + moss && ((i + j) & 1) === 0)) c.fillStyle = PAL.mossDk;   // the moss, its outer ring dithered
        else continue;
        c.fillRect(x, y, g, g);
      }
    }
  }
  // The rain look: under each pool a darker hollow its full size, showing how far the rain will spread it.
  function rainHollows(c, st, scale, big) {
    const g = big ? 2 : 1;
    const dot = (x, y) => (big ? TILE16[y & 15][x & 15] === 'b' : (y & 3) === 0 && (x & 3) === ((y & 4) >> 1));
    for (const p of st.pools) {
      const poly = poolOutline(p, 1, scale / g);
      let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
      for (const [x, y] of poly) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); }
      const x0 = F(mnx) - 1, y0 = F(mny) - 1, cw = Math.ceil(mxx) - x0 + 2, ch = Math.ceil(mxy) - y0 + 2;
      const M = rasterPoly(poly, x0, y0, cw, ch, 1);
      for (let j = 1; j < ch - 1; j++) for (let i = 1; i < cw - 1; i++) {
        const k = j * cw + i;
        if (!M[k]) continue;
        // the edge dithered, so the rim is soft
        const edge = !(M[k - 1] && M[k + 1] && M[k - cw] && M[k + cw]), glint = big && GS.hash2((x0 + i) * g, (y0 + j) * g + 5) < .07;
        c.fillStyle = glint && !edge ? PAL.sheen : PAL.hollow;
        for (let y = (y0 + j) * g; y < (y0 + j + 1) * g; y++) for (let x = (x0 + i) * g; x < (x0 + i + 1) * g; x++) {
          if (!dot(x, y) && !(edge && (x + y) & 1)) c.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  // The wet ground over a 'rain' map, wetter at each level; null for any other look and below 1/4.
  GS.WET_LEVELS = 4;
  const wetCache = new Map();
  GS.wetGround = function (stageId, scale, level) {
    const st = GS.stage(stageId);
    level = Math.min(GS.WET_LEVELS, level | 0);
    if (!st || st.look !== 'rain' || level <= 0 || scale < 1 / 4) return null;
    const key = st.id + '@' + scale + '#' + level; let cv = wetCache.get(key); if (cv) return cv;
    const w = R(1200 * scale), h = R(720 * scale);
    cv = mk(w, h); const c = ctx2d(cv);
    // keep: walls and pools, with a margin
    const keep = new Uint8Array(w * h);
    const keepRect = (x0, y0, x1, y1) => {
      for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) keep[y * w + x] = 1;
    };
    for (const o of st.obstacles) {
      const x = R(o.x * scale), y = R(o.y * scale), ow = Math.max(1, R(o.w * scale)), oh = Math.max(1, R(o.h * scale));
      keepRect(x - 2, y - 2, x + ow + 4, y + oh + 5);
    }
    for (const p of st.pools) {
      const pr = GS.RULES.puddleShape(p).radius, r = (pr + 3 / scale) * scale, x0 = F(p.x * scale - r), y0 = F(p.y * scale - r), n = Math.ceil(2 * r) + 1;
      const M = rasterPoly(poolOutline(p, 1 + 2 / (pr * scale), scale), x0, y0, n, n, 1);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (M[j * n + i]) keepRect(x0 + i, y0 + j, x0 + i + 1, y0 + j + 1);
    }
    const open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !keep[y * w + x];
    c.fillStyle = PAL.wetA;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (TILE16[y & 15][x & 15] === 'b' && open(x, y) && GS.hash2(x, y + 1) < level * .18) c.fillRect(x, y, 1, 1);
    }
    // sheets of water in some 12 px cells
    for (let ty = 0; ty < h; ty += 12) for (let tx = 0; tx < w; tx += 12) {
      const a = GS.hash2(tx + 23, ty + 5), from = F(a / .07) + 1;
      if (from > level) continue;
      const sw = Math.min(8, 2 + 2 * (level - from) + (GS.hash2(ty, tx) < .5 ? 1 : 0));
      const x = tx + F(GS.hash2(ty + 7, tx + 23) * (12 - sw)), y = ty + F(GS.hash2(tx + ty, tx + 41) * 10);
      let ok = true;
      for (let j = -1; j <= 2 && ok; j++) for (let i = -1; i <= sw && ok; i++) ok = open(x + i, y + j);
      if (!ok) continue;
      c.fillStyle = PAL.sheen;
      if (sw >= 4) c.fillRect(x + 1, y, sw - 2, 1);
      c.fillRect(x, y + 1, sw, 1);
      c.fillStyle = PAL.sheenHi; c.fillRect(x + 1, sw >= 4 ? y : y + 1, 1, 1);
    }
    wetCache.set(key, cv); return cv;
  };
  // The checkpoint look of a map (a stage with look 'gate': the gate lab stage): a meadow (the stage's ground) inside a
  // hedge (the band no body reaches); a sill of bare earth across the gate on the wall's line, from post to post; the
  // highway along the zone's row from spawn to spawn, over the sill; a back path round the outer end of each wall; the
  // wall roofed with tiles (a ridge down its middle) over white plaster, a wooden gate post at its end by the zone. The
  // banners on the posts are drawn over it (GS.drawGateFlags).
  const POST = 22;   // a gate post's length (world units) at the wall's end by the zone
  const FLAG_DK = { blue: 'blueDk', orange: 'orangeDk', plaster: 'stoneDk' };   // a banner colour's dark (its hem and fold)
  // The gate's walls on a map drawn with `scale`: the obstacles across the centre line (the halves of the middle wall),
  // each as drawn (x, y, w, h: px, rounded as the other looks' walls are) with the post at its end by the zone (py,
  // ph: its top and length in px). north: the wall above the zone, its post at its bottom end. The banners use them
  // too (GS.drawGateFlags), so that each meets its post exactly.
  function gatePosts(st, scale) {
    const Z = GS.ZONE, ph = Math.max(2, R(POST * scale));
    return st.obstacles.filter(o => o.x < Z.x && o.x + o.w > Z.x).map(o => {
      const north = o.y + o.h / 2 < Z.y, x = R(o.x * scale), y = R(o.y * scale), w = Math.max(1, R(o.w * scale)), h = Math.max(1, R(o.h * scale));
      return { o, north, x, y, w, h, py: north ? y + h - ph : y, ph };
    });
  }
  function drawGate(c, st, scale, w, h) {
    const big = scale >= 1 / 4, Z = GS.ZONE, S = v => R(v * scale), HEDGE = 28, posts = gatePosts(st, scale);
    c.fillStyle = col(st.ground[0]); c.fillRect(0, 0, w, h);
    c.fillStyle = col(st.ground[1]);
    if (big) strew(w, h, 7, (x, y, a) => { if (a < .55) tuft(c, x, y); });   // tufts of grass
    else for (let y = 0; y < h; y += 4) for (let x = (y & 4) ? 2 : 0; x < w; x += 4) c.fillRect(x, y, 1, 1);
    // the walls' shade on the meadow (not on the sill, drawn next)
    c.fillStyle = PAL.meadowDk;
    for (const p of posts) c.fillRect(p.x + (big ? 2 : 1), p.y + (big ? 3 : 1), p.w, p.h);
    // the sill across the gate, on the wall's line (from post to post): bare earth with a few pebbles, the highway's
    // colour, so it reads as ground to walk over, not as more wall splitting the zone
    const north = posts.find(p => p.north).o, south = posts.find(p => !p.north).o;
    const sx0 = S(north.x), sx1 = S(north.x + north.w), sy0 = S(north.y + north.h), sy1 = S(south.y);
    c.fillStyle = PAL.road; c.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
    if (big) for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) {
      const a = GS.hash2(x, y + 5);
      if (a < .05) { c.fillStyle = PAL.roadDk; c.fillRect(x, y, 1, 1); }
      else if (a > .95) { c.fillStyle = PAL.roadHi; c.fillRect(x, y, 1, 1); }
    }
    // the highway (48 units wide) and the back paths (26 units, round each wall's outer end, fading out at both ends)
    const band = (x0, x1, yc, half, fade) => {
      const y0 = S(yc - half), y1 = Math.max(y0 + 1, S(yc + half));
      for (let x = S(x0); x < S(x1); x++) {
        const edge = Math.min(x - S(x0), S(x1) - 1 - x);
        c.fillStyle = PAL.road;
        if (fade && !big) { if (!(x & 1)) c.fillRect(x, F(yc * scale), 1, 1); continue; }   // small: a dotted trail
        if (fade && edge < fade) { for (let y = y0; y < y1; y++) if (GS.hash2(x, y) * fade < edge) c.fillRect(x, y, 1, 1); continue; }
        c.fillRect(x, y0, 1, y1 - y0);
        if (big) {
          c.fillStyle = col(st.ground[1]);   // grass overhanging the edges
          if (GS.hash2(x, y0 + 1) < .35) c.fillRect(x, y0, 1, 1);
          if (GS.hash2(x, y1 + 3) < .35) c.fillRect(x, y1 - 1, 1, 1);
        }
      }
    };
    band(0, 1200, Z.y, 24, 0);
    for (const p of posts) band(450, 750, p.north ? (HEDGE + p.o.y) / 2 : (p.o.y + p.o.h + 720 - HEDGE) / 2, 13, 14);
    if (big) {   // the highway's ruts and pebbles
      const yc = S(Z.y);
      for (let x = 0; x < w; x++) {
        c.fillStyle = PAL.roadDk;
        if ((x % 9) < 6) { c.fillRect(x, yc - 4, 1, 1); c.fillRect(x, yc + 3, 1, 1); }
        if (GS.hash2(x, 31) < .12) { c.fillStyle = PAL.roadHi; c.fillRect(x, yc - 7 + F(GS.hash2(31, x) * 14), 1, 1); }
      }
    }
    // the hedge round the field
    const hb = Math.max(1, S(HEDGE));
    c.fillStyle = PAL.hedge;
    c.fillRect(0, 0, w, hb); c.fillRect(0, h - hb, w, hb); c.fillRect(0, 0, hb, h); c.fillRect(w - hb, 0, hb, h);
    if (big) {
      c.fillStyle = PAL.hedgeDk;   // its shade on the field side, leaves catching the light
      c.fillRect(hb, hb, w - 2 * hb, 1); c.fillRect(hb, hb, 1, h - 2 * hb);
      c.fillStyle = PAL.hedgeHi;
      for (let y = 0; y < h; y += 3) for (let x = (y * 7) % 5; x < w; x += 5) {
        if ((x < hb || x >= w - hb || y < hb || y >= h - hb) && GS.hash2(x, y) < .6) c.fillRect(x, y, 2, 1);
      }
    }
    // the wall: outline, tiled roof with its ridge, the plaster face at its bottom end; then the posts
    for (const p of posts) {
      const { x, y, w: ow, h: oh, py, ph } = p;
      if (!big) {
        c.fillStyle = PAL.roof; c.fillRect(x, y, ow, oh);
        c.fillStyle = PAL.roofHi; c.fillRect(x + (ow >> 1), y, 1, oh);
        c.fillStyle = PAL.plaster; c.fillRect(x, y + oh - 1, ow, 1);
        c.fillStyle = PAL.wood; c.fillRect(x - 1, py, ow + 2, ph);
        continue;
      }
      const side = sideOf(oh), top = oh - side, ridge = x + (ow >> 1) - 1;
      c.fillStyle = PAL.ink; c.fillRect(x - 1, y - 1, ow + 2, oh + 2);
      c.fillStyle = PAL.roof; c.fillRect(x, y, ow, top);
      c.fillStyle = PAL.roofDk;
      for (let j = 2; j < top; j += 3) { c.fillRect(x, y + j, ridge - x, 1); c.fillRect(ridge + 2, y + j, x + ow - ridge - 2, 1); }
      c.fillRect(x, y, 1, top); c.fillRect(x + ow - 1, y, 1, top);   // the eaves
      c.fillStyle = PAL.roofHi; c.fillRect(ridge, y, 2, top);
      c.fillStyle = PAL.plaster; c.fillRect(x, y + top, ow, side);
      c.fillStyle = PAL.plasterHi; c.fillRect(x, y + top, ow, 1);
      c.fillStyle = PAL.stoneDk; c.fillRect(x, y + oh - 1, ow, 1);
      // the gate post: a squared wooden post with a dark cap, its end face wood too
      c.fillStyle = PAL.ink; c.fillRect(x - 2, py - 1, ow + 4, ph + 2);
      c.fillStyle = PAL.wood; c.fillRect(x - 1, py, ow + 2, ph);
      c.fillStyle = PAL.woodHi; c.fillRect(x - 1, py, ow + 2, 1); c.fillRect(x - 1, py, 1, ph);
      c.fillStyle = PAL.beam; c.fillRect(x + 1, py + 2, ow - 2, 2);    // the cap's band
      if (p.north) { c.fillRect(x - 1, py + ph - side, ow + 2, side); c.fillStyle = PAL.beamHi; c.fillRect(x - 1, py + ph - side, ow + 2, 1); }
      else c.fillRect(x - 1, py + ph - 2, ow + 2, 2);
    }
  }
  // The banners on the gate posts (a stage with look 'gate'), over a map drawn at (ox, oy) with `scale` (from 1/4 up):
  // off-white (plaster) while the zone is neutral, the holder's colour while one holds it, half blue and half orange
  // while it is contested (no blinking); each flies over the wall just behind its post, away from the gate, its fold
  // flapping (standing still under reduced motion). Placed with the map's own rounding, so it meets its post exactly.
  GS.drawGateFlags = function (c, st, ox, oy, scale, state, frame) {
    if (scale < 1 / 4) return;
    // the banner's west and east halves (blue and orange while contested), each with its dark (FLAG_DK: hem, fold)
    const west = state === 'blue' || state === 'contest' ? 'blue' : state === 'orange' ? 'orange' : 'plaster', east = state === 'contest' ? 'orange' : west;
    const flap = GS.state.reduced ? 0 : GS.alt(frame || 0, 16) ? 1 : 0;
    for (const p of gatePosts(st, scale)) {
      const fx = R(ox) + p.x + (p.w >> 1) - 3, y = R(oy) + (p.north ? p.py - 11 : p.py + p.ph + 1);
      c.fillStyle = PAL.ink; c.fillRect(fx - 1, y - 1, 8, 12);
      c.fillStyle = PAL[west]; c.fillRect(fx, y, 3, 10); c.fillStyle = PAL[FLAG_DK[west]]; c.fillRect(fx, y + 9, 3, 1);
      c.fillStyle = PAL[east]; c.fillRect(fx + 3, y, 3, 10); c.fillStyle = PAL[FLAG_DK[east]]; c.fillRect(fx + 3, y + 9, 3, 1); c.fillRect(fx + 5 - flap, y + 1, 1 + flap, 9);
      c.fillStyle = PAL.beam; c.fillRect(fx, y - 1, 6, 1);   // the crossbar it hangs from
    }
  };

  // The mansion look of a map (a stage with look 'house': the rooms lab stage): a floor of boards; plaster walls on a
  // wooden base, which join where they touch (no outline, light edge or base where a wall goes on); wooden posts
  // and chests (the obstacles up to 40 units a side). Its doors are drawn over it (GS.drawDoors).
  function drawHouse(c, st, scale, w, h) {
    const big = scale >= 1 / 4;
    // below 1/4 as the doors are (edgeRect)
    const rects = st.obstacles.map(o => ({ ...(big ? { x: R(o.x * scale), y: R(o.y * scale), w: Math.max(1, R(o.w * scale)), h: Math.max(1, R(o.h * scale)) }
      : edgeRect(o, scale)), wood: o.w <= 40 && o.h <= 40 }));
    const inWall = (px, py) => rects.some(r => !r.wood && px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h);
    c.fillStyle = PAL.boardA; c.fillRect(0, 0, w, h);
    if (!big) {
      c.fillStyle = PAL.boardB;
      for (let y = 3; y < h; y += 4) c.fillRect(0, y, w, 1);
      for (const r of rects) {
        c.fillStyle = PAL.boardD; c.fillRect(r.x + 1, r.y + 1, r.w, r.h);
        c.fillStyle = r.wood ? PAL.wood : PAL.plaster; c.fillRect(r.x, r.y, r.w, r.h);
        c.fillStyle = r.wood ? PAL.woodHi : PAL.plasterHi;
        for (let i = 0; i < r.w; i++) if (r.wood || !inWall(r.x + i, r.y - 1)) c.fillRect(r.x + i, r.y, 1, 1);
        c.fillStyle = PAL.beam;
        if (r.h > 2) for (let i = 0; i < r.w; i++) if (r.wood || !inWall(r.x + i, r.y + r.h)) c.fillRect(r.x + i, r.y + r.h - 1, 1, 1);
      }
      return;
    }
    // boards 8 px deep, their ends staggered from row to row, a light streak of grain on each
    c.fillStyle = PAL.boardB;
    for (let y = 7; y < h; y += 8) c.fillRect(0, y, w, 1);
    for (let row = 0; row * 8 < h; row++) for (let x = (row * 19) % 40; x < w; x += 40) c.fillRect(x, row * 8, 1, 7);
    c.fillStyle = PAL.boardC;
    for (let row = 0; row * 8 < h; row++) for (let x = (row * 19) % 40; x < w; x += 40) {
      c.fillRect(x + 6 + (row * 7) % 9, row * 8 + 2, 7, 1); c.fillRect(x + 22 + (row * 5) % 7, row * 8 + 4, 5, 1);
    }
    // shadows, then outlines, then faces
    c.fillStyle = PAL.boardD;
    for (const r of rects) c.fillRect(r.x + 2, r.y + 3, r.w, r.h);
    c.fillStyle = PAL.ink;
    for (const r of rects) c.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
    for (const r of rects) {
      const side = sideOf(r.h), top = r.h - side;
      if (r.wood) {
        c.fillStyle = PAL.wood; c.fillRect(r.x, r.y, r.w, top);
        c.fillStyle = PAL.beam; c.fillRect(r.x, r.y + top, r.w, side);
        c.fillStyle = PAL.woodHi; c.fillRect(r.x, r.y, r.w, 1); c.fillRect(r.x, r.y, 1, top);
        // a chest (wider than a post): the seam of its lid, a clasp on its front
        c.fillStyle = PAL.beamHi;
        if (r.w > 10) { c.fillRect(r.x + 2, r.y + (top >> 1), r.w - 4, 1); c.fillRect(r.x + (r.w >> 1), r.y + top, 1, side); }
        continue;
      }
      c.fillStyle = PAL.plaster; c.fillRect(r.x, r.y, r.w, r.h);
      for (let i = 0; i < r.w; i++) {
        const x = r.x + i;
        if (!inWall(x, r.y + r.h)) { c.fillStyle = i % 6 === 3 && side > 1 ? PAL.beamHi : PAL.beam; c.fillRect(x, r.y + top, 1, side); }
        if (!inWall(x, r.y - 1)) { c.fillStyle = PAL.plasterHi; c.fillRect(x, r.y, 1, 1); }
      }
      c.fillStyle = PAL.plasterHi;
      for (let j = 0; j < top; j++) if (!inWall(r.x - 1, r.y + j)) c.fillRect(r.x, r.y + j, 1, 1);
    }
  }

  // Sliding doors (the rooms lab stage) over a map drawn at (ox, oy) with `scale`. doors: [{ x, y, w, h, slide? }] in
  // world units (GS.stage(id).doors before the match, the view's own during it); slide: 0 shut (the default) .. 1
  // open. From 1/4 up: a wooden sill across the doorway and two lattice panels of paper that part and slide into the
  // walls, a stub of each still showing when open; smaller: a striped bar that parts in the middle; on the radar a
  // brown bar while the door is shut.
  GS.drawDoors = function (c, doors, ox, oy, scale) {
    if (!doors || !doors.length) return;
    const CW = c.canvas.width, CH = c.canvas.height;
    for (const d of doors) {
      // below 1/4 as the mansion's walls are (edgeRect): the door fills its doorway
      const { x, y, w, h } = scale < 1 / 4 ? edgeRect(d, scale, ox, oy)
        : { x: R(ox + d.x * scale), y: R(oy + d.y * scale), w: Math.max(1, R(d.w * scale)), h: Math.max(1, R(d.h * scale)) };
      if (x + w + 2 < 0 || y + h + 3 < 0 || x - 1 >= CW || y - 1 >= CH) continue;
      const s = GS.clamp(d.slide || 0, 0, 1), across = w >= h;
      if (scale < 1 / 12) {
        if (s < .5) { c.fillStyle = PAL.lattice; c.fillRect(x, y, w, h); }
        continue;
      }
      if (scale < 1 / 4) {
        const len = across ? w : h, a = Math.max(1, R((len >> 1) * (1 - s)));
        c.fillStyle = PAL.sill; c.fillRect(x, y, w, h);
        // striped (lattice and paper by turns), to tell it from the plain walls
        for (let i = 0; i < len; i++) if (i < a || i >= len - a) {
          c.fillStyle = i & 1 ? PAL.paper : PAL.lattice;
          if (across) c.fillRect(x + i, y, 1, h); else c.fillRect(x, y + i, w, 1);
        }
        continue;
      }
      // The walls' outlines take the doorway's first and last pixel: the panels run between them, la and lb long
      // when shut, a 2 px stub when open.
      const len = (across ? w : h) - 2, la = (len + 1) >> 1, lb = len - la;
      c.drawImage(doorArt(w, h, Math.max(2, R(la + (2 - la) * s)), Math.max(2, R(lb + (2 - lb) * s))), x - 1, y - 1);
    }
  };
  // A doorway w x h px with its two panels showing va and vb px (GS.drawDoors, from 1/4 up), drawn once for each
  // such state: the doorway is at (1, 1), with room for the outlines and the shade to the right and below.
  const doorCache = new Map();
  function doorArt(w, h, va, vb) {
    const key = w + ',' + h + ',' + va + ',' + vb;
    let cv = doorCache.get(key); if (cv) return cv;
    cv = mk(w + 4, h + 5); const c = ctx2d(cv), x = 1, y = 1, across = w >= h;
    // u: along the doorway, v: across it; the panels run from the doorway's second pixel (the first is an outline's)
    const len = (across ? w : h) - 2, deep = across ? h : w, u0 = 2, v0 = 1;
    const box = (u, v, lu, lv) => { if (lu > 0 && lv > 0) { if (across) c.fillRect(u, v, lu, lv); else c.fillRect(v, u, lv, lu); } };
    const gap = len - va - vb, side = across ? sideOf(h) : 0, top = deep - side;
    c.fillStyle = PAL.sill; box(u0, v0, len, deep);
    c.fillStyle = PAL.beam; if (deep >= 7) { box(u0, v0 + 2, len, 1); box(u0, v0 + deep - 3, len, 1); }
    // shade: on the sill beside the first panel, and on the floor below (across) or to the right (else) of both
    c.fillStyle = PAL.boardD;
    if (across) {
      if (gap > 2) c.fillRect(u0 + va, y + 3, 2, h - 3);
      c.fillRect(u0 + 2, y + h + 1, va, 2); c.fillRect(u0 + len - vb + 2, y + h + 1, vb + 1, 2);
    } else {
      if (gap > 3) c.fillRect(x + 2, u0 + va, w - 2, 3);
      c.fillRect(x + w + 1, u0 + 3, 1, va); c.fillRect(x + w + 1, u0 + len - vb + 3, 1, vb + 1);
    }
    for (const [pu, pl, first] of [[u0, va, true], [u0 + len - vb, vb, false]]) {
      c.fillStyle = PAL.ink; box(pu - 1, v0 - 1, pl + 2, deep + 2);
      c.fillStyle = PAL.paper; box(pu, v0, pl, top);
      c.fillStyle = PAL.lattice;
      box(pu, v0, pl, 1); box(pu, v0 + top - 1, pl, 1);                      // the frame's long sides
      for (let i = 3; i < pl; i += 3) box(pu + (first ? i : pl - 1 - i), v0, 1, top);   // the lattice: every 3 px from the doorway's ends
      if (side) { c.fillStyle = PAL.beamHi; box(pu, v0 + top, pl, side); }
    }
    doorCache.set(key, cv); return cv;
  }

  // Sand blocks (the special stage, the forest and cake lab stages) over a map drawn at (ox, oy) with `scale`. blocks: [{ x, y,
  // w, h, hp?, hitFlash?, glow? }] in world units (GS.stage(id).blocks before the match, the Game's blocks during it:
  // those with hp <= 0 are gone, or stumps with opts.look 'forest'). From 1/4 up: a sand tile with grains, a light
  // top edge, a front face, cracks as hp drops (maxHp) and a blinking gold glint on a glowing block (one that shows
  // its item); smaller: a plain square (a glowing block with a gold dot from 1/12 up). A block that hides an item
  // looks like any other.
  // opts: { look: 'forest', now, regrow } draws them as trees (drawTrees): now (the match's seconds) and regrow (the
  // stage's) show a sprout on a stump before it stands again; look 'cake': as strawberries (cake.js).
  GS.drawBlocks = function (c, blocks, ox, oy, scale, frame, maxHp, opts) {
    if (!blocks || !blocks.length) return;
    frame = frame || 0; opts = opts || {};
    const forest = opts.look === 'forest';
    // the standing blocks that reach into the canvas (shadow included), each with its box once; a forest's stumps
    const CW = c.canvas.width, CH = c.canvas.height, list = [], stumps = [];
    for (const o of blocks) {
      const down = o.hp != null && o.hp <= 0;
      if (down && !forest) continue;
      const x = R(ox + o.x * scale), y = R(oy + o.y * scale), w = Math.max(1, R(o.w * scale)), h = Math.max(1, R(o.h * scale));
      if (x + w + 2 >= 0 && y + h + 3 >= 0 && x - 1 < CW && y - 1 < CH) (down ? stumps : list).push({ o, x, y, w, h });
    }
    if (forest) { drawTrees(c, list, stumps, scale, frame, maxHp, opts); return; }
    if (opts.look === 'cake') { GS.cake.berries(c, list, scale, frame, maxHp); return; }
    if (scale < 1 / 4) {
      c.fillStyle = PAL.sandTop;
      for (const { x, y, w, h } of list) c.fillRect(x, y, w, h);
      c.fillStyle = PAL.sandSide;
      for (const { x, y, w, h } of list) if (h > 2) c.fillRect(x, y + h - 1, w, 1);
      if (scale >= 1 / 12) {
        c.fillStyle = PAL.gold;
        for (const { o, x, y, w, h } of list) if (o.glow) c.fillRect(x + (w >> 1) - 1, y + (h >> 1) - 1, 2, 2);
      }
      return;
    }
    // shadows, then outlines, then faces: touching blocks read as one wall of tiles
    c.fillStyle = PAL.wallShadow;
    for (const { x, y, w, h } of list) c.fillRect(x + 2, y + 3, w, h);
    c.fillStyle = PAL.ink;
    for (const { x, y, w, h } of list) c.fillRect(x - 1, y - 1, w + 2, h + 2);
    for (const { o, x, y, w, h } of list) {
      const side = sideOf(h);
      c.fillStyle = PAL.sandTop; c.fillRect(x, y, w, h - side);
      c.fillStyle = PAL.sandSide; c.fillRect(x, y + h - side, w, side);
      c.fillStyle = PAL.sandHi; c.fillRect(x, y, w, 1); c.fillRect(x, y, 1, h - side);
      c.fillStyle = PAL.sandGrain;
      for (let j = 3; j < h - side - 1; j += 4) for (let i = 2 + ((j >> 2) & 1) * 3; i < w - 1; i += 6) c.fillRect(x + i, y + j, 1, 1);
      c.fillStyle = PAL.sandCrack;
      c.fillRect(x + w - 1, y + 1, 1, h - side - 1);     // a dark seam on the right: one tile from the next
      const worn = maxHp && o.hp != null ? 1 - o.hp / maxHp : 0;
      if (worn > 0.3) { c.fillRect(x + 3, y + 3, 1, 3); c.fillRect(x + 4, y + 5, 2, 1); c.fillRect(x + 6, y + 6, 1, 2); }
      if (worn > 0.6) { c.fillRect(x + w - 5, y + 2, 1, 2); c.fillRect(x + w - 7, y + 4, 2, 1); c.fillRect(x + w - 8, y + 5, 1, 3); c.fillRect(x + 8, y + h - side - 3, 3, 1); }
      if (o.glow) {
        // a gold glint in the middle, a white spark sweeping across it every 48f
        const cx = x + (w >> 1), cy = y + ((h - side) >> 1);
        c.fillStyle = PAL.goldDk; c.fillRect(cx - 2, cy - 1, 4, 3); c.fillRect(cx - 1, cy - 2, 2, 5);
        c.fillStyle = PAL.gold; c.fillRect(cx - 1, cy - 1, 2, 3); c.fillRect(cx - 2, cy, 4, 1);
        if (frame % 48 < 6) { c.fillStyle = PAL.white; c.fillRect(cx - 1 + ((frame % 48) >> 1), cy - 1, 1, 1); }
      }
      if (o.hitFlash > 0) GS.half(c, x, y, w, h, 'white');
    }
  };

  // Trees (a stage with look 'forest'): list / stumps as GS.drawBlocks gathers them. From 1/4 up: a leafy crown with
  // an ink outline and a shadow, its trunk in the front face's rows; worn (maxHp) it loses leaves in two steps (a
  // notch blown out of the crown, then a small crown on bare branches), and a hit shakes it (hitFlash); a fallen one
  // leaves a stump, where a sprout grows over the last SPROUT seconds before it stands again. 1/12 up: a round green
  // square (a smaller one when nearly down), a stump as a dot. Smaller: a green square.
  const SPROUT = 4;
  const wornStep = (o, maxHp) => !maxHp || o.hp == null ? 0 : o.hp <= maxHp / 3 ? 2 : o.hp <= maxHp * 2 / 3 ? 1 : 0;
  function drawTrees(c, list, stumps, scale, frame, maxHp, opts) {
    if (scale < 1 / 12) { c.fillStyle = PAL.leaf; for (const { x, y, w, h } of list) c.fillRect(x, y, w, h); return; }
    if (scale < 1 / 4) {
      c.fillStyle = PAL.stumpTop;
      for (const { x, y, w, h } of stumps) c.fillRect(x + (w >> 1), y + h - 2, 1, 1);
      for (const { o, x, y, w, h } of list) {
        const k = wornStep(o, maxHp) === 2 ? 1 : 0, X = x + k, Y = y + k, W = w - 2 * k, H = h - 2 * k;
        c.fillStyle = PAL.leaf; c.fillRect(X + 1, Y, W - 2, H); c.fillRect(X, Y + 1, W, H - 2);
        c.fillStyle = PAL.leafHi; c.fillRect(X + 1, Y, Math.max(1, W - 3), 1);
        c.fillStyle = PAL.leafDk; c.fillRect(X + 1, Y + H - 1, W - 2, 1);
      }
      return;
    }
    const { now, regrow } = opts;
    for (const { o, x, y, w, h } of stumps) {
      const left = regrow && o.brokenAt != null && now != null ? o.brokenAt + regrow - now : Infinity;
      const n = left < SPROUT ? Math.min(4, 1 + F((SPROUT - Math.max(0, left)) * 4 / SPROUT)) : 0;
      c.drawImage(stumpArt(w, h, n), x - 1, y - 1);
    }
    for (const { o, x, y, w, h } of list) c.drawImage(treeArt(w, h, wornStep(o, maxHp)).shadow, x + 1, y + 2);
    for (const { o, x, y, w, h } of list) {
      const dx = o.hitFlash > 0 && !GS.state.reduced ? ((frame >> 1) & 1 ? 1 : -1) : 0;   // the shake, not with less motion
      c.drawImage(treeArt(w, h, wornStep(o, maxHp)).art, x - 1 + dx, y - 1);
    }
  }
  // ink round a shape on (x, y) in a (w + 2) x (h + 2) art canvas with the cell at (1, 1) (treeArt, stumpArt): every
  // pixel off the shape with a pixel of it among its eight neighbours
  function inkOutline(c, w, h, on) {
    c.fillStyle = PAL.ink;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      if (on(x, y)) continue;
      let edge = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (on(x + i, y + j)) edge = true;
      if (edge) c.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  // A tree w x h px at a worn step (0 whole, 1 a notch blown out, 2 a small crown on bare branches): its art and
  // its shadow, both (w + 2) x (h + 2) with the cell at (1, 1). Drawn once for each.
  const treeCache = new Map();
  function treeArt(w, h, step) {
    const key = w + ',' + h + ',' + step;
    let t = treeCache.get(key); if (t) return t;
    const side = sideOf(h), top = h - side, rad = Math.max(2, R(w * .25)), tw = Math.max(2, R(w / 4)), t0 = (w - tw) >> 1;
    const inRound = (x, y) => {
      const cx = Math.min(Math.max(x + .5, rad), w - rad), cy = Math.min(Math.max(y + .5, rad), top + 1 - rad);
      return x >= 0 && y >= 0 && x < w && y <= top && Math.hypot(x + .5 - cx, y + .5 - cy) <= rad;
    };
    const notch = (x, y) => Math.hypot(x + .5 - w * .84, y + .5 - top * .12) < w * .3;
    const small = (x, y) => Math.hypot(x + .5 - w / 2, y + .5 - top * .5) <= w * .3;
    const crown = (x, y) => step === 2 ? small(x, y) : inRound(x, y) && !(step === 1 && notch(x, y));
    // branches: from the trunk up to the corners the crown no longer covers (step 1: one, step 2: two)
    const branch = new Set();
    const limb = (x1, y1) => { const x0 = w / 2, y0 = top, n = 12; for (let i = 0; i <= n; i++) branch.add(F(x0 + (x1 - x0) * i / n) + ',' + F(y0 + (y1 - y0) * i / n)); };
    if (step >= 1) limb(w * .86, top * .1);
    if (step === 2) limb(w * .12, top * .16);
    const trunk = (x, y) => y >= top && y < h && x >= t0 && x < t0 + tw;
    const solid = (x, y) => crown(x, y) || trunk(x, y) || branch.has(x + ',' + y);
    const art = mk(w + 2, h + 2), shadow = mk(w + 2, h + 2), a = ctx2d(art), s = ctx2d(shadow);
    const put = (cx, cl, x, y) => { cx.fillStyle = PAL[cl]; cx.fillRect(x + 1, y + 1, 1, 1); };
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (solid(x, y)) put(s, 'treeShade', x, y);
    inkOutline(a, w, h, solid);
    const puffs = [[w * .3, top * .34, w * .24], [w * .7, top * .3, w * .24], [w * .5, top * .72, w * .28]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!crown(x, y)) {
        if (trunk(x, y)) put(a, x === t0 + tw - 1 ? 'barkDk' : y === top ? 'treeShade' : 'bark', x, y);
        else if (branch.has(x + ',' + y)) put(a, 'bark', x, y);
        continue;
      }
      let cl = 'leaf';
      if (!crown(x, y + 1) || !crown(x + 1, y)) cl = 'leafDk';
      else if (!crown(x, y - 1) || !crown(x - 1, y)) cl = 'leafHi';
      else for (const [px, py, pr] of puffs) {
        const d = Math.hypot(x + .5 - px, y + .5 - py);
        if (Math.hypot(x + .5 - (px - pr * .35), y + .5 - (py - pr * .35)) < pr * .42) { cl = 'leafHi'; break; }
        if (d > pr * .8 && d < pr * 1.15 && x + .5 - px + y + .5 - py > 0) cl = 'leafDk';
      }
      if (step === 1 && cl === 'leaf' && (x * 5 + y * 3) % 7 === 0) cl = 'treeShade';   // gaps where leaves fell
      put(a, cl, x, y);
    }
    t = { art, shadow }; treeCache.set(key, t); return t;
  }
  // A stump w x h px (a fallen tree's cell), with a sprout n px tall on it (0: none): (w + 2) x (h + 2) with the cell
  // at (1, 1). A cut top (light, its rings) over a short round trunk with a root on each side, outlined in ink.
  const stumpCache = new Map();
  function stumpArt(w, h, n) {
    const key = w + ',' + h + ',' + n;
    let cv = stumpCache.get(key); if (cv) return cv;
    cv = mk(w + 2, h + 2); const c = ctx2d(cv);
    const sw = Math.max(4, R(w * .375)), x0 = (w - sw) >> 1, y0 = h - 5, sx = x0 + (sw >> 1);
    const cell = new Map(), set = (x, y, cl) => cell.set(x + ',' + y, [x, y, cl]);
    for (let i = 1; i < sw - 1; i++) set(x0 + i, y0, 'stumpTop');
    for (let i = 0; i < sw; i++) { set(x0 + i, y0 + 1, 'stumpTop'); set(x0 + i, y0 + 2, i === sw - 1 ? 'barkDk' : 'bark'); set(x0 + i, y0 + 3, i === sw - 1 ? 'barkDk' : 'bark'); }
    set(sx - 1, y0 + 1, 'barkDk'); set(sx, y0, 'bark');                                   // the rings
    set(x0 - 1, y0 + 3, 'bark'); set(x0 + sw, y0 + 3, 'barkDk');                          // the roots
    for (let j = 1; j <= n; j++) set(sx, y0 - j, 'leafHi');                               // the sprout: a stem,
    if (n >= 2) { set(sx - 1, y0 - n, 'leaf'); set(sx + 1, y0 - n, 'leaf'); }             // a leaf each side at its tip,
    if (n >= 4) { set(sx - 2, y0 - n + 1, 'leaf'); set(sx + 2, y0 - n, 'leafHi'); }      // and wider when grown
    inkOutline(c, w, h, (x, y) => cell.has(x + ',' + y));
    for (const [x, y, cl] of cell.values()) { c.fillStyle = PAL[cl]; c.fillRect(x + 1, y + 1, 1, 1); }
    c.fillStyle = PAL.litter; c.fillRect(x0 - 3, y0 + 4, 2, 1); c.fillRect(x0 + sw + 2, y0 + 1, 2, 1);   // leaves it shed
    stumpCache.set(key, cv); return cv;
  }

  // puddle outline: game.mjs puddleShape (64 points about the centre and the farthest one's distance, cached per pool)
  function poolOutline(p, f, scale) { return GS.RULES.puddleShape(p).points.map(v => [(p.x + v.x * f) * scale, (p.y + v.y * f) * scale]); }
  // Rasterise polygon (map-pixel coords, or cells with g = 1: springBasins) onto a grid of cell size g aligned to the
  // map origin.
  function rasterPoly(poly, x0, y0, w, h, g) {
    const M = new Uint8Array(w * h);
    for (let cy = F(y0 / g) * g; cy < y0 + h; cy += g) {
      const sy = cy + g / 2, xs = [];
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i], b = poly[j];
        if ((a[1] > sy) !== (b[1] > sy)) xs.push(a[0] + ((sy - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let cx = Math.ceil((xs[k] - g / 2) / g) * g; cx + g / 2 <= xs[k + 1]; cx += g) {
          for (let dy = 0; dy < g; dy++) for (let dx = 0; dx < g; dx++) {
            const px = cx + dx - x0, py = cy + dy - y0;
            if (px >= 0 && py >= 0 && px < w && py < h) M[py * w + px] = 1;
          }
        }
      }
    }
    return M;
  }
  function erode(M, w, h) {
    const O = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; O[i] = M[i] && M[i - 1] && M[i + 1] && M[i - w] && M[i + w] ? 1 : 0; }
    return O;
  }
  const puddleCache = new Map();
  // px > 0: a live shore drawn at that ROM-pixel radius instead of the step size sqrt(level / 5) (see drawPuddles)
  function puddleImage(st, i, level, scale, px) {
    const key = st.id + '|' + i + '|' + level + '|' + scale + (px ? '|r' + px : '');
    let im = puddleCache.get(key); if (im) return im;
    const p = st.pools[i], big = scale >= 1 / 4, g = big ? 2 : 1;
    const f = px ? px / (GS.RULES.puddleShape(p).radius * scale) : level <= 0 ? 0.6 : Math.sqrt(level / 5);
    const poly = poolOutline(p, f, scale);
    let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
    poly.forEach(([x, y]) => { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); });
    const x0 = F(mnx / g) * g - 4, y0 = F(mny / g) * g - 4, w = Math.ceil(mxx) - x0 + 6, h = Math.ceil(mxy) - y0 + 6;
    const M = rasterPoly(poly, x0, y0, w, h, g);
    const cv = mk(w, h), c = cv.getContext('2d'), img = c.createImageData(w, h), d = img.data;
    const put = (idx, hexc) => { const [r, gg, b] = rgb(hexc); d[idx * 4] = r; d[idx * 4 + 1] = gg; d[idx * 4 + 2] = b; d[idx * 4 + 3] = 255; };
    const stripes = [];
    if (level <= 0) {
      const E = erode(M, w, h);
      for (let k = 0; k < w * h; k++) if (M[k]) put(k, E[k] && ((k % w) + F(k / w)) % 7 ? PAL.dry : PAL.dry2);
    } else {
      const E1 = erode(M, w, h), E2 = big ? erode(E1, w, h) : E1;
      const D = rasterPoly(poolOutline(p, f * 0.5, scale), x0, y0, w, h, g);
      const pcx = p.x * scale - x0, pcy = p.y * scale - y0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const k = y * w + x;
        if (!M[k]) {
          if ((x > 0 && M[k - 1]) || (x < w - 1 && M[k + 1]) || (y > 0 && M[k - w]) || (y < h - 1 && M[k + w])) put(k, PAL.sand);
          continue;
        }
        let cc = E2[k] ? (D[k] ? PAL.waterDk : PAL.water) : PAL.waterShallow;
        const edge = !E1[k];
        if (edge && ((x > 0 && !M[k - 1]) || (y > 0 && !M[k - w])) && (x - pcx) + (y - pcy) < 0) cc = PAL.foam;
        put(k, cc);
      }
      if (big) { // palette-cycle stripes on the open water (2-4px wide), deterministic positions
        let seed = (i + 1) * 9301 + level * 49297 + (px || 0) * 7919;
        const rnd = () => ((seed = (seed * 233280 + 49297) % 2147483647) / 2147483647);
        for (let y = 2; y < h - 2; y += 4) {
          for (let x = 2 + F(rnd() * 6); x < w - 6; x += 9 + F(rnd() * 8)) {
            const len = 2 + F(rnd() * 3); let okk = true;
            for (let q = 0; q < len; q++) { const k = y * w + x + q; if (!E2[k] || D[k]) { okk = false; break; } }
            if (okk) stripes.push({ x: x + x0, y: y + y0, len, ph: F(rnd() * 4) });
          }
        }
      }
    }
    c.putImageData(img, 0, 0);
    im = { cv, x0, y0, stripes };
    puddleCache.set(key, im);
    // live shore images come and go with the water: keep the newest FINE_MAX (a dropped one is ~1 ms to redraw)
    if (px) { fineKeys.push(key); if (fineKeys.length > FINE_MAX) puddleCache.delete(fineKeys.shift()); }
    return im;
  }
  const fineKeys = [], FINE_MAX = 96;
  // New stage data (data.js GS.setGameData called again): drop the map and puddle images built from the old data.
  // (The puddle outlines are cached by game.mjs per pool object, and setGameData creates those afresh.)
  GS.clearMapCaches = function () { mapCache.clear(); wetCache.clear(); puddleCache.clear(); fineKeys.length = 0; GS.dirty = true; };
  const CYCLE = ['waterShallow', 'water', 'waterDk', 'waterHi'];
  // Live match (the play screen entered with params.live, on the stage GS.app.game is playing): game.mjs refills and
  // slows an actor whose centre is within the body reach (CONFIG.radius) of the real shoreline, which shrinks with
  // sqrt(water / capacity). The 6-step image (sqrt(level / 5), never smaller than the real shore) is kept while its
  // shore stays inside that reach; past it (a big pool low in its step) the image follows the real water down in
  // whole ROM pixels, so no one stands in drawn water without refilling. Mock screens and stills keep the 6 steps.
  function liveWater(stageId) {
    const app = GS.app, g = app && app.live ? app.game : null;
    if (!g || !g.stage || g.stage.id !== stageId || !Array.isArray(g.puddles)) return null;
    const c = GS.current;
    return c.id === 'play' && c.params && c.params.live ? g.puddles : null;
  }
  function shorePx(p, q, level, scale) {
    const reach = GS.RULES && Number.isFinite(GS.RULES.radius) ? GS.RULES.radius : 0;
    const rmax = GS.RULES.puddleShape(p).radius;
    const cap = (Math.sqrt(Math.max(0, q.water / q.capacity)) * rmax + reach) * scale; // ROM px
    return Math.sqrt(level / 5) * rmax * scale <= cap ? 0 : Math.max(1, F(cap));
  }
  GS.drawPuddles =function (c, stageId, levels, ox, oy, scale, frame) {
    const st = GS.stage(stageId); if (!st) return;
    ox = R(ox); oy = R(oy); frame = frame || 0;
    const live = liveWater(stageId);
    st.pools.forEach((p, i) => {
      if (levels && levels[i] < 0) return;   // gone with its piece of cake
      const lv = levels && levels[i] != null ? GS.clamp(levels[i] | 0, 0, 5) : 5;
      const q = live && live[i];
      const px = q && q.id === p.id && lv > 0 && lv === GS.poolLevel(q.water, q.capacity) ? shorePx(p, q, lv, scale) : 0;
      const im = puddleImage(st, i, lv, scale, px);
      c.drawImage(im.cv, ox + im.x0, oy + im.y0);
      for (const s of im.stripes) { c.fillStyle = PAL[CYCLE[(s.ph + F(frame / 8)) % 4]]; c.fillRect(ox + s.x, oy + s.y, s.len, 1); }
    });
  };
  // Pump art around the tap point (sprites 'pump' / 'lever_*' / 'foot' in sprites-field.js): the spout is on the
  // left (dropFrom), the gauge left of the body, the lever and the footprints on the right. stand = where the
  // operator stands, facing left toward the lever; any screen drawing an operator uses tap + stand.
  GS.PUMP_LAYOUT = { body: [-8, -12], lever: [2, -11], foot: [12, 2], gauge: [-12, -10], dropFrom: [-5, -5], stand: [16, -4] };
  GS.drawPumps = function (c, stageId, pumps, ox, oy, scale, frame) {
    const st = GS.stage(stageId); if (!st) return;
    ox = R(ox); oy = R(oy); frame = frame || 0;
    const Lo = GS.PUMP_LAYOUT;
    st.taps.forEach((tp, i) => {
      if (pumps && pumps[i] && pumps[i].gone) return;
      const x = R(ox + tp.x * scale), y = R(oy + tp.y * scale);
      if (scale >= 1 / 4) {
        const pm = (pumps && pumps[i]) || { level: 4 };
        GS.spr(c, 'foot', x + Lo.foot[0], y + Lo.foot[1], { pal: pm.footOn ? 'footOn' : 'footOff' });
        GS.spr(c, 'pump', x + Lo.body[0], y + Lo.body[1], { pal: 'pump' });
        GS.spr(c, 'lever_' + (pm.operating ? F(frame / 8) & 1 : 0), x + Lo.lever[0], y + Lo.lever[1], { pal: 'pump' });
        const gx = x + Lo.gauge[0], gy = y + Lo.gauge[1], lv = GS.clamp(pm.level | 0, 0, 4);
        c.fillStyle = PAL.ink; c.fillRect(gx - 1, gy - 1, 4, 10);
        c.fillStyle = PAL.dim; c.fillRect(gx, gy, 2, 8);
        if (lv) { c.fillStyle = PAL.water; c.fillRect(gx, gy + 8 - lv * 2, 2, lv * 2); }
        if (pm.operating && lv > 0) {
          const pool = st.pools[tp.pool];
          const px = ox + pool.x * scale, py = oy + pool.y * scale, sx0 = x + Lo.dropFrom[0], sy0 = y + Lo.dropFrom[1];
          for (let k = 0; k < 4; k++) {
            const s = (((frame + k * 8) % 32) + 1) / 33;
            GS.spr(c, 'drop', R(sx0 + (px - sx0) * s) - 4, R(sy0 + (py - sy0) * s) - 4, { pal: 'water' });
          }
        }
      } else if (!pumps) {
        c.fillStyle = PAL.pumpMetal; c.fillRect(x - 1, y - 1, 2, 2);
      } else {
        const lv = GS.clamp((pumps[i] && pumps[i].level) | 0, 0, 4);
        c.fillStyle = PAL.ink; c.fillRect(x - 1, y - 3, 3, 6);
        c.fillStyle = PAL.pumpMetal; c.fillRect(x - 1, y - 3, 3, 1);
        if (lv) { c.fillStyle = PAL.lever; c.fillRect(x, y + 2 - lv, 1, lv); }
      }
    });
  };
  const ZONE_COLOR = { neutral: 'neutral', blue: 'blue', orange: 'orange' };
  GS.drawZone = function (c, ox, oy, scale, state, frame) {
    // GS.ZONE comes from game.mjs (data.js GS.setGameData, before the first frame); no hand-copied fallback
    const Z = GS.ZONE;
    if (!Z) { warnOnce('zone', 'GS.ZONE is not set (GS.setGameData has not run): the zone is not drawn'); return; }
    const cx = R(ox + Z.x * scale), cy = R(oy + Z.y * scale), r = R(Z.r * scale);
    const cl = state === 'contest' ? (GS.alt(frame || 0, 20) ? 'gold' : 'white') : ZONE_COLOR[state] || 'neutral';
    if (state === 'blue' || state === 'orange') GS.circle(c, cx, cy, r >= 12 ? r - 3 : r - 1, state, { fill: true, half: true });
    if (r >= 12) { GS.circle(c, cx, cy, r, cl, { dash: [4, 4] }); GS.circle(c, cx, cy, r - 1, cl, { dash: [4, 4] }); }
    else GS.circle(c, cx, cy, r, cl);
  };
  // 40x24 radar. snap = {stage, blocks, doors, pools:[{ratio, dryBlink, gone}], pumps:[{level, operating, gone}], zone,
  //   cake (the eaten and the marked pieces: {holes, marks}), face (its parts),
  //   actors:[{x,y,col,self,alive,charging}] (a self blinks slowly, a charging one fast),
  //   views:[{x,y,h,col}] (each a 1/3-scale camera and the rows it shows)}
  GS.radar = function (c, x, y, snap, frame) {
    snap = snap || {}; frame = frame || 0; x = R(x); y = R(y);
    const st = GS.stage(snap.stage || 'tutorial'); if (!st) return;
    c.save(); c.beginPath(); c.rect(x, y, 40, 24); c.clip();
    c.drawImage(GS.mapCanvas(st.id, 1 / 30), x, y);
    if (snap.cake) {
      const fill = (list, cl) => { c.fillStyle = PAL[cl]; for (const h of list) c.fillRect(x + h.x / 30, y + h.y / 30, h.w / 30, h.h / 30); };
      fill(snap.cake.holes, 'night');
      if (snap.cake.marks) fill(snap.cake.marks, GS.blink(frame, 10, 10) ? 'danger' : 'dangerDk');
    }
    GS.drawBlocks(c, snap.blocks || st.blocks, x, y, 1 / 30, frame, null, { look: st.look });   // sand or trees: as they stand now (live) or at the start
    GS.drawDoors(c, snap.doors || st.doors, x, y, 1 / 30);             // doors: likewise
    st.pools.forEach((p, i) => {
      const s = snap.pools ? snap.pools[i] : null, ratio = s && s.ratio != null ? s.ratio : 1;
      if (s && s.gone) return;
      const ca = Math.cos(p.angle), sa = Math.sin(p.angle);
      const ex = Math.sqrt((p.rx * ca) ** 2 + (p.ry * sa) ** 2) / 30, ey = Math.sqrt((p.rx * sa) ** 2 + (p.ry * ca) ** 2) / 30;
      const px = x + R(p.x / 30), py = y + R(p.y / 30);
      if (ratio <= 0) GS.ellipse(c, px, py, Math.max(1, R(ex)), Math.max(1, R(ey)), 'dry2');
      else { const k = Math.sqrt(ratio); GS.ellipse(c, px, py, Math.max(1, R(ex * k)), Math.max(0, R(ey * k)), ratio >= 0.5 ? 'water' : 'waterDk', { fill: true }); }
      if (s && s.dryBlink != null && s.dryBlink < 120 && GS.blink(s.dryBlink, 10, 10)) GS.ellipse(c, px, py, Math.max(1, R(ex)), Math.max(1, R(ey)), 'white');
    });
    for (const p of snap.face || st.face || []) if (!p.flat) GS.rect(c, x + p.x / 30, y + p.y / 30, p.w / 30, p.h / 30, 'skinDk');   // a face's parts, over the pools as on the field
    const zc = snap.zone === 'contest' ? (GS.alt(frame, 20) ? 'blue' : 'orange') : ZONE_COLOR[snap.zone] || 'neutral';
    const zx = x + 18, zy = y + 10; c.fillStyle = col(zc);
    c.fillRect(zx + 1, zy, 3, 1); c.fillRect(zx + 1, zy + 4, 3, 1); c.fillRect(zx, zy + 1, 1, 3); c.fillRect(zx + 4, zy + 1, 1, 3);
    st.taps.forEach((tp, i) => {
      const pm = snap.pumps ? snap.pumps[i] || {} : { level: 4 };
      if (pm.gone) return;
      if (pm.operating && !GS.blink(frame, 10, 10)) return;
      c.fillStyle = (pm.level == null ? 4 : pm.level) > 0 ? PAL.lever : PAL.footOff;
      c.fillRect(x + R(tp.x / 30) - 1, y + R(tp.y / 30) - 1, 2, 2);
    });
    (snap.actors || []).forEach(a => {
      if (a.alive === false) return;
      c.fillStyle = (a.self ? GS.blink(frame, 16, 16) : a.charging && GS.alt(frame, 10)) ? PAL.white : col(a.col);
      c.fillRect(x + R(a.x / 30) - 1, y + R(a.y / 30) - 1, 2, 2);
    });
    (snap.views || []).forEach(v => {
      const vx = x + R(v.x / 10), vy = y + R(v.y / 10), vw = 26, vh = R(v.h / 10); c.fillStyle = col(v.col);
      [[vx, vy, 1, 1], [vx + vw - 1, vy, -1, 1], [vx, vy + vh - 1, 1, -1], [vx + vw - 1, vy + vh - 1, -1, -1]].forEach(([qx, qy, sx, sy]) => {
        c.fillRect(qx, qy, 1, 1); c.fillRect(qx + sx, qy, 1, 1); c.fillRect(qx, qy + sy, 1, 1);
      });
    });
    c.restore();
  };
  // ROM water tile (32x32) used by the shell wallpaper "すいめん".
  GS.waterTile = function () {
    const cv = mk(32, 32), c = ctx2d(cv);
    c.fillStyle = PAL.waterDk; c.fillRect(0, 0, 32, 32);
    const rows = [[2, 3, 6, 'water'], [7, 18, 8, 'waterShallow'], [12, 6, 5, 'water'], [17, 22, 6, 'water'], [21, 2, 7, 'waterShallow'], [26, 14, 5, 'water'], [29, 26, 4, 'waterHi'], [9, 28, 3, 'waterHi'], [23, 11, 2, 'waterHi']];
    rows.forEach(([yy, xx, len, cl]) => { c.fillStyle = PAL[cl]; c.fillRect(xx, yy, len, 1); c.fillRect((xx + len + 30) % 32, yy + 1, 2, 1); });
    return cv;
  };

  // =====================================================================
  // input
  // =====================================================================
  const KEYMAP = {
    ArrowUp: ['up'], KeyW: ['up'], ArrowDown: ['down'], KeyS: ['down'], ArrowLeft: ['left'], KeyA: ['left'], ArrowRight: ['right'], KeyD: ['right'],
    Enter: ['ok'], NumpadEnter: ['ok'], Space: ['ok'], Escape: ['back', 'pause'], Backspace: ['back'],
    KeyE: ['weapon'], KeyR: ['restart'], KeyP: ['pause'], KeyN: ['name'],   // (N: on the New Year's card, result.js)
    Slash: ['weapon2'], NumpadDivide: ['weapon2'],   // the second player's weapon key (two players)
  };
  // The keys each of two players holds in a match (GS.input.control). One player moves with either set and fires with
  // the first's (or the mouse).
  const PLAYER_KEYS = [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], fire: ['KeyF', 'Space'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], fire: ['Enter', 'NumpadEnter'] },
  ];
  const inp = {
    keys: new Set(), virt: new Set(), pend: new Set(), now: new Set(),
    pend2: { justDown: false, justUp: false, moved: false },
    stickT: { x: 0, y: 0 }, lastDir: { x: 1, y: 0 }, mouseFire: false, keysUsed: false,
  };
  const pointer = { x: -1, y: -1, inside: false, down: false, justDown: false, justUp: false, moved: false, type: 'mouse' };
  let display = null, dctx = null, headless = false;
  function heldBtn(btn) {
    if (inp.virt.has(btn)) return true;
    if (btn === 'fire') return inp.mouseFire;
    for (const code of inp.keys) { const m = KEYMAP[code]; if (m && m.indexOf(btn) >= 0) return true; }
    return false;
  }
  const heldBy = (p, name) => PLAYER_KEYS[p][name].some(code => inp.keys.has(code));
  // the way the held directions point, at most 1 long (held(name): is that one held?)
  function dirOf(held) {
    let x = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), y = (held('down') ? 1 : 0) - (held('up') ? 1 : 0);
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }
  const keyStick = () => dirOf(heldBtn);   // any key or touch button
  // Pads, read once a frame (readPads): only those with the Gamepad API's standard mapping (the axes of a wheel or a
  // throttle may rest anywhere). In a match the left stick or the d-pad moves, the right stick aims (else the way it
  // moves), A / RB / RT fire, X / Y / LB / LT change the weapon and START pauses; in the menus the stick or the d-pad
  // picks, A or START decides and B goes back.
  // A pad counts from its first button or stick (seen): a device that only reports itself is in nobody's hands.
  // dead: the left stick's dead zone; aim: how far the right stick must lean to aim; on / off: the left stick's lean
  // that presses and lets go of a menu direction.
  const PAD = { dead: 0.25, aim: 0.4, on: 0.6, off: 0.4, fire: [0, 5, 7], weapon: [2, 3, 4, 6], ok: [0, 9], back: [1], pause: [9],
    up: 12, down: 13, left: 14, right: 15 };
  const pads = [];              // the pads in hand this frame, by index: { index, x, y, aim, fire, weapon }
  const padPrev = new Map();    // index -> what it held last frame (the buttons and the menu directions), and seen
  function readPads() {
    pads.length = 0;
    let list = null;
    try { list = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { /* not allowed here: no pads */ }
    if (!list) return;
    // under a modal layer or without the focus a pad plays nothing, as the keys (but B closes the manual, as Esc does)
    const focus = document.hasFocus(), live = focus && !inputBlocked();
    for (const gp of list) {
      if (!gp || !gp.connected || gp.mapping !== 'standard') continue;
      const btn = i => { const b = gp.buttons[i]; return !!b && (b.pressed || b.value > 0.5); }, any = ids => ids.some(btn);
      const ax = i => (Number.isFinite(gp.axes[i]) ? gp.axes[i] : 0), prev = padPrev.get(gp.index) || {};
      const lx = ax(0), ly = ax(1), lean = Math.hypot(lx, ly), rx = ax(2), ry = ax(3), rl = Math.hypot(rx, ry);
      const cross = dirOf(name => btn(PAD[name]));   // the d-pad
      // a menu direction: the d-pad, or the stick leaning past `on` (held until it comes back inside `off`)
      const dir = (name, d, v) => d || v > (prev[name] ? PAD.off : PAD.on);
      const now = {
        fire: any(PAD.fire), weapon: any(PAD.weapon), ok: any(PAD.ok), back: any(PAD.back), pause: any(PAD.pause),
        up: dir('up', cross.y < 0, -ly), down: dir('down', cross.y > 0, ly), left: dir('left', cross.x < 0, -lx), right: dir('right', cross.x > 0, lx),
        seen: prev.seen || lean >= PAD.on || rl >= PAD.on || gp.buttons.some((b, i) => btn(i)),
      };
      padPrev.set(gp.index, now);
      if (!now.seen) continue;
      const pad = { index: gp.index, x: 0, y: 0, aim: null, fire: false, weapon: false };
      pads.push(pad);
      const hit = k => now[k] && !prev[k];
      if (focus && GS.state.manualOpen && hit('back')) GS.shell.closeManual();
      if (!live) continue;
      for (const k of ['ok', 'back', 'pause', 'up', 'down', 'left', 'right']) if (hit(k)) { inp.now.add(k); inp.now.add('any'); }
      if (hit('fire') || hit('weapon')) inp.now.add('any');
      if (cross.x || cross.y) { pad.x = cross.x; pad.y = cross.y; }
      else if (lean >= PAD.dead) { const k = Math.min(1, (lean - PAD.dead) / (1 - PAD.dead)) / lean; pad.x = lx * k; pad.y = ly * k; }
      if (rl >= PAD.aim) pad.aim = { x: rx / rl, y: ry / rl };
      pad.fire = now.fire; pad.weapon = hit('weapon');
    }
    pads.sort((a, b) => a.index - b.index);
  }
  // What player p's (0, 1) pads hold (nothing without one). One player: every pad is theirs (the one in use). Two
  // players: one pad is the second player's (the first has the keys and the mouse); of two, each has one.
  function padFor(p, two) {
    const m = { x: 0, y: 0, aim: null, fire: false, weapon: false };
    for (const q of !two ? pads : pads.length > 1 ? [pads[p]] : p === 1 ? pads : []) {
      if (Math.hypot(q.x, q.y) > Math.hypot(m.x, m.y)) { m.x = q.x; m.y = q.y; }
      m.aim = m.aim || q.aim; m.fire = m.fire || q.fire; m.weapon = m.weapon || q.weapon;
    }
    return m;
  }
  GS.input = {
    pressed: btn => inp.now.has(btn),
    pointer,
    hit(x, y, w, h) {
      const p = pointer; if (!p.inside || p.x < x || p.y < y || p.x >= x + w || p.y >= y + h) return null;
      if (p.justDown) return 'tap';
      return p.type === 'mouse' ? 'hover' : null;
    },
    get stick() { const t = inp.stickT; if (t.x || t.y) return { x: t.x, y: t.y }; return keyStick(); },
    get fire() { return heldBtn('fire'); },
    // What player p (0, 1) holds in a match this frame (two: of two). x, y: the way to walk (the touch stick, the keys,
    // else the pad); fire; aim: the way the pad's right stick points ({ x, y }) or null; mouse: the mouse button is
    // down (the mouse aims). The touch controls and the mouse are the first player's (noMouse: it plays no part).
    control(p, two, noMouse) {
      const first = p === 0, pad = padFor(p, two), touch = inp.stickT, mouse = first && !noMouse && inp.mouseFire;
      let way = first && (touch.x || touch.y) ? touch : two ? dirOf(name => heldBy(p, name)) : keyStick();
      if (!way.x && !way.y) way = pad;
      const fire = mouse || (first && inp.virt.has('fire')) || heldBy(p, 'fire') || pad.fire;
      return { x: way.x, y: way.y, fire, aim: pad.aim, mouse };
    },
    // true in the frame player p pressed their weapon button (noMouse: a right click is none)
    weaponPressed(p, two, noMouse) {
      return (p === 0 ? inp.now.has('weapon') && !(noMouse && inp.now.has('rightClick')) : inp.now.has('weapon2')) || padFor(p, two).weapon;
    },
    get padCount() { return pads.length; },   // the pads in hand
    get keysUsed() { return inp.keysUsed; },  // a key was pressed on this page (there is a keyboard)
    aimOrigin: { x: 128, y: 111 },
    get aim() {
      if (pointer.type === 'mouse' && pointer.x >= 0) return { x: pointer.x, y: pointer.y, mode: 'mouse' };
      const o = GS.input.aimOrigin; return { x: R(o.x + inp.lastDir.x * 48), y: R(o.y + inp.lastDir.y * 48), mode: 'stick' };
    },
    virtual(btn, down) {
      if (down) { if (!inp.virt.has(btn)) { inp.pend.add(btn); inp.pend.add('any'); } inp.virt.add(btn); }
      else inp.virt.delete(btn);
    },
    press(btn) { inp.pend.add(btn); inp.pend.add('any'); },
    setStick(x, y) { inp.stickT.x = x || 0; inp.stickT.y = y || 0; const m = Math.hypot(x, y); if (m > 0.2) { inp.lastDir.x = x / m; inp.lastDir.y = y / m; } },
    clear() { inp.keys.clear(); inp.virt.clear(); inp.pend.clear(); inp.mouseFire = false; pointer.down = false; inp.stickT.x = inp.stickT.y = 0; },
  };
  function inputBegin() {
    inp.now = inp.pend; inp.pend = new Set();
    pointer.justDown = inp.pend2.justDown; pointer.justUp = inp.pend2.justUp; pointer.moved = inp.pend2.moved;
    inp.pend2.justDown = inp.pend2.justUp = inp.pend2.moved = false;
    const k = keyStick(); if (k.x || k.y) { const m = Math.hypot(k.x, k.y); inp.lastDir.x = k.x / m; inp.lastDir.y = k.y / m; }
    readPads();
  }
  function inputEnd() { inp.now = new Set(); pointer.justDown = pointer.justUp = pointer.moved = false; }
  // the modal layers (manual, 設定, the start screen, the card's name) keep the keys: the game under them gets none
  function inputBlocked() { const s = GS.state; return s.manualOpen || s.settingsOpen || s.bootOpen || s.nameOpen; }
  function attachInput(cv) {
    window.addEventListener('keydown', e => {
      if (inputBlocked()) return;
      const t = e.target;
      if (t && t !== document.body && t !== cv && t.closest && t.closest('input,select,textarea,button,a,[contenteditable],dialog,.panel')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;   // browser shortcuts (Ctrl+R, Alt+←, ...) stay the browser's
      // Tab gives the keys to a button of the page: not while a match is played (once paused, it does)
      if (e.code === 'Tab' && cur.id === 'play' && !/^(pause|demo|end)/.test(cur.state)) { e.preventDefault(); return; }
      const map = KEYMAP[e.code];
      if (map) e.preventDefault();
      if (e.repeat) return;
      inp.keys.add(e.code); inp.keysUsed = true;
      if (map) map.forEach(b => inp.pend.add(b));
      if (!/^(Shift|Control|Alt|Meta|Tab|CapsLock|F\d+|Unidentified)/.test(e.key)) inp.pend.add('any');
    });
    window.addEventListener('keyup', e => { inp.keys.delete(e.code); });
    window.addEventListener('blur', () => { inp.keys.clear(); inp.mouseFire = false; pointer.down = false; });
    const mapP = e => {
      const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
      const fx = ((e.clientX - r.left) * W) / r.width, fy = ((e.clientY - r.top) * H) / r.height;
      const nx = F(fx), ny = F(fy);
      if (nx !== pointer.x || ny !== pointer.y) inp.pend2.moved = true;
      pointer.x = nx; pointer.y = ny; pointer.inside = fx >= 0 && fy >= 0 && fx < W && fy < H;
      pointer.type = e.pointerType || 'mouse';
    };
    window.addEventListener('pointermove', mapP, { passive: true });
    window.addEventListener('pointerdown', e => {
      mapP(e);
      if (inputBlocked() || e.target !== cv || !pointer.inside) return;
      if (e.button === 2) { inp.pend.add('weapon'); inp.pend.add('rightClick'); inp.pend.add('any'); return; }
      if (e.button !== 0) return;
      pointer.down = true; inp.pend2.justDown = true; inp.pend.add('any');
      if (pointer.type === 'mouse') inp.mouseFire = true;
    });
    const up = e => { mapP(e); if (e.type === 'pointercancel' || e.button === 0 || e.pointerType !== 'mouse') { if (pointer.down) inp.pend2.justUp = true; pointer.down = false; inp.mouseFire = false; } };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', e => e.preventDefault());
  }

  // =====================================================================
  // sound
  // =====================================================================
  const AU = { ctx: null, master: null, noise: null, voices: [] };
  const NT = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, E6: 1318.51, G6: 1567.98, G4: 392, D4: 293.66, G3: 196 };
  const SFX = {
    cursor: [{ w: 'sq', f: 1600, d: 2 }],
    ok: [{ w: 'sq', f: 880, d: 6 }, { w: 'sq', f: 1320, d: 6, at: 6 }],
    back: [{ w: 'sq', f: 660, d: 5 }, { w: 'sq', f: 440, d: 5, at: 5 }],
    buzz: [{ w: 'sq', f: 110, d: 8 }],
    start: [{ w: 'sq', f: NT.C6, d: 4 }, { w: 'sq', f: NT.E6, d: 4, at: 4 }, { w: 'sq', f: NT.G6, d: 4, at: 8 }, { w: 'noise', d: 12, at: 12, lp: 3000 }],
    drop: [{ w: 'tri', f: 1200, f1: 400, d: 10 }],
    splash: [{ w: 'noise', d: 16, lp: 1800 }, { w: 'tri', f: 300, f1: 900, d: 16 }],
    count: [{ w: 'sq', f: 440, d: 8 }],
    go: [{ w: 'sq', f: 850, d: 16 }],
    capture: [{ w: 'sq', f: 660, d: 6 }, { w: 'sq', f: 990, d: 6, at: 6 }],
    captureEnemy: [{ w: 'sq', f: 990, d: 6 }, { w: 'sq', f: 660, d: 6, at: 6 }],
    msg: [{ w: 'sq', f: 1000, d: 2, g: 0.6 }],
    shotN: [{ w: 'sq', f: 1200, f1: 600, d: 3 }],
    shotS: [{ w: 'noise', d: 8, lp: 5000 }],
    shotL: [{ w: 'tri', f: 220, f1: 110, d: 18 }, { w: 'noise', d: 18, lp: 1200 }],
    shotW: [{ w: 'sq', f: 1800, d: 2, g: 0.35 }],
    hit: [{ w: 'noise', d: 3 }],
    ko: [{ w: 'noise', d: 6 }, { w: 'sq', f: 400, f1: 1200, d: 8, at: 6 }],
    dry: [{ w: 'tri', f: 523, d: 6 }, { w: 'tri', f: 392, d: 6, at: 6 }, { w: 'tri', f: 262, d: 6, at: 12 }],
    pause: [{ w: 'sq', f: 988, d: 6 }, { w: 'sq', f: 659, d: 6, at: 6 }],
    heart: [{ w: 'tri', f: 55, d: 4, g: 1.5 }, { w: 'tri', f: 55, d: 4, at: 8, g: 1.5 }],
    tick10: [{ w: 'sq', f: 1000, d: 3 }],
    tally: [{ w: 'sq', f: 1800, d: 2, g: 0.5 }],
    line: [{ w: 'tri', f: 1568, d: 12 }],
    total: [{ w: 'sq', f: NT.C5, d: 30, g: 0.5 }, { w: 'sq', f: NT.E5, d: 30, g: 0.5 }, { w: 'sq', f: NT.G5, d: 30, g: 0.5 }],
    stamp: [{ w: 'noise', d: 10, lp: 800 }, { w: 'tri', f: 80, d: 10, g: 1.5 }],
    win: [{ w: 'sq', f: NT.C5, d: 10 }, { w: 'sq', f: NT.E5, d: 10, at: 10 }, { w: 'sq', f: NT.G5, d: 10, at: 20 }, { w: 'sq', f: NT.C6, d: 30, at: 30 }],
    lose: [{ w: 'sq', f: NT.G4, d: 14 }, { w: 'sq', f: NT.D4, d: 14, at: 14 }, { w: 'sq', f: NT.G3, d: 14, at: 36 }],
    draw: [{ w: 'sq', f: NT.G4, d: 12 }, { w: 'sq', f: NT.G4, d: 12, at: 16 }],
    // the special stage: a sand block breaking, an item taken
    crumble: [{ w: 'noise', d: 10, lp: 900 }, { w: 'tri', f: 160, f1: 70, d: 8, g: 0.8 }],
    item: [{ w: 'sq', f: NT.E6, d: 3 }, { w: 'sq', f: NT.G6, d: 3, at: 3 }, { w: 'sq', f: NT.C6 * 2, d: 8, at: 6 }],
    // the tide lab stage: a wave coming (a bell rising a fourth over a growing swell), a wave breaking on its pool
    tide: [{ w: 'tri', f: NT.G5, d: 8, g: 0.7 }, { w: 'tri', f: NT.C6, d: 14, at: 8, g: 0.7 }, { w: 'noise', d: 20, lp: 500, g: 0.5 },
      { w: 'noise', d: 20, lp: 900, at: 18, g: 0.7 }, { w: 'noise', d: 24, lp: 1500, at: 36, g: 0.9 }],
    surf: [{ w: 'noise', d: 40, lp: 2400, g: 1.1 }, { w: 'tri', f: 150, f1: 55, d: 30, g: 1.3 }, { w: 'noise', d: 34, lp: 700, at: 16, g: 0.8 }],
    // the rooms lab stage: a sliding door running open, and knocking shut
    door: [{ w: 'noise', d: 7, lp: 2600, g: 0.3 }, { w: 'tri', f: 240, f1: 300, d: 6, g: 0.3 }],
    doorShut: [{ w: 'noise', d: 4, lp: 1400, g: 0.25 }, { w: 'tri', f: 150, f1: 90, d: 5, at: 3, g: 0.6 }],
    // the forest lab stage: leaves shaken by a hit, a tree cracking and falling, a sprout standing up again as a tree
    rustle: [{ w: 'noise', d: 4, lp: 4200, g: 0.25 }, { w: 'noise', d: 3, lp: 2600, at: 3, g: 0.15 }],
    timber: [{ w: 'sq', f: 260, f1: 150, d: 5, g: 0.3 }, { w: 'noise', d: 6, lp: 2000, at: 3, g: 0.5 }, { w: 'noise', d: 14, lp: 600, at: 8, g: 0.9 },
      { w: 'tri', f: 110, f1: 45, d: 12, at: 9, g: 1.2 }],
    sprout: [{ w: 'tri', f: 660, f1: 990, d: 5, g: 0.4 }, { w: 'tri', f: 990, f1: 1320, d: 6, at: 5, g: 0.35 }, { w: 'noise', d: 6, lp: 3000, at: 4, g: 0.15 }],
    // the gate lab stage: the wooden clappers (拍子木) in place of the capture chime as the gate changes hands, rising
    // when BLUE takes it and falling when ORANGE does, like the chime (in versus rising for either)
    clack: [{ w: 'noise', d: 2, lp: 5200, g: 0.7 }, { w: 'tri', f: 1320, f1: 1180, d: 3, g: 0.9 },
      { w: 'noise', d: 2, lp: 5200, at: 10, g: 0.7 }, { w: 'tri', f: 1760, f1: 1580, d: 4, at: 10, g: 0.9 }],
    clackEnemy: [{ w: 'noise', d: 2, lp: 5200, g: 0.7 }, { w: 'tri', f: 1760, f1: 1580, d: 3, g: 0.9 },
      { w: 'noise', d: 2, lp: 5200, at: 10, g: 0.7 }, { w: 'tri', f: 1320, f1: 1180, d: 4, at: 10, g: 0.9 }],
    // a lightning strike: a crack, then a rumble rolling away
    thunder: [{ w: 'noise', d: 3, lp: 7000, g: 1.3 }, { w: 'noise', d: 6, lp: 2600, at: 2, g: 1.2 }, { w: 'tri', f: 70, f1: 38, d: 36, at: 4, g: 1.3 },
      { w: 'noise', d: 14, lp: 900, at: 8, g: 1.1 }, { w: 'noise', d: 16, lp: 500, at: 22, g: 0.85 }, { w: 'noise', d: 22, lp: 280, at: 38, g: 0.5 }],
    // the downpour beginning: thunder far off, no crack
    rumble: [{ w: 'tri', f: 52, f1: 34, d: 48, g: 0.9 }, { w: 'noise', d: 18, lp: 520, g: 0.7 }, { w: 'noise', d: 22, lp: 360, at: 16, g: 0.55 },
      { w: 'noise', d: 26, lp: 220, at: 34, g: 0.4 }],
    // the cake lab stage: a sleigh bell for each second a piece is marked; the fork coming; its bite; a body tossed up; a
    // strawberry burst
    sleigh: [{ w: 'tri', f: 2637, d: 3, g: 0.5 }, { w: 'tri', f: 3520, d: 5, g: 0.3 }, { w: 'tri', f: 2637, d: 3, at: 7, g: 0.4 }, { w: 'tri', f: 3520, d: 10, at: 7, g: 0.25 }],
    fork: [{ w: 'noise', d: 13, lp: 3200, g: 0.45 }, { w: 'tri', f: 1400, f1: 300, d: 13, g: 0.5 }],
    chomp: [{ w: 'noise', d: 4, lp: 5000, g: 1 }, { w: 'tri', f: 190, f1: 55, d: 14, g: 1.4 }, { w: 'noise', d: 7, lp: 1300, at: 7, g: 0.9 },
      { w: 'noise', d: 7, lp: 1000, at: 17, g: 0.6 }],
    toss: [{ w: 'sq', f: 300, f1: 1300, d: 12, g: 0.7 }, { w: 'sq', f: 1300, f1: 500, d: 14, at: 12, g: 0.5 }],
    berry: [{ w: 'noise', d: 5, lp: 2200, g: 0.7 }, { w: 'tri', f: 420, f1: 140, d: 8, g: 0.8 }],
    // the fukuwarai lab stage: the sheep, a breath drawn in, the sneeze, a part slid on by a shot
    baa: [540, 500, 545, 495, 530].map((f, i) => ({ w: 'sq', f, f1: f - 60, d: i === 4 ? 6 : 4, at: i * 5, g: 0.55 - i * 0.05 })),
    sniff: [{ w: 'noise', d: 18, lp: 2600, g: 0.5 }, { w: 'tri', f: 260, f1: 620, d: 18, g: 0.5 }],
    sneeze: [{ w: 'noise', d: 5, lp: 6500, g: 1.3 }, { w: 'sq', f: 720, f1: 130, d: 16, g: 0.8 }, { w: 'noise', d: 26, lp: 1500, at: 4, g: 1.2 }, { w: 'tri', f: 150, f1: 50, d: 24, at: 4, g: 1.3 }],
    slide: [{ w: 'noise', d: 4, lp: 1800, g: 0.3 }, { w: 'tri', f: 330, f1: 240, d: 4, g: 0.35 }],
  };
  GS.SFX_LIST = Object.keys(SFX);
  // Start / restart the context. 'suspended' (autoplay policy, a browser pause) and iOS 'interrupted' (another app,
  // a call) both need resume(); it only works from a user gesture on some browsers, so the listeners below retry on
  // every tap / key and when the page is shown again. A rejected resume is not an error (the next gesture retries).
  function audioResume() {
    const a = AU.ctx;
    if (!a || a.state === 'running' || a.state === 'closed') return;
    try { const p = a.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* retried on the next gesture */ }
  }
  GS.audioInit = function () {
    try {
      if (AU.ctx && AU.ctx.state === 'closed') AU.ctx = null; // closed by the browser: build a new one
      if (!AU.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
        AU.ctx = new AC(); AU.master = AU.ctx.createGain(); AU.master.gain.value = GS.state.sound; AU.master.connect(AU.ctx.destination);
        const n = AU.ctx.sampleRate, b = AU.ctx.createBuffer(1, n, n), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        AU.noise = b;
      }
      audioResume();
    } catch (e) { console.warn('[GS] audio unavailable', e); }
    return AU.ctx;
  };
  // With sound on, any user gesture brings a stopped context back.
  const resumeOnGesture = () => { if (GS.state.sound > 0) audioResume(); };
  ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'].forEach(t => window.addEventListener(t, resumeOnGesture, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resumeOnGesture(); });
  let lastSfxResume = 0;
  // js/bgm.js plays through the same context and master volume
  GS.audioNodes = () => (AU.ctx && AU.master ? { ctx: AU.ctx, master: AU.master } : null);
  GS.setSound = function (level) {
    GS.state.sound = Math.max(0, +level || 0);
    if (GS.state.sound > 0) GS.audioInit();
    // a short glide, not a step: the music is sounding when 音 changes, and a step clicks
    if (AU.master) {
      const g = AU.master.gain, now = AU.ctx.currentTime;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setTargetAtTime(GS.state.sound, now, 0.015);
    }
    if (GS.bgm && GS.bgm.sync) GS.bgm.sync();
    if (GS.shell.refresh) GS.shell.refresh();
  };
  // Generic option setter (ROM OPTION <-> shell settings stay in sync).
  GS.setOption = function (key, value) {
    if (key === 'sound') return GS.setSound(value);
    GS.state[key] = value;
    if (key === 'bgm' && GS.bgm && GS.bgm.sync) GS.bgm.sync();
    if (GS.shell.refresh) GS.shell.refresh(key);
  };
  GS.sfx = function (name, opts) {
    if (!AU.ctx || GS.state.sound <= 0) return;
    if (AU.ctx.state !== 'running') { // stopped outside a gesture: try again (allowed once the page had a gesture), 1/s at most
      const now = Date.now(); if (now - lastSfxResume > 1000) { lastSfxResume = now; audioResume(); }
    }
    if (name === 'heart' && !GS.state.warnSound) return;
    const def = SFX[name]; if (!def) { warnOnce('sfx:' + name, 'unknown sfx', name); return; }
    const a = AU.ctx, t0 = a.currentTime + 0.005, fr = 1 / 60, nodes = [];
    let out = AU.master;
    if (opts && opts.pan != null && GS.state.stereo && a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = GS.clamp(opts.pan, -1, 1); p.connect(AU.master); out = p; nodes.push(p); }
    let end = t0;
    for (const n of def) {
      const s = t0 + (n.at || 0) * fr, d = n.d * fr, e = s + d; end = Math.max(end, e);
      const g = a.createGain(), base = n.w === 'sq' ? 0.16 : n.w === 'tri' ? 0.34 : 0.28, gv = base * (n.g || 1);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(gv, s + 0.002);
      g.gain.setValueAtTime(gv, Math.max(s + 0.002, e - 0.006)); g.gain.linearRampToValueAtTime(0, e);
      g.connect(out); nodes.push(g);
      let src;
      if (n.w === 'noise') {
        src = a.createBufferSource(); src.buffer = AU.noise; src.loop = true;
        if (n.lp) { const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = n.lp; src.connect(fl); fl.connect(g); nodes.push(fl); } else src.connect(g);
      } else {
        src = a.createOscillator(); src.type = n.w === 'sq' ? 'square' : 'triangle';
        src.frequency.setValueAtTime(n.f, s); if (n.f1) src.frequency.linearRampToValueAtTime(n.f1, e);
        src.connect(g);
      }
      src.start(s); src.stop(e + 0.01); nodes.push(src);
    }
    const v = { nodes, end };
    AU.voices = AU.voices.filter(x => x.end > a.currentTime);
    AU.voices.push(v);
    while (AU.voices.length > 8) { const old = AU.voices.shift(); old.nodes.forEach(nd => { try { if (nd.stop) nd.stop(); nd.disconnect(); } catch (e) { /* already stopped */ } }); }
  };

  // =====================================================================
  // shell bridge (shell.js overrides these; manual.html loads no shell and keeps the no-ops)
  // =====================================================================
  GS.shell = Object.assign({
    setDeck() {}, say() {}, openManual() {}, closeManual() {}, toast() {}, refresh() {}, setCursor() {}, beforeEnter() {}, onGo() {}, onRegister() {}, syncLegend() {}, askName() {},
  }, GS.shell || {});

  // =====================================================================
  // screens, loop, compositing
  // =====================================================================
  const screens = Object.create(null);   // no prototype: an id such as 'constructor' (e.g. from a #hash) is no screen
  GS.screens = screens;
  const cur = { id: null, state: null, t: 0, fresh: true, params: {} };
  Object.defineProperty(GS, 'current', { get: () => ({ id: cur.id, state: cur.state, t: cur.t, params: cur.params }), configurable: true });
  GS.registerScreen = function (id, def) {
    def.id = id; def.states = def.states || []; def.labels = def.labels || {};
    screens[id] = def;
    if (GS.shell.onRegister) GS.shell.onRegister(id);
    return def;
  };
  GS.listStates = function () {
    return Object.keys(screens).map(id => ({ id, states: screens[id].states.slice(), labels: Object.assign({}, screens[id].labels) }));
  };
  // A screen's step that throws is logged once and skipped, so one bad frame does not stop the loop. When the same
  // step has thrown for a second on end (60 calls), the screen is stuck: the player is told once what to try.
  const errSeen = new Set(), errRun = Object.create(null);
  function safe(fn, label) {
    try { const r = fn(); errRun[label] = 0; return r; } catch (e) {
      const k = label + ':' + e.message;
      if (!errSeen.has(k)) { errSeen.add(k); console.error('[GS] ' + label, e); }
      if ((errRun[label] = (errRun[label] || 0) + 1) === 60) {
        GS.shell.toast('エラーが おきました。設定の「タイトル画面からリスタート」か、ページの再読みこみを ためしてください', { ms: 15000 });
      }
      return undefined;
    }
  }
  GS.go = function (id, stateId, params) {
    params = params || {};
    const def = screens[id];
    if (!def) { console.warn('[GS] screen not registered:', id); return false; }
    const st = stateId || def.states[0] || null;
    if (!params.keepFx) { trs = []; resetFx(); }
    cur.id = id; cur.state = st; cur.t = 0; cur.fresh = true; cur.params = params;
    // GS.hashRouting === false (set by shell.js when the page has no ?mock=1): no #screen/state in the URL
    if (!headless && GS.hashRouting !== false) {
      const h = '#' + id + (st ? '/' + st : '');
      if (location.hash !== h) { try { history.replaceState(null, '', h); } catch (e) { location.hash = h; } }
    }
    // shell resets per-screen chrome (e.g. the ROM cursor) BEFORE enter(), so enter() may set its own
    if (GS.shell.beforeEnter) GS.shell.beforeEnter(id, st, def);
    if (def.enter) safe(() => def.enter(st, params), id + '.enter');
    // BGM: the screen's def.bgm(state, params) picks the track (js/bgm.js)
    if (GS.bgm && GS.bgm.onScene) safe(() => GS.bgm.onScene(id, st, def, params), id + '.bgm');
    GS.dirty = true;
    if (GS.shell.onGo) GS.shell.onGo(id, st, def);
    return true;
  };
  GS.restart = function () { if (cur.id) GS.go(cur.id, cur.state, cur.params); };
  GS.autoPause = function (reason) { const d = screens[cur.id]; if (d && d.onPause) safe(() => d.onPause(reason), cur.id + '.onPause'); };

  // ... and stops while one is open (the start screen too: 設定「スタート画面にもどる」 shows it over a running screen)
  function updatesBlocked() { return GS.state.freeze || inputBlocked(); }
  function step() {
    inputBegin();
    if (cur.fresh) cur.fresh = false; else cur.t++;
    GS.state.frame++;
    const def = screens[cur.id];
    if (def && def.update) { const id = cur.id; safe(() => def.update(cur.t, GS.input), id + '.update'); }
    tickFx();
    inputEnd();
  }
  function drawIdle(Lr) {
    Lr.bg1.fillStyle = PAL.band; Lr.bg1.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) { Lr.bg1.fillStyle = PAL.win; Lr.bg1.fillRect(0, y, W, 1); }
    GS.banner(Lr.hud, 'GUN SPLASH', 128, 80, { align: 'center', set: 'H5' });
    GS.text8(Lr.hud, 'NO SCREEN LOADED', 128, 112, { align: 'center', set: 'H0' });
    GS.text8(Lr.hud, '©199X GUN SPLASH PROJECT', 128, 192, { align: 'center', set: 'HL' });
  }
  function composite(out, fx) {
    const sx = fx.shake ? fx.shake[0] | 0 : 0, sy = fx.shake ? fx.shake[1] | 0 : 0;
    bgx.globalAlpha = 1; bgx.clearRect(0, 0, W, H); bgx.imageSmoothingEnabled = false;
    bgx.fillStyle = PAL.ink; bgx.fillRect(0, 0, W, H);
    bgx.drawImage(layerCanvas.bg1, sx, sy);
    const L2 = layerCanvas.bg2, wv = fx.wave;
    if (wv) {
      const y0 = GS.clamp(wv.y0 | 0, 0, H - 1), y1 = GS.clamp(wv.y1 == null ? H - 1 : wv.y1 | 0, y0, H - 1);
      const amp = wv.amp == null ? 1 : wv.amp, per = wv.period || 32, ph = wv.phase || 0;
      if (y0 > 0) bgx.drawImage(L2, 0, 0, W, y0, sx, sy, W, y0);
      // raster scroll wraps horizontally (src x = (x - dx) mod 256), so the shifted-out column re-enters on the other side.
      // Consecutive rows with the same offset are copied as one band (same pixels, ~10 blits instead of ~160).
      const offAt = y => R(amp * Math.sin((2 * Math.PI * (y + ph)) / per));
      for (let y = y0; y <= y1;) {
        const dx = offAt(y); let y2 = y + 1;
        while (y2 <= y1 && offAt(y2) === dx) y2++;
        const h = y2 - y;
        bgx.drawImage(L2, 0, y, W, h, sx + dx, sy + y, W, h);
        if (dx) bgx.drawImage(L2, 0, y, W, h, sx + dx - Math.sign(dx) * W, sy + y, W, h);
        y = y2;
      }
      if (y1 < H - 1) bgx.drawImage(L2, 0, y1 + 1, W, H - y1 - 1, sx, sy + y1 + 1, W, H - y1 - 1);
    } else bgx.drawImage(L2, sx, sy);
    if (fx.mosaic > 1) mosaicInto(bgBuf, bgx, 0, 0, W, H, Math.min(16, fx.mosaic | 0));
    out.globalAlpha = 1; out.globalCompositeOperation = 'source-over'; out.imageSmoothingEnabled = false;
    out.drawImage(bgBuf, 0, 0);
    const dimA = fx.dim === true ? 0.5 : typeof fx.dim === 'number' ? 0.5 * GS.clamp(fx.dim, 0, 1) : 0;
    const dimmed = () => { const [y0, y1] = fx.dimRows || [0, H - 1]; out.fillStyle = 'rgba(0,0,0,' + dimA + ')'; out.fillRect(0, y0, W, y1 - y0 + 1); };
    if (dimA && fx.dimTarget === 'bg') dimmed();
    out.drawImage(layerCanvas.obj, sx, sy);
    if (dimA && fx.dimTarget !== 'bg') dimmed();
    out.drawImage(layerCanvas.hud, 0, 0);
    if (fx.iris) {
      const ix = R(fx.iris.x), iy = R(fx.iris.y), r = Math.max(0, R(fx.iris.r));
      out.fillStyle = '#000';
      for (let y = 0; y < H; y++) {
        const dy = y - iy;
        if (Math.abs(dy) > r || r === 0) { out.fillRect(0, y, W, 1); continue; }
        const hw = F(Math.sqrt(r * r - dy * dy));
        if (ix - hw > 0) out.fillRect(0, y, ix - hw, 1);
        if (ix + hw + 1 < W) out.fillRect(ix + hw + 1, y, W - (ix + hw + 1), 1);
      }
    }
    // (none under the settings or manual, where it would stay)
    if (fx.flash > 0 && !GS.state.settingsOpen && !GS.state.manualOpen) {
      out.globalCompositeOperation = 'lighter'; const v = R(176 * GS.clamp(fx.flash, 0, 1));
      out.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; out.fillRect(0, 0, W, H); out.globalCompositeOperation = 'source-over';
    }
    const br = GS.clamp(fx.bright == null ? 15 : fx.bright | 0, 0, 15);
    if (br < 15) { out.fillStyle = br <= 0 ? '#000' : 'rgba(0,0,0,' + (15 - br) / 15 + ')'; out.fillRect(0, 0, W, H); }
    if (GS.state.grid) {
      out.globalAlpha = 0.28; out.fillStyle = '#F8F8F0';
      for (let x = 8; x < W; x += 8) out.fillRect(x, 0, 1, H);
      for (let y = 8; y < H; y += 8) out.fillRect(0, y, W, 1);
      out.globalAlpha = 0.9;
      const box = (r, c) => { out.fillStyle = c; out.fillRect(r.x, r.y, r.w, 1); out.fillRect(r.x, r.y + r.h - 1, r.w, 1); out.fillRect(r.x, r.y, 1, r.h); out.fillRect(r.x + r.w - 1, r.y, 1, r.h); };
      box(SAFE.action, '#F85078'); box(SAFE.title, '#F8D860');
      out.globalAlpha = 1;
    }
  }
  function drawScreen(def, stateId, t, stillMode) {
    clearLayers();
    if (!def) { drawIdle(L); return; }
    if (stillMode) { if (def.still) safe(() => def.still(stateId, L), def.id + '.still'); else if (def.draw) safe(() => def.draw(L, 0), def.id + '.draw'); }
    else if (def.draw) safe(() => def.draw(L, t), def.id + '.draw');
  }
  function present() {
    if (!display) return;
    if (!dctx) dctx = display.getContext('2d');
    dctx.imageSmoothingEnabled = false;
    dctx.drawImage(frameBuf, 0, 0, display.width, display.height);
  }
  function render() {
    drawScreen(screens[cur.id], cur.state, cur.t, false);
    composite(framex, GS.fx);
    present();
    GS.dirty = false;
  }
  GS.render = render;
  GS.dirty = true;
  // Draw through the normal compositor with a default fx of its own (the live GS.fx is put back): a new W x H canvas.
  function shot(draw) {
    const save = GS.fx; GS.fx = defaultFx();
    draw();
    const fx = GS.fx; GS.fx = save; GS.dirty = true;
    const out = mk(W, H); composite(ctx2d(out), fx);
    return out;
  }
  GS.renderTo = drawFn => shot(() => { clearLayers(); safe(() => drawFn(L), 'renderTo'); });
  GS.still = function (id, stateId, canvas) {
    const def = screens[id]; if (!def) { warnOnce('still:' + id, 'GS.still: screen not registered', id); return null; }
    drawingStill = true;
    const out = shot(() => drawScreen(def, stateId || def.states[0], 0, true));
    drawingStill = false;
    if (!canvas) return out;
    if (!canvas.width || !canvas.height) { canvas.width = W; canvas.height = H; }
    const cx = canvas.getContext('2d'); cx.imageSmoothingEnabled = false; cx.drawImage(out, 0, 0, canvas.width, canvas.height);
    return canvas;
  };
  // Test hook: run n fixed steps (update + draw) synchronously, even while rAF is paused or frozen.
  GS.tick = function (n) { n = n == null ? 1 : n; for (let i = 0; i < n; i++) { step(); render(); } return GS.current; };

  let running = false, last = 0, acc = 0;
  const DT = 1000 / 60;
  function frameCb(ts) {
    if (!running) return;
    requestAnimationFrame(frameCb);
    if (!last) last = ts;
    let dt = ts - last; last = ts; if (dt > 250) dt = 250;
    acc += dt; let n = 0, stepped = false;
    while (acc >= DT - 0.5 && n < 4) { acc -= DT; n++; if (!updatesBlocked()) { step(); stepped = true; } }
    if (n >= 4) acc = 0;
    if (acc < 0) acc = 0;
    if (GS.state.manualOpen) readPads();   // no step reads them now
    if (stepped || GS.dirty) render();
  }
  let bootP = null;
  // opts.rom: the display canvas (default #rom); opts.headless: no display, input or loop (the manual's stills)
  GS.boot = function (opts) {
    if (bootP) return bootP;
    opts = opts || {};
    headless = !!opts.headless;
    bootP = (async () => {
      if (!headless) {
        const rom = opts.rom || document.getElementById('rom');
        if (rom) { display = rom; dctx = rom.getContext('2d'); GS.dirty = true; attachInput(rom); }
      }
      await fontReady;
      await appReadyP; // boot gate: until GS.installApp
      if (!headless) { running = true; requestAnimationFrame(frameCb); render(); }
      return GS;
    })();
    return bootP;
  };

  // numeric formatting helpers for HUD code
  GS.pad = (n, w, ch) => { const s = String(n); return s.length >= w ? s : (ch == null ? ' ' : ch).repeat(w - s.length) + s; };
  GS.fixed1 = v => (F(v * 10 + 1e-6) / 10).toFixed(1);
})();
