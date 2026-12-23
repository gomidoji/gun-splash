// たいせん in the menus and on the result pages: the title and the result screen themselves (js/title.js,
// js/result.js), run in a stand-in page that draws nothing (loadPage).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ZONE, distance, puddleOutline } from '../src/game.mjs';
import { loadPage, texts } from './helpers.mjs';

// The page. said: what it spoke; run(n): n frames, each with the promises it settles (a fade ends in one);
// press(...codes): keys, one after the other; mode(): who plays the next round. Any warning or error fails the test
// (but one: how to open a stage, on a locked one's page, is a line a little too wide).
async function open(t, search = '') {
  const noise = [];
  for (const k of ['warn', 'error']) t.mock.method(console, k, (...args) => noise.push(args.join(' ')));
  t.after(() => assert.deepEqual(noise.filter(s => !/wider than 224px .*で かつと あそべる!$/.test(s)), []));
  const page = await loadPage('?seed=11' + search), { GS, key } = page, said = [];
  GS.shell.say = text => { said.push(text); };
  const run = async n => { while (n-- > 0) { GS.tick(1); await null; } };
  const press = async (...codes) => { for (const code of codes) { key(code); await run(1); key(code, false); await run(1); } };
  const menu = async index => { GS.go('title', 'menu', { index }); await run(2); };
  const at = () => { const { two } = GS.screens.title._debug(); return [GS.current.state, two, GS.activeMenu.items[GS.activeMenu.index].id]; };
  return { ...page, said, run, press, menu, at, mode: () => [GS.app.players, GS.app.versus] };
}
const inside = (b, [x, y, w, h]) => b.x0 >= x && b.x1 <= x + w && b.y0 >= y && b.y1 <= y + h;
// They are inside `box` (the action-safe area), and none covers another. (A line the ROM cannot show warns: see open.)
function fits(seen, box = [8, 8, 240, 208]) {
  for (const b of seen) {
    assert.ok(inside(b, box), `${b.s} at x${b.x0}-${b.x1 - 1} y${b.y0}-${b.y1 - 1} is inside ${box}`);
    for (const o of seen) assert.ok(o === b || o.x0 >= b.x1 || o.x1 <= b.x0 || o.y0 >= b.y1 || o.y1 <= b.y0, `${b.s} and ${o.s} do not overlap`);
  }
}

test('the title menu: ゲームスタート is for one, ふたりで あそぶ asks which way, and each way back leads to where it was picked', async t => {
  const { GS, run, press, menu, at, mode, key, mouse, said } = await open(t);
  const rows = { coop: 164, versus: 180 };
  for (const [keys, players, two] of [
    [['ArrowDown', 'Enter', 'ArrowDown', 'Enter'], [2, true], 'versus'],
    [['Enter'], [1, false], null],
    [['ArrowDown', 'Enter', 'Enter'], [2, false], 'coop'],
    [['ArrowDown', 'Enter', 'ArrowUp', 'Enter'], [2, true], 'versus'],   // (over the deck's もどる, which has no row)
  ]) {
    await menu(0);
    await press(...keys); await run(60);
    // (a stage only looked at in たいせん, which is locked otherwise, is not the one the next mode opens on)
    assert.deepEqual([GS.current.state, ...mode()], ['stage1', ...players], keys.join(' '));
    if (two === 'versus') await press('ArrowRight', 'ArrowRight');
    await press('Escape'); await run(40);
    assert.deepEqual(at(), two ? ['menu', two, two] : ['menu', null, 'start']);
    if (!two) continue;
    await press('Escape');
    assert.deepEqual([at(), mode()], [['menu', null, 'start2'], players]);
    // the same with the mouse
    await press('Enter');
    GS.app.players = 1; GS.app.versus = false;
    mouse('pointermove', 100, rows[two]); mouse('pointerdown', 100, rows[two]); mouse('pointerup', 100, rows[two]);
    await run(60);
    assert.deepEqual([GS.current.state, ...mode()], [two === 'versus' ? 'stage3' : 'stage1', ...players]);
  }
  assert.ok(said.some(s => /^ふたりで きょうりょく ステージ1/.test(s)) && said.some(s => /^ふたりで たいせん ステージ1/.test(s)));
  // spoken: what it asks, then the row the cursor is on; and a deck's もどる
  await menu(1); said.length = 0; await press('Enter');
  assert.deepEqual(said, ['ふたりで あそぶ', 'きょうりょく 1Pと 2Pで CPUと しょうぶ']);
  GS.menuPick(2); await run(2);
  assert.deepEqual(at(), ['menu', null, 'start2']);
  // 1P's up and 2P's down in one frame: the cursor is not left on that もどる, which has no row
  await press('Enter');
  key('KeyW'); key('ArrowDown'); await run(1);
  assert.equal(at()[2], 'versus');
});

test('the lab card: あそぶ is for one, 2Pで asks which way, and the match that starts is that one', async t => {
  const { GS, run, press, at, mode, mouse, said } = await open(t, '&lab=gate');
  const card = async () => { GS.app.showLab(); await run(20); };
  for (const [keys, players] of [
    [['ArrowRight', 'Enter', 'ArrowRight', 'Enter'], [2, true]],
    [['Enter'], [1, false]],
    [['ArrowRight', 'Enter', 'Enter'], [2, false]],
  ]) {
    await card(); await press(...keys); await run(60);
    assert.deepEqual([GS.current.id, GS.app.game.stage.id, ...mode(), GS.app.game.players, GS.app.game.versus], ['play', 'gate', ...players, ...players]);
  }
  await card(); await press('ArrowRight', 'Enter');
  assert.deepEqual(at(), ['lab', 'coop', 'coop']);
  await press('ArrowLeft'); assert.equal(at()[2], 'versus');   // (over the deck's もどる)
  await press('ArrowUp'); assert.equal(at()[2], 'versus');
  said.length = 0; await press('Escape');
  assert.deepEqual([at(), said], [['lab', null, 'play2'], ['ふたりで あそぶ']]);   // (the row, not the whole card again)
  // a tap on the map starts too: in the choice, the mode the cursor is on
  await press('Enter', 'ArrowRight');
  mouse('pointerdown', 60, 60); mouse('pointerup', 60, 60); await run(60);
  assert.deepEqual([GS.current.id, ...mode()], ['play', 2, true]);
});

test('with a touch screen alone the rows for two are grey and do nothing; a pad or a key wakes them', async t => {
  const { GS, run, menu, at, mode, mouse, key, pads, pad } = await open(t, '&lab=gate');
  GS.state.layout = 'portrait';   // (a phone held upright)
  const grey = () => texts(GS).filter(b => b.set === 'HL').map(b => b.s);
  const tap = async (x, y) => { mouse('pointerdown', x, y); mouse('pointerup', x, y); await run(60); };
  const deck = async i => { GS.menuPick(i); await run(2); };
  await menu(0);
  assert.deepEqual(grey(), ['ふたりで あそぶ']);
  await tap(100, 160); await deck(1);
  assert.deepEqual(at(), ['menu', null, 'start']);
  GS.app.showLab(); await run(20);
  assert.deepEqual(grey(), ['2Pで']);
  await tap(100, 205); await deck(1);
  assert.deepEqual(at(), ['lab', null, 'play']);
  // a pad counts from its first button (up: it moves nothing here)
  pads.push(pad());
  pads[0].buttons[12].pressed = true; await run(1);
  pads[0].buttons[12].pressed = false; await run(1);
  assert.deepEqual(grey(), []);
  await deck(1);
  assert.deepEqual(at(), ['lab', 'coop', 'coop']);
  // gone while the choice is open: only the way back is left
  pads.length = 0; await run(1);
  assert.deepEqual(grey(), ['きょうりょく', 'たいせん']);
  await tap(60, 205); await tap(60, 60); await deck(1);   // (a row, the map, a button)
  assert.deepEqual(at(), ['lab', 'coop', 'coop']);
  await deck(2);
  assert.equal(at()[1], null);
  key('KeyQ'); key('KeyQ', false); await run(1);
  await deck(1); await deck(1); await run(60);
  assert.deepEqual([GS.current.id, ...mode()], ['play', 2, true]);
});

test('B on a pad closes the manual a pad opened, and does nothing more until it is pressed again', async t => {
  const { GS, menu, pads, pad, frame } = await open(t);
  GS.shell.openManual = () => { GS.state.manualOpen = true; };
  GS.shell.closeManual = () => { GS.state.manualOpen = false; };
  const hold = async (i, down, n = 6) => { pads[0].buttons[i].pressed = down; while (n-- > 0) { frame(ms += 17); await null; } };
  let ms = 1000;
  pads.push(pad());
  await menu(2);
  await hold(0, true); await hold(0, false);
  assert.equal(GS.state.manualOpen, true);
  await hold(9, true); await hold(9, false);   // (START and A do nothing there)
  await hold(0, true); await hold(0, false);
  assert.equal(GS.state.manualOpen, true);
  await hold(1, true);
  assert.deepEqual([GS.state.manualOpen, GS.current.state], [false, 'menu']);
  await hold(1, false); await hold(1, true);
  assert.equal(GS.current.state, 'title');
});

test('the choice fits in the window of the menu, and in the bottom row of the lab card', async t => {
  const m = await open(t, '&lab=gate'), { GS, press, menu, run } = m;
  const labels = seen => seen.map(b => b.s);
  await menu(1);
  const win = GS.win, boxes = [];
  GS.win = (c, x, y, w, h, o) => { boxes.push([x, y, w, h]); return win(c, x, y, w, h, o); };
  const rows = texts(GS).filter(b => inside(b, boxes[0]));
  assert.deepEqual(labels(rows), ['ゲームスタート', 'ふたりで あそぶ', 'せつめいしょ', 'オプション']);
  await press('Enter');
  for (const line of [['1P', '+', '2P', ' VS CPU'], ['1P', ' VS ', '2P']]) {
    const [box] = boxes.splice(0).slice(-1), seen = texts(GS).filter(b => b.y1 > box[1] && b.y0 < box[1] + box[3]);
    assert.deepEqual(labels(seen), ['ふたりで あそぶ', 'きょうりょく', 'たいせん', ...line]);
    fits(seen, [box[0] + 8, box[1] + 4, box[2] - 16, box[3] - 8]);
    await press('ArrowDown');
  }
  GS.app.showLab(); await run(20); await press('ArrowRight', 'Enter');
  fits(texts(GS));
  assert.deepEqual(labels(texts(GS).filter(b => b.y0 === 200)), ['きょうりょく', 'たいせん']);
});

test('the stage select says who plays, has every regular stage open in たいせん, and one player\'s locks are back after it', async t => {
  const { GS, run, press, said } = await open(t);
  const LOCKED = 'まだあそべない', page = async n => { said.length = 0; GS.go('title', 'stage' + n, {}); await run(2); return texts(GS); };
  const tag = seen => seen.filter(b => b.y0 === 200 && b.x0 > 170);
  for (let n = 1; n <= 5; n++) {
    Object.assign(GS.app, { players: 2, versus: true });
    const vs = await page(n), text = vs.map(b => b.s);
    fits(vs);
    assert.deepEqual(tag(vs).map(b => [b.s, b.set, b.x1]), [['1P', 'H7', 200], [' VS ', 'H0', 232], ['2P', 'H8', 248]]);
    assert.equal(text.includes(LOCKED), n === 5);
    // what one player's card says and is not so here: the first stage's CPUs do not wait, and a win opens nothing
    assert.equal(text.includes('CPUも はじめから うってくる'), n === 1);
    assert.equal(text.includes('じょうきゅうの CPUに かとう!'), n === 5);
    assert.ok(!text.some(s => /4秒|あそべる!/.test(s)));
    if (n < 5) assert.deepEqual(vs.filter(b => b.y1 < 110 && /^\dP$/.test(b.s)).map(b => [b.s, b.set]), [['1P', 'H7'], ['2P', 'H8']]);
    assert.match(said.join(' '), /^ふたりで たいせん /);
    Object.assign(GS.app, { players: 2, versus: false });
    const coop = await page(n);
    assert.deepEqual([tag(coop).map(b => [b.s, b.x1]), coop.some(b => b.s === LOCKED)], [[['2P CO-OP', 248]], n > 1]);
    Object.assign(GS.app, { players: 1, versus: false });
    const one = await page(n);
    assert.deepEqual([tag(one), one.some(b => b.s === LOCKED), one.some(b => /4秒|あそべる!/.test(b.s))], [[], n > 1, true]);
    assert.doesNotMatch(said.join(' '), /ふたり|たいせん/);
    assert.deepEqual(coop.filter(b => b.s !== '2P CO-OP'), one, 'but for the tag, the page of きょうりょく is one player\'s');
    if (n > 1) { await press('Enter'); assert.equal(GS.current.state, 'stage' + n, 'a locked stage does not start'); }
  }
});

test('1P and 2P stand clear of the water, the pumps and the zone on the map of every stage', async t => {
  const { GS, run } = await open(t, '&unlock=1');
  Object.assign(GS.app, { players: 2, versus: true });
  const inPool = (q, pts) => pts.reduce((on, a, i) => {
    const b = pts.at(i - 1);
    return (a.y > q.y) !== (b.y > q.y) && q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x ? !on : on;
  }, false);
  for (const st of [...GS.STAGES, ...GS.LAB_STAGES]) {
    GS.app.labStage = st.id;
    if (st.lab) GS.go('title', 'lab', { two: 'versus' }); else GS.go('title', 'stage' + st.no, {});
    await run(120);   // (past the special stage's unveiling)
    const marks = texts(GS).filter(b => b.y1 < 110 && /^\dP$/.test(b.s));
    assert.deepEqual(marks.map(b => [b.s, b.x0 < 76]), [['1P', true], ['2P', false]], st.id);
    // the dots of a mark with their outline, as points of the field (the map: from x16 y36, 10 units to a dot)
    for (const b of marks) for (let i = b.x0 - 1; i <= b.x1; i++) for (let j = b.y0 - 1; j <= b.y1; j++) {
      const q = { x: (i + .5 - 16) * 10, y: (j + .5 - 36) * 10 }, what = `${st.id}: ${b.s} does not cover `;
      assert.ok(!st.pools.some(p => inPool(q, puddleOutline(p, 1))), what + 'water');
      assert.ok(!st.taps.some(p => distance(q, p) < 20), what + 'a pump');
      assert.ok(distance(q, ZONE) > ZONE.r, what + 'the zone');
    }
  }
});

test('a versus result is its winner\'s on all three pages, and after it one player\'s is theirs again', async t => {
  const { GS, run, press, said } = await open(t);
  // a match decided by hand: the texts of the result's three pages, and all that was said
  async function result(players, versus, end) {
    Object.assign(GS.app, { players, versus });
    GS.app.startRound('tutorial'); await run(2);
    Object.assign(GS.app.game, { state: 'ended', ...end });
    said.length = 0;
    GS.go('result', end.winner === null ? 'draw-1' : 'win-1', { live: true });
    const pages = [];
    for (const [p, whole] of [[1, 190], [2, 95], [3, 200]]) {   // (frames until all of a page is there; it turns by itself later)
      await run(whole);
      assert.equal(GS.current.state.slice(-1), String(p));
      pages.push(texts(GS));
      if (p < 3) { await press('Enter'); await run(8); }
    }
    const strings = pages.map(seen => seen.map(b => b.s)), top = pages[2].filter(b => b.y0 < 16 && b.x0 > 104);
    return { head: pages[0].filter(b => b.name === 'banner').map(b => b.s).join(''), strings, all: strings.flat(), top: top.map(b => b.s).join(''),
      owner: pages[2].filter(b => b.y1 === 79).map(b => [b.s, b.set]), said: said.join('|') };
  }
  const orange = await result(2, true, { winner: 1, reason: '全滅' });
  assert.equal(orange.head, '2PWIN!');
  assert.ok(orange.strings[0].includes('オレンジチームの かち!'));
  assert.ok(orange.strings[1].includes('WEAK 1P 0/0 2P 0/0'));
  assert.deepEqual([orange.owner, orange.top], [[['2P', 'H8']], '1P 0-1 2P']);
  assert.match(orange.said, /2P WIN! オレンジチームの かち!.*2Pの しょうごう.*せんせき 1P 0、2P 1/);
  const blue = await result(2, true, { winner: 0, reason: 'タイムアップ' });
  assert.deepEqual([blue.head, blue.owner, blue.top], ['1PWIN!', [['1P', 'H7']], '1P 1-1 2P']);
  assert.match(blue.said, /1P WIN! ブルーチームの かち!/);
  const draw = await result(2, true, { winner: null, reason: 'タイムアップ' });
  assert.deepEqual([draw.head, draw.owner, draw.top], ['DRAWGAME', [['1P', 'H7'], ['2P', 'H8']], '1P 1-1 2P△1']);
  for (const r of [orange, blue, draw]) assert.ok(!r.all.some(s => /YOU|せんせき/.test(s)));
  for (const [players, record] of [[2, '●1-0'], [1, '●●2-0']]) {
    const own = await result(players, false, { winner: 0, reason: '全滅' });
    assert.deepEqual([own.head, own.owner, own.top], ['YOUWIN!', [], 'せんせき' + record]);
    assert.equal(own.all.includes('2P'), players === 2);
  }
});

test('from a versus result もういちど and ステージ選択 stay in たいせん; after タイトルへ, ゲームスタート is for one', async t => {
  const { GS, run, press, menu, at, mode } = await open(t);
  const match = () => [GS.current.id, GS.app.game.stage.id, GS.app.game.players, GS.app.game.versus];
  // the match on hand decided, and its result's menu
  const decided = async () => {
    assert.deepEqual(match(), ['play', 'lanes', 2, true]);
    Object.assign(GS.app.game, { state: 'ended', winner: 1, reason: '全滅' });
    GS.go('result', 'win-3', { live: true }); await run(200);
  };
  await menu(1);
  await press('Enter', 'ArrowDown', 'Enter'); await run(60);
  await press('ArrowRight', 'Enter'); await run(60);   // (stage 2, which is locked for one player)
  await decided(); await press('Enter'); await run(60);   // もういちど
  await decided(); await press('ArrowRight', 'Enter'); await run(60);   // ステージ選択
  assert.deepEqual([GS.current.state, ...mode()], ['stage2', 2, true]);
  await press('Escape'); await run(40);
  assert.deepEqual(at(), ['menu', 'versus', 'versus']);
  await press('Enter'); await run(60);
  await press('Enter'); await run(60);
  await decided(); await press('ArrowDown', 'Enter'); await run(60);   // タイトルへ
  await press('Enter'); await run(80);
  assert.deepEqual(at(), ['menu', null, 'start']);
  await press('Enter'); await run(60);
  assert.deepEqual([GS.current.state, ...mode()], ['stage1', 1, false]);
  // (and opens again on the page last looked at, a locked one too, as without たいせん)
  await press('ArrowRight', 'ArrowRight', 'Escape'); await run(40);
  await press('Enter'); await run(60);
  assert.equal(GS.current.state, 'stage3');
  await press('ArrowLeft', 'ArrowLeft', 'Enter'); await run(60);
  assert.deepEqual(match(), ['play', 'tutorial', 1, false]);
});

test('the result\'s own self test passes, its versus cases too', async t => {
  t.mock.method(console, 'warn', () => {});   // (it feeds in a match that loses water, which warns)
  const { GS } = await loadPage(), { rows } = GS.screens.result._liveSelfTest();
  assert.deepEqual(rows.filter(r => r.issues.length), []);
  assert.deepEqual([...new Set(rows.map(r => r.head))].sort(), ['1P WIN!', '2P WIN!', 'DRAW GAME', undefined]);
});

test('with no more than the rules behind them (the manual\'s pictures) the screens draw one player\'s', async t => {
  const { GS } = await open(t);
  GS.app = { live: false, rules: GS.app.rules };
  const still = (id, st) => texts(GS, () => GS.still(id, st)).map(b => b.s);
  for (let n = 1; n <= 5; n++) {
    const seen = still('title', 'stage' + n);
    assert.ok(seen.includes('▶') && seen.includes('◀') && !seen.some(s => /\dP|VS/.test(s)), 'stage' + n);
  }
  for (const o of ['win', 'lose', 'draw']) {
    const seen = [1, 2, 3].flatMap(p => still('result', o + '-' + p));
    assert.ok(seen.includes('せんせき') && !seen.some(s => /\dP/.test(s)), o);
  }
});
