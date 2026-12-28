// The cake lab stage (たべられるケーキ): marked pieces are eaten every 10 s, with all that lies on them, until only the
// middle one is left; the rules (game.mjs), then the same on the play screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAKE_RULES, COOP, CONFIG, Game, ITEM_RULES, LAB_STAGES, STAGES, ZONE, cakeSteps, distance, puddleOutline, stageById } from '../src/game.mjs';
import { advance, centerOf, conserved, fitsRom, floodFill, loadPage, near, quietGame, source, texts, ticks } from './helpers.mjs';

const cake = stageById('cake'), steps = cakeSteps(), pieces = steps.flatMap(s => s.pieces);
const middle = { x: 480, y: 240, w: 240, h: 240 }, id = p => `${p.x},${p.y}`;
const inside = (p, r, pad = 0) => p.x > r.x + pad && p.x < r.x + r.w - pad && p.y > r.y + pad && p.y < r.y + r.h - pad;
const gather = g => g.actors.forEach((a, i) => Object.assign(a, { x: 500 + i % 3 * 28, y: 262 + (i > 2 ? 28 : 0) }));
// a quiet match on the cake, `sec` seconds in, everybody on the middle piece, off the zone
const cakeAt = (sec, ...more) => { const g = quietGame(3, 'cake', ...more); gather(g); advance(g, sec); return g; };

test('cake: every 10 s a step goes, each its own 180° image; for the last 40 s only the middle piece is left', () => {
  assert.deepEqual(steps.map(s => s.at), [0, 10, 20, 30, 40, 50]);
  assert.equal(CONFIG.duration - steps.at(-1).at, 40);
  assert.deepEqual(steps[0].pieces.map(id).sort(), ['0,0', '0,480', '960,0', '960,480'], 'the corners go at GO');
  for (const s of steps) {
    assert.deepEqual(s.pieces.map(p => `${960 - p.x},${480 - p.y}`).sort(), s.pieces.map(id).sort());
    assert.ok(s.pieces.every(p => p.w === CAKE_RULES.size && p.h === CAKE_RULES.size && p.x % 240 === 0 && p.y % 240 === 0));
  }
  assert.equal(new Set([...pieces, middle].map(id)).size, 15, 'every piece but the middle one, once');
  for (const line of ['10秒', '40秒']) assert.ok(cake.description.includes(line), line);
  for (const s of [...STAGES, ...LAB_STAGES]) assert.equal(!!new Game(1, s.id).cake, s.id === 'cake', s.id);
});

test('cake: each pool, pump, strawberry, candle and start lies on one piece; nobody starts on a corner', () => {
  const g = new Game(1, 'cake'), whole = [...pieces, middle];
  for (const p of g.puddles) {
    const on = whole.find(r => inside(p, r));
    assert.ok(puddleOutline({ ...p, water: p.capacity }).every(v => inside(v, on, 4)), `${p.id} keeps inside its piece`);
    assert.ok(inside(g.taps.find(t => t.puddleId === p.id), on, 16), `${p.id}: its pump is on the same piece`);
  }
  for (const o of g.blocks) assert.ok(whole.some(r => o.x >= r.x && o.x + o.w <= r.x + r.w && o.y >= r.y && o.y + o.h <= r.y + r.h));
  assert.ok(cake.obstacles.every(o => inside(centerOf(o), middle)), 'the candles stand on the last piece');
  assert.equal(g.cake.marks, g.cake.steps[0], 'the corners are marked before GO');
  assert.ok(g.actors.every(a => !g.doomed(a)));
});

test('cake: a step is marked 3 s ahead, then eaten with its strawberries, water, pumps and items', () => {
  const g = quietGame(3, 'cake'), { items } = g;
  gather(g);
  ticks(g, 1);
  assert.deepEqual([g.cake.eaten, g.holes.length, g.cake.marks], [1, 4, null], 'the corners go at GO');
  g.items.push({ id: 90, kind: 'heal', x: 300, y: 60 }, { id: 91, kind: 'heal', x: 700, y: 460 });
  for (const s of steps.slice(1)) {
    advance(g, s.at - CAKE_RULES.warn - g.time - .1);
    assert.equal(g.cake.marks, null);
    advance(g, .2);
    assert.deepEqual(g.cake.marks, s);
    advance(g, CAKE_RULES.warn);
    const lost = p => g.holes.some(h => inside(p, h));
    for (const p of [...g.puddles, ...g.taps]) assert.deepEqual([!!p.gone, p.water > 0], [lost(p), !lost(p)]);
    for (const b of g.blocks) assert.deepEqual([b.hp > 0, g.obstacles.includes(b)], [!lost(centerOf(b)), !lost(centerOf(b))]);
    conserved(g);
  }
  assert.deepEqual(g.holes.map(id).sort(), pieces.map(id).sort());
  assert.equal(g.items, items, 'the list the view holds');
  assert.deepEqual(g.items.map(i => i.kind), ['heal', 'bucket', 'bucket'], 'the item on an eaten piece is gone; the last piece brings two buckets');
  assert.ok(g.items.slice(1).every(i => inside(i, middle, 14) && g.validPosition(i.x, i.y) && distance(i, ZONE) > ZONE.r));
  advance(g, CONFIG.duration - g.time - .5);
  assert.deepEqual([g.holes.length, g.cake.marks], [14, null], 'the middle piece stays');
  assert.ok(g.puddles.every(p => p.gone), 'no pool is left for the end');
});

test('cake: a hole stops bodies, not shots', () => {
  const g = cakeAt(.1), [you, , , foe] = g.actors;
  Object.assign(you, { x: 120, y: 300, aim: -Math.PI / 2 });
  advance(g, 2, { y: -1 });
  assert.ok(you.y >= 240 + CAKE_RULES.edge && you.y < 252, `the top left corner is gone: ${you.y}`);
  // over the corner piece, from the piece below it to the one beside it
  Object.assign(you, { x: 200, y: 260, aim: Math.atan2(-60, 60), water: 100 });
  Object.assign(foe, { x: 260, y: 200 });
  assert.ok(!g.clearFloor(you, foe) && g.clearPath(you, foe, 0));
  advance(g, 1, { shoot: true, aim: you.aim });
  assert.ok(foe.hp < 100, 'the shots cross the hole');
});

test('cake: the fork tosses who stands there to the nearest floor: 30 damage, never the last HP, untouchable in the air', () => {
  for (const [hp, left] of [[100, 70], [20, 1], [1, 1]]) {
    const g = cakeAt(9.9), a = g.actors[1], foe = g.actors[3];
    Object.assign(a, { x: 60, y: 300, hp });
    g.effects.length = 0;
    while (!g.holes.some(h => inside({ x: 60, y: 300 }, h))) ticks(g, 1);
    assert.deepEqual([a.hp, a.alive], [left, true]);
    near(a.air, CAKE_RULES.air - 1 / 60);
    assert.deepEqual(a.airFrom, { x: 60, y: 300 });
    assert.ok(g.validPosition(a.x, a.y) && distance(a, a.airFrom) < 260);
    const e = g.effects.find(e => e.kind === 'toss');
    assert.deepEqual([e.owner, e.x, e.y, e.damage], [1, a.x, a.y, hp - left]);
    // shots pass it in the air, and hit it once it is down
    g.initialTotalWater += 100 - foe.water;
    Object.assign(foe, { x: a.x + 60, y: a.y, aim: Math.PI, water: 100 });
    const at = a.x;
    g.botControl = b => (b === foe ? { x: 0, y: 0, aim: Math.PI, shoot: true } : { x: 1, y: 0, aim: 0, shoot: true });
    ticks(g, 20);
    assert.deepEqual([a.hp, a.x, a.stats.shots], [left, at, 0]);
    advance(g, 1);
    assert.ok(a.hp < left || !a.alive);
    conserved(g);
  }
});

test('cake: one at the very edge of an eaten piece is only pushed off it; two tossed never land in one spot', () => {
  const g = cakeAt(9.9), [, edge, b, c] = g.actors;
  Object.assign(edge, { x: 244, y: 340 });
  Object.assign(b, { x: 60, y: 300 }); Object.assign(c, { x: 60, y: 330 });
  ticks(g, 12);
  assert.deepEqual([edge.hp, edge.air], [100, 0]);
  assert.ok(edge.x >= 248 && edge.x < 256);
  assert.ok(b.hp === 70 && c.hp === 70 && distance(b, c) >= CONFIG.radius * 2 - 1e-6);
  for (const a of g.actors) assert.ok(g.validPosition(a.x, a.y));
});

test('cake: two players tossed keep within the leash', () => {
  const g = cakeAt(9.9, 2), [p1, p2] = g.actors;
  Object.assign(p1, { x: 40, y: 400 }); Object.assign(p2, { x: 260, y: 460 });
  ticks(g, 12);
  assert.equal(p1.hp, 70);
  assert.ok(Math.abs(p1.x - p2.x) <= COOP.leashX + 1e-6 && Math.abs(p1.y - p2.y) <= COOP.leashY + 1e-6);
});

test('cake: the zone can be reached from every floor that is left, and the last piece has room for all', () => {
  for (const s of steps) {
    const g = cakeAt(s.at + .1), reach = floodFill(g, { x: ZONE.x, y: ZONE.y });
    for (const p of [...pieces, middle].filter(p => !g.holes.some(h => id(h) === id(p)))) {
      assert.ok(reach.filter(q => inside(q, p)).length > 150, `after ${s.at} s: ${id(p)}`);
    }
  }
});

test('cake: the bots walk off a marked piece in time, nearly always, and never into a hole', () => {
  let tossed = 0, bites = 0;
  for (const seed of [2, 5, 9]) {
    const g = new Game(seed, 'cake');
    g.actors[0].human = false;
    g.start();
    for (let eaten = 0; g.state === 'playing';) {
      g.update(1 / 60, []);
      if (g.cake.eaten > eaten) { eaten = g.cake.eaten; bites++; tossed += g.effects.filter(e => e.kind === 'toss').length; }
      for (const a of g.actors) if (a.alive) assert.ok(g.validPosition(a.x, a.y), `seed ${seed}, ${g.time.toFixed(2)} s, ${a.name}`);
    }
    conserved(g);
  }
  assert.ok(bites >= 9 && tossed <= bites / 4, `${tossed} tossed in ${bites} bites`);
});

test('cake: with every tank dry, the last 15 s wait for the two buckets of the last piece', () => {
  const g = cakeAt(49.9);
  for (const a of g.actors) { g.initialTotalWater -= a.water; a.water = 0; }
  advance(g, .3);
  assert.deepEqual([g.remainingWater(), g.items.length, g.finaleEndsAt], [0, 2, null]);
  const [you, mate] = g.actors, [one, two] = g.items;
  Object.assign(you, { x: one.x, y: one.y });
  ticks(g, 1);
  assert.deepEqual([you.water, g.items.length, g.finaleEndsAt], [CONFIG.capacity, 1, null]);
  g.discardedWater += you.water; you.water = 0;
  Object.assign(mate, { x: two.x, y: two.y });
  ticks(g, 1);
  g.discardedWater += mate.water; mate.water = 0;
  ticks(g, 1);
  near(g.finaleEndsAt, g.time + CONFIG.finaleDuration);
  conserved(g);
});

test('cake: a body in the air takes no item where it will land', () => {
  const g = cakeAt(49.9), a = g.actors[0];
  Object.assign(a, { x: 690, y: 232 });
  while (!a.air) ticks(g, 1);
  assert.ok(g.items.some(i => distance(i, a) < CONFIG.radius + ITEM_RULES.reach), 'it lands by a bucket');
  assert.deepEqual([a.water, g.items.length], [50, 2]);
  advance(g, CAKE_RULES.air + .05);
  assert.deepEqual([a.water, g.items.length], [CONFIG.capacity, 1]);
});

test('cake: every strawberry holds an item, which comes out when it is shot', () => {
  const g = cakeAt(.1);
  for (const b of g.blocks) assert.ok(b.hp <= 0 || CAKE_RULES.treats.includes(b.item) && b.glow);
  const b = g.blocks.find(b => b.hp > 0), { item } = b;
  g.damageBlock(b, Infinity);
  assert.deepEqual(g.items.map(i => [i.kind, distance(i, centerOf(b)) < 1]), [[item, true]]);
});

// ---------------------------------------------------------------- the play screen
const GO = 270;
// a round on the cake, `frames` in, drawn only at the end; the bots in the middle
async function match(search = '?lab=cake&seed=11&power=1', frames = GO) {
  const page = await loadPage(search), { GS } = page, { play } = GS.screens, { draw } = play;
  GS.app.startRound('cake');
  const g = GS.app.game;
  g.botControl = a => ({ x: 0, y: 0, aim: a.aim, shoot: false });
  g.actors.filter(a => !a.human).forEach((a, i) => Object.assign(a, { x: 540 + i * 30, y: 450 }));
  play.draw = () => {}; GS.tick(frames); play.draw = draw;
  return Object.assign(page, { g, v: GS.PLAY.LS.v, you: g.actors[0] });
}
// ticks until the match's time is t (not drawn)
function until(m, t) {
  const { play } = m.GS.screens, { draw } = play;
  play.draw = () => {};
  while (m.g.time < t - 1e-9) m.GS.tick(1);
  play.draw = draw;
}
// the sounds of the next n frames
function sounds(m, n) {
  const kept = m.GS.sfx, seen = [];
  m.GS.sfx = name => seen.push(name);
  m.GS.tick(n);
  m.GS.sfx = kept;
  return seen;
}

test('cake, on screen: its lines fit; each step\'s marks and holes follow the match, in the view and on the mini-map', async () => {
  const play = await source('js/play.js');
  for (const line of ['いちごを うつと アイテム!', 'フォークの かげから にげろ!', 'サンタが ひとくち ガブッ!', 'さいごの ひときれ!']) {
    assert.ok(play.includes(`'${line}'`), line);
    await fitsRom(line, 'cake');
  }
  await fitsRom('2P フォークに とばされた!', 'cake');
  const m = await match(undefined, 60), { GS, g, v } = m;
  assert.deepEqual([v.cake.marks.length, v.cake.holes.length], [4, 0], 'the corners are marked in the countdown');
  assert.ok(v.cake.left > 0 && v.cake.left <= 4);
  GS.tick(GO - 60);
  assert.deepEqual([v.cake.marks, v.cake.holes.length], [null, 4]);
  assert.equal(v.cake.bites.length, 1);
  until(m, 8);
  assert.deepEqual([v.cake.marks.length, v.cake.bites.length > 0 && v.f - v.cake.bites[0].f0 <= GS.cake.BITE], [2, false], 'the first bite is over');
  near(v.cake.left, 10 - g.time);
  until(m, 51);
  assert.deepEqual([v.cake.marks, v.cake.holes.length], [null, 14]);
  assert.ok(v.pools.every(p => p.level === -1) && v.pumps.every(p => p.gone), 'no pool or pump is drawn on a hole');
  GS.render();
});

test('cake, on screen: bells for the warning, the fork, the bite; a line for the player on a marked piece and one who is tossed', async () => {
  const m = await match(undefined, GO), { GS, g, v, you } = m;
  Object.assign(you, { x: 60, y: 360 });
  until(m, 6.9);
  const heard = sounds(m, 200);
  assert.equal(heard.filter(s => s === 'sleigh').length, 3);
  assert.deepEqual(['fork', 'chomp', 'toss'].map(s => heard.filter(h => h === s).length), [1, 1, 1]);
  assert.ok(heard.lastIndexOf('sleigh') < heard.indexOf('fork') && heard.indexOf('fork') < heard.indexOf('chomp'));
  assert.equal(you.hp, 70);
  const said = new Set();
  for (let i = 0; i < 240; i++) { GS.tick(1); if (v.msg.cur) said.add(v.msg.cur.text); }
  assert.ok(said.has('フォークに とばされた!'), [...said].join(' / '));
  assert.equal(g.state, 'playing');
});

test('cake, on screen: a body tossed flies from its piece to where it lands, with no HP bar in the air', async () => {
  const m = await match(undefined, GO), { GS, g, v, you } = m;
  Object.assign(you, { x: 60, y: 300 });
  until(m, 9.95);
  while (!you.air) GS.tick(1);
  const seen = [];
  while (you.air) { const a = v.actors[0]; seen.push([a.hop, Math.hypot(a.x - 20, a.y - 100)]); GS.tick(1); }
  assert.ok(seen.length >= 28 && seen[0][0] < .1 && seen.at(-1)[0] > .9);
  assert.ok(seen.every(([hop, d], i) => !i || hop > seen[i - 1][0] && d > seen[i - 1][1]), 'it moves on, frame by frame');
  assert.equal(v.actors[0].hop, null);
  near(v.actors[0].x, you.x / 3);
  assert.ok(texts(GS).length > 0);
});

test('cake, on screen: the end of the match lands a body in the air', async () => {
  const m = await match(undefined, GO), { GS, g, v, you } = m;
  Object.assign(you, { x: 60, y: 300 });
  until(m, 9.95);
  while (!you.air) GS.tick(1);
  GS.tick(5);
  assert.ok(v.actors[0].hop > 0);
  for (const a of g.actors) if (a.team) Object.assign(a, { alive: false, hp: 0 });
  GS.tick(12);
  assert.equal(g.state, 'ended');
  assert.equal(v.actors[0].hop, null);
  near(v.actors[0].x, you.x / 3);
});

test('cake, on screen: co-op and versus rounds start, bite and end; the pause map and the card draw', async () => {
  for (const search of ['?lab=cake&players=2&seed=11&power=1', '?lab=cake&players=2&vs=1&seed=11&power=1']) {
    const m = await match(search), { GS, g, v, key } = m;
    until(m, 11);
    assert.equal(v.cake.holes.length, 6);
    GS.render();
    key('Escape'); GS.tick(30); key('Escape', false);
    assert.equal(GS.current.state, 'pause');
    GS.render();
    key('Escape'); GS.tick(30); key('Escape', false);
    for (const a of g.actors) if (a.team) Object.assign(a, { alive: false, hp: 0 });
    GS.tick(200);
    assert.equal(GS.current.id, 'result');
    GS.tick(200);
  }
  const { GS } = await loadPage('?lab=cake&power=1');
  assert.equal(GS.LAB_STAGES.find(s => s.id === 'cake').cake.length, steps.length, 'the card has the steps');
  GS.go('title', 'lab');
  for (let i = 0; i < 10; i++) GS.tick(60);
});
