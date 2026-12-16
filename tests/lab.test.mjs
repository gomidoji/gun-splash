// The lab stages (game.mjs LAB_STAGES, played on their own with ?lab=<id>): kept out of the regular list, found by id,
// given ROM text that fits, and never able to change the saved progress. Their geometry and full rounds are checked
// with the regular stages in stages.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as rules from '../src/game.mjs';
import { romChars, romWidth } from '../fonts.mjs';
import { advance, conserved, near, quietGame, soloBot, ticks } from './helpers.mjs';

const { Game, STAGES, LAB_STAGES, AI_LEVELS, CONFIG, ZONE, RAIN_RULES, LIGHTNING_RULES, stageById, distance, insidePuddle, puddleOutline,
  incomingDamageMultiplier } = rules;

test('the regular stages stay the five of the stage select, in their unlock order', () => {
  assert.deepEqual(STAGES.map(s => s.id), ['tutorial', 'lanes', 'alleys', 'maze', 'special']);
});

test('lab stages: their own ids, not special, found by id', () => {
  assert.ok(LAB_STAGES.length > 0);
  const ids = LAB_STAGES.map(s => s.id);
  assert.equal(new Set([...ids, ...STAGES.map(s => s.id)]).size, ids.length + STAGES.length, 'ids are unique');
  for (const s of LAB_STAGES) {
    assert.match(s.id, /^[a-z][a-z0-9-]{1,23}$/, 'an id that reads well in a URL');
    assert.ok(!s.special, `${s.id} is not marked special (that is the fifth stage's)`);
    const g = new Game(1, s.id);
    assert.equal(g.stage, s);
    assert.equal(g.aiProfile, AI_LEVELS[s.difficulty]);
    g.reset(2);
    assert.equal(g.stage, s, 'a reset keeps the lab stage');
  }
  for (const s of [...STAGES, ...LAB_STAGES]) assert.equal(stageById(s.id), s);
  for (const id of ['nope', 'constructor', '__proto__', 'toString', '', null, undefined, 1]) assert.equal(stageById(id), null, String(id));
});

// A line of ROM text (`where` names it in the messages): the ROM can show every character of it but the spaces, and it
// fits in 224 px.
async function fitsRom(line, where) {
  const shown = [...line].filter(ch => ch !== ' ').join('');
  assert.equal(await romChars(line), shown, `${where}: the ROM can show every character of ${line}`);
  assert.ok([...line].reduce((w, ch) => w + romWidth(ch), 0) <= 224, `${where}: ${line} fits in 224 px`);
}

test('data.js converts the lab stages apart from GS.STAGES, with ROM text that fits the screen', async () => {
  const errors = [], warnings = [];
  const GS = {
    DEBUG: true, isReady: () => true, whenReady() {}, clearMapCaches() {}, shell: { toast() {} },
    warnOnce: (key, ...msg) => warnings.push(msg.join(' ')),
  };
  const context = vm.createContext({ window: { GS }, console: { error: (...m) => errors.push(m.join(' ')), warn() {}, log() {} } });
  vm.runInContext(readFileSync(new URL('../src/js/data.js', import.meta.url), 'utf8'), context, { filename: 'data.js' });
  GS.setGameData(rules);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, [], 'pool names match the map');
  assert.deepEqual(GS.STAGES.map(s => s.id), STAGES.map(s => s.id), 'GS.STAGES holds the regular stages only');
  assert.deepEqual(GS.LAB_STAGES.map(s => s.id), LAB_STAGES.map(s => s.id));
  assert.deepEqual([...GS.STAGES, ...GS.LAB_STAGES].filter(s => s.wetZone).map(s => s.id), ['spring', 'rain'],
    'the zone is drawn over the water where a spring or a pool the rain fills reaches into it (at full)');
  for (const [i, st] of GS.LAB_STAGES.entries()) {
    assert.deepEqual([st.lab, st.special, st.no, st.tag, st.short], [true, false, null, `LAB ${i + 1}`, `L${i + 1}`]);
    assert.equal(st.pools.length, 4);
    for (const line of [...st.nameRom, st.levelRom, ...st.descRom]) await fitsRom(line, st.id);
    assert.equal(st.descRom.length, 3);
  }
  // the rooms stage: the only one with sliding doors; it, the forest, the gate, the spring and the rain have a look of
  // their own (core.js)
  const ownLook = [...GS.STAGES, ...GS.LAB_STAGES].filter(s => s.doors.length || s.look !== null);
  assert.deepEqual(ownLook.map(s => [s.id, s.look]), [['rooms', 'house'], ['forest', 'forest'], ['gate', 'gate'], ['spring', 'spring'], ['rain', 'rain']]);
  assert.deepEqual(GS.LAB_STAGES.find(s => s.id === 'spring').pools.map(p => p.well), [0, 0, 4, 4], 'data.js keeps the springs');
  assert.deepEqual(GS.LAB_STAGES.find(s => s.id === 'rooms').doors.map(d => ({ ...d })), stageById('rooms').doors);
  const play = readFileSync(new URL('../src/js/play.js', import.meta.url), 'utf8');
  // their hints and lines (play.js TXT, written out here: change both together)
  const hints = { rooms: ['ふすまは ちかづくと ひらく!', 'とじた ふすまは 弾を とめる!'],
    forest: ['きは うつと たおれる!', 'たおれた きは また はえる!', 'ロングで 1れつ なぎたおせ!'],
    gate: ['陣地は せきしょの もん!', '上下の うら道から まわれ!'],
    spring: ['上と下の いずみは 枯れない!', '陣地の 水でも ダメージ×2!'],
    rain: ['雨が ふると タンクに 水!', 'のこり30秒で どしゃぶり!',
      'もうすぐ 雨が ふる!', '雨が ふってきた!', 'もうすぐ どしゃぶり!', 'どしゃぶりと かみなりだ!',
      'しるしに かみなりが おちる!', 'かみなりに うたれた!'] };
  for (const [id, lines] of Object.entries(hints)) for (const line of lines) {
    assert.ok(play.includes(`'${line}'`), `play.js has the line: ${line}`);
    await fitsRom(line, id);
  }
  assert.equal(CONFIG.duration - RAIN_RULES.steps.at(-1).at, 30, 'the rain\'s hint says the downpour comes with 30 s left');
  assert.ok(play.includes(`ko: name => name + 'に かみなりが おちた'`));
  for (const name of ['YOU', 'アオ', 'ミオ', 'カイ', 'レン', 'ナギ']) await fitsRom(name + 'に かみなりが おちた', 'rain');
  // the line that names the pool the next wave comes to, its side marked (play.js TXT.tide), and the rule at the
  // start (TXT.tideTip)
  const beach = GS.LAB_STAGES.find(s => s.id === 'tide');
  assert.deepEqual(stageById('tide').tide.map(id => beach.pools.find(p => p.id === id).dir), ['北', '南']);
  for (const line of ['▲北に なみが くる!', '▼南に なみが くる!', 'なみは 北と南に 交代で くる']) await fitsRom(line, 'tide');
});

test('gate: the wall splits the field; a body crosses the centre line only in the gate (the zone) or on a back path', () => {
  const g = new Game(1, 'gate'), open = [];
  for (let y = 0; y <= 720; y += 2) if (g.validPosition(600, y)) open.push(y);
  const runs = open.reduce((r, y) => (r.length && y - r.at(-1).at(-1) === 2 ? r.at(-1).push(y) : r.push([y]), r), []);
  // the top back path, the gate (inside the zone) and the bottom one, nothing else
  assert.equal(runs.length, 3);
  assert.ok(runs[0][0] >= 44 && runs[0].at(-1) <= 100, 'the top back path');
  assert.ok(runs[1].every(y => distance({ x: 600, y }, ZONE) < ZONE.r), 'the gate lies inside the zone');
  assert.ok(runs[2][0] >= 620, 'the bottom back path');
  // each back path is open from end to end and wider than a body (two can pass), round the wall's outer end
  for (const run of [runs[0], runs[2]]) {
    assert.ok(run.at(-1) - run[0] >= 40, `a back path ${run[0]}-${run.at(-1)} is two bodies wide`);
    const y = (run[0] + run.at(-1)) / 2;
    for (let x = 44; x <= 1156; x += 4) assert.ok(g.validPosition(x, y), `the back path at y ${y} is open at x ${x}`);
  }
  // nothing stands in either half but the wall: no screens, sand, trees or doors
  assert.equal(stageById('gate').obstacles.length, 2);
  assert.deepEqual([g.blocks.length, g.doors.length], [0, 0]);
});

test('spring: the rim of the zone is water, where a holder drinks, slowed and still taking double damage', () => {
  const g = quietGame(3, 'spring'), you = g.actors[0], spot = { x: ZONE.x, y: ZONE.y - 60 };
  assert.ok(distance(spot, ZONE) < ZONE.r && insidePuddle(spot, g.puddles.find(p => p.id === 'north')));
  assert.ok(!g.puddles.some(p => insidePuddle(ZONE, p)), 'the middle of the zone is dry');
  Object.assign(you, spot, { water: 10 });
  advance(g, 1);
  assert.ok(you.water > 30, `refilled to ${you.water}`);
  assert.ok(you.slowFactor < 1);
  assert.equal(incomingDamageMultiplier(you), 2);
});

test('spring: the two pools at the zone are springs; drunk dry, one fills again at its well, and the water adds up', () => {
  const g = quietGame(3, 'spring'), [north, south] = ['north', 'south'].map(id => g.puddles.find(p => p.id === id));
  assert.deepEqual(g.puddles.map(p => p.well || 0), [0, 0, 4, 4], 'only the pools at the zone well up');
  g.discardedWater += north.water;   // as if it had been drunk dry
  north.water = 0;
  const start = g.initialTotalWater, south0 = south.water;
  advance(g, 5);
  near(north.water, 20);   // 5 s of welling
  near(g.initialTotalWater - start, north.water + south.water - south0);   // the welled water is new to the match
  conserved(g);
  advance(g, 60);
  assert.deepEqual([north.water, south.water], [north.capacity, south.capacity], 'a spring stops at its capacity');
  conserved(g);
});

const [, DRIZZLE, DOWNPOUR] = RAIN_RULES.steps;

test('rain: only the rain stage has rain: overcast, then a drizzle, then a downpour for the last 30 s', () => {
  for (const s of [...STAGES, ...LAB_STAGES]) assert.equal(!!new Game(1, s.id).rain, s.id === 'rain', s.id);
  assert.equal(RAIN_RULES.steps.length, 3);
  assert.deepEqual(RAIN_RULES.steps[0], { at: 0, tank: 0, pool: 0 }, 'nothing falls at first');
  assert.equal(DOWNPOUR.at, CONFIG.duration - 30);
  assert.ok(DRIZZLE.at > 0 && DRIZZLE.at < DOWNPOUR.at);
  assert.ok(DRIZZLE.tank > 0 && DRIZZLE.pool > 0 && DOWNPOUR.tank > DRIZZLE.tank && DOWNPOUR.pool > DRIZZLE.pool);
});

// (no lightning in the water tests: it would strike the bodies standing still)
const noLightning = g => { g.lightning = () => {}; return g; };

test('rain: the pools start nearly dry (their own `start`), for the rain to fill them; no other stage\'s do', () => {
  const g = new Game(1, 'rain');
  assert.deepEqual(g.puddles.map(p => [p.id, p.water, p.capacity]),
    [['home-blue', 30, 100], ['home-orange', 30, 100], ['north', 50, 500], ['south', 50, 500]]);
  assert.equal(g.initialTotalWater, g.actors.length * CONFIG.initialWater + 160 + g.taps.length * CONFIG.tapCapacity);
  conserved(g);
  for (const s of [...STAGES, ...LAB_STAGES]) assert.equal(!!s.pools?.some(p => 'start' in p), s.id === 'rain', s.id);
});

test('rain: each step fills every living tank and every pool at its rate, up to capacity, and the water adds up', () => {
  const g = noLightning(quietGame(3, 'rain')), down = g.actors[5], total0 = g.initialTotalWater;
  // a body down (its water spilled): no tank to fill
  g.discardedWater += down.water;
  Object.assign(down, { alive: false, hp: 0, water: 0 });
  const pools0 = g.puddles.map(p => p.water), tanks0 = g.actors.map(a => a.water);
  // what has fallen by match time t at `rate`
  const fallen = (rate, t) => rate(DRIZZLE) * Math.min(Math.max(0, t - DRIZZLE.at), DOWNPOUR.at - DRIZZLE.at)
    + rate(DOWNPOUR) * Math.max(0, t - DOWNPOUR.at);
  const check = () => {
    const t = g.time;
    g.puddles.forEach((p, i) => near(p.water, Math.min(p.capacity, pools0[i] + fallen(s => s.pool * p.capacity / RAIN_RULES.per, t))));
    g.actors.forEach((a, i) => near(a.water, a.alive ? Math.min(CONFIG.capacity, tanks0[i] + fallen(s => s.tank, t)) : 0));
    // what fell into pools and tanks, kept apart, is new water to the match
    near(g.rain.inPools, g.puddles.reduce((n, p, i) => n + p.water - pools0[i], 0));
    near(g.rain.inTanks, g.actors.reduce((n, a, i) => n + a.water - tanks0[i], 0));
    near(g.initialTotalWater, total0 + g.rain.inPools + g.rain.inTanks);
    conserved(g);
  };
  advance(g, DRIZZLE.at);
  check();
  assert.equal(g.rain.inPools + g.rain.inTanks, 0, 'nothing fell while it was overcast');
  for (const t of [DRIZZLE.at + 5, DOWNPOUR.at, DOWNPOUR.at + 2, DOWNPOUR.at + 10]) {
    advance(g, t - g.time);
    check();
  }
  assert.ok(g.rain.inPools > 0 && g.rain.inTanks > 0);
  advance(g, CONFIG.duration - g.time);
  assert.equal(g.state, 'ended');
  check();
  // by the end the downpour has filled every tank and pool
  for (const a of g.actors.filter(a => a.alive)) near(a.water, CONFIG.capacity);
  for (const p of g.puddles) near(p.water, p.capacity);
});

test('rain: the pause screen\'s field total takes in the rain into the pools, not into the tanks (play.js syncView)', () => {
  const play = readFileSync(new URL('../src/js/play.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  // the field's water and total as play.js syncView has them
  const water = /\n    v\.fieldWater = ([^\n]*);\n/.exec(play)[1];
  const total = /\n    if \(g\.tide \|\| v\.springs \|\| g\.rain\) v\.fieldTotal = ([^\n]*);\n/.exec(play)[1];
  const field = (g, C, v) => [...vm.runInNewContext(`(g, C, v) => [${water}, ${total}]`)(g, C, v)];
  // nobody drinks or pumps: the field keeps all of its water
  const g = noLightning(quietGame(3, 'rain')), v = { springs: null };
  const start = g.puddles.reduce((n, p) => n + p.water, 0) + g.taps.reduce((n, t) => n + t.water, 0);
  assert.deepEqual(field(g, CONFIG, v), [start, start]);
  for (const t of [DRIZZLE.at + 5, DOWNPOUR.at + 5, CONFIG.duration]) {
    advance(g, t - g.time);
    assert.ok(g.rain.inPools > 0 && g.rain.inTanks > 0, 'rain fell into the pools and the tanks');
    assert.deepEqual(field(g, CONFIG, v), Array(2).fill(Math.ceil(start + g.rain.inPools - 1e-7)), `at ${g.time.toFixed(2)} s`);
  }
});

test('rain: the view sees each change coming for its last `warn` seconds', () => {
  const g = quietGame(3, 'rain'), changes = [], r2 = t => Math.round(t * 100) / 100, tick = 1 / 60;
  assert.deepEqual({ ...g.rain }, { step: 0, nextAt: DRIZZLE.at, warning: false, inTanks: 0, inPools: 0,
    marks: [], strikes: [], nextBolt: DOWNPOUR.at, bolts: 0 });
  let last = '';
  while (g.state === 'playing') {
    advance(g, tick);
    const { step, nextAt, warning } = g.rain, now = [step, nextAt, warning].join();
    if (now !== last) changes.push([r2(g.time), step, nextAt, warning]);
    last = now;
  }
  const W = RAIN_RULES.warn;
  assert.deepEqual(changes, [[r2(tick), 0, DRIZZLE.at, false], [r2(DRIZZLE.at - W), 0, DRIZZLE.at, true],
    [r2(DRIZZLE.at + tick), 1, DOWNPOUR.at, false], [r2(DOWNPOUR.at - W), 1, DOWNPOUR.at, true],
    [r2(DOWNPOUR.at + tick), 2, null, false]]);
});

test('rain: the big pools swell into the zone, where a holder drinks at its rim, slowed and taking double damage', () => {
  const g = noLightning(quietGame(3, 'rain')), you = g.actors[0], big = g.puddles.filter(p => p.capacity > 250);
  assert.deepEqual(big.map(p => p.id), ['north', 'south']);
  // how far a pool's shore reaches into the zone (px)
  const into = (p, water) => ZONE.r - Math.min(...puddleOutline({ ...p, water }).map(v => distance(v, ZONE)));
  for (const p of big) {
    assert.ok(into(p, p.water) < -30, `${p.id} starts well short of the zone's rim (${into(p, p.water).toFixed(1)} px)`);
    assert.ok(into(p, p.capacity) > 30 && into(p, p.capacity) < 50, `${p.id} full reaches ${into(p, p.capacity).toFixed(1)} px in`);
    assert.ok(!insidePuddle(ZONE, { ...p, water: p.capacity }), 'the middle of the zone stays dry');
  }
  // 25 px inside the zone's rim, towards the north pool
  const north = big[0], spot = { x: ZONE.x, y: ZONE.y - ZONE.r + 25 };
  assert.ok(!insidePuddle(spot, north));
  advance(g, CONFIG.duration - 5);
  near(north.water, north.capacity);
  assert.ok(insidePuddle(spot, north));
  g.usedWater += you.water - 10;   // as if shot away
  Object.assign(you, spot, { water: 10 });
  advance(g, 1);
  assert.ok(you.water > 30, `refilled to ${you.water}`);
  assert.ok(you.slowFactor < 1);
  assert.equal(incomingDamageMultiplier(you), 2);
  conserved(g);
});

test('rain: the downpour goes to the pools: a big pool drunk to half brims again within seconds, a tank takes a little', () => {
  assert.deepEqual({ ...DOWNPOUR }, { at: CONFIG.duration - 30, tank: 2, pool: 20 });
  const g = noLightning(quietGame(3, 'rain')), you = g.actors[0], north = g.puddles.find(p => p.id === 'north');
  advance(g, DOWNPOUR.at + 1);
  g.discardedWater += north.water - north.capacity / 2;   // as if drunk to half
  north.water = north.capacity / 2;
  g.usedWater += you.water - 10;                          // as if shot away
  you.water = 10;
  advance(g, 6.5);
  near(north.water, north.capacity);
  near(you.water, 10 + 6.5 * DOWNPOUR.tank);
  conserved(g);
});

// The lightning, in a quiet game (every body standing still, never firing).
const BOLT = LIGHTNING_RULES, REACH = BOLT.r + CONFIG.radius;   // a mark's reach
const image = p => ({ x: CONFIG.width - p.x, y: CONFIG.height - p.y });
// a quiet game at the downpour's first marks, moved to p and its image, every body moved out of their way
function firstMarks(g, p) {
  advance(g, DOWNPOUR.at);
  assert.equal(g.rain.marks.length, 0, 'no mark before the downpour');
  ticks(g, 1);
  const [A, B] = g.rain.marks;
  Object.assign(A, p);
  Object.assign(B, image(p));
  g.actors.forEach((a, i) => Object.assign(a, { x: 100 + i * 40, y: 650 }));
  return [A, B];
}
// ticks up to the tick before mark m strikes, then the one it strikes in
function toStrike(g, m) {
  const n = Math.round((m.strikeAt - g.time) * 60);
  ticks(g, n - 1);
  assert.ok(g.rain.marks.includes(m) && g.rain.strikes.length === 0, `no strike yet at ${g.time.toFixed(3)} s`);
  ticks(g, 1);
}

test('rain: lightning comes with the downpour: every `every` s a pair of marks, one at a living body and one at its image, striking `delay` s later', () => {
  const g = quietGame(3, 'rain'), r = g.rain, pairs = [], struck = new Map(), r2 = t => Math.round(t * 100) / 100;
  for (const a of g.actors) a.hp = 1e6;   // (nobody goes down)
  let last = -1;
  while (g.state === 'playing') {
    const living = g.actors.filter(a => a.alive).map(a => ({ x: a.x, y: a.y }));
    ticks(g, 1);
    if (r.step < 2) assert.deepEqual([r.marks.length, r.strikes.length, r.bolts], [0, 0, 0], `nothing before the downpour (${g.time.toFixed(2)} s)`);
    const fresh = r.marks.filter(m => m.id > last);
    if (fresh.length) {
      // a pair appearing now, at a living body and its 180° image
      const [A, B] = fresh;
      assert.deepEqual([fresh.length, A.id % 2, B.id, A.r, B.r], [2, 0, A.id + 1, BOLT.r, BOLT.r]);
      assert.ok(living.some(p => p.x === A.x && p.y === A.y), 'at a living body');
      near(B.x, CONFIG.width - A.x);
      near(B.y, CONFIG.height - A.y);
      for (const m of fresh) assert.deepEqual([m.at, m.strikeAt], [g.time, g.time + BOLT.delay]);
      pairs.push(r2(g.time));
      last = B.id;
    }
    for (const s of r.strikes) if (!struck.has(s.id)) struck.set(s.id, s);
    assert.ok(r.strikes.every(s => g.time - s.at < BOLT.keep), 'a strike stays for the view `keep` seconds');
  }
  const due = [r2(DOWNPOUR.at + 1 / 60)];
  for (let t = DOWNPOUR.at + BOLT.every; t < CONFIG.duration; t += BOLT.every) due.push(r2(t));
  assert.deepEqual(pairs, due);
  assert.equal(g.time, CONFIG.duration);
  assert.equal(struck.size, 2 * due.length);
  for (const [id, s] of struck) {
    near(s.at, due[id >> 1] === due[0] ? DOWNPOUR.at + 1 / 60 + BOLT.delay : due[id >> 1] + BOLT.delay);
  }
  conserved(g);
});

test('rain: a strike takes 50 from every living body within a mark (in the zone too: not doubled), once under both, from no one', () => {
  const g = quietGame(3, 'rain'), [you, ao, mio, kai, ren, nagi] = g.actors;
  // a pair either side of the zone's centre, their reaches overlapping
  const [A, B] = firstMarks(g, { x: ZONE.x - 40, y: ZONE.y });
  Object.assign(you, { x: A.x, y: A.y });                                // A's centre, in the zone
  Object.assign(ao, { x: A.x, y: A.y - (REACH - 1), hp: 40 });          // just inside A's reach, to go down
  Object.assign(mio, { x: A.x, y: A.y + REACH + 1 });                   // just outside it
  Object.assign(kai, { x: B.x, y: B.y });                               // B's centre
  Object.assign(ren, { x: ZONE.x, y: ZONE.y });                         // under both
  assert.equal(incomingDamageMultiplier(you), 2, 'YOU stands in the zone');
  assert.ok(distance(ren, A) < REACH && distance(ren, B) < REACH && distance(you, B) > REACH && distance(kai, A) > REACH);
  const discarded = g.discardedWater;
  toStrike(g, A);
  assert.deepEqual(g.actors.map(a => a.hp), [50, 0, 100, 50, 50, 100]);
  assert.ok(!ao.alive && ao.water === 0 && g.discardedWater > discarded, 'down, its tank spilled');
  assert.deepEqual(g.rain.strikes.map(s => [s.id, s.x, s.y, s.r, s.at, s.hit, s.down]),
    [[A.id, A.x, A.y, BOLT.r, g.time, [you.id, ao.id, ren.id], [ao.id]], [B.id, B.x, B.y, BOLT.r, g.time, [kai.id, ren.id], []]]);
  assert.deepEqual(g.rain.marks, [], 'struck: gone');
  // nobody's hit or kill
  assert.ok(g.actors.every(a => a.stats.hits === 0 && a.stats.kills === 0));
  assert.deepEqual(g.combatEvents, []);
  assert.equal(nagi.hp, 100);
  assert.equal(g.state, 'playing');
  conserved(g);
});

test('rain: a lightning KO is nobody\'s kill: a team wiped out by it loses all the same', () => {
  const g = quietGame(3, 'rain'), [, , , kai, ren, nagi] = g.actors;
  // orange down to its last body
  for (const a of [kai, ren]) {
    g.discardedWater += a.water;
    Object.assign(a, { alive: false, hp: 0, water: 0 });
  }
  const [A] = firstMarks(g, { x: 300, y: 150 });
  Object.assign(nagi, { x: A.x + 20, y: A.y, hp: BOLT.damage });
  toStrike(g, A);
  assert.deepEqual([nagi.alive, g.state, g.winner, g.reason], [false, 'ended', 0, '全滅']);
  assert.deepEqual(g.rain.strikes[0].down, [nagi.id]);
  assert.ok(g.actors.every(a => a.stats.kills === 0));
  conserved(g);
});

test('rain: in a mark\'s last `heed` seconds a bot walks out of it by the shortest way; outside, it does not walk in', () => {
  const g = quietGame(3, 'rain'), clear = REACH + BOLT.margin, A = { id: 0, x: 600, y: 160, r: BOLT.r, at: 0 }, B = { ...A, id: 1, ...image(A) };
  // what dodgeLightning makes of the bot's move (mx, my) at a
  const dodge = (a, at, mx, my) => {
    Object.assign(a, at);
    const ctx = { a, ai: a.ai, profile: g.aiProfile, mx, my };
    g.dodgeLightning(ctx);
    return [ctx.mx, ctx.my];
  };
  const [blue, orange] = [g.actors[1], g.actors[4]];
  g.rain.marks = [A, B];
  // not yet heeded: the bot goes on its way, into it
  A.strikeAt = B.strikeAt = g.time + BOLT.heed + .1;
  assert.deepEqual(dodge(blue, { x: A.x - 20, y: A.y }, 1, 0), [1, 0]);
  A.strikeAt = B.strikeAt = g.time + BOLT.heed;
  // inside, east of the centre: out eastward at full speed, whichever way it was going
  for (const [mx, my] of [[0, 1], [-1, 0], [0, 0]]) {
    const [x, y] = dodge(blue, { x: A.x + 20, y: A.y + 3 }, mx, my);
    near(Math.hypot(x, y), 1);
    assert.ok(x > .7, `out eastward, from ${[mx, my]}: ${[x, y]}`);
    if (my) assert.ok(y > .5, 'and on its way as far as that is as short');
    assert.equal(blue.ai.mode, 'evade');
  }
  // at the centre, where every way is as short: on the way it was going
  const [x, y] = dodge(blue, { x: A.x, y: A.y }, 0, -1);
  near(x, 0);
  near(y, -1);
  // a tie (due west of the centre, heading for it): the bot and its image take each other's image
  const out = dodge(blue, { x: A.x - 30, y: A.y }, 1, 0), mirrored = dodge(orange, image({ x: A.x - 30, y: A.y }), -1, 0);
  near(mirrored[0], -out[0]);
  near(mirrored[1], -out[1]);
  // outside, heading into it: what leads in is taken off
  const edge = { x: A.x - clear - 10, y: A.y };
  assert.deepEqual(dodge(blue, edge, 1, 0).map(v => Math.round(v * 1e9) / 1e9), [0, 0]);
  assert.deepEqual(dodge(blue, edge, Math.SQRT1_2, Math.SQRT1_2).map(v => Math.round(v * 1e9) / 1e9), [0, Math.round(Math.SQRT1_2 * 1e9) / 1e9]);
  assert.deepEqual(dodge(blue, edge, -1, 0), [-1, 0], 'heading away');
  assert.deepEqual(dodge(blue, { x: A.x - clear - 30, y: A.y }, 1, 0), [1, 0], 'farther off');
});

test('rain: a bot holding the zone is out of a mark on it when it strikes (holding on, it would take the strike)', () => {
  for (const dodging of [true, false]) {
    const g = quietGame(3, 'rain'), bot = g.actors[1];
    const [A] = firstMarks(g, { x: ZONE.x, y: ZONE.y });
    Object.assign(bot, { x: A.x, y: A.y });
    // the bot moves (holding its fire), everyone else stands still
    delete g.botControl;
    if (!dodging) g.dodgeLightning = () => {};
    soloBot(g, bot, c => ({ ...c, shoot: false }));
    toStrike(g, A);
    if (dodging) {
      assert.ok(distance(bot, A) >= REACH, `out: ${distance(bot, A).toFixed(1)} px from its centre`);
      assert.deepEqual([bot.hp, g.rain.strikes[0].hit], [100, []]);
    } else {
      assert.ok(distance(bot, A) < REACH, 'it holds the zone');
      assert.equal(bot.hp, 100 - BOLT.damage);
    }
  }
});

test('rain: its lines come before the zone\'s, its start hints in order, its sounds as each step begins, a flash per strike', () => {
  const play = readFileSync(new URL('../src/js/play.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const MPRIO = vm.runInNewContext('(' + /\n  const MPRIO = (\{[^\n]*\});\n/.exec(play)[1] + ')');
  assert.ok(MPRIO.sky > MPRIO.capture && MPRIO.sky < MPRIO.self, 'the sky\'s lines: above a capture, below YOU\'s KO');
  assert.ok(MPRIO.bolt > MPRIO.capture && MPRIO.bolt < MPRIO.sky, 'what the marks mean: right after the downpour\'s line');
  assert.equal(MPRIO.rain, MPRIO.tip, 'the two start hints keep their order (the second waits behind the first)');
  assert.doesNotMatch(play, /pushMsg\(v, 'sky',[^\n]*sfx/);
  assert.match(play, /sky\.begun = rain\.step;\n\s*pushMsg\(v, 'sky', [^\n]*\);\n\s*v\.ev\.push\(\{ sfx: rain\.step === 1 \? 'drop' : 'rumble' \}\);\n\s*\}/,
    'the drip with the drizzle, the far thunder with the downpour');
  assert.equal(play.match(/sky\.thunder = /g).length, 1, 'one place starts a flash');
  assert.match(play, /if \(!fresh\.length\) return;\n\s*sky\.seen = [^\n]*\n\s*sky\.thunder = GS\.state\.frame;\n\s*v\.ev\.push\(\{ sfx: 'thunder' \}\);/,
    'a flash and a thunder once for the frame\'s strikes');
  const flash = vm.runInNewContext(/\n  const THUNDER_FLASH = (\[[^\n]*\]);\n/.exec(play)[1]);
  assert.deepEqual([...flash], [.5, .5, .25, .25], 'one flash, half as bright as the match end\'s, then a quarter');
  assert.ok(LIGHTNING_RULES.every >= 1, 'strikes at least a second apart: one flash a second');
  assert.match(play, /const thunderNear = [^\n]*\n\s*GS\.fx\.flash = T\.flash && !thunderNear/, 'no end flash on top of a strike');
  // the thunder (core.js SFX): a crack, then a rumble
  const core = readFileSync(new URL('../src/js/core.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const thunder = vm.runInNewContext(/\n    thunder: (\[[^]*?\]),\n/.exec(core)[1]);
  const noise = thunder.filter(n => n.w === 'noise');
  assert.equal(thunder[0].w, 'noise');
  for (let i = 1; i < noise.length; i++) {
    assert.ok((noise[i].at || 0) > (noise[i - 1].at || 0), 'one step after another');
    assert.ok(noise[i].lp < noise[i - 1].lp && noise[i].g < noise[i - 1].g, 'quieter and duller as it rolls away');
  }
  const end = Math.max(...thunder.map(n => (n.at || 0) + n.d));
  assert.ok(end >= 45 && end <= 66, `about a second (${end} frames)`);
  // the far thunder: no crack (nothing bright), softer
  const rumble = vm.runInNewContext(/\n    rumble: (\[[^]*?\]),\n/.exec(core)[1]);
  assert.ok(rumble.every(n => n.w !== 'noise' || n.lp <= 600), 'no crack');
  assert.ok(Math.max(...rumble.map(n => n.g)) < Math.max(...thunder.map(n => n.g)), 'softer');
});

// app.mjs in a stand-in page: `search` is the URL's query. Returns GS.app, every savePrefs call (saved) and every
// GS.go call (went). Each call loads a fresh copy of the module.
let pages = 0;
async function loadApp(search) {
  const saved = [], went = [];
  const GS = {
    PROGRESS_KEY: 'gs-progress-v1', loadProgress: () => 1, savePrefs: (key, value) => saved.push([key, value]),
    installApp(app) { GS.app = app; }, go: (...args) => went.push(args), current: {}, state: {},
  };
  Object.assign(globalThis, {
    window: { GS, addEventListener() {} }, location: { search }, requestAnimationFrame() {},
    document: { querySelector: () => null, addEventListener() {}, documentElement: { classList: { toggle() {} } } },
  });
  await import(new URL(`../src/app.mjs?page=${++pages}`, import.meta.url));
  return { app: GS.app, saved, went };
}
const win = app => { Object.assign(app.game, { state: 'ended', winner: 0 }); return app.recordResult(); };

test('app.mjs: ?lab=<id> opens on the card of that stage, and a win on it saves nothing and opens nothing', async () => {
  const { app, saved, went } = await loadApp('?lab=drops');
  assert.equal(app.labStage, 'drops');
  assert.ok(app.showLab());
  assert.deepEqual(went.at(-1).slice(0, 2), ['title', 'lab']);
  assert.equal(app.game.stage.id, 'drops');
  app.startRound('drops');   // the card's あそぶ
  assert.equal(app.game.stage.id, 'drops');
  assert.deepEqual(went.at(-1).slice(0, 2), ['play', 'countdown']);
  assert.equal(win(app), 'win');
  assert.deepEqual(saved, [], 'the progress is not saved');
  assert.equal(app.resultSnapshot().opened, null);
  assert.ok(!app.stageOpen('lanes') && !app.stageOpen('drops'));
  app.retry();
  assert.equal(app.game.stage.id, 'drops', 'もういちど stays on the lab stage');
  // the stage select (pause / result) goes back to the card, the title menu's ゲームスタート to the regular stages
  app.toStageSelect();
  assert.deepEqual(went.at(-1).slice(0, 2), ['title', 'lab']);
  assert.equal(app.game.stage.id, 'drops');
  assert.equal(app.stageToShow(), 'tutorial');
  app.startRound('lanes');
  app.toStageSelect();
  assert.deepEqual(went.at(-1).slice(0, 2), ['title', 'stage2'], 'after a regular match, the stage select as before');
});

test('app.mjs: without a lab stage (or with an unknown id) nothing changes, and a win still opens the next stage', async () => {
  for (const search of ['', '?lab=nope', '?lab=__proto__', '?lab=tutorial']) {
    const { app, saved } = await loadApp(search);
    assert.equal(app.labStage, null, search);
    assert.equal(app.showLab(), false, search);
    app.startRound('tutorial');
    assert.equal(win(app), 'win');
    assert.deepEqual(saved, [['gs-progress-v1', { opened: 2 }]], search);
    assert.ok(app.stageOpen('lanes'));
  }
});
