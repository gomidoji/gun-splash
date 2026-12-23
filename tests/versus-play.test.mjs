// The versus match on screen and at the controls: the play screen itself (js/play.js, js/core.js), run in a stand-in
// page that draws nothing (loadPage).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitsRom, loadPage, source, texts } from './helpers.mjs';

const VERSUS = '?players=2&vs=1&seed=11&power=1';
const GO = 270;                    // frames from the start of a round until 3-2-1-GO! is over
const OPEN = { x: 180, y: 340 };   // open ground on the first stage, in front of blue's start

// A round (on the first stage), past GO!, the bots standing still out of the way. (The frames until then are not drawn:
// that is most of their time.)
async function match(search = VERSUS, { frames = GO, stage = 'tutorial' } = {}) {
  const page = await loadPage(search), { GS } = page, { play } = GS.screens, { draw } = play;
  GS.app.startRound(stage);
  const g = GS.app.game;
  g.botControl = a => ({ x: 0, y: 0, aim: a.aim, shoot: false });
  [1, 2, 4, 5].forEach((i, k) => Object.assign(g.actors[i], { x: 60 + k * 40, y: 660 }));
  play.draw = () => {}; GS.tick(frames); play.draw = draw;
  return Object.assign(page, { g, v: GS.PLAY.LS.v, p1: g.actors[0], p2: g.actors[3] });
}
// Presses a key for n frames.
function hold(m, code, n) { m.key(code); m.GS.tick(n); m.key(code, false); m.GS.tick(1); }
// A pad's first button, which puts it in a player's hands (up on the d-pad, for one frame).
function take(m, p) { p.buttons[12] = { pressed: true, value: 1 }; m.GS.tick(1); p.buttons[12] = { pressed: false, value: 0 }; m.GS.tick(1); }
// Everything the message window showed over n frames.
function lines(m, n) {
  const seen = [];
  for (let i = 0; i < n; i++) {
    m.GS.tick(1);
    const cur = m.v.msg.cur;
    if (cur && cur !== seen.at(-1)) seen.push(cur);
  }
  return seen.map(c => [c.text, c.tone]);
}
const strings = m => texts(m.GS).map(b => b.s);
// The rows one drawn frame darkens by half on the screen, as [top, height].
function darkened({ GS }) {
  const out = GS.frameCanvas.getContext('2d'), fill = out.fillRect, seen = [];
  out.fillRect = (x, y, w, h) => { if (out.fillStyle === 'rgba(0,0,0,0.5)') seen.push([y, h]); };
  GS.render();
  out.fillRect = fill;
  return seen;
}

test('each player walks, fires and changes weapon with their own keys, and a pick during 3-2-1 waits for GO', async () => {
  const m = await match(VERSUS, { frames: 100 }), { p1, p2 } = m;
  hold(m, 'KeyE', 1);
  hold(m, 'Slash', 1); hold(m, 'NumpadDivide', 1);
  assert.deepEqual([p1.weapon, p2.weapon], ['normal', 'normal']);
  m.GS.tick(GO - 106);
  assert.deepEqual([p1.weapon, p2.weapon], ['splash', 'long']);
  hold(m, 'KeyE', 1); hold(m, 'KeyE', 1); hold(m, 'Slash', 1);
  assert.deepEqual([p1.weapon, p2.weapon], ['normal', 'normal']);
  const x1 = p1.x, x2 = p2.x;
  hold(m, 'KeyD', 20);
  assert.ok(p1.x > x1 + 30 && p2.x === x2);
  const at = p1.x;
  hold(m, 'ArrowLeft', 20);
  assert.ok(p2.x < x2 - 30 && p1.x === at);
  hold(m, 'KeyF', 2);
  assert.deepEqual([p1.stats.shots > 0, p2.stats.shots], [true, 0]);
  hold(m, 'Enter', 2);
  assert.ok(p2.stats.shots > 0);
});

test('Tab, which gives the keys to a button of the page, does not while a match is played', async () => {
  const m = await match(), { GS, key } = m;
  assert.equal(key('Tab'), true);
  hold(m, 'Escape', 1);
  assert.deepEqual([GS.current.state, key('Tab')], ['pause', false]);
  GS.app.startDemo(); GS.tick(1);
  assert.deepEqual([GS.current.state, key('Tab')], ['demo', false]);
});

test('the mouse is out of play while both have the keyboard or a pad each, and the first player\'s beside one pad', async () => {
  const m = await match(), { p1, p2, pads, pad, mouse, GS } = m;
  const click = button => { mouse('pointermove', 200, 60); mouse('pointerdown', 201, 60, button); GS.tick(2); mouse('pointerup', 201, 60, button); GS.tick(12); };
  const hints = () => GS.screens.play.legend('normal').pc;
  click(0); click(2);
  assert.deepEqual([p1.stats.shots, p1.weapon], [0, 'normal']);
  assert.doesNotMatch(hints(), /クリック|コントローラー|スティック/);
  pads.push(pad()); take(m, pads[0]);
  assert.match(hints(), /左クリック.*2P.*コントローラー/);
  click(0); click(2);
  assert.deepEqual([p1.stats.shots, p1.weapon, p2.stats.shots, p2.weapon], [1, 'splash', 0, 'normal']);
  // the pointer over the other view aims at the last row of the first player's
  mouse('pointermove', 120, 180); GS.tick(1);
  assert.equal(m.v.userAim.y, 109 - 32 + m.v.views[0].cam.y);
  pads[0].axes[0] = -1; const x2 = p2.x; GS.tick(10); pads[0].axes[0] = 0;
  assert.ok(p2.x < x2);
  pads.push(pad()); take(m, pads[1]);
  assert.doesNotMatch(hints(), /クリック|WASD/);
  click(0);
  assert.equal(p1.stats.shots, 1);
  pads[0].axes[0] = 1; const x1 = p1.x; GS.tick(10); pads[0].axes[0] = 0;
  assert.ok(p1.x > x1, 'of two pads the first is the first player\'s');
});

test('a pad that goes away in mid match pauses it: the one left does not take over the other player', async () => {
  const m = await match(), { GS, pads, pad, p1, p2 } = m, hints = [];
  GS.shell.syncLegend = () => hints.push(GS.input.padCount);
  const esc = n => { hold(m, 'Escape', 1); GS.tick(n); };
  pads.push(pad()); take(m, pads[0]);
  pads.push(pad()); take(m, pads[1]);
  assert.deepEqual([hints, GS.current.state], [[1, 2], 'normal'], 'one that comes only changes the hints');
  const [first, second] = pads;
  first.axes[0] = 1; GS.tick(5);
  const at = [p1.x, p2.x];
  pads.pop(); GS.tick(20);
  assert.deepEqual([GS.current.state, p1.x, p2.x], ['pause', ...at]);
  pads.push(second); esc(30);
  assert.equal(GS.current.state, 'normal');
  assert.ok(p1.x > at[0] && p2.x === at[1], 'back again, each has their own player');
  // one that went while it was paused: the match goes on with the pads in hand
  esc(20); pads.pop(); esc(30);
  assert.equal(GS.current.state, 'normal');
});

test('each view follows its own player and keeps them, with their tag, inside its rows', async () => {
  const m = await match(), { v, GS, pads, pad } = m, rows = [];
  assert.deepEqual(v.views.map(w => [w.y0, w.y1, w.id, w.follow, w.team]), [[32, 109, 0, 0, 'blue'], [113, 190, 3, 3, 'orange']]);
  const watch = n => {
    for (let i = 0; i < n; i++) {
      GS.tick(1);
      for (const w of v.views) {
        const a = v.actors[w.id], x = a.x - w.cam.x, y = a.y - w.cam.y;
        assert.ok(x >= 9 && x <= 247, `player ${w.p + 1} at column ${x}`);
        // (at the map's own top and bottom edges the camera stops, and the player goes on)
        assert.ok(y >= 20 && y <= 65 || w.cam.y === 0 && y < 20 || w.cam.y === 162 && y > 65, `player ${w.p + 1} at row ${y}`);
        rows.push(y);
      }
    }
  };
  for (const pair of [['KeyW', 'ArrowDown'], ['KeyD', 'ArrowLeft'], ['KeyS', 'ArrowUp'], ['KeyA', 'ArrowRight'], ['KeyS', 'ArrowLeft'], ['KeyD', 'ArrowUp']]) {
    pair.forEach(k => m.key(k));
    watch(90);
    pair.forEach(k => m.key(k, false));
  }
  // running backwards (the dash item): the way they aim pulls the camera the other way
  pads.push(pad()); pads.push(pad());
  m.p1.buffs.dash = m.p2.buffs.dash = 9;
  for (const way of [-1, 1, -1]) {
    pads.forEach((p, i) => { p.axes = [0, i ? -way : way, 0, i ? way : -way]; });
    watch(80);
  }
  assert.ok(Math.max(...rows) - Math.min(...rows) > 30, 'they were up and down their views');
});

test('the field is drawn once for each view, every layer clipped to its rows; one player\'s is drawn once', async () => {
  const drawn = async search => {
    const m = await match(search), calls = { bg1: [], bg2: [], obj: [] }, L = { hud: m.GS.frameCanvas.getContext('2d') };
    for (const [name, seen] of Object.entries(calls)) {
      L[name] = new Proxy({ measureText: s => ({ width: s.length * 8 }) }, { get: (o, k) => (k in o ? o[k] : (...args) => { seen.push([k, ...args]); }) });
    }
    m.GS.screens.play.draw(L, 1);
    // each layer's clips, by the rect before them
    const clips = Object.values(calls).map(seen => seen.flatMap((c, i) => (c[0] === 'clip' ? [seen[i - 1]] : [])));
    return { clips, maps: calls.bg1.filter(c => c[0] === 'drawImage' && c[1] === m.GS.mapCanvas('tutorial', 1 / 3)).map(c => c.slice(2)), v: m.v };
  };
  const two = await drawn(VERSUS), [a, b] = two.v.views, rows = [['rect', 0, 32, 256, 78], ['rect', 0, 113, 256, 78]];
  assert.deepEqual(two.clips, [rows, rows, rows]);
  assert.deepEqual(two.maps, [[-a.cam.x, 32 - a.cam.y], [-b.cam.x, 113 - b.cam.y]]);
  const one = await drawn('?seed=11&power=1');
  assert.deepEqual([one.v.views, one.clips, one.maps], [null, [[], [], []], [[-one.v.cam.x, 32 - one.v.cam.y]]]);
});

test('a hit shows in the view of the player it hit, and a knock-out says who did it to whom, in their team\'s colour', async () => {
  for (const [by, on, code, line] of [[0, 1, 'KeyF', ['1Pが 2Pを たおした!', 'blue']], [1, 0, 'Enter', ['2Pが 1Pを たおした!', 'orange']]]) {
    const m = await match(), { v, GS } = m, P = [m.p1, m.p2];
    GS.tick(110);   // (the start line goes)
    Object.assign(m.p1, OPEN); Object.assign(m.p2, { x: OPEN.x + 90, y: OPEN.y });   // face to face, as they start
    hold(m, code, 2);
    let n = 0;
    while (P[on].hp === 100 && n++ < 60) GS.tick(1);
    assert.ok(P[on].hp < 100, 'the shot lands');
    assert.ok(v.views[on].wedge && GS.state.frame - v.views[on].hitAt <= 1);
    assert.deepEqual([v.views[by].wedge, v.views[by].hitAt, v.wedge], [null, -99, null]);
    P[on].hp = 1;
    GS.tick(40);
    m.key(code);
    const said = lines(m, 160);
    m.key(code, false);
    assert.equal(P[on].alive, false);
    assert.deepEqual(said, [line], 'and no other line');
    await fitsRom(line[0]);
  }
});

test('when the two knock each other out, or one strike of lightning both, neither line is lost', async () => {
  const m = await match(), told = (r, n) => lines(r, n).filter(([s]) => /たおした|おちた/.test(s)).sort();
  Object.assign(m.p1, OPEN, { hp: 1 }); Object.assign(m.p2, { x: OPEN.x + 90, y: OPEN.y, hp: 1 });
  m.key('KeyF'); m.key('Enter');
  assert.deepEqual(told(m, 300), [['1Pが 2Pを たおした!', 'blue'], ['2Pが 1Pを たおした!', 'orange']]);
  const r = await match(VERSUS + '&lab=rain', { stage: 'rain' });
  for (const p of [r.p1, r.p2]) { p.hp = 0; p.alive = false; }
  r.g.rain.strikes.push({ id: 99, at: r.g.time, x: 600, y: 360, r: 60, hit: [0, 3], down: [0, 3] });
  assert.deepEqual(told(r, 300), [['1Pに かみなりが おちた', 'std'], ['2Pに かみなりが おちた', 'std']]);
});

test('a mark at the edge of a view is beside the player it is for, never on them', async () => {
  const m = await match(), { v, GS } = m, spr = GS.spr;
  for (const w of v.views) for (const dy of [-1, 1]) for (let row = 21; row <= 64; row++) for (const x of [12, 100, 200, 243]) {
    // who hit them, and an enemy, straight above or below, just outside the view
    const a = v.actors[w.id], foe = v.actors[w.p ? 1 : 4], marks = [], y = row + w.y0;
    Object.assign(w.cam, { x: 70, y: 80 });
    Object.assign(a, { x: 70 + x, y: 80 + row });
    Object.assign(foe, { x: 70 + x, y: 80 + (dy > 0 ? 98 : -20) });
    w.wedge = { real: true, t0: v.f, dx: 0, dy, id: w.id };
    GS.spr = (c, name, ...at) => { if (/^edge_/.test(name) && at[1] >= w.y0 && at[1] <= w.y1) marks.push([name, ...at]); return spr(c, name, ...at); };
    GS.render();
    GS.spr = spr; w.wedge = null;
    for (const name of ['edge_hit', 'edge_near_v']) assert.ok(marks.some(k => k[0] === name), name + ' is drawn');
    for (const [name, mx, my] of marks) {
      const size = name === 'edge_hit' ? 16 : 8;
      assert.ok(mx >= x + 8 || mx + size <= x - 8 || my >= y + 8 || my + size <= y - 8, `${name} at ${mx},${my}, the player at ${x},${y}`);
      assert.ok(mx >= 8 && mx + size <= 248 && my + size - 1 <= w.y1);
    }
  }
});

test('the countdown\'s numbers and GO! never cover the text above them', async () => {
  const m = await match(VERSUS, { frames: 1 }), { GS, v } = m, { banner, text16 } = GS;
  let text, big, both = 0;
  GS.text16 = (c, s, x, y, o) => { text.push(y + 16); return text16(c, s, x, y, o); };
  GS.banner = (c, s, x, y, o) => { if (y > 32) big.push(y); return banner(c, s, x, y, o); };   // (not the HUD's clock)
  for (; v.f < 250; GS.tick(1)) {
    text = []; big = []; GS.render();
    if (!text.length || !big.length) continue;
    assert.ok(Math.min(...big) >= Math.max(...text), `frame ${v.f}`);
    both++;
  }
  assert.equal(both, 180, 'a number and the text, from the 3 to GO!');
});

test('the pause map draws each player\'s view as a whole frame, wherever it is', async () => {
  const m = await match(), { GS, v } = m, rect = GS.rect;
  hold(m, 'Escape', 1); GS.tick(20);
  assert.equal(GS.current.state, 'pause');
  for (let y = 0; y <= 162; y++) {
    const rows = { self: [], self2: [] };
    v.views.forEach(w => { w.cam.y = y; });
    GS.rect = (c, rx, ry, rw, rh, col) => { if (rw === 77 && rh === 1 && rows[col]) rows[col].push(ry); return rect(c, rx, ry, rw, rh, col); };
    GS.render();
    GS.rect = rect;
    // (the map: rows 64-135)
    for (const [top, bottom] of Object.values(rows)) assert.ok(top >= 64 && bottom === top + 23 && bottom <= 135, `rows ${top}-${bottom} at ${y}`);
  }
});

test('once a player is down their view watches a living team mate, and says so', async () => {
  const m = await match(), { v, g, GS, p1, p2 } = m;
  const fell = a => { g.knockOut(a); GS.tick(8); };   // (past the hit stop)
  fell(p2);
  assert.deepEqual(v.views.map(w => w.follow), [0, 4]);
  assert.deepEqual(strings(m).filter(s => /WATCH/.test(s)), ['2P WATCH REN']);
  assert.equal(GS.current.state, 'normal', 'the other plays on');
  fell(g.actors[4]);
  assert.equal(v.views[1].follow, 5);
  // R sits among the first player's keys: it restarts only once nobody plays
  const { round } = GS.app;
  hold(m, 'KeyR', 1);
  assert.equal(GS.app.round, round);
  fell(p1);
  assert.equal(GS.current.state, 'spectate');
  assert.deepEqual(v.views.map(w => w.follow), [1, 5]);
  assert.deepEqual(strings(m).filter(s => /WATCH/.test(s)), ['1P WATCH AO', '2P WATCH NAGI']);
  hold(m, 'KeyR', 1);
  assert.equal(GS.app.round, round + 1);
});

test('a decided match names the winning team, dims the loser\'s view and hands over a win; a draw does neither', async () => {
  const cases = [
    [0, '全滅', 'end-final', 'FINAL SPLASH!', 'ブルーチームの かち!', [[113, 78]], 'win-1', { p1: 1, p2: 0, draw: 0 }],
    [1, '全滅', 'end-final', 'FINAL SPLASH!', 'オレンジチームの かち!', [[32, 78]], 'win-1', { p1: 0, p2: 1, draw: 0 }],
    [1, '陣地を30秒確保', 'end-set', 'GAME SET!', 'オレンジチームの かち!', [[32, 78]], 'win-1', { p1: 0, p2: 1, draw: 0 }],
    [0, 'タイムアップ', 'end-timeup', 'TIME UP!', 'ブルーチームの かち!', [[113, 78]], 'win-1', { p1: 1, p2: 0, draw: 0 }],
    [null, 'タイムアップ', 'end-draw', 'DRAW GAME', '確保タイム どうてん', [], 'draw-1', { p1: 0, p2: 0, draw: 1 }],
  ];
  for (const [winner, reason, state, banner, sub, rows, next, tally] of cases) {
    const m = await match(), { g, GS } = m;
    Object.assign(g, { state: 'ended', winner, reason });
    GS.tick(75);
    assert.deepEqual([GS.current.state, m.v.endE.banner], [state, banner]);
    assert.deepEqual(darkened(m), rows);
    assert.ok(strings(m).includes(sub), sub);
    let n = 0;
    while (GS.current.id === 'play' && n++ < 400) GS.tick(1);
    assert.deepEqual([GS.current.id, GS.current.state], ['result', next]);
    assert.deepEqual([GS.app.session.vs, m.store.size], [tally, 0], 'counted, and nothing saved');
  }
});

test('the lines of a versus match fit the ROM\'s text and its windows', async () => {
  const play = await source('js/play.js');
  const list = name => [...play.match(new RegExp('\\b' + name + ': \\[([^\\]]+)\\]'))[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  const rule = list('vsRule'), wins = list('vsWin');
  assert.deepEqual([rule.length, wins.length], [1, 2]);
  await fitsRom(rule[0]);
  for (const line of wins) await fitsRom(line, 'the end banner', 202);   // (inside the frame of its window)
});
