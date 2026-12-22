// Versus (two players, one on each team): who is played, whose control goes where, what the bots around them do, that
// neither side has anything the other does not, and what app.mjs counts and saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, STAGES, CONFIG, COOP, ZONE } from '../src/game.mjs';
import { apart, conserved, loadApp, near, quietGame } from './helpers.mjs';

const dt = 1 / 60;
const versusGame = () => quietGame(42, null, 2, true);
// everything a step changes that the names do not touch
const dump = g => [g.time, g.state, g.winner, g.reason, g.scores, g.zoneOwner, g.usedWater, g.discardedWater,
  g.actors.map(a => [a.x, a.y, a.aim, a.hp, a.water, a.alive, a.weapon, a.charge, a.recoil, a.tapId, a.stats, a.ai.duty, a.ai.mode]),
  g.puddles.map(p => p.water), g.bullets.length, g.blocks.map(b => b.hp), g.items.length];

test('a versus game has a player on each team: actors 0 and 3, each with its team\'s other two as bots', () => {
  const g = new Game(1, 'tutorial', 2, true);
  assert.equal(g.versus, true);
  assert.equal(g.players, 2);
  assert.deepEqual(g.actors.map(a => a.human), [true, false, false, true, false, false]);
  assert.deepEqual(g.actors.map(a => a.name), ['1P', 'アオ', 'ミオ', '2P', 'レン', 'ナギ']);
  assert.deepEqual(g.actors.map(a => a.team), [0, 0, 0, 1, 1, 1]);
  for (const other of [new Game(1, 'tutorial'), new Game(1, 'tutorial', 2), new Game(1, 'tutorial', 1, true)])
    assert.equal(other.versus, false, 'one player, or two in co-op, is not versus');
  assert.deepEqual(new Game(1, 'tutorial', 1, true).actors.map(a => a.name), ['YOU', 'アオ', 'ミオ', 'カイ', 'レン', 'ナギ']);
});

test('reset keeps versus unless it is told otherwise, and one player ends it', () => {
  const g = new Game(1, 'tutorial', 2, true);
  g.reset(2, 'lanes');
  assert.equal(g.versus, true);
  assert.equal(g.actors[3].human, true);
  g.reset(3, 'lanes', 2, false);
  assert.equal(g.versus, false);
  assert.deepEqual(g.actors.map(a => a.human), [true, true, false, false, false, false]);
  g.reset(4, 'lanes', 2, true);
  g.reset(5, 'lanes', 1);
  assert.equal(g.versus, false);
  assert.equal(g.actors[3].name, 'カイ');
});

test('versus starts as the one-player match does, and both teams keep their role 1 bot', () => {
  const one = new Game(9, 'alleys'), vs = new Game(9, 'alleys', 2, true);
  const start = g => g.actors.map(a => [a.x, a.y, a.aim, a.water, a.ai.phase, a.ai.refill]);
  assert.deepEqual(start(vs), start(one));
  assert.equal(vs.initialTotalWater, one.initialTotalWater);
  assert.deepEqual(vs.actors.map(a => a.ai.refill), [false, true, false, false, true, false]);
});

test('the first control is actor 0\'s, the second actor 3\'s; a control alone is the first player\'s', () => {
  const g = versusGame();
  apart(g, 300, 500);
  const [p1, p2] = [g.actors[0], g.actors[3]];
  for (let i = 0; i < 15; i++) g.update(dt, [{ x: 1, y: 0, aim: 1 }, { x: -1, y: 0, aim: 2 }]);
  near(p1.x, 300 + CONFIG.speed * .25);
  near(p2.x, 500 - CONFIG.speed * .25);
  assert.deepEqual([p1.aim, p2.aim], [1, 2]);
  const at = p2.x;
  for (let i = 0; i < 15; i++) g.update(dt, { x: 1, y: 0 });
  near(p1.x, 300 + CONFIG.speed * .5);
  assert.equal(p2.x, at, 'no control for the second player: it stands');
});

test('the two pick their own weapons and hit each other', () => {
  const g = versusGame();
  apart(g, 300, 420);
  const [p1, p2] = [g.actors[0], g.actors[3]];
  assert.ok(g.selectWeapon(p2, 'splash'));
  assert.deepEqual([p1.weapon, p2.weapon], ['normal', 'splash']);
  for (let i = 0; i < 30; i++) g.update(dt, [{ aim: 0, shoot: true }, { aim: Math.PI, shoot: true }]);
  assert.ok(p1.hp < CONFIG.health && p2.hp < CONFIG.health);
  assert.ok(p1.stats.hits > 0 && p2.stats.hits > 0);
});

test('opponents have no leash: each walks as far from the other as the arena goes', () => {
  const g = versusGame();
  apart(g, 200, 300);
  const [p1, p2] = [g.actors[0], g.actors[3]];
  for (const a of g.actors) assert.equal(g.leashMate(a), null);
  for (let i = 0; i < 600; i++) g.update(dt, [{ x: -1, y: 0 }, { x: 1, y: 0 }]);
  assert.ok(p2.x - p1.x > COOP.leashX + 300, `${p2.x - p1.x} apart`);
});

// (Not in the first stage: there orange's bots go easy on a single player at first, and never in versus. See below.)
for (const [id, seconds] of [[null, 60], ['lanes', 90], ['special', 90], ['rain', 60]]) {
  test(`${id ?? 'no stage'}: played by bots, a versus match is the one-player match of the same seed, step by step`, () => {
    const one = new Game(23, id), vs = new Game(23, id, 2, true);
    one.autopilot = vs.autopilot = true;
    one.start(); vs.start();
    for (let i = 0; i < seconds * 60 && one.state === 'playing'; i++) {
      one.update(dt, {}); vs.update(dt, [{ x: -1 }, { x: -1 }]);   // the players' input is ignored while the bots drive
      assert.deepEqual(dump(vs), dump(one), `step ${i + 1}`);
      assert.deepEqual(vs.actors.map(a => a.human), [true, false, false, true, false, false]);
    }
  });
}

// ---------------------------------------------------------------- neither side has an edge
// A player's script in blue's frame; turned() is the same in orange's.
const turned = c => ({ ...c, x: -c.x, y: -c.y, aim: c.aim + Math.PI });
const SCRIPTS = {
  idle: () => ({ x: 0, y: 0, aim: 0, shoot: false }),
  busy: f => ({ x: f < 120 ? .5 : 0, y: f % 200 < 100 ? .3 : -.3, aim: .3 * Math.sin(f / 40), shoot: f % 90 < 20 }),
  rush: f => ({ x: f < 170 ? 1 : .3 * Math.sin(f / 50), y: f < 170 ? .2 * Math.sin(f / 30) : Math.cos(f / 45), aim: .8 * Math.sin(f / 37), shoot: f % 45 < 30 }),
};
const same = (a, b, at) => {
  assert.ok(Math.hypot(a.x + b.x - CONFIG.width, a.y + b.y - CONFIG.height) < .01, `positions at ${at}`);
  assert.ok(Math.abs(Math.sin(a.aim - b.aim)) < .01 && Math.cos(a.aim - b.aim) < 0, `aims at ${at}`);
  const state = c => [c.alive, c.firing, c.weapon, c.hp, Math.round(c.water * 1e6), c.stats.shots, c.stats.hits, c.stats.kills];
  assert.deepEqual(state(a), state(b), `state at ${at}`);
};
// the one random thing a bot has, the same for each bot and its image (as in mirror.test.mjs)
const even = g => { for (let r = 0; r < 3; r++) g.actors[3 + r].ai.phase = g.actors[r].ai.phase; };

// (The first stage too: in versus orange's bots, the second player's mates, do not go easy for its first 4 s.)
for (const [id, name] of [['tutorial', 'idle'], ['tutorial', 'busy'], ['lanes', 'rush'], ['maze', 'rush'], ['gate', 'busy'], ['spring', 'rush'], ['rain', 'rush']]) {
  test(`${id}: two players who do the same (${name}) get the same match, from the first step to the last`, () => {
    const g = new Game(1, id, 2, true);
    even(g);
    g.start();
    for (let f = 1; g.state === 'playing'; f++) {
      const c = SCRIPTS[name](f);
      g.update(dt, [c, turned(c)]);
      for (let r = 0; r < 3; r++) same(g.actors[r], g.actors[3 + r], `${g.time.toFixed(2)} s, role ${r}`);
      assert.equal(g.scores[0], g.scores[1]);
    }
    assert.equal(g.winner, null);
    assert.ok(g.actors.some(a => !a.human && a.stats.shots > 0), 'the bots fought');
  });
}

for (const id of ['lanes', 'gate']) test(`${id}: two players who swap seats swap the result`, () => {
  const { busy, rush } = SCRIPTS;
  const a = new Game(1, id, 2, true), b = new Game(1, id, 2, true);
  for (const g of [a, b]) { even(g); g.start(); }
  for (let f = 1; a.state === 'playing'; f++) {
    a.update(dt, [rush(f), turned(busy(f))]);
    b.update(dt, [busy(f), turned(rush(f))]);
    for (let k = 0; k < 6; k++) same(a.actors[k], b.actors[(k + 3) % 6], `${a.time.toFixed(2)} s, actor ${k}`);
    assert.deepEqual(a.scores, [...b.scores].reverse());
  }
  assert.equal(a.reason, b.reason);
  assert.equal(b.winner, a.winner === null ? null : 1 - a.winner);
  assert.notEqual(a.winner, null, 'one of the two seats won');
});

test('turning right round while charging the long barrel, orange\'s aim is blue\'s turned by 180 degrees', () => {
  const way = (x, y) => ({ aim: Math.atan2(y + 0, x + 0), shoot: true });   // (as the keys give it: no -0)
  for (const [x, y] of [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]) {
    const g = versusGame(), [p1, p2] = [g.actors[0], g.actors[3]];
    apart(g, 300, 700);
    for (const p of [p1, p2]) assert.ok(g.selectWeapon(p, 'long'));
    for (let i = 0; i < 90 && !p1.charge; i++) g.update(dt, [way(x, y), way(-x, -y)]);
    for (let i = 0; i < 20; i++) {
      g.update(dt, [way(-x, -y), way(x, y)]);
      assert.ok(p1.charge > 0 && p2.charge > 0);
      near(Math.cos(p2.aim), -Math.cos(p1.aim)); near(Math.sin(p2.aim), -Math.sin(p1.aim));
    }
    assert.ok(Math.abs(Math.sin(p1.aim - way(x, y).aim)) > .5, 'they are on their way round');
  }
});

test('the bots of both teams share out their duties among themselves, never to a player', () => {
  const g = new Game(7, 'tutorial', 2, true), [p1, p2] = [g.actors[0], g.actors[3]];
  g.start();
  const bots = () => { g.update(dt, [{}, {}]); return [1, 2, 4, 5].map(i => g.actors[i].ai); };
  // a player with an empty tank: it is still the dry bot that goes for water
  p1.water = p2.water = 0;
  g.actors[1].water = g.actors[4].water = 20;
  assert.deepEqual(bots().map(ai => ai.duty), ['supply', 'anchor', 'supply', 'anchor']);
  // a player with a full one in the middle: a bot is the team's anchor all the same, and the other its first flanker
  // (above the middle for blue, below it for orange)
  Object.assign(p1, { x: 560, y: 360, water: 100 }); Object.assign(p2, { x: 640, y: 360, water: 100 });
  g.actors.forEach(a => { if (!a.human) a.water = 80; });
  assert.deepEqual(bots().map(ai => [ai.duty, Math.sign(ai.goal.y - ZONE.y)]), [['flank', -1], ['anchor', 0], ['flank', 1], ['anchor', 0]]);
});

// a plain stage, the grid stage with sand and items, a lab stage with its own rule
for (const id of ['tutorial', 'special', 'rain']) test(`${id}: a full versus round ends and conserves water`, () => {
  const g = new Game(31, id, 2, true);
  g.start();
  const drive = g.botControl.bind(g);   // both players steered by the bot controller, through the players' own input path
  for (let i = 0; i < 90 * 60 + 600 && g.state === 'playing'; i++) {
    g.update(dt, [g.actors[0], g.actors[3]].map(a => (a.alive ? drive(a, dt) : {})));
  }
  assert.equal(g.state, 'ended');
  conserved(g);
});

// ---------------------------------------------------------------- app.mjs
const end = (app, winner) => { Object.assign(app.game, { state: 'ended', winner }); return app.recordResult(); };

test('app.mjs: ?players=2&vs=1 starts versus rounds; vs alone, or two players alone, does not', async () => {
  for (const [search, players, versus] of [['?players=2&vs=1', 2, true], ['?players=2', 2, false], ['?vs=1', 1, false], ['', 1, false]]) {
    const { app } = await loadApp(search);
    app.startRound('tutorial');
    assert.deepEqual([app.game.players, app.game.versus], [players, versus], search);
    app.retry();
    assert.deepEqual([app.game.players, app.game.versus], [players, versus], `${search}: again`);
    assert.equal(app.resultSnapshot().versus, versus);
  }
});

test('app.mjs: a versus round counts once, in the tally only: no record of the one player\'s, no stage opened, nothing saved', async () => {
  const { app, saved } = await loadApp('?players=2&vs=1');
  const outcomes = [];
  for (const winner of [0, 1, 1, null]) {
    app.startRound('tutorial');
    assert.equal(app.recordResult(), null, 'not before it is decided');
    outcomes.push(end(app, winner));
    app.recordResult();
  }
  assert.deepEqual(outcomes, ['win', 'lose', 'lose', 'draw'], 'seen from 1P');
  assert.deepEqual(app.session.vs, { p1: 1, p2: 2, draw: 1 });
  assert.deepEqual(app.resultSnapshot().tally, { p1: 1, p2: 2, draw: 1 });
  assert.equal(app.resultSnapshot().opened, null);
  assert.deepEqual(app.session.record, []);
  assert.deepEqual(saved, []);
  // back to one player: its own record and progress, the tally as it was
  app.players = 1;
  app.startRound('tutorial');
  assert.equal(app.game.versus, false);
  end(app, 0);
  assert.deepEqual(app.session.record, ['win']);
  assert.deepEqual(app.session.vs, { p1: 1, p2: 2, draw: 1 });
  assert.deepEqual(saved, [['gs-progress-v1', { opened: 2 }]]);
});

test('app.mjs: versus has every regular stage open, the special one only once a player has opened it', async () => {
  const regular = STAGES.filter(s => !s.special).map(s => s.id), open = app => STAGES.map(s => s.id).filter(app.stageOpen);
  for (const [opened, own] of [[1, ['tutorial']], [3, regular.slice(0, 3)], [STAGES.length, STAGES.map(s => s.id)]]) {
    const { app } = await loadApp('', opened);
    assert.deepEqual(open(app), own);
    app.players = 2;
    assert.deepEqual(open(app), own, 'co-op shares the one player\'s progress');
    app.versus = true;
    assert.deepEqual(open(app), opened === STAGES.length ? own : regular);
    assert.equal(app.stageOpen('drops'), false, 'a lab stage is not one of them');
    app.players = 1;
    assert.deepEqual(open(app), own, 'one player has the locks back, whatever was played last');
  }
});

test('app.mjs: the title demo stays a one-player match after versus rounds, and counts nowhere', async () => {
  const { app } = await loadApp('?players=2&vs=1');
  app.startDemo();
  assert.deepEqual([app.game.players, app.game.versus, app.game.autopilot], [1, false, true]);
  end(app, 0);
  assert.deepEqual([app.session.record, app.session.vs], [[], { p1: 0, p2: 0, draw: 0 }]);
  app.endDemo();
  app.startRound('lanes');
  assert.equal(app.game.versus, true, 'the next round is versus again');
});
