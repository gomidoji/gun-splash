// src/js/store.js: what comes in from outside the code (localStorage, messages) never gets in as it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SOURCE = readFileSync(new URL('../src/js/store.js', import.meta.url), 'utf8');
// the script in a sandbox: `entries` is what localStorage holds (strings), `storage` replaces it altogether, `json`
// replaces the script's JSON
function load({ entries = {}, origin = 'https://game.example', storage, json } = {}) {
  const data = new Map(Object.entries(entries));
  const localStorage = storage || { getItem: k => (data.has(k) ? data.get(k) : null), setItem: (k, v) => { data.set(k, String(v)); } };
  const window = { origin };
  const context = vm.createContext({ window, localStorage, ...(json && { JSON: json }) });
  vm.runInContext(SOURCE, context, { filename: 'store.js' });
  // run: an expression evaluated next to the script, with GS in reach. What the pages pass to the script (a RegExp
  // among the choices) is made in the script's own realm there, as in a page.
  return { GS: window.GS, data, run: code => vm.runInContext('(GS => (' + code + '))', context)(window.GS) };
}
// values made in the sandbox have the sandbox's prototypes, which deepStrictEqual tells apart: copy them out
const plain = x => JSON.parse(JSON.stringify(x));

const DEFAULTS = { display: 'dot', sound: true, page: 'p1', level: 1 };
// the call shell.js makes, in small: a list of choices, a pattern, a boolean and a number
const LOAD = `GS.loadPrefs('k', ${JSON.stringify(DEFAULTS)}, { display: ['dot', '43', 'crt'], page: /^[a-z][a-z0-9]{0,15}$/ })`;
const prefs = saved => plain(load({ entries: { k: typeof saved === 'string' ? saved : JSON.stringify(saved) } }).run(LOAD));

test('loadPrefs: values that fit are kept', () => {
  assert.deepEqual(prefs({ display: 'crt', sound: false, page: 'cover1', level: 3 }), { display: 'crt', sound: false, page: 'cover1', level: 3 });
  assert.deepEqual(prefs({ display: '43' }), { ...DEFAULTS, display: '43' });
});

test('loadPrefs: anything else falls back to the default, key by key', () => {
  const bad = [
    { display: 'huge' }, { display: 1 }, { display: ['dot'] }, { display: null }, { display: { toString: 'dot' } },
    { sound: 'true' }, { sound: 1 }, { sound: null },
    { page: 'P1' }, { page: 'p1#x' }, { page: 'p1/../x' }, { page: 'a'.repeat(17) }, { page: 7 }, { page: ['p1'] },
    { level: '3' }, { level: null }, { level: [3] }, { level: {} },
  ];
  for (const saved of bad) assert.deepEqual(prefs(saved), DEFAULTS, JSON.stringify(saved));
  // one bad key does not spoil the others
  assert.deepEqual(prefs({ display: 'huge', sound: false }), { ...DEFAULTS, sound: false });
});

test('loadPrefs: an entry that is not an object of settings is ignored whole', () => {
  for (const raw of ['', 'null', '7', '"dot"', 'true', '[]', '{', 'undefined', '{"display":"crt"', '<script>alert(1)</script>']) {
    assert.deepEqual(prefs(raw), DEFAULTS, raw);
  }
});

test('loadPrefs: only the asked keys come back, and no prototype is touched', () => {
  const { run } = load({ entries: { k: '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},"extra":1,"display":"crt"}' } });
  const out = run(LOAD);
  assert.deepEqual(Object.keys(out).sort(), Object.keys(DEFAULTS).sort());
  assert.equal(out.display, 'crt');
  assert.equal(out.polluted, undefined);
  assert.equal({}.polluted, undefined);
  // a default named like an inherited key is still read as an own key of the saved object only
  const odd = load({ entries: { k: '{"x":1}' } }).GS.loadPrefs('k', { toString: 'a', x: 0 });
  assert.equal(odd.toString, 'a');
  assert.equal(odd.x, 1);
});

test('readStored: an entry longer than the limit is not parsed', () => {
  let parsed = 0;
  const json = { parse: s => { parsed++; return JSON.parse(s); }, stringify: JSON.stringify };   // the script's JSON, counted
  const deep = '['.repeat(5000) + ']'.repeat(5000);
  const { GS } = load({ entries: { k: deep, ok: '[1,2]' }, json });
  assert.equal(GS.readStored('k', 2048), null);
  assert.equal(parsed, 0, 'the long entry is not parsed');
  assert.deepEqual(plain(GS.readStored('ok', 2048)), [1, 2]);
  assert.equal(parsed, 1);
  assert.equal(GS.readStored('missing', 2048), null);
  assert.equal(GS.readStored('ok', 4), null);
  assert.equal(parsed, 1);
  assert.deepEqual(prefs({ display: 'crt', pad: 'x'.repeat(3000) }), DEFAULTS);
});

test('storage that throws (blocked, full) costs the saved values and nothing else', () => {
  const storage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };
  const { GS, run } = load({ storage });
  assert.deepEqual(plain(run(LOAD)), DEFAULTS);
  assert.equal(GS.readStored('k', 100), null);
  assert.doesNotThrow(() => GS.savePrefs('k', { a: 1 }));
  assert.equal(GS.loadProgress(5), 1);
});

test('savePrefs writes what loadPrefs reads back', () => {
  const { GS, data, run } = load();
  GS.savePrefs('k', { display: '43', sound: false, page: 'p17', level: 2 });
  assert.equal(data.get('k'), '{"display":"43","sound":false,"page":"p17","level":2}');
  assert.deepEqual(plain(run(LOAD)), { display: '43', sound: false, page: 'p17', level: 2 });
});

test('loadProgress: a whole number of open stages from 1 to the number of stages', () => {
  const progress = (raw, max = 5) => load({ entries: { 'gs-progress-v1': raw } }).GS.loadProgress(max);
  assert.equal(progress('{"opened":3}'), 3);
  assert.equal(progress('{"opened":5}'), 5);
  assert.equal(progress('{"opened":3.9}'), 3);
  for (const raw of ['{"opened":0}', '{"opened":-4}', '{"opened":"5"}', '{"opened":null}', '{"opened":[5]}', '{}', '[]', 'null', 'x', '{"opened":-1e999}']) {
    assert.equal(progress(raw), 1, raw);
  }
  for (const raw of ['{"opened":6}', '{"opened":1e9}', '{"opened":1e999}', '{"opened":4294967301}']) assert.equal(progress(raw), 5, raw);
  assert.equal(progress('{"opened":4}', 3), 3);
});

test('messages: with an origin that can be named, only this origin is heard and addressed', () => {
  const { GS } = load({ origin: 'https://game.example' });
  const frame = {}, other = {};
  assert.equal(GS.ORIGIN, 'https://game.example');
  assert.equal(GS.isOwnMessage({ source: frame, origin: 'https://game.example' }, frame), true);
  assert.equal(GS.isOwnMessage({ source: frame, origin: 'https://evil.example' }, frame), false, 'another site inside the frame');
  assert.equal(GS.isOwnMessage({ source: frame, origin: 'null' }, frame), false);
  assert.equal(GS.isOwnMessage({ source: other, origin: 'https://game.example' }, frame), false, 'another window');
  assert.equal(GS.isOwnMessage({ source: null, origin: 'https://game.example' }, null), false, 'no frame yet');
  const sent = [];
  GS.postOwn({ postMessage: (data, to) => sent.push([data, to]) }, { gs: 'manual-close' });
  assert.deepEqual(plain(sent), [[{ gs: 'manual-close' }, 'https://game.example']]);
  assert.doesNotThrow(() => GS.postOwn({ postMessage() { throw new Error('gone'); } }, {}));
});

test('messages: under file:// (an opaque origin) the window alone is checked', () => {
  for (const origin of ['null', 'file://', '']) {
    const { GS } = load({ origin });
    const frame = {};
    assert.equal(GS.ORIGIN, null, String(origin));
    assert.equal(GS.isOwnMessage({ source: frame, origin: 'null' }, frame), true);
    assert.equal(GS.isOwnMessage({ source: {}, origin: 'null' }, frame), false);
    const sent = [];
    GS.postOwn({ postMessage: (data, to) => sent.push(to) }, {});
    assert.deepEqual(sent, ['*']);
  }
});

test('manualPage: a page id as it is, anything else null', () => {
  const { GS } = load();
  for (const id of ['p1', 'p17', 'cover1', 'sp2', 'extra', 'a']) assert.equal(GS.manualPage(id), id);
  for (const bad of ['', 'P1', '1p', 'p1#x', 'p1/../x', 'p1 ', 'a'.repeat(17), 'undefined'.toUpperCase(), 7, null, undefined, ['p1'], { toString: () => 'p1' }]) {
    assert.equal(GS.manualPage(bad), null, String(bad));
  }
});

test('loadMemo: always the asked rows and cells, each a string no longer than its cell', () => {
  const memo = raw => plain(load({ entries: { m: typeof raw === 'string' ? raw : JSON.stringify(raw) } }).GS.loadMemo('m', 3, [4, 2]));
  const EMPTY = [['', ''], ['', ''], ['', '']];
  assert.deepEqual(memo([['abcd', 'xy'], ['e', 'f']]), [['abcd', 'xy'], ['e', 'f'], ['', '']]);
  // a saved cell longer than could be typed is cut (megabytes in a cell would stall the manual on every start)
  assert.deepEqual(memo([['abcdefgh', 'xyz']]), [['abcd', 'xy'], ['', ''], ['', '']]);
  assert.deepEqual(memo([[1, null], 'row', { 0: 'a' }, ['late']]), EMPTY, 'cells and rows of other kinds; a fourth row');
  for (const raw of ['', 'null', '"text"', '{"0":["a"]}', '7', '[', '<b>']) assert.deepEqual(memo(raw), EMPTY, raw);
  assert.deepEqual(memo([['x'.repeat(9000)]]), EMPTY, 'an entry over the size limit is not read at all');
});
