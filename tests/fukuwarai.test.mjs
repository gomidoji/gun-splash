// The fukuwarai lab stage (くしゃみのふくわらい): the loose parts of the face (shots slide them, bodies push them, they stop
// shots) and the nose that sneezes everybody away; the rules (game.mjs), then the same on the play screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COOP, CONFIG, FACE_RULES, Game, LAB_STAGES, STAGES, ZONE } from '../src/game.mjs';
import { advance, alike, centerOf, conserved, evenBots, fitsRom, loadPage, near, quietGame, soloBot, source, texts, ticks } from './helpers.mjs';

const { sneezes, warn, air, blasts, drip, push, pace, fan } = FACE_RULES;
// a quiet match with everybody parked along the edges, the parts too but `keep`, which lies with its middle at (x, y)
function scene(keep = null, x = 600, y = 300, ...more) {
  const g = quietGame(3, 'fukuwarai', ...more);
  g.actors.forEach((a, i) => Object.assign(a, { x: a.team ? 1150 : 50, y: (a.team ? 500 : 300) + (i % 3) * 60 }));
  g.face.parts.forEach((p, i) => Object.assign(p, { x: 60 + i * 180, y: 40 }));
  const p = g.face.parts.find(q => q.kind === keep);
  if (p) Object.assign(p, { x: x - p.w / 2, y: y - p.h / 2 });
  return { g, p, you: g.actors[0], foe: g.actors[3] };
}

test('fukuwarai: the only stage with a face; its parts lie as each other\'s 180° images, clear of walls and pumps', () => {
  for (const s of [...STAGES, ...LAB_STAGES]) assert.equal(!!new Game(1, s.id).face, s.id === 'fukuwarai', s.id);
  const g = new Game(1, 'fukuwarai'), { parts } = g.face;
  assert.deepEqual(parts.map(p => p.kind), ['brow', 'brow', 'eye', 'eye', 'mouth', 'beard']);
  for (let i = 0; i < 6; i += 2) {
    const [p, q] = [parts[i], parts[i + 1]];
    assert.deepEqual([q.x, q.y, q.w, q.h], [1200 - p.x - p.w, 720 - p.y - p.h, p.w, p.h]);
  }
  for (const p of parts) {
    assert.ok(g.partFits(p, p.x, p.y), p.kind);
    assert.ok(![...g.taps, ...g.actors].some(t => g.partOverlap({ x: t.x, y: t.y, air: 0 }, p)), p.kind);
  }
});

test('fukuwarai: a part stops a shot and slides on along it, by the gun\'s push', () => {
  for (const [weapon, n] of [['normal', 1], ['splash', 5], ['long', 1]]) {
    const { g, p, you, foe } = scene('eye'), x = p.x;
    Object.assign(you, { x: 500, y: 300, aim: 0, weapon });
    Object.assign(foe, { x: 720, y: 300 });
    ticks(g, weapon === 'long' ? 49 : 1, { aim: 0, shoot: true });
    advance(g, 1.5, { aim: 0 });
    assert.equal(you.stats.shots, 1, weapon);
    const slid = p.x - x, most = push[weapon] * n;
    assert.ok(slid > most * .9 && slid < most * 1.08, `${weapon}: ${slid}`);
    assert.equal(foe.hp, 100, 'whoever is behind it is safe');
    assert.ok(!g.clearPath(you, foe) && g.clearPath(you, foe, 14), 'it hides them, but no body is stopped');
    conserved(g);
  }
});

test('fukuwarai: walking into a part pushes it ahead, slower than walking', () => {
  const { g, p, you } = scene('brow', 500, 300);
  Object.assign(you, { x: 400, y: 300 });
  advance(g, 2, { x: 1, aim: 0 });
  assert.ok(you.pushing && !p.flat);
  assert.ok(Math.abs(p.x - you.x - CONFIG.radius) < 4, 'the part is right in front');
  const x = you.x;
  advance(g, .5, { x: 1, aim: 0 });
  assert.ok(Math.abs((you.x - x) / .5 - CONFIG.speed * pace) < 6, `${(you.x - x) * 2} px/s`);
});

// how far actor 0, right behind part `kind` and walking at `walk`, gets in 1.5 s against `guns` normal guns
function against(kind, walk, guns) {
  const { g, p, you } = scene(kind, 500, 360), foes = g.actors.slice(3, 3 + guns), x = p.x - 14;
  Object.assign(you, { x, y: 360 });
  foes.forEach((a, i) => Object.assign(a, { x: 760, y: 360 + (i - (guns - 1) / 2) * 30 }));
  g.botControl = a => ({ x: 0, y: 0, aim: Math.atan2(centerOf(p).y - a.y, centerOf(p).x - a.x), shoot: foes.includes(a) });
  for (let i = 0; i < 90; i++) {
    for (const a of foes) a.water = 100;
    ticks(g, 1, { x: walk, aim: 0 });
    assert.ok(!p.flat);
  }
  assert.equal(you.hp, 100);
  return you.x - x;
}
test('fukuwarai: shots at a held part shove its holder back: walking on wins against one gun, not against three', () => {
  for (const kind of ['brow', 'eye', 'mouth']) {
    const [none, one, two, three] = [0, 1, 2, 3].map(n => against(kind, 1, n));
    assert.ok(none > 150 && one > 40 && one < none - 50, `${kind}: ${none}, ${one}`);
    assert.ok(Math.abs(two) < 30 && three < -30, `${kind}: ${two}, ${three}`);
    assert.ok(against(kind, 0, 1) < -40 && against(kind, .03, 3) < -100, 'nor does a slight lean hold it');
  }
});

test('fukuwarai: a part stays in front of the one who pushes it, slantwise too', () => {
  for (const kind of ['brow', 'eye', 'beard']) for (const deg of [10, 20, 45]) {
    const { g, p, you } = scene(kind, 420, 330), to = deg * Math.PI / 180;
    Object.assign(you, { x: p.x - 14, y: 330 });
    for (let i = 0; i < 90; i++) {
      ticks(g, 1, { x: Math.cos(to), y: Math.sin(to), aim: 0 });
      assert.ok(!g.clearPath(you, { x: you.x + 300, y: you.y }), `${kind}, ${deg}°, tick ${i}`);
    }
  }
});

test('fukuwarai: the beam and a late sneeze carry a body off with the part it touches', () => {
  const { g, p, you, foe } = scene('eye', 500, 360), x = p.x - 14;
  Object.assign(you, { x, y: 360 });
  Object.assign(foe, { x: 760, y: 360, weapon: 'long', water: 100 });
  g.botControl = a => ({ x: 0, y: 0, aim: Math.PI, shoot: a === foe && !a.stats.shots });
  for (let i = 0; i < 120; i++) { ticks(g, 1, { aim: 0 }); assert.ok(!p.flat); }
  assert.ok(you.x < x - push.long * .9, `the beam: ${x - you.x}`);
  assert.equal(you.hp, 100);
  const s = scene('eye', 330, 360), at = s.p.x - 14;
  Object.assign(s.you, { x: at, y: 360 });
  s.g.face.sneezed = blasts.length;
  s.g.face.at = .01;
  advance(s.g, 1);
  assert.ok(s.you.x < at - 60 && Math.abs(s.p.x - s.you.x - 14) < 1, `the sneeze: ${at - s.you.x}`);
});

test('fukuwarai: a body between two parts passes the push on to the next one', () => {
  const { g, p, you } = scene('eye', 400, 360), q = g.face.parts.find(o => o.kind === 'brow');
  Object.assign(you, { x: p.x + p.w + 14, y: 360 });
  Object.assign(q, { x: you.x + 14, y: 340 });
  const x = q.x;
  p.vx = 60 * FACE_RULES.glide;
  for (let i = 0; i < 60; i++) { ticks(g, 1, { aim: 0 }); assert.ok(!p.flat && !q.flat); }
  assert.ok(q.x > x + 40, `${q.x - x}`);
});

test('fukuwarai: one against one a part stands still, two against one it goes', () => {
  const { g, p, you, foe } = scene('eye', 600, 300), mate = g.actors[1];
  Object.assign(you, { x: 600 - p.w / 2 - 15, y: 300 });
  Object.assign(foe, { x: 600 + p.w / 2 + 15, y: 300 });
  g.botControl = a => ({ x: a === foe ? -1 : a === mate ? 1 : 0, y: 0, aim: a.aim, shoot: false });
  Object.assign(mate, { x: 60, y: 300 });
  mate.alive = false;
  const x = p.x;
  advance(g, 1, { x: 1, aim: 0 });
  assert.ok(Math.abs(p.x - x) < 3, `${p.x - x}`);
  mate.alive = true;
  Object.assign(mate, { x: you.x - 2, y: 329 });
  Object.assign(you, { y: 299 });
  const y = p.x;
  advance(g, 1, { x: 1, aim: 0 });
  assert.ok(p.x - y > 25, `${p.x - y}`);
});

test('fukuwarai: a part that cannot give way is walked over, and lies flat till they are off it', () => {
  const { g, p, you, foe } = scene('eye');
  Object.assign(p, { x: CONFIG.width - 30 - p.w, y: 330 });   // at the arena edge
  Object.assign(you, { x: p.x - 20, y: 360 });
  Object.assign(foe, { x: 800, y: 360 });
  advance(g, .5, { x: 1, aim: 0 });
  assert.ok(you.x > p.x + 10 && p.flat, 'on it');
  assert.ok(g.clearPath(you, foe), 'it hides nobody');
  you.hp = 100;
  g.botControl = a => ({ x: 0, y: 0, aim: 0, shoot: a === foe });
  advance(g, 1.2, { aim: 0 });
  assert.ok(you.hp < 100, 'nor does it stop a shot');
  advance(g, 1.5, { x: -1, aim: 0 });
  assert.ok(!p.flat);
});

test('fukuwarai: the nose draws the parts in, then blows everybody near it away, unhurt, and the parts too', () => {
  const { g, p, you, foe } = scene('eye', 720, 360);
  Object.assign(p, { x: 740 });
  const [r, land, far] = blasts[0], from = p.x, big = g.puddles.slice(2).map(q => q.water);
  advance(g, sneezes[0] - warn);
  near(p.x, from);
  advance(g, warn - .1);
  assert.ok(p.x < from - 40, `drawn in by ${from - p.x}`);
  Object.assign(you, { x: 560, y: 360 });
  Object.assign(foe, { x: ZONE.x + r + 10, y: 440 });
  const foeAt = { x: foe.x, y: foe.y }, partAt = p.x;
  advance(g, .12);
  assert.equal(g.face.sneezed, 1);
  assert.ok(you.air > 0 && you.air <= air);
  near(you.x, ZONE.x - land);
  assert.deepEqual([you.hp, you.airFrom.x, you.firing, foe.air], [100, 560, false, 0]);
  near(foe.x, foeAt.x);
  assert.deepEqual(g.puddles.slice(2).map((q, i) => Math.round(q.water - big[i])), [drip, drip]);
  advance(g, 1);
  assert.equal(you.air, 0);
  assert.ok(p.x > partAt + far * .8, 'the part is gone too');
  assert.equal(g.face.at, sneezes[1]);
  conserved(g);
});

test('fukuwarai: parts lying on each other are flung apart, each team\'s side alike', () => {
  const { g } = scene(), h = scene().g, spread = (m, side) => {
    m.face.parts.forEach(p => Object.assign(p, { x: 600 + side * 90 - p.w / 2, y: 360 + side * 40 - p.h / 2 }));
    m.sneeze([]);
    return m.face.parts.map(p => Math.atan2(side * p.vy, side * p.vx));
  };
  const ways = spread(g, 1).sort((a, b) => a - b), back = spread(h, -1).sort((a, b) => a - b);
  ways.forEach((a, i) => { near(a, back[i]); if (i) assert.ok(a - ways[i - 1] > fan * .9, `${a - ways[i - 1]}`); });
});

test('fukuwarai: the sneezes come faster and reach further; the last one leaves time for no more', () => {
  const gaps = sneezes.map((t, i) => t - (sneezes[i - 1] ?? 0));
  assert.ok(gaps.every((d, i) => d > warn && (!i || d <= gaps[i - 1])));
  assert.ok(blasts.every((b, i) => b[0] > ZONE.r && b[1] > b[0] && (!i || b.every((n, j) => n >= blasts[i - 1][j]))));
  const { g } = scene();
  advance(g, 89.5);
  assert.deepEqual([g.face.sneezed, g.face.at], [sneezes.length, null]);
});

test('fukuwarai: co-op: a sneeze never blows the two players out of the leash', () => {
  for (const [ax, bx] of [[540, 660], [330, 860], [598, 602]]) {
    const { g } = scene(null, 0, 0, 2), [a, b] = g.actors;
    g.face.sneezed = blasts.length;
    g.face.at = 1;
    Object.assign(a, { x: ax, y: 360 });
    Object.assign(b, { x: bx, y: 360 });
    advance(g, 1.1, [{}, {}]);
    assert.ok(a.air && b.air);
    assert.ok(Math.abs(a.x - b.x) <= COOP.leashX + 1e-6 && Math.abs(a.y - b.y) <= COOP.leashY + 1e-6, `${a.x} ${b.x}`);
  }
});

test('fukuwarai: whatever two players do, bodies and parts stay where they can be, and the water adds up', () => {
  for (const [seed, players, versus] of [[1, 1, false], [2, 2, false], [3, 2, true]]) {
    const g = new Game(seed, 'fukuwarai', players, versus), rnd = (n => () => (n = n * 16807 % 2147483647) / 2147483647)(seed + 9);
    g.start();
    const input = [{}, {}];
    for (let i = 0; i < 60 * 45 && g.state === 'playing'; i++) {
      if (i % 20 === 0) for (const c of input) Object.assign(c, { x: rnd() * 2 - 1, y: rnd() * 2 - 1, aim: rnd() * 6.3, shoot: rnd() < .5 });
      g.update(i % 7 ? 1 / 60 : 1 / 25, players === 2 ? input : input[0]);
      for (const a of g.actors) if (a.alive) assert.ok(g.validPosition(a.x, a.y), `${a.name} at ${a.x}, ${a.y}`);
      for (const p of g.face.parts) {
        assert.ok(g.partFits(p, p.x, p.y) && Number.isFinite(p.vx + p.vy), `${p.kind} at ${p.x}, ${p.y}`);
        assert.equal(g.shut.includes(p), !p.flat);
      }
    }
    conserved(g);
  }
});

test('fukuwarai: a bot shoots a part into the enemy hidden behind it', () => {
  const { g, p, foe } = scene('eye', 500, 300), bot = g.actors[1], x = p.x;
  delete g.botControl;
  soloBot(g, bot, c => ({ ...c, x: 0, y: 0 }));
  Object.assign(bot, { x: 420, y: 300 });
  Object.assign(foe, { x: 580, y: 300 });
  advance(g, 1.5);
  assert.ok(bot.stats.shots > 0 && p.x > x + 5);
});

test('fukuwarai: a match started mirrored stays mirrored, parts and all', () => {
  const g = new Game(1, 'fukuwarai'), { parts } = g.face;
  g.actors[0].human = false;
  evenBots(g);
  g.start();
  for (let f = 1; f <= 30 * 60 && g.state === 'playing'; f++) {
    g.update(1 / 60, {});
    for (let r = 0; r < 3; r++) alike(g.actors[r], g.actors[3 + r], `${g.time.toFixed(2)} s, role ${r}`);
    for (let i = 0; i < 6; i += 2) {
      const [c, d] = [centerOf(parts[i]), centerOf(parts[i + 1])];
      assert.ok(Math.hypot(c.x + d.x - 1200, c.y + d.y - 720) < .01, `${parts[i].kind} at ${g.time.toFixed(2)} s`);
    }
  }
  assert.ok(g.face.sneezed >= 2);
});

// ---------------------------------------------------------------- the play screen
// a match decided at once, as far as its New Year's card
function decide(GS, won) {
  GS.app.startRound('fukuwarai');
  GS.tick(300);
  for (const a of GS.app.game.actors) if (a.team === (won ? 1 : 0)) Object.assign(a, { alive: false, hp: 0 });
  for (let i = 0; i < 300 && GS.current.id !== 'result'; i++) GS.tick(1);
  assert.deepEqual([GS.current.state, GS.screens.result._debug().page], [won ? 'win-1' : 'lose-1', 0]);
}

test('fukuwarai, on screen: its lines fit; one, two and versus players: breath, sneeze, pause and result draw', async () => {
  const play = await source('js/play.js');
  for (const line of ['まゆも くちも うつと すべる!', 'からだで おして たてに しろ!', 'ひつじが はなを くすぐる!']) {
    assert.ok(play.includes(`'${line}'`), line);
    await fitsRom(line, 'fukuwarai');
  }
  for (const search of ['', '&players=2', '&players=2&vs=1']) {
    const { GS, key } = await loadPage(`?lab=fukuwarai&seed=11&power=1${search}`), { play: screen } = GS.screens, { draw } = screen, heard = [];
    GS.sfx = name => heard.push(name);
    GS.app.startRound('fukuwarai');
    const g = GS.app.game, until = t => { screen.draw = () => {}; while (g.time < t - 1e-9) GS.tick(1); screen.draw = draw; GS.render(); };
    g.botControl = a => ({ x: 0, y: 0, aim: a.aim, shoot: false });
    until(.1);
    const v = GS.PLAY.LS.v;
    assert.equal(v.face.parts.length, 6);
    assert.equal(v.face.left, null);
    const p = g.face.parts.find(q => q.kind === 'mouth'), mate = g.actors[2];
    Object.assign(mate, { x: p.x - 40, y: p.y + p.h / 2 });
    g.botControl = a => ({ x: 0, y: 0, aim: a === mate ? 0 : a.aim, shoot: a === mate && !a.stats.shots });
    until(.6);
    assert.ok(heard.includes('slide'));
    until(sneezes[0] - 1);
    assert.ok(Math.abs(v.face.left - 1) < .02);
    g.actors.slice(0, 3).forEach((a, i) => Object.assign(a, { x: 570, y: 330 + i * 30 }));
    until(sneezes[0] + .1);
    assert.deepEqual([v.face.left, v.face.blown], [null, blasts[0][0]]);
    assert.ok(v.f - v.face.f0 < 10);
    assert.ok(v.actors[0].hop > 0);
    assert.deepEqual(['baa', 'sniff', 'sneeze', 'toss'].map(name => heard.filter(s => s === name).length), [1, 2, 1, 1]);
    assert.equal(GS.screens.play.bgm('normal'), 'newyear');
    key('Escape'); GS.tick(30); key('Escape', false);
    assert.equal(GS.current.state, 'pause');
    GS.render();
    key('Escape'); GS.tick(30); key('Escape', false);
    for (const a of g.actors) if (a.team) Object.assign(a, { alive: false, hp: 0 });
    GS.tick(200);
    // the New Year's card with the face as it ended; a key turns it over to page 1, and it does not come back
    const { _debug: page } = GS.screens.result, press = () => { key('Enter'); GS.tick(1); key('Enter', false); GS.tick(12); };
    assert.deepEqual([GS.current.id, GS.current.state, page().page], ['result', 'win-1', 0]);
    assert.deepEqual(GS.app.resultSnapshot().face.map(p => [p.kind, p.x, p.y]), g.face.parts.map(p => [p.kind, p.x, p.y]));
    press();                                             // (the first one finishes the page)
    assert.deepEqual([page().page, page().et >= 176], [0, true]);
    const lines = texts(GS).filter(t => t.name === 'text16' && t.y0 > 172);
    assert.equal(lines.map(t => t.s).join(''), 'ことしもよろしくです〜!2027なまえをいれてね');
    assert.ok(lines.every(t => t.x1 < 188));            // (clear of the sheep)
    press();
    assert.deepEqual([GS.current.state, page().page], ['win-1', 1]);
    GS.render(); press(); press();
    assert.deepEqual([GS.current.state, page().page], ['win-2', 2]);
  }
  // the stage's card: another face every 2 s, slid to in 14 frames
  const { GS } = await loadPage('?lab=fukuwarai&power=1'), { sneezes: moved } = GS.fuku, faces = new Set();
  GS.fuku.sneezes = (...args) => { const list = moved(...args); faces.add(JSON.stringify(list)); return list; };
  GS.go('title', 'lab');
  for (let i = 0; i < 6; i++) GS.tick(60);
  assert.ok(faces.size > 2 * 14, `${faces.size}`);
});

test('fukuwarai, on screen: the card comes first after a loss too, turns by itself, and R starts again from it', async () => {
  const { GS, key } = await loadPage('?lab=fukuwarai&seed=11&power=1'), { _debug: page } = GS.screens.result, heard = [];
  GS.sfx = name => heard.push(name);
  GS.screens.play.draw = () => {};
  decide(GS, false);
  heard.length = 0;
  GS.tick(650);
  assert.deepEqual([page().page, ...['baa', 'msg'].map(name => heard.filter(s => s === name).length)], [0, 1, 1]);
  GS.tick(20);
  assert.deepEqual([GS.current.state, page().page], ['lose-1', 1]);
  GS.state.reduced = true;
  decide(GS, false);
  GS.tick(41);
  assert.ok(page().et >= 176);
  key('KeyR'); GS.tick(1); key('KeyR', false); GS.tick(40);
  assert.deepEqual([GS.current.id, GS.current.state], ['play', 'countdown']);
});

// ---------------------------------------------------------------- the name on the card
const kana = [[0x3041, 0x3096], [0x30A1, 0x30FA]].flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCharCode(a + i)));

test('fukuwarai, the card\'s name: kana, letters and signs the ROM has, as many as fit before the sheep', async () => {
  const { GS } = await loadPage(), { tidy } = GS.fuku;
  for (const [typed, name, no = '', long = false] of [
    ['やまだ はなこ', 'やまだ はなこ'], ['  Yamada\u3000Hanako 27  ', 'Yamada Hanako 27'], ['', ''], [' \u3000 ', ''],
    ['ＧＯＭＩ ２０２７！', 'GOMI 2027!'], ['ﾔﾏﾀﾞ ﾊﾟﾊﾟ', 'ヤマダ パパ'], ['か\u3099き\u3099', 'がぎ'],   // full-width letters; half-width kana; marks apart
    ['O\u2019Hara \u201cM\u201d', 'O\'Hara "M"'], ['ワ\uff5eイ♪♥\ufe0f', 'ワ〜イ♪♥'],
    ['山田はなこ', 'はなこ', '山'], ['ひつじ🐑さん', 'ひつじさん', '🐑'], ['水中', '', '水'],               // (no kanji, not even the ROM's own)
    ['ごみどうじいちどう', 'ごみどうじいちど', '', true], ['Yamada Hanako 275', 'Yamada Hanako 27', '', true], ['あいうえおかき Yo', 'あいうえおかき Y', '', true],
  ]) assert.deepEqual(tidy(typed), { name, no, long }, typed);
  for (const ch of kana) assert.deepEqual(tidy(ch), { name: ch, no: '', long: false }, ch);
});

test('fukuwarai, the card asks for a name: written on it as it is typed, kept for the next card, never saved', async () => {
  const { GS, key, mouse, store, frame } = await loadPage('?lab=fukuwarai&seed=11&power=1'), { result } = GS.screens, page = result._debug;
  const asked = [], said = [], saved = JSON.stringify([...store]);
  Object.assign(GS.shell, { askName: a => asked.push(a), say: s => said.push(s) });
  GS.screens.play.draw = () => {};
  const line = () => texts(GS).find(t => t.name === 'text16' && t.y0 > 190 && t.s !== '2027');
  const click = (x, y, held = 2) => { mouse('pointerdown', x, y); GS.tick(held); mouse('pointerup', x, y); result.click(); GS.tick(1); };
  const spot = [90, 203], words = 'なまえをいれてね';
  await fitsRom(words, 'the card', 128);
  decide(GS, true);
  assert.deepEqual([result.deck('win-1').type, typeof result.deck('win-1').name], ['next', 'function']);
  assert.match(result.legend('win-1').pc, /N：/);
  // a click that only finishes the page opens nothing; then the name and the words that ask for one take turns
  GS.tick(60);
  click(...spot);
  assert.deepEqual([page().et >= 176, page().page, asked.length, line().s], [true, 0, 0, 'Gomidoji']);
  const seen = [];
  while (page().et < 650) { GS.tick(1); if (seen.at(-1) !== line().s) seen.push(line().s); }
  assert.deepEqual(seen, ['Gomidoji', words, 'Gomidoji', words, 'Gomidoji']);
  assert.ok(said.includes('なまえを いれてね'));
  // a click on it opens the window and does not turn the page; from then on it asks no more, and waits
  click(...spot);
  assert.deepEqual([asked.length, asked[0].name, asked[0].hint, page().page], [1, '', 'Gomidoji', 0]);
  assert.equal(asked[0].type('やまだ'), '');
  assert.equal(line().s, 'やまだ');
  assert.match(asked[0].type('山田'), /^「山」/);
  assert.match(asked[0].type('ごみどうじいちどう'), /16文字/);
  assert.deepEqual([line().s, line().x1 < 188], ['ごみどうじいちど', true]);   // (clear of the sheep)
  asked[0].end(false);
  assert.equal(line().s, 'Gomidoji');
  GS.tick(700);
  assert.deepEqual([page().page, line().s], [0, 'Gomidoji']);
  // N opens it too; while it is open the screen stands still and hears no key
  assert.equal(key('KeyN'), true); GS.tick(1); key('KeyN', false);
  assert.equal(asked.length, 2);
  GS.state.nameOpen = true;
  const { t } = GS.current;
  frame(1000); frame(1200); frame(1400);
  assert.deepEqual([key('Enter'), GS.current.t], [false, t]);
  GS.state.nameOpen = false;
  asked[1].type('ハヤト');
  asked[1].end(true);
  assert.deepEqual([line().s, said.at(-1)], ['ハヤト', '2027 ハヤト']);
  // anywhere else a click turns the page; on page 1 the name's place is none, and the deck offers no name
  click(90, 100); GS.tick(220);
  mouse('pointermove', ...spot);
  result.click();
  assert.deepEqual([page().page, result.deck('win-1').name, asked.length], [1, null, 2]);
  // the next card has the name from the start. N in the middle of it finishes it and opens the window (not while the card
  // fades in: it would stay dark); its sounds do not come afterwards, and an emptied name is the maker's again
  decide(GS, true);
  const pressN = () => { key('KeyN'); GS.tick(1); key('KeyN', false); };
  GS.tick(5); pressN();
  assert.deepEqual([GS.fx.bright < 15, asked.length], [true, 2]);
  GS.tick(60); pressN();
  assert.deepEqual([asked.length, asked[2].name, page().et, line().s], [3, 'ハヤト', 176, 'ハヤト']);
  asked[2].type(' ');
  const heard = [], { sfx } = GS;
  GS.sfx = name => heard.push(name);
  asked[2].end(true);
  GS.tick(60);
  GS.sfx = sfx;
  assert.deepEqual([line().s, heard], ['Gomidoji', ['ok']]);
  assert.equal(JSON.stringify([...store]), saved, 'nothing is saved');
});

test('fukuwarai, the card\'s name can be clicked as soon as the card is complete, by presses of any length', async () => {
  for (const reduced of [false, true]) for (const held of [0, 2, 40]) {
    const { GS, mouse } = await loadPage('?lab=fukuwarai&seed=11&power=1'), { result } = GS.screens, page = result._debug;
    let opened = 0;
    GS.shell.askName = () => { opened++; };
    GS.state.reduced = reduced;
    GS.screens.play.draw = () => {};
    decide(GS, true);
    const click = () => { mouse('pointerdown', 90, 203); if (held) GS.tick(held); mouse('pointerup', 90, 203); result.click(); GS.tick(1); };
    const now = () => [page().page, opened], at = `reduced ${reduced}, held ${held}`;
    // the first one finishes the card (reduced motion: it is complete after 40 frames by itself), the next one is for the name
    GS.tick(20);
    if (!reduced) click(); else GS.tick(25);
    assert.deepEqual(now(), [0, 0], at);
    click();
    assert.deepEqual(now(), [0, 1], at);
    GS.tick(700);
    click();
    assert.deepEqual(now(), [0, 2], at);
  }
});
