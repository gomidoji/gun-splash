/*
 * Gun Splash (retro edition): the pictures of the cake lab stage (look 'cake'): the cake itself (for GS.mapCanvas), its
 * strawberries (GS.drawBlocks), its candles' flames, the marked and the eaten pieces, Santa's fork and everyone's hats.
 * Pieces are rects in world units (game.mjs cakeSteps).
 */
(function () {
  'use strict';
  const GS = window.GS, PAL = GS.PAL, R = Math.round, F = Math.floor, hash2 = GS.hash2;
  const px = (c, x, y, w, h, cl) => { c.fillStyle = PAL[cl] || cl; c.fillRect(x, y, w, h); };
  // art given as rows of letters (K: letter -> colour name), at (x, y)
  const stamp = (c, rows, K, x, y) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (K[ch]) px(c, x + i, y + j, 1, 1, K[ch]); }));
  // art built once: draw(context) on a w x h canvas
  const ART = {};
  const art = (key, w, h, draw) => ART[key] || (draw((ART[key] = GS.makeCanvas(w, h)).getContext('2d')), ART[key]);
  // art from rows of letters, mirrored when left
  const sprite = (key, rows, K, left) => art(key + !!left, rows[0].length, rows.length, c => stamp(c, left ? rows.map(r => [...r].reverse().join('')) : rows, K, 0, 0));
  const SPRINKLES = ['berry', 'leaf', 'gold', 'blue', 'self2'];
  const PLATE = { w: 70, h: 62 };          // the chocolate plate under the zone (map px)

  // ---- the cake -----------------------------------------------------------------
  const ROSE = ['..#####..', '.#hhhhh#.', '#hhsshhh#', '#hshhshs#', '#hshsshs#', '#hhsshss#', '#hhhhsss#', '.#ssss##.', '..#####..'];
  function rosette(c, x, y, berry) {       // piped cream, some with a small strawberry
    stamp(c, ROSE, { '#': 'cakeDk', h: 'icing', s: 'cakeLo' }, x, y);
    if (!berry) return;
    px(c, x + 2, y + 1, 5, 4, 'berry'); px(c, x + 3, y + 5, 3, 1, 'berry'); px(c, x + 4, y + 6, 1, 1, 'berryDk');
    px(c, x + 3, y + 2, 1, 1, 'berryHi'); px(c, x + 6, y + 2, 1, 3, 'berryDk'); px(c, x + 3, y, 3, 1, 'leaf');
  }
  function candle(c, x, y, w, h) {         // a thick striped candle (a wall); its flame is drawn live (flames)
    c.fillStyle = 'rgba(120,84,48,.45)'; c.fillRect(x + 2, y + 4, w, h);
    const ry = 3.5, rx = w / 2, low = h - 1 - ry;
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
      const dx = (i + .5 - rx) / rx, cy = j < ry ? ry : j > low ? low : j, dy = (j - cy) / ry, d = dx * dx + dy * dy;
      if (d > 1.32) continue;
      const lid = (j - ry) / ry, top = dx * dx + lid * lid;
      px(c, x + i, y + j, 1, 1, d > 1 ? 'ink' : top < .62 ? 'icing' : top <= 1.02 ? 'cakeLo'
        : (i + j * 2) % 8 < 4 ? (i > w - 5 ? 'leafDk' : 'leaf') : (i > w - 5 ? 'cakeDk' : 'icing'));
    }
    px(c, x + (w >> 1) - 1, y + 1, 2, 3, 'ink');
  }
  function plate(c, zx, zy) {              // chocolate, "MERRY XMAS" inside a holly wreath
    const { w, h } = PLATE, x0 = zx - w / 2, y0 = zy - h / 2;
    c.fillStyle = 'rgba(120,84,48,.5)'; c.fillRect(x0 + 2, y0 + 3, w, h);
    px(c, x0 + 1, y0 - 1, w - 2, h + 2, 'ink'); px(c, x0 - 1, y0 + 1, w + 2, h - 2, 'ink'); px(c, x0, y0, w, h, 'ink');
    px(c, x0 + 1, y0 + 1, w - 2, h - 2, 'choco'); px(c, x0 + 2, y0 + 1, w - 4, 1, 'chocoHi'); px(c, x0 + 1, y0 + 2, 1, h - 4, 'chocoHi');
    px(c, x0 + 1, y0 + h - 3, w - 2, 2, 'chocoDk');
    for (let k = 0; k < 240; k++) px(c, x0 + 3 + F(hash2(k, 5) * (w - 6)), y0 + 3 + F(hash2(5, k) * (h - 8)), 2, 1, k % 4 ? 'chocoLo' : 'chocoHi');
    for (const [x, y] of [[4, 4], [w - 7, 4], [4, h - 9], [w - 7, h - 9]]) { px(c, x0 + x, y0 + y, 3, 1, 'gold'); px(c, x0 + x + 1, y0 + y - 1, 1, 3, 'gold'); }
    for (let k = 0; k < 40; k++) {
      const a = k * Math.PI / 20, x = zx + Math.cos(a) * 29, y = zy + Math.sin(a) * 28.4, berry = k % 5 === 0;
      px(c, R(x) - 1, R(y) - 1, 3, 3, berry ? 'berry' : k & 1 ? 'leafDk' : 'leaf');
      px(c, R(x + Math.cos(a) * 2), R(y + Math.sin(a) * 2), 1, 1, 'leafHi');
      if (berry) { px(c, R(x) - 1, R(y) - 1, 1, 1, 'berryHi'); px(c, R(x) + 1, R(y) + 1, 1, 1, 'berryDk'); }
    }
    GS.text8(c, 'MERRY', zx, zy - 12, { set: 'H3', align: 'center', style: 'plain' });
    GS.text8(c, 'XMAS', zx, zy + 3, { set: 'H3', align: 'center', style: 'plain' });
  }
  // the whole cake, w x h (the floor of mini-maps is a flat dark one: core.js)
  function map(c, st, scale, w, h) {
    const P = 240 * scale, big = scale >= 1 / 4, zx = R(GS.ZONE.x * scale), zy = R(GS.ZONE.y * scale);
    px(c, 0, 0, w, h, 'cake');
    if (!big) {
      for (let y = 0; y < h; y += 4) for (let x = (y & 4) ? 2 : 0; x < w; x += 4) px(c, x, y, 1, 1, 'cakeLo');
      for (let i = 1; i < 5; i++) px(c, R(i * P), 0, 1, h, 'cakeLo');
      for (let j = 1; j < 3; j++) px(c, 0, R(j * P), w, 1, 'cakeLo');
      const dot = (x, y, n) => { px(c, x, y, 3, 3, 'icing'); px(c, x + 2, y + 2, 1, 1, 'cakeDk'); if (n % 3 === 1) px(c, x + 1, y, 2, 2, 'berry'); };
      for (let k = 0; k * 4 + 1 < w; k++) { dot(k * 4 + 1, 0, k); dot(k * 4 + 1, h - 3, k); }
      for (let k = 1; k * 4 < h - 4; k++) { dot(0, k * 4, k); dot(w - 3, k * 4, k); }
      px(c, zx - 11, zy - 10, 22, 20, 'chocoDk'); px(c, zx - 10, zy - 9, 20, 18, 'choco');
      for (const o of st.obstacles) {
        const x = R(o.x * scale), y = R(o.y * scale);
        px(c, x, y - 1, 5, 6, 'leafDk'); px(c, x + 1, y, 3, 4, 'icing'); px(c, x + 1, y - 1, 3, 2, 'gold');
      }
      return;
    }
    for (let j = 0; j < h; j += 5) for (let i = 0; i < w; i += 14) {   // the palette knife's strokes
      const a = hash2(i + 3, j), x = i + F(hash2(j, i) * 10), y = j + F(a * 5), len = 4 + F(hash2(i, j + 9) * 9);
      if (a < .62) px(c, x, y, len, 1, a < .34 ? 'cakeHi' : 'cakeLo');
      else if (a > .9) px(c, x, y, 1, 1, 'cakeDk');
    }
    for (let i = 1; i < 5; i++) { px(c, i * P - 1, 0, 1, h, 'cakeDk'); px(c, i * P, 0, 1, h, 'cakeHi'); }   // the cuts between the pieces
    for (let j = 1; j < 3; j++) { px(c, 0, j * P - 1, w, 1, 'cakeDk'); px(c, 0, j * P, w, 1, 'cakeHi'); }
    plate(c, zx, zy);
    for (let k = 0; k < 150; k++) {
      const x = 12 + F(hash2(k, 71) * (w - 24)), y = 12 + F(hash2(71, k) * (h - 24));
      if (Math.abs(x - zx) >= 40 || Math.abs(y - zy) >= 36) px(c, x, y, k & 1 ? 2 : 1, k & 1 ? 1 : 2, SPRINKLES[k % 5]);
    }
    for (let k = 0; k * 10 < w; k++) for (const y of [0, h - 9]) rosette(c, k * 10, y, k % 4 === 2);       // the piping round the rim
    for (let k = 1; k * 10 < h - 9; k++) for (const x of [0, w - 9]) rosette(c, x, k * 10, k % 4 === 0);
    for (const o of st.obstacles) candle(c, R(o.x * scale), R(o.y * scale), R(o.w * scale), R(o.h * scale));
  }
  // the candles' flames (they flicker, unless motion is reduced)
  const flame = k => art('flame' + k, 10, 14, c => {
    GS.ellipse(c, 5, 7, 3, 5, 'orangeDk', { fill: true });
    GS.ellipse(c, 5, 7, 2, 4, 'orange', { fill: true });
    px(c, 4 + [0, 1, 0, -1][k], 1 + (k & 1), 2, 3, 'orange');
    px(c, 4, 5, 2, 5, 'gold'); px(c, 4, 8, 2, 2, 'goldHi');
  });
  function flames(c, st, ox, oy, scale, f) {
    st.obstacles.forEach((o, i) => c.drawImage(flame(GS.state.reduced ? 0 : (F(f / 8) + i * 2) % 4), R(ox + (o.x + o.w / 2) * scale) - 5, R(oy + o.y * scale) - 9));
  }

  // ---- strawberries (GS.drawBlocks) ----------------------------------------------
  const BERRY = ['....lL.ll.L.....', '...lLLllLLlL....', '..#lllLlllll#...', '.#rrlrrlrrlrr#..', '#rhhrrrrrrrrrd#.', '#rhhrsrrrsrrrd#.',
    '#rhrrrrrrrrrrd#.', '#rrrrrsrrrsrdd#.', '#rrsrrrrrrrrdd#.', '.#rrrrrrsrrdd#..', '.#rrrsrrrrrdd#..', '..#rrrrrrrdd#...', '..#rrrrsrddd#...',
    '...#rrrrddd#....', '....##ddd##.....', '......###.......'];
  const BERRY_K = { '#': 'berryInk', r: 'berry', h: 'berryHi', d: 'berryDk', s: 'seed', l: 'leaf', L: 'leafHi' };
  const BITES = [[13, 4, 4.6], [2, 9, 5]];   // where a worn one is bitten: x, y, r (the first at 2/3 hp, both at 1/3)
  const berry = step => art('berry' + step, 18, 18, c => {
    const cut = BITES.slice(0, step);
    BERRY.forEach((row, j) => [...row].forEach((ch, i) => {
      if (!BERRY_K[ch] || cut.some(([x, y, r]) => Math.hypot(i - x, j - y) < r)) return;
      px(c, i + 1, j + 1, 1, 1, ch !== '#' && cut.some(([x, y, r]) => Math.hypot(i - x, j - y) < r + 1.1) ? 'dangerHi' : BERRY_K[ch]);
    }));
  });
  const shade = () => art('shade', 18, 8, c => GS.ellipse(c, 9, 4, 8, 3, 'cakeDk', { fill: true }));
  function berries(c, list, scale, frame, maxHp) {   // list: the standing ones ({ o, x, y } as GS.drawBlocks gathers them)
    for (const { o, x, y } of list) {
      if (scale < 1 / 12) { px(c, x, y, 1, 1, 'berry'); continue; }
      if (scale < 1 / 4) { px(c, x + 1, y, 3, 1, 'leaf'); px(c, x, y + 1, 5, 2, 'berry'); px(c, x + 1, y + 3, 3, 1, 'berry'); px(c, x + 2, y + 4, 1, 1, 'berryDk'); px(c, x + 1, y + 1, 1, 1, 'berryHi'); continue; }
      const step = !maxHp || o.hp == null ? 0 : o.hp <= maxHp / 3 ? 2 : o.hp <= maxHp * 2 / 3 ? 1 : 0;
      c.drawImage(shade(), x - 1, y + 10);
      c.drawImage(berry(step), x - 1 + (o.hitFlash > 0 && !GS.state.reduced ? ((frame >> 1) & 1 ? 1 : -1) : 0), y - 1);
      if (o.glow && !step && frame % 48 < 24) {        // a glint: an item inside
        const k = [1, 2, 3, 2][F(frame % 48 / 6)];
        px(c, x + 11 - k, y + 5, 2 * k + 1, 1, 'gold'); px(c, x + 11, y + 5 - k, 1, 2 * k + 1, 'gold'); px(c, x + 11, y + 5, 1, 1, 'icing');
      }
    }
  }

  // ---- the eaten pieces ----------------------------------------------------------
  const FACE = 14;                         // the height of a cut face (map px)
  const cloth = () => art('cloth', 400, 240, c => {   // the tablecloth under the cake, with crumbs
    px(c, 0, 0, 400, 240, 'cloth');
    for (let y = 0; y < 240; y += 16) for (let x = 0; x < 400; x += 16) {
      const a = (x >> 4) & 1, b = (y >> 4) & 1;
      if (a && b) px(c, x, y, 16, 16, 'clothDk');
      else if (!a && !b) for (let j = 0; j < 16; j++) for (let i = j & 1; i < 16; i += 2) px(c, x + i, y + j, 1, 1, 'clothHi');
      for (let i = 0; i < 16; i += 4) { px(c, x + i, y, 1, 1, 'santaHi'); px(c, x, y + i, 1, 1, 'santaHi'); }
    }
    for (let k = 0; k < 420; k++) px(c, F(hash2(k, 19) * 398), F(hash2(19, k) * 238), k % 5 ? 1 : 2, 1, ['sponge', 'spongeHi', 'cakeHi', 'spongeDk'][k & 3]);
  });
  const cutFace = w => art('face' + w, w, FACE, c => {   // cream, sponge, cream with strawberries, sponge
    px(c, 0, 0, w, 2, 'cakeHi'); px(c, 0, 2, w, 1, 'cakeLo'); px(c, 0, 3, w, 4, 'sponge'); px(c, 0, 7, w, 2, 'cakeHi');
    px(c, 0, 9, w, 3, 'sponge'); px(c, 0, 12, w, 1, 'spongeDk'); px(c, 0, 13, w, 1, 'ink');
    for (let i = 0; i < w; i += 3) {
      const a = hash2(i, 7), dk = a < .5;
      px(c, i, 3 + F(a * 3), 1, 1, dk ? 'spongeDk' : 'spongeHi'); px(c, i + 1, 9 + F(a * 3), 1, 1, dk ? 'spongeHi' : 'spongeDk');
    }
    for (let i = 3; i < w - 6; i += 11) { px(c, i, 6, 6, 3, 'berry'); px(c, i + 1, 7, 4, 1, 'berryHi'); px(c, i, 9, 6, 1, 'berryDk'); }
  });
  // the holes, over a map drawn at (ox, oy) with `scale`; from 1/4 up with the cut faces of the pieces round them
  function holes(c, list, ox, oy, scale) {
    const has = (x, y) => list.some(h => h.x === x && h.y === y);
    for (const h of list) {
      const mx = R(h.x * scale), my = R(h.y * scale), w = R(h.w * scale), hh = R(h.h * scale), x = R(ox) + mx, y = R(oy) + my;
      const north = h.y > 0 && !has(h.x, h.y - h.h);
      if (scale < 1 / 4) {
        px(c, x, y, w, hh, 'cloth');
        for (let j = 0; j < hh; j += 4) for (let i = (j & 4); i < w; i += 8) px(c, x + i, y + j, 4, 4, 'clothDk');
        if (north) { px(c, x, y, w, 2, 'sponge'); px(c, x, y + 2, w, 1, 'spongeDk'); }
        continue;
      }
      c.drawImage(cloth(), mx, my, w, hh, x, y, w, hh);
      if (north) { c.fillStyle = 'rgba(40,4,20,.5)'; c.fillRect(x, y + FACE, w, 6); c.drawImage(cutFace(w), x, y); }
      if (h.x > 0 && !has(h.x - h.w, h.y)) { c.fillStyle = 'rgba(40,4,20,.35)'; c.fillRect(x + 2, y, 4, hh); px(c, x, y, 1, hh, 'spongeDk'); px(c, x + 1, y, 1, hh, 'ink'); }
      if (h.x < 4 * h.w && !has(h.x + h.w, h.y)) { px(c, x + w - 1, y, 1, hh, 'spongeHi'); px(c, x + w - 2, y, 1, hh, 'ink'); }
      if (h.y < 2 * h.h && !has(h.x, h.y + h.h)) px(c, x, y + hh - 1, w, 1, 'ink');
    }
  }

  // ---- the marked pieces ----------------------------------------------------------
  // They blink red, faster in the last second, with a dashed edge; from 1/4 up the fork's shadow grows on them. left:
  // the seconds to the bite, of `warn`.
  const mark = (on, w, h) => art(`mark${on} ${w} ${h}`, w, h, c => {
    const cl = on ? 'danger' : 'dangerDk';
    c.fillStyle = on ? 'rgba(224,24,56,.42)' : 'rgba(224,24,56,.2)'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 8) { px(c, i, 0, 5, 2, cl); px(c, i + 3, h - 2, 5, 2, cl); px(c, 0, i + 3, 2, 5, cl); px(c, w - 2, i, 2, 5, cl); }
  });
  function marks(c, list, left, warn, ox, oy, scale, f) {
    const on = GS.blink(f, left < 1 ? 10 : 20, 10), u = GS.clamp(1 - left / warn, 0, 1);
    for (const h of list) {
      const x = R(ox + h.x * scale), y = R(oy + h.y * scale), w = R(h.w * scale), hh = R(h.h * scale);
      if (scale < 1 / 4) { if (on) GS.half(c, x, y, w, hh, 'danger'); continue; }
      c.drawImage(mark(on, w, hh), x, y);
      const g = .6 + .5 * u, cx = x + w / 2, cy = y + hh / 2 + 4;
      const bar = (dx, dy, bw, bh) => c.fillRect(R(cx + dx * g), R(cy + dy * g), Math.max(1, R(bw * g)), Math.max(1, R(bh * g)));
      c.save(); c.globalAlpha = .3 + .3 * u; c.fillStyle = PAL.ink;
      for (let t = 0; t < 4; t++) bar(-13 + t * 7, 0, 4, 22);
      bar(-13, -8, 25, 8); bar(-4, -42, 7, 34);
      c.restore();
    }
  }

  // ---- Santa's fork ------------------------------------------------------------------
  const HAND = { w: 190, h: 330, x: 34, fist: 60 };   // the art: the tines' tips at (x, h - 2), the arm up from there
  const hand = () => art('hand', HAND.w, HAND.h, c => {
    const by = HAND.h - 2, tx = HAND.x, gx = tx + 6, gy = by - HAND.fist, dot = (x, y, cl) => px(c, x, y, 1, 1, cl);
    const oval = (cx, cy, rx, ry, cl) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + .1) + (y * y) / (ry * ry + .1) <= 1.02) dot(cx + x, cy + y, cl); };
    // the arm in its own frame: al along it, ac across it
    const ux = .26, uy = -.966;
    for (let y = 0; y < HAND.h; y++) for (let x = 0; x < HAND.w; x++) {
      const dx = x - gx, dy = y - gy, al = dx * ux + dy * uy, ac = -dx * uy + dy * ux, wave = 1.6 * Math.sin(ac * .9);
      if (al < 14) continue;
      if (al < 32 + wave * .5) {           // the cuff: fluffy
        const edge = Math.max(Math.abs(ac) - 19 - Math.sin(al * .8) * 1.2, 15 - al + wave * .6, al - 31);
        if (edge <= 1) dot(x, y, edge > -.4 ? 'ink' : ac > 11 || (hash2(x >> 1, y >> 1) < .16 && ac > -8) ? 'silverDk' : 'icing');
      } else {                             // the sleeve, with its folds
        const w = 16 + (al - 32) * .05, edge = Math.abs(ac) - w;
        const fold = [44, 63, 90, 122].some(q => Math.abs(al - q - ac * .35) < 1.1 && ac > -w * .5);
        if (edge <= 1) dot(x, y, edge > -.4 ? 'ink' : fold || ac > w * .55 ? 'santaDk' : ac < -w * .55 ? 'santaHi' : 'santa');
      }
    }
    oval(gx + 5, gy - 2, 15, 16, 'ink'); oval(gx + 5, gy - 2, 14, 15, 'silverDk'); oval(gx + 3, gy - 4, 13, 13, 'white');   // the glove
    // the fork: its handle, shoulders and tines
    const hx = tx - 3, top = by - 38;
    px(c, hx - 1, gy - 28, 8, 61, 'ink'); px(c, hx, gy - 26, 6, 58, 'silver'); px(c, hx, gy - 26, 2, 58, 'white'); px(c, hx + 5, gy - 26, 1, 58, 'silverDk');
    for (let k = 0; k < 14; k++) {
      const hw = 3 + R(11 * Math.sin(Math.min(1, k / 11) * Math.PI / 2)), y = top + k;
      px(c, tx - hw - 1, y, 2 * hw + 2, 1, 'ink'); px(c, tx - hw, y, 2 * hw, 1, 'silver'); px(c, tx - hw, y, 2, 1, 'white'); px(c, tx + hw - 2, y, 2, 1, 'silverDk');
    }
    px(c, tx - 15, top + 14, 30, 4, 'ink'); px(c, tx - 14, top + 14, 28, 3, 'silver'); px(c, tx - 14, top + 14, 2, 3, 'white');
    for (let k = 0; k < 4; k++) {
      const x = tx - 15 + k * 8;
      px(c, x, top + 16, 6, 21, 'ink'); px(c, x + 1, top + 37, 4, 2, 'ink'); px(c, x + 1, top + 14, 4, 22, 'silver');
      px(c, x + 1, top + 14, 1, 22, 'white'); px(c, x + 4, top + 16, 1, 19, 'silverDk'); px(c, x + 2, top + 36, 2, 2, 'silver');
    }
    // four fingers round the handle, the thumb over them
    for (let k = 0; k < 4; k++) { const y = gy - 13 + k * 8; oval(tx - 2, y + 1, 11, 5, 'ink'); oval(tx - 2, y + 1, 10, 4, 'silverDk'); oval(tx - 3, y, 9, 3, 'white'); }
    oval(gx + 5, gy + 13, 9, 5, 'ink'); oval(gx + 5, gy + 13, 8, 4, 'silverDk'); oval(gx + 4, gy + 12, 7, 3, 'white');
  });
  // It comes in from the side the piece is nearer to over DOWN frames, holds for HOLD, and leaves with the piece over UP.
  const DOWN = 14, HOLD = 6, UP = 32, BITE = HOLD + UP;
  // piece h with the fork in it, `off` map px out to the side and `up` map px up; piece: its picture (none before the bite)
  function fork(c, h, off, up, ox, oy, scale, piece) {
    const side = h.x + h.w / 2 > 600 || (h.x + h.w / 2 === 600 && h.y < 240) ? 1 : -1, row = h.y < 240 ? 1 : h.y > 240 ? -1 : 0;
    const x = R(ox + h.x * scale + off * side), y = R(oy + h.y * scale - up), w = R(h.w * scale);
    if (x > 460 || x < -290) return;
    if (piece) { c.drawImage(piece, x, y); if (off) c.drawImage(cutFace(w), x, y + w); }
    c.save();
    c.translate(x + (w >> 1) - side * 16, y + (w >> 1) + row * 14); c.scale(side, row < 0 ? -1 : 1); c.rotate(Math.PI / 2);
    c.drawImage(hand(), -HAND.x, 2 - HAND.h);
    c.restore();
  }
  // k: the view's cake (play.js syncCake), f: its frame
  function forks(c, k, ox, oy, scale, f) {
    const still = GS.state.reduced, togo = k.left * 60;
    if (k.marks && togo < DOWN && !still) for (const h of k.marks) fork(c, h, Math.max(0, togo) / DOWN * 150, 0, ox, oy, scale);
    for (const b of k.bites) {
      const t = f - b.f0, lift = still ? 0 : Math.max(0, t - HOLD);
      if (t <= (still ? 2 * HOLD : BITE)) for (const p of b.pieces) fork(c, p, lift * lift * .16, lift * lift * .03, ox, oy, scale, p.art);
    }
  }
  // the pieces that are gone to the eye at frame f: the last bite's stay until the fork lifts them
  const shown = (k, f) => k.holes.filter(h => !k.bites.some(b => f - b.f0 < HOLD && b.pieces.some(p => p.x === h.x && p.y === h.y)));

  // ---- a Santa hat on the head of a body at (sx, sy), its tip to the back --------------
  const HAT = ['.....kkkk.......', '...kkhrrrkk.....', '..khhrrrrrrk....', '.kkhrrrrrrrrk...', 'kwwkrrrrrrrrdk..', 'kwskrrrrrrrddk..', '.kkkwwwwwwwwwwk.',
    '...kwwwwwwwsssk.', '....kkkkkkkkkk..'];
  const BIG_HAT = ['.........kkkkk..........', '.......kkrrrrrkk........', '.....kkhhrrrrrrrk.......', '...kkhhrrrrrrrrrrk......', '..khhrrrrrrrrrrrrrk.....', '.khrrrrrrrrrrrrrrrdk....',
    '.krrkkrrrrrrrrrrrrddk...', '.kkk.khrrrrrrrrrrrrdk...', 'kwwwkkhrrrrrrrrrrrrddk..', 'kwwskkkkkkkkkkkkkkkkkkk.', 'kwsskkwwwwwwwwwwwwwwwwwk', '.kkk.kwwwwwwwwwwwwwwwssk',
    '.....kwwwswwwwswwwwswssk', '......kkkkkkkkkkkkkkkkk.'];
  const HAT_K = { k: 'ink', r: 'santa', h: 'santaHi', d: 'santaDk', w: 'icing', s: 'silverDk' };
  const hatArt = (rows, left) => sprite('hat' + rows.length, rows, HAT_K, left);
  const hat = (c, sx, sy, left) => c.drawImage(hatArt(HAT, left), sx - 8, sy - 13);
  // on a bust (result.js) drawn at (x, y) in the pose `name`
  function bustHat(c, x, y, name, left) {
    const [hx, hy] = GS.BUST_LAYOUT.head[name];
    c.drawImage(hatArt(BIG_HAT, left), left ? x + 7 - hx : x + 1 + hx, y - 5 + hy);
  }

  GS.cake = { map, berries, flames, holes, marks, forks, shown, hat, bustHat, px, stamp, art, sprite, DOWN, BITE,
    prewarm() { hand(); cloth(); [0, 1, 2].forEach(berry); } };   // the art, built before it is needed in a match
})();
