// The home-screen icons (src/icons/, made by icons.mjs) and the web app manifest that names them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { art, BUSTS, ICONS, PNG_SIGNATURE, render } from '../icons.mjs';

const SRC = new URL('../src/', import.meta.url);
const a = await art();

// A PNG as icons.mjs writes it (8-bit RGB, not interlaced, every row filter 0) -> { size, pixels }; anything else fails.
function readPng(buf) {
  assert.ok(buf.subarray(0, 8).equals(PNG_SIGNATURE), 'a PNG signature');
  let at = 8, ihdr = null;
  const idat = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8), data = buf.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') ihdr = data;
    else if (type === 'IDAT') idat.push(data);
    at += 12 + len;
  }
  const w = ihdr.readUInt32BE(0), h = ihdr.readUInt32BE(4);
  assert.equal(w, h, 'square');
  assert.deepEqual([...ihdr.subarray(8, 13)], [8, 2, 0, 0, 0], '8-bit RGB, not interlaced');
  const raw = inflateSync(Buffer.concat(idat)), row = w * 3 + 1, pixels = Buffer.alloc(w * h * 3);
  assert.equal(raw.length, row * h);
  for (let y = 0; y < h; y++) {
    assert.equal(raw[y * row], 0, 'filter 0');
    raw.copy(pixels, y * w * 3, y * row + 1, (y + 1) * row);
  }
  return { size: w, pixels };
}

test('every icon in src/icons/ is the picture icons.mjs draws now (npm run icons after changing the art)', async () => {
  for (const icon of ICONS) {
    const { size, pixels } = readPng(await readFile(new URL('icons/' + icon.file, SRC)));
    assert.equal(size, icon.size, icon.file);
    assert.ok(pixels.equals(render(icon, a)), `${icon.file} differs from what icons.mjs draws: run npm run icons`);
  }
});

test('a maskable icon keeps both busts inside the safe zone (the centre circle of 40 % radius)', () => {
  for (const icon of ICONS.filter(i => i.purpose === 'maskable')) {
    const r = icon.size * 0.4;
    for (const b of BUSTS) {
      a.sprites[b.name].forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch === '.') return;
        const x = b.x + (b.flip ? row.length - 1 - i : i), y = b.y + j;
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {   // every corner of the sprite pixel
          assert.ok(Math.hypot((x + dx) * icon.unit, (y + dy) * icon.unit) <= r, `${icon.file}: ${b.pal} pixel ${i},${j} outside`);
        }
      }));
    }
  }
});

test('the manifest names every Android icon, with its size and purpose, and opens the page it sits next to', async () => {
  const m = JSON.parse(await readFile(new URL('manifest.webmanifest', SRC), 'utf8'));
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  // no id: it would resolve against the site's root, not this folder; without one it is start_url (/gun-splash/)
  assert.equal(m.id, undefined);
  assert.equal(m.lang, 'ja');
  assert.ok(m.name && m.short_name);
  assert.deepEqual(m.icons, ICONS.filter(i => i.purpose).map(i => ({
    src: 'icons/' + i.file, sizes: `${i.size}x${i.size}`, type: 'image/png', purpose: i.purpose,
  })));
});

test('index.html names the manifest and the iOS icon, and the iOS lines match the manifest', async () => {
  const html = (await readFile(new URL('index.html', SRC), 'utf8')).replace(/\r\n?/g, '\n');
  const m = JSON.parse(await readFile(new URL('manifest.webmanifest', SRC), 'utf8'));
  assert.ok(html.includes('<link rel="manifest" href="./manifest.webmanifest">'));
  assert.ok(html.includes('<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png">'));
  assert.ok(html.includes(`<meta name="apple-mobile-web-app-title" content="${m.short_name}">`));
  assert.ok(html.includes(`<meta name="theme-color" content="${m.theme_color}">`));
});
