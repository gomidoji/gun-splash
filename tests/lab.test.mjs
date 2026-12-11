// The lab stages (game.mjs LAB_STAGES, played on their own with ?lab=<id>): kept out of the regular list, found by id,
// given ROM text that fits, and never able to change the saved progress. Their geometry and full rounds are checked
// with the regular stages in stages.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as rules from '../src/game.mjs';
import { romChars, romWidth } from '../fonts.mjs';
import { advance, conserved, near, quietGame } from './helpers.mjs';

const { Game, STAGES, LAB_STAGES, AI_LEVELS, ZONE, stageById, distance, insidePuddle, incomingDamageMultiplier } = rules;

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
  assert.deepEqual([...GS.STAGES, ...GS.LAB_STAGES].filter(s => s.wetZone).map(s => s.id), ['spring'],
    'the zone is drawn over the water where a spring reaches into it (at full)');
  for (const [i, st] of GS.LAB_STAGES.entries()) {
    assert.deepEqual([st.lab, st.special, st.no, st.tag, st.short], [true, false, null, `LAB ${i + 1}`, `L${i + 1}`]);
    assert.equal(st.pools.length, 4);
    for (const line of [...st.nameRom, st.levelRom, ...st.descRom]) await fitsRom(line, st.id);
    assert.equal(st.descRom.length, 3);
  }
  // the rooms stage: the only one with sliding doors (GS.drawDoors); it, the forest, the gate and the spring have a
  // look of their own (the mansion; the forest's floor and trees; the checkpoint's meadow, highway, roofed wall and gate
  // posts; the springs' stone-rimmed basins on moss, core.js)
  const ownLook = [...GS.STAGES, ...GS.LAB_STAGES].filter(s => s.doors.length || s.look !== null);
  assert.deepEqual(ownLook.map(s => [s.id, s.look]), [['rooms', 'house'], ['forest', 'forest'], ['gate', 'gate'], ['spring', 'spring']]);
  assert.deepEqual(GS.LAB_STAGES.find(s => s.id === 'spring').pools.map(p => p.well), [0, 0, 4, 4], 'data.js keeps the springs');
  assert.deepEqual(GS.LAB_STAGES.find(s => s.id === 'rooms').doors.map(d => ({ ...d })), stageById('rooms').doors);
  const play = readFileSync(new URL('../src/js/play.js', import.meta.url), 'utf8');
  // their hints (play.js TXT.door, TXT.forest, TXT.gate, TXT.spring, written out here: change both together)
  const hints = { rooms: ['ふすまは ちかづくと ひらく!', 'とじた ふすまは 弾を とめる!'],
    forest: ['きは うつと たおれる!', 'たおれた きは また はえる!', 'ロングで 1れつ なぎたおせ!'],
    gate: ['陣地は せきしょの もん!', '上下の うら道から まわれ!'],
    spring: ['上と下の いずみは 枯れない!', '陣地の 水でも ダメージ×2!'] };
  for (const [id, lines] of Object.entries(hints)) for (const line of lines) {
    assert.ok(play.includes(`'${line}'`), `play.js has the line: ${line}`);
    await fitsRom(line, id);
  }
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
