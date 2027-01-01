/*
 * Gun Splash (retro edition): the pictures of the fukuwarai lab stage (look 'fukuwarai'): the face on its sheet (for
 * GS.mapCanvas), its loose parts, the nose that draws breath and sneezes, the sheep that tickles it (2027 is its year),
 * everyone's sheep caps, and the New Year's card with the match's own face (result.js).
 */
(function () {
  'use strict';
  const GS = window.GS, R = Math.round, F = Math.floor, hash2 = GS.hash2, { px, art, sprite } = GS.cake;
  const oval = (c, x, y, rx, ry, cl) => GS.ellipse(c, x, y, rx, ry, cl, { fill: true });
  const FACE = { rx: 330, ry: 312 };       // the face's half size (world px), round the zone

  // ---- the sheet -----------------------------------------------------------------
  // what lies at (u, v), the face's own frame (-1..1): 'hair', 'edge', 'skin' or null
  function faceAt(u, v) {
    const wide = 1 + .07 * v, d = Math.pow(Math.abs(u / wide), 2.3) + Math.pow(Math.abs(v), 2.3);
    const hu = Math.abs(u), top = v < .34 && Math.pow(hu / 1.17, 2.4) + Math.pow(Math.abs(v - .02) / 1.09, 2.4) < 1;
    if (d < 1) return v < -.8 + .3 * hu * hu + .1 * Math.max(0, .3 - hu) ? 'hair' : d > .955 ? 'edge' : 'skin';
    return top ? 'hair' : null;
  }
  function map(c, st, scale, w, h) {
    const big = scale >= 1 / 4, zx = GS.ZONE.x * scale, zy = GS.ZONE.y * scale, rx = FACE.rx * scale, ry = FACE.ry * scale;
    px(c, 0, 0, w, h, 'tatami');
    const mw = R(200 * scale), mh = R(120 * scale);
    for (let j = 0; j * mh < h; j++) for (let i = -1; i * mw * 2 < w; i++) {        // the mats, laid like bricks
      const x = i * mw * 2 + (j & 1) * mw, y = j * mh;
      if (big) for (let k = 2; k < mh; k += 2) px(c, x, y + k, mw * 2, 1, 'tatamiLo');
      px(c, x, y, mw * 2, big ? 2 : 1, 'tatamiDk');
      px(c, x, y, 1, mh, 'tatamiLo');
    }
    if (big) toys(c);
    face(c, w, h, zx, zy, rx, ry, big, 'tatamiDk');
    for (const o of st.obstacles) crate(c, R(o.x * scale), R(o.y * scale), Math.max(2, R(o.w * scale)), Math.max(2, R(o.h * scale)), big);
    if (!big) GS.ellipse(c, R(zx), R(zy), R(50 * scale), R(36 * scale), 'skinDk');   // the nose (in the match: nose)
  }
  // the face on a w x h picture, its middle at (zx, zy), rx x ry its half size, over a shadow
  function face(c, w, h, zx, zy, rx, ry, big, shadow) {
    const at = (x, y) => {
      const u = (x + .5 - zx) / rx, v = (y + .5 - zy) / ry, a = faceAt(u, v), hu = Math.abs(u);
      if (!a) return big && faceAt(u - 3 / rx, v - 4 / ry) ? shadow : null;
      if (a === 'hair') return big && hu > .02 && F(Math.hypot(u * 1.3, v + 1.5) * 60) % 7 === 0 ? 'hairHi' : hu < .012 ? 'skin' : 'hair';
      const d = Math.hypot((hu - .66) * rx, (v - .3) * ry) / rx;
      if (a === 'skin' && (d < .15 || d < .2 && (x + y) % 2 === 0)) return 'cheek';
      return a === 'edge' || big && hash2(x, y) < .03 ? 'skinLo' : 'skin';
    };
    for (let y = 0; y < h; y++) for (let x = 0, x0 = 0, was = null; x <= w; x++) {   // (runs of one colour)
      const cl = x < w ? at(x, y) : null;
      if (cl === was) continue;
      if (was) px(c, x0, y, x - x0, 1, was);
      x0 = x; was = cl;
    }
  }
  // New Year's toys left on the mats (flat pictures, map px): a battledore and its shuttlecock, cards, tops, marbles
  function toys(c) {
    const card = (x, y, n) => {
      px(c, x, y, 10, 14, 'tatamiDk'); px(c, x, y, 9, 13, 'paper');
      if (n === 0) { px(c, x + 1, y + 1, 7, 11, 'santa'); return; }
      px(c, x, y, 9, 1, 'santa'); px(c, x, y + 12, 9, 1, 'santa'); px(c, x, y, 1, 13, 'santa'); px(c, x + 8, y, 1, 13, 'santa');
      if (n === 1) { oval(c, x + 4, y + 7, 2, 2, 'orange'); px(c, x + 4, y + 4, 1, 1, 'leaf'); }
      else { px(c, x + 2, y + 8, 5, 2, 'blue'); px(c, x + 3, y + 5, 3, 3, 'blueHi'); px(c, x + 4, y + 4, 1, 1, 'white'); }
    };
    const top = (x, y) => [['ink', 7], ['santa', 6], ['paper', 4], ['santa', 3], ['gold', 1]].forEach(([cl, r]) => oval(c, x, y, r, r, cl));
    px(c, 21, 20, 14, 26, 'tatamiDk'); px(c, 20, 19, 14, 26, 'wood'); px(c, 20, 19, 14, 1, 'woodHi'); px(c, 20, 19, 1, 26, 'woodHi');   // the battledore
    px(c, 22, 45, 10, 2, 'wood'); px(c, 25, 47, 4, 11, 'beam'); px(c, 25, 47, 1, 11, 'wood');
    oval(c, 27, 30, 5, 5, 'santa'); px(c, 22, 39, 10, 1, 'gold'); px(c, 22, 41, 10, 1, 'leaf');
    oval(c, 47, 32, 2, 2, 'ink'); [['santa', -3], ['white', 0], ['blue', 3]].forEach(([cl, d]) => GS.line(c, 47, 30, 47 + d, 23, cl));
    card(48, 48, 1); card(60, 46, 0); card(26, 70, 2); card(371, 204, 1); card(359, 207, 2); card(345, 210, 0); card(380, 160, 2);
    top(366, 178); top(22, 222); top(382, 14);
    [[340, 186, 'blue'], [347, 190, 'santa'], [352, 183, 'gold'], [38, 216, 'leaf'], [44, 222, 'santa'], [370, 24, 'blue'], [8, 100, 'gold'], [390, 132, 'santa']]
      .forEach(([x, y, cl]) => { oval(c, x, y, 2, 2, cl); px(c, x - 1, y - 1, 1, 1, 'white'); });
  }
  // a wall: a row of mandarin crates
  function crate(c, x, y, w, h, big) {
    if (!big) { px(c, x, y, w, h, 'wood'); px(c, x, y + h - 1, w, 1, 'beam'); return; }
    c.fillStyle = 'rgba(40,30,10,.35)'; c.fillRect(x + 2, y + 3, w, h);
    px(c, x - 1, y - 1, w + 2, h + 2, 'ink'); px(c, x, y, w, h, 'wood'); px(c, x, y, w, 1, 'woodHi'); px(c, x, y, 1, h, 'woodHi');
    px(c, x + 2, y + 2, w - 4, h - 7, 'beam');
    for (let j = 0; j * 5 < h - 11; j++) for (let i = 0; i * 5 < w - 7; i++) {
      const ox = x + 2 + i * 5 + (j & 1), oy = y + 2 + j * 5;
      if (ox + 4 > x + w - 2) continue;
      px(c, ox, oy + 1, 4, 3, 'orange'); px(c, ox + 1, oy, 2, 5, 'orange'); px(c, ox + 1, oy + 1, 1, 1, 'orangeHi'); px(c, ox + 2, oy, 1, 1, 'leaf');
    }
    px(c, x, y + h - 4, w, 4, 'wood'); px(c, x, y + h - 4, w, 1, 'woodHi'); px(c, x, y + h - 1, w, 1, 'beam');
  }

  // ---- the parts -------------------------------------------------------------------
  // each drawn into its own w x h box: at(u, v) (-1..1) -> a colour or null
  const SHAPE = {
    brow: (u, v) => { const d = Math.pow(Math.abs(u), 2.6) + v * v; return d > 1 ? null : d > .74 ? 'ink' : v < -.25 && Math.abs(u) < .7 ? 'hairHi' : 'hair'; },
    mouth: (u, v) => {
      const lip = Math.abs(u) ** 2.2 + (v + .12 * Math.cos(u * 5)) ** 2, line = Math.abs(v - .02 - .16 * Math.cos(u * 3)) < .1;
      return lip > 1 ? null : lip > .8 || line ? 'lipDk' : v < -.3 && Math.abs(u) < .5 ? 'lipHi' : 'lip';
    },
    beard: (u, v) => {
      const a = Math.abs(u), mid = -.35 + .9 * a * a, half = .62 * (1.05 - a ** 3), d = Math.abs(v - mid) / half;
      return a > .99 || d > 1 || a < .05 && v < -.4 ? null : d > .72 || a < .04 ? 'ink' : d < .3 && v < mid ? 'hairHi' : 'hair';
    },
    eye: (u, v) => { const d = Math.abs(u) ** 2.2 + Math.abs(v) ** 1.8; return d > 1 ? null : d > .76 ? 'ink' : 'white'; },
  };
  // (cut out of paper: a pale rim shows it on the hair too)
  const shape = (kind, w, h, mode) => art(`${kind} ${w} ${h} ${mode}`, w + 2, h + 2, c => {
    const at = (i, j) => SHAPE[kind]((i + .5) / w * 2 - 1, (j + .5) / h * 2 - 1);
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
      const cl = at(i, j);
      if (cl) px(c, i + 1, j + 1, 1, 1, mode === 'shade' ? 'rgba(60,40,30,1)' : mode === 'flash' ? 'white' : cl);
      else if (mode !== 'shade' && (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1))) px(c, i + 1, j + 1, 1, 1, 'cakeHi');
    }
  });
  // list: { kind, x, y, w, h (world units), flat, flash, look: [x, y] (where the eyes look: world units, or null) }
  function parts(c, list, ox, oy, scale, big = scale >= 1 / 4) {
    for (const p of list) {
      const w = Math.max(2, R(p.w * scale)), h = Math.max(2, R(p.h * scale)), x = R(ox + p.x * scale), y = R(oy + p.y * scale);
      if (x > 260 || y > 230 || x + w < -4 || y + h < -4) continue;
      if (big && !p.flat) { c.save(); c.globalAlpha = .4; c.drawImage(shape(p.kind, w, h, 'shade'), x + 1, y + 2); c.restore(); }
      const up = big && !p.flat ? 1 : 0;
      c.save();
      if (p.flat) c.globalAlpha = .5;
      c.drawImage(shape(p.kind, w, h, p.flash ? 'flash' : ''), x - 1, y - 1 - up);
      if (p.kind === 'eye' && !p.flash) {
        const cx = x + w / 2, cy = y - up + h / 2, r = Math.max(1, h * .24);
        const dx = p.look ? p.look[0] - p.x - p.w / 2 : 0, dy = p.look ? p.look[1] - p.y - p.h / 2 : 0, d = Math.hypot(dx, dy) || 1;
        const ex = R(cx + dx / d * w * .2), ey = R(cy + dy / d * h * .13);
        oval(c, ex, ey, R(r), R(r), 'ink');
        if (big) px(c, ex - 2, ey - 2, 2, 2, 'white');
      }
      c.restore();
    }
  }

  // the stage's card (title.js): a sneeze every 2 s, and another face each time; frame f
  function sneezes(list, f) {
    const n = GS.state.reduced ? 0 : F(f / 120), t = Math.min(1, (f % 120) / 14);
    const at = (p, i, m) => {
      if (m % 5 === 0) return [p.x, p.y];
      const a = i * Math.PI / 3 + m * 1.9 + hash2(m, i), d = 170 + hash2(i, m) * 100;
      return [GS.ZONE.x + Math.cos(a) * d - p.w / 2, GS.ZONE.y + Math.sin(a) * d - p.h / 2];
    };
    return list.map((p, i) => { const [x0, y0] = at(p, i, Math.max(0, n - 1)), [x, y] = at(p, i, n); return { ...p, x: x0 + (x - x0) * t, y: y0 + (y - y0) * t }; });
  }

  // ---- the nose ----------------------------------------------------------------------
  // k: the view's face (play.js syncFace); left: the seconds to the sneeze (null: none coming), of `warn`; run: it has
  // just sneezed
  function nose(c, k, ox, oy, scale) {
    const zx = R(ox + GS.ZONE.x * scale), zy = R(oy + GS.ZONE.y * scale), u = k.left === null ? 0 : GS.clamp(1 - k.left / k.warn, 0, 1);
    const n = u * k.warn * 60, beat = GS.state.reduced ? 0 : Math.sin(.2 * n + n * n / 720) * u, rx = R(17 + 3 * u + beat * 1.5), ry = R(13 + 3 * u + beat);
    oval(c, zx, zy + 1, rx + 1, ry + 1, 'skinDk');
    oval(c, zx, zy, rx, ry, u > .66 ? 'cheekDk' : u > .2 ? 'cheek' : 'skinLo');
    oval(c, zx - 5, zy - 5, 5, 3, 'skin');
    const nr = R(2 + 2 * u);
    for (const s of [-1, 1]) {             // the nostrils; it runs, most of all after a sneeze
      const len = k.run ? 16 : s > 0 ? 3 + R(5 * u) : 0;
      oval(c, zx + s * 7, zy + 6, nr + 1, nr, 'hair');
      if (len) { px(c, zx + s * 7 - 1, zy + 7, 3, len, 'waterHi'); px(c, zx + s * 7 + 1, zy + 7, 1, len, 'water'); if (!k.run) px(c, zx + s * 7 - 2, zy + 5 + len, 5, 3, 'waterHi'); }
    }
  }

  // ---- the sheep -------------------------------------------------------------------------
  const WOOL = { k: 'ink', w: 'white', s: 'silver', g: 'gold', G: 'goldDk', f: 'skinLo', p: 'cheekDk', b: 'hairHi' };
  const SHEEP = ['.....kkkkkkk..............', '...kkwwwwwwwkkk.kkkkk.....', '..kwwwswwwwswwwkwwwwwk....', '.kwwwwwwwswwwwwwswwwswk...', 'kwwswwwwwwwwswkkkwwwwwk...',
    'kwwwwwswwwwwwkgggkfffffk..', 'kwswwwwwwwswwkgkGgkfkkffk.', 'kwwwwswwwwwwwkggkgkfkkffpk', '.kwwwwwwswwwwwkkgkfffffffk', '.kswwswwwwwwswwwkfffffkkk.', '..kssswwwswwwwsskkkkkk....',
    '...kkssssssssskk..........', '....kbkkbkkkbkkbk.........', '....kbk.kbk.kbk.kbk.......', '....kkk.kkk.kkk.kkk.......'];
  const sheepArt = left => sprite('sheep', SHEEP, WOOL, left);
  // it trots up as the breath begins and rubs its wool on the nose (under everyone)
  function sheep(c, k, ox, oy, scale) {
    if (k.left === null) return;
    const n = GS.state.reduced ? 99 : (k.warn - k.left) * 60, q = Math.min(1, n / 40), rub = q < 1 || GS.state.reduced ? 0 : [0, 2, 4, 2][F(n / 5) & 3];
    c.drawImage(sheepArt(q < 1), R(ox + GS.ZONE.x * scale + 17 + (1 - q) * 120 - rub), R(oy + GS.ZONE.y * scale - 9 - (q < 1 ? Math.abs(Math.sin(q * 9.4)) * 7 : rub & 1)));
  }
  // the caps: a small one on a body at (sx, sy), a big one on a bust (result.js) at (x, y) in the pose `name`
  const CAP = ['...kkkk.kkkk....', '..kwwwwkwwwwkk..', '.kwwswwwwswwwwk.', '.kwwwwswwwwswwk.', 'kkkwwwwwwwwwkkk.', 'kggkwswwwwskggk.', 'kgGkssssssskgGk.', '.kggkkkkkkkkggk.', '..kk........kk..'];
  const capArt = left => sprite('cap', CAP, WOOL, left);
  const cap = (c, sx, sy, left) => c.drawImage(capArt(left), sx - 8, sy - 13);
  const puffs = (c, list, cl, more) => list.forEach(([x, y, r]) => GS.circle(c, x, y, r + more, cl, { fill: true }));
  const curl = (c, x, y, way) => {        // a horn
    oval(c, x, y, 5, 5, 'ink'); oval(c, x, y, 4, 4, 'gold'); GS.circle(c, x, y, 2, 'goldDk'); px(c, x, y, 1, 1, 'goldDk');
    px(c, x - way * 3, y - 2, 1, 3, 'goldHi'); px(c, x + way * 2, y + 1, 3, 2, 'ink'); px(c, x + way, y + 2, 3, 2, 'gold');
  };
  const bigCap = left => art('bigcap' + !!left, 34, 24, c => {
    const top = [[8, 12, 4], [12, 8, 5], [18, 7, 5], [23, 10, 4], [16, 11, 6], [6, 14, 3], [25, 13, 2]];
    if (left) { c.translate(34, 0); c.scale(-1, 1); }
    puffs(c, top, 'ink', 1); puffs(c, top, 'white', 0);
    [[10, 9], [16, 6], [21, 9], [14, 13], [20, 13]].forEach(([x, y]) => { px(c, x, y, 3, 1, 'silver'); px(c, x + 2, y - 1, 1, 1, 'silver'); });
    px(c, 6, 16, 20, 1, 'silver'); px(c, 5, 17, 21, 1, 'ink');
    curl(c, 8, 17, -1);
  });
  function bustCap(c, x, y, name, left) {
    const [hx, hy] = GS.BUST_LAYOUT.head[name];
    c.drawImage(bigCap(left), left ? x - 1 - hx : x - 2 + hx, y - 12 + hy);
  }
  // the art built before it is needed in a match; list: the stage's parts
  function prewarm(list, scale) {
    for (const p of list) for (const mode of ['', 'shade', 'flash']) shape(p.kind, R(p.w * scale), R(p.h * scale), mode);
    WORDS.forEach(word); sneezed();
    for (const left of [false, true]) { sheepArt(left); capArt(left); }
  }
  // over everyone: the breath drawn in, how far the sneeze reaches, and its burst
  function breath(c, k, ox, oy, scale, f) {
    const zx = R(ox + GS.ZONE.x * scale), zy = R(oy + GS.ZONE.y * scale), still = GS.state.reduced, since = f - k.f0;
    if (k.left !== null) {
      const n = (k.warn - k.left) * 60, r = R(k.r * scale);
      if (GS.blink(f, k.left < 1 ? 10 : 20, 10)) GS.circle(c, zx, zy, r, 'danger', { dash: [4, 4] });
      for (let i = 0; i < 18; i++) {
        const a = i * Math.PI / 9 + hash2(i, 3), t = still ? .5 : ((.6 * n + n * n / 360) / 40 + hash2(3, i)) % 1, d = 26 + (r + 14 - 26) * (1 - t * t);
        const x = zx + Math.cos(a) * d, y = zy + Math.sin(a) * d, l = 3 + 5 * t;
        GS.line(c, R(x), R(y), R(x + Math.cos(a) * l), R(y + Math.sin(a) * l), t > .5 ? 'white' : 'skinDk');
      }
    }
    if (since < 60 && !still) {              // the sheep flies off, wool behind it
      const at = t => [zx + 28 + t * 4.2, zy - 4 - t * 3.6 + t * t * .025], [x, y] = at(since);
      for (let i = 1; i < 6; i++) { const t = since - i * 5, [px0, py0] = at(t); if (t > 0) GS.circle(c, R(px0 + hash2(i, 7) * 6), R(py0 + i), 2 - (i > 3), 'white', { fill: true }); }
      c.save(); c.translate(R(x), R(y)); c.rotate((F(since / 4) % 4) * Math.PI / 2); c.drawImage(sheepArt(), -13, -8); c.restore();
    }
    if (since < 26) {
      const t = since / 26, r = 20 + (k.blown * scale + 24) * (1 - (1 - t) ** 3);
      if (since < 4 && !still) GS.circle(c, zx, zy, 30, 'white', { fill: true });
      for (const q of [0, 5, 9]) if (r - q > 0) GS.circle(c, zx, zy, R(r - q), q ? 'waterHi' : 'white', t > .5 ? { dash: [3, 4] } : undefined);
    }
  }
  // the words of the breath and the sneeze, over the nose (under everyone), kept inside the rows y0..y1
  const WORDS = ['は…', 'はっ…', 'はーっ…'];
  // letters twice their size and thick, in the colours [body, edge, outline]
  const thick = (text, ...cols) => art(`thick ${text} ${cols}`, GS.measure16(text) * 2 + 12, 44, c => {
    [[cols[2], 4], [cols[1], 3], [cols[0], 0]].forEach(([cl, r]) => {
      if (!cl) return;
      const cv = GS.makeCanvas(c.canvas.width, 44), x = cv.getContext('2d');
      x.imageSmoothingEnabled = false; x.scale(2, 2); GS.text16(x, text, 3, 3, { set: cl, style: 'plain' });
      for (let j = -r; j <= r + 1; j++) for (let i = -r; i <= r + 1; i++) if (!r || Math.hypot(i - .5, j - .5) <= r + .3) c.drawImage(cv, i, j);
    });
  });
  const word = text => art('word ' + text, GS.measure16(text) + 4, 20, c => GS.text16(c, text, 2, 2, { style: 'outline' }));
  const sneezed = () => thick('はっくしょん!', 'santa', 'white', 'ink');
  function words(c, k, ox, oy, scale, f, y0, y1) {
    const since = f - k.f0;
    let cv = null, dy = 0;
    if (since < 50) { cv = sneezed(); dy = GS.state.reduced ? 0 : since < 14 ? (since & 2) - 1 : 0; }
    else if (k.left !== null) cv = word(WORDS[GS.clamp(3 - Math.ceil(k.left), 0, 2)]);
    if (!cv) return;
    const x = R(GS.clamp(ox + GS.ZONE.x * scale - cv.width / 2, 4, 252 - cv.width)), y = R(GS.clamp(oy + GS.ZONE.y * scale - 34 - cv.height, y0 + 2, y1 - cv.height - 2));
    c.drawImage(cv, x, y + dy);
  }

  // ---- the New Year's card (result.js) --------------------------------------------------------
  const CARD = { s: 1 / 4.5, x: 16, y: 16, w: 160, h: 154 };       // the sheet on it, and its scale
  const SEAT = ['eye', 'brow', 'mouth', 'beard'];                  // the order they drop in
  const paper = () => art('card', 256, 224, c => {
    px(c, 0, 0, 256, 224, 'santaDk');
    for (let j = 0; j < 30; j++) for (let i = 0; i < 17; i++) for (const [r, cl] of [[8, 'cloth'], [5, 'santa'], [2, 'cloth']]) {   // waves
      oval(c, i * 16 + (j & 1) * 8, j * 8, r, r, cl);
    }
    px(c, 11, 11, 240, 208, 'clothDk'); px(c, 8, 8, 240, 208, 'gold'); px(c, 9, 9, 238, 206, 'icing');
    px(c, CARD.x - 2, CARD.y - 2, CARD.w + 4, CARD.h + 4, 'gold'); px(c, CARD.x - 1, CARD.y - 1, CARD.w + 2, CARD.h + 2, 'icing');
    c.save(); c.beginPath(); c.rect(CARD.x, CARD.y, CARD.w, CARD.h); c.clip(); c.translate(CARD.x, CARD.y);
    px(c, 0, 0, CARD.w, CARD.h, 'paper');
    face(c, CARD.w, CARD.h, CARD.w / 2, CARD.h / 2, FACE.rx * CARD.s, FACE.ry * CARD.s, true, 'cakeLo');
    [[80, 78, 12, 9, 'skinDk'], [80, 77, 12, 9, 'skinLo'], [77, 73, 4, 2, 'skin'], [75, 81, 2, 1, 'hair'], [85, 81, 2, 1, 'hair']].forEach(q => oval(c, ...q));   // its nose
    c.restore();
  });
  const bigSheep = () => art('bigsheep', 60, 46, c => {
    const body = [[12, 24, 8], [17, 16, 8], [27, 13, 8], [36, 17, 7], [14, 31, 7], [24, 32, 7], [34, 31, 7], [25, 23, 12], [6, 26, 4]];
    const head = [[42, 10, 5], [48, 8, 5], [53, 11, 4]], curls = [[10, 20], [18, 12], [28, 10], [20, 22], [31, 20], [12, 30], [24, 30], [33, 31], [26, 38], [16, 36]];
    [14, 21, 30, 36].forEach(x => { px(c, x, 36, 5, 9, 'ink'); px(c, x + 1, 36, 3, 8, 'hairHi'); });
    puffs(c, body, 'ink', 1); puffs(c, body, 'white', 0);
    curls.forEach(([x, y]) => { px(c, x, y, 5, 1, 'silver'); px(c, x + 4, y - 2, 1, 2, 'silver'); px(c, x, y - 1, 1, 1, 'silver'); });
    oval(c, 48, 20, 10, 10, 'ink'); oval(c, 48, 20, 9, 9, 'skinLo'); oval(c, 51, 23, 6, 5, 'skin');
    puffs(c, head, 'ink', 1); puffs(c, head, 'white', 0);
    for (const x of [45, 52]) { px(c, x, 19, 3, 1, 'ink'); px(c, x - 1, 20, 1, 1, 'ink'); px(c, x + 3, 20, 1, 1, 'ink'); }   // smiling eyes
    px(c, 49, 23, 3, 1, 'ink'); px(c, 50, 24, 1, 1, 'ink'); px(c, 47, 26, 7, 1, 'ink'); px(c, 46, 25, 1, 1, 'ink'); px(c, 54, 25, 1, 1, 'ink');
    px(c, 42, 23, 3, 2, 'cheekDk'); px(c, 54, 22, 3, 2, 'cheekDk');
    curl(c, 38, 16, -1);
  });
  // The name on the card, from what was typed: full-width letters, half-width kana and curly quotes become the usual ones,
  // invisible marks go (a phone's ♥ has one), and what the ROM has is kept as far as it fits. no: the first it has not
  // (or a kanji); long: it was cut
  const NAME = { x: 55, y: 195, w: 128 }, SIGNS = { '\uff5e': '〜', '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"' };
  function tidy(text) {
    const out = { name: '', no: '', long: false };
    const shown = [...text.normalize('NFC').replace(/\p{DI}/gu, '')].map(ch => SIGNS[ch] || ch).join('');
    for (const ch of shown.replace(/[\uff01-\uff9f]+/g, s => s.normalize('NFKC')).trim().replace(/\s+/g, ' ')) {
      if (ch !== ' ' && (/\p{Script=Han}/u.test(ch) || !GS.J16_ATLAS.chars.includes(ch))) out.no = out.no || ch;
      else if (GS.measure16(out.name + ch) > NAME.w) out.long = true;
      else if (!out.long) out.name += ch;
    }
    return out;
  }
  // list: the parts as the match left them (world units); et: its clock: they drop on one by one from P.PART on, then the
  // greeting is written (P.WRITE), then the sheep hops in (P.SHEEP). ask: from P.ASK on the name's place asks for one, in turns
  function card(c, list, P, et, t, name, ask) {
    const still = GS.state.reduced, { s, x: x0, y: y0, w, h } = CARD, ox = x0 + w / 2 - GS.ZONE.x * s, oy = y0 + h / 2 - GS.ZONE.y * s;
    const on = (v, size, mid, full) => GS.clamp(v, mid - full / 2 / s + 6, mid + full / 2 / s - size - 6);   // (one that slid off the sheet: at its edge)
    c.drawImage(paper(), 0, 0);
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    list.slice().sort((p, q) => SEAT.indexOf(p.kind) - SEAT.indexOf(q.kind)).forEach((p, i) => {
      const k = et - P.PART - i * P.STEP, drop = still ? 0 : [18, 9, 3, 0, 1][k] || 0;
      if (k >= 0) parts(c, [{ ...p, x: on(p.x, p.w, GS.ZONE.x, w), y: on(p.y, p.h, GS.ZONE.y, h) }], ox, oy - drop, s, true);
    });
    c.restore();
    // (the rows leave 2 px between the letters' strokes)
    [['あけまして', 207, [6, 37, 70, 101, 128]], ['おめでとう', 173, [12, 43, 72, 103, 132]]].forEach(([text, x, ys], j) => [...text].forEach((ch, i) => {
      if (et >= P.WRITE + (j * 5 + i) * 4) c.drawImage(thick(ch, j ? 'ink' : 'santa'), x, ys[i]);
    }));
    const k = et - P.SHEEP, q = ask ? et - P.ASK : -1;
    if (k < 0) return;
    const jump = (n, high) => Math.abs(Math.sin(n / 24 * Math.PI * 2)) * high;
    const hop = still ? 0 : k < 24 ? jump(k, 10) : q >= 0 && q < 24 ? jump(q, 5) : F(t / 30) & 1;
    c.drawImage(bigSheep(), R(185 + (still ? 0 : Math.max(0, 24 - k) * 3)), R(169 - hop));
    [...'ことしもよろしくです〜!'].forEach((ch, i) => GS.text16(c, ch, 14 + i * 15 + (i > 3 && i < 11 ? 2 : 0), 176, { set: 'ink', style: 'plain' }));   // (set close: it ends before the sheep)
    const asks = q >= 0 && q % P.TURN < P.WORDS;
    GS.text16(c, '2027', 15, NAME.y, { set: 'santa', style: 'plain' });
    GS.text16(c, asks ? 'なまえをいれてね' : name, NAME.x, NAME.y, { set: asks ? 'blueDk' : 'santa', style: 'plain' });
    if (asks) for (let x = 0; x < NAME.w; x += 4) px(c, NAME.x + x, NAME.y + 17, 2, 1, 'blueDk');
  }

  GS.fuku = { map, parts, sneezes, nose, sheep, breath, words, cap, bustCap, card, tidy, prewarm };
})();
