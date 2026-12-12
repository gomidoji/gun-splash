// The bundled fonts (src/fonts/, made by fonts.mjs): they cover every character src/ shows, each face's files are
// real subsets, every font has its license text, the files are the ones fonts.mjs made (sha256.txt), and the pages
// load nothing from the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { ATLAS_FILE, FACES, SUMS_FILE, fontSums, get, mustHave, romChars, romWidth, usedChars, woff2Chars } from '../fonts.mjs';

const FONTS = new URL('../src/fonts/', import.meta.url);
const text = name => readFile(new URL(name, FONTS), 'utf8');

test('the font subsets were made for every character used in src/', async () => {
  const made = new Set((await text('chars.txt')).replace(/\n$/, ''));
  const missing = [...await usedChars()].filter(c => !made.has(c));
  assert.deepEqual(missing, [], 'new characters in src/: the fonts need a rebuild (the maintainer runs `npm run fonts`; in a pull request leave this failing, see README)');
});

test('fonts.css serves every face from WOFF2 subsets that hold its characters', async () => {
  const css = await text('fonts.css');
  const rules = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, r]) => ({
    family: /font-family:\s*"([^"]+)"/.exec(r)[1], weight: +/font-weight:\s*(\d+)/.exec(r)[1],
    file: /src:\s*url\(([\w.-]+\.woff2)\)/.exec(r)[1], range: /unicode-range:\s*([^;]+);/.exec(r)[1],
  }));
  const used = new Set(), asked = mustHave((await text('chars.txt')).replace(/\n$/, ''));
  for (const face of FACES) {
    const mine = rules.filter(r => r.family === face.family && r.weight === face.weight);
    assert.ok(mine.length, `${face.family} ${face.weight} in fonts.css`);
    const has = new Set();
    for (const r of mine) {
      used.add(r.file);
      for (const c of woff2Chars(await readFile(new URL(r.file, FONTS)))) has.add(c);
    }
    for (const c of asked) assert.ok(has.has(c), `${face.name} has U+${c.toString(16)}`);   // ASCII and kana asked for
  }
  assert.equal(rules.length, used.size, 'one rule per file');
  const files = (await readdir(FONTS)).filter(f => f.endsWith('.woff2')).sort();
  assert.deepEqual(files, [...used].sort(), 'every .woff2 in src/fonts/ is in fonts.css, and the other way round');
});

test('every bundled font comes with its OFL license text', async () => {
  for (const face of FACES) {
    const license = await text(face.license);
    assert.match(license, /^Copyright /, face.license);
    assert.match(license, /SIL OPEN FONT LICENSE Version 1\.1/, face.license);
  }
});

// The ROM glyph atlas: list: its characters; bytes: their glyphs, one after another (romWidth(ch) * 2 bytes each).
// The file is read as data, never run: it must be exactly what fonts.mjs writes, one comment and one assignment of
// two string literals. (A generated file is where a change slips past a review.)
async function readAtlas() {
  const source = (await readFile(new URL('../src/' + ATLAS_FILE, import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const m = /^\/\*(?:[^*]|\*(?!\/))*\*\/\n\(window\.GS = window\.GS \|\| \{\}\)\.J16_ATLAS = \{\n  chars: ("(?:[^"\\\n]|\\.)*"),\n  data: ("[A-Za-z0-9+/=]*"),\n\};\n$/.exec(source);
  assert.ok(m, ATLAS_FILE + ' is one comment and the atlas, as fonts.mjs writes it');
  return { list: [...JSON.parse(m[1])], bytes: Buffer.from(JSON.parse(m[2]), 'base64') };
}

test('the ROM glyph atlas has every ROM character DotGothic16 has, as well-formed 16-dot glyphs', async () => {
  const { list, bytes } = await readAtlas();
  assert.equal(bytes.length, list.reduce((n, ch) => n + romWidth(ch) * 2, 0), 'data length matches the characters');
  // the ROM characters of chars.txt that the bundled DotGothic16 files hold
  const css = await text('fonts.css'), dot = new Set();
  for (const [, file] of css.matchAll(/font-family: "DotGothic16";[^}]*src: url\(([\w.-]+\.woff2)\)/g)) {
    for (const c of woff2Chars(await readFile(new URL(file, FONTS)))) dot.add(c);
  }
  const want = [...await romChars((await text('chars.txt')).replace(/\n$/, ''))].filter(ch => dot.has(ch.codePointAt(0)));
  assert.deepEqual(list, want, 'the atlas characters are the ROM characters: the fonts need a rebuild (the maintainer runs `npm run fonts`)');
  let p = 0;
  for (const ch of list) {
    const n = romWidth(ch) * 2, glyph = bytes.subarray(p, p + n); p += n;
    assert.ok(glyph.some(b => b !== 0), `${ch} has dots`);
    assert.ok(glyph.some(b => b !== 0xFF), `${ch} is not solid`);
  }
});

test('the ROM moves the half-width × of DotGothic16 to the middle of its full-width cell, at the height of a digit', async () => {
  // js/core.js J16_MOVE, read as data: the dots of a character are moved [right, down] inside its cell
  const core = (await readFile(new URL('../src/js/core.js', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const table = /\n  const J16_MOVE = \{ ([^}\n]*) \};\n/.exec(core);
  assert.ok(table, 'js/core.js has the J16_MOVE table, on one line');
  const moves = [...table[1].matchAll(/'(.)': \[(-?\d+), (-?\d+)\]/gu)];
  assert.equal(moves.map(m => m[0]).join(', '), table[1], 'every entry of the table is read');
  assert.ok(moves.some(m => m[1] === '×'), 'the table moves ×');
  // the dots of a character of the atlas as [x, y], and the first and last column (k 0) or row (k 1) with a dot
  const { list, bytes } = await readAtlas();
  const dots = ch => {
    assert.ok(list.includes(ch), `the atlas has ${ch}`);
    const w = romWidth(ch), found = [];
    let p = 0;
    for (const c of list) { if (c === ch) break; p += romWidth(c) * 2; }
    for (let y = 0; y < 16; y++) for (let x = 0; x < w; x++) if (bytes[p + ((y * w + x) >> 3)] & (0x80 >> (x & 7))) found.push([x, y]);
    return found;
  };
  const span = (found, k) => [Math.min(...found.map(d => d[k])), Math.max(...found.map(d => d[k]))];
  for (const [, ch, right, down] of moves) {
    const font = dots(ch), moved = font.map(([x, y]) => [x + +right, y + +down]);
    assert.equal(romWidth(ch), 16, `${ch} has a full-width cell`);
    assert.ok(font.every(([x]) => x < 8), `the font draws ${ch} half-width: in the left half of the cell`);
    assert.ok(moved.every(([x, y]) => x >= 0 && x < 16 && y >= 0 && y < 16), `${ch} stays in its cell`);
    const [left, last] = span(moved, 0);
    assert.equal(left, 15 - last, `${ch} is in the middle of its cell: as far from its left edge as from its right`);
  }
  // ×: centred on a digit's height (the font draws it at a small letter's height, low beside a digit)
  const times = moves.find(m => m[1] === '×'), rows = span(dots('×'), 1).map(y => y + +times[3]);
  for (const digit of '0123456789') {
    const [top, bottom] = span(dots(digit), 1);
    assert.equal(rows[0] + rows[1], top + bottom, `× is at the middle of the height of ${digit}`);
  }
  assert.deepEqual([span(dots('×'), 0).map(x => x + +times[2]), rows], [[4, 11], [4, 12]]);
});

test('both pages load the ROM glyph atlas right before js/core.js (which looks for it as it starts)', async () => {
  for (const page of ['index.html', 'manual.html']) {
    const html = await readFile(new URL('../src/' + page, import.meta.url), 'utf8');
    assert.match(html, /<script src="(?:\.\/)?js\/j16-atlas\.js"><\/script>\r?\n<script src="(?:\.\/)?js\/core\.js"><\/script>/, page);
  }
});

test('the pages use the bundled fonts and load nothing from the network', async () => {
  for (const page of ['index.html', 'manual.html']) {
    const html = await readFile(new URL('../src/' + page, import.meta.url), 'utf8');
    assert.match(html, /<link rel="stylesheet" href="(?:\.\/)?fonts\/fonts\.css">/, page);
    assert.doesNotMatch(html, /\s(?:src|href)="(?:https?:)?\/\//, page);
  }
  for (const sheet of ['style.css', 'manual.css', 'fonts/fonts.css']) {
    assert.doesNotMatch(await readFile(new URL('../src/' + sheet, import.meta.url), 'utf8'), /url\(\s*["']?(?:https?:)?\/\//, sheet);
  }
});

test('the generated files are the ones listed in sha256.txt (a swapped font shows as a changed line)', async () => {
  const listed = (await readFile(new URL('../src/' + SUMS_FILE, import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  assert.equal(await fontSums(), listed, 'src/fonts/ and ' + ATLAS_FILE + ' differ from sha256.txt: only `npm run fonts` changes them');
});

test('src/fonts/ holds the fonts, their licenses and the lists, and nothing else', async () => {
  const css = await text('fonts.css');
  const expected = new Set(['fonts.css', 'chars.txt', 'sha256.txt', ...FACES.map(f => f.license), ...[...css.matchAll(/url\(([\w.-]+\.woff2)\)/g)].map(m => m[1])]);
  // (what the OS leaves in a folder that was opened is not the repository's: .gitignore lists the same names)
  const found = (await readdir(FONTS)).filter(f => !/^(?:\.DS_Store|Thumbs\.db|desktop\.ini)$/.test(f));
  assert.deepEqual(found.sort(), [...expected].sort());
});

test('fonts.mjs asks the two Google Fonts hosts only, follows no redirect and stops an oversized answer', async t => {
  // a real Response, with the URL it would have come from
  const answer = (url, body = 'AAAA', init) => Object.defineProperty(new Response(body, init), 'url', { value: url });
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => { asked.push([url, init]); return answer(url); });
  assert.equal(await get('https://fonts.googleapis.com/css2?family=X', 'text'), 'AAAA');
  assert.deepEqual([...await get('https://fonts.gstatic.com/l/font?kit=x')], [65, 65, 65, 65]);
  for (const url of ['http://fonts.gstatic.com/x', 'https://fonts.gstatic.com.evil.example/x', 'https://evil.example/https://fonts.gstatic.com/', 'file:///etc/passwd']) {
    await assert.rejects(get(url), /not a Google Fonts URL/, url);
  }
  assert.equal(asked.length, 2, 'a refused URL is never asked');
  // a redirect is not followed: fetch is told so, and the 3xx it then hands back is an error like any other
  assert.ok(asked.every(([, init]) => init.redirect === 'manual'), "fetch is called with redirect: 'manual'");
  globalThis.fetch.mock.mockImplementation(async url => answer(url, null, { status: 302, headers: { location: 'https://evil.example/font.woff2' } }));
  await assert.rejects(get('https://fonts.gstatic.com/x'), /HTTP 302/);
  globalThis.fetch.mock.mockImplementation(async url => answer(url, 'gone', { status: 404 }));
  await assert.rejects(get('https://fonts.gstatic.com/x'), /HTTP 404/);
  // too large: refused by its announced length before a byte is read, or else as soon as the bytes pass the limit
  let read = 0;
  const endless = () => new ReadableStream({ pull(c) { read++; c.enqueue(new Uint8Array(1e6)); } });
  globalThis.fetch.mock.mockImplementation(async url => answer(url, endless(), { headers: { 'content-length': String(8e6 + 1) } }));
  await assert.rejects(get('https://fonts.gstatic.com/x'), /too large/);
  assert.ok(read <= 2, 'an answer announced as too large is not read');   // (a stream may be asked for a chunk ahead)
  read = 0;
  globalThis.fetch.mock.mockImplementation(async url => answer(url, endless()));
  await assert.rejects(get('https://fonts.gstatic.com/x'), /too large/);
  assert.ok(read >= 8 && read <= 12, 'an endless answer is cut off after the limit, not read to its end: ' + read);
});
