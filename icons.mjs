/* Makes the home-screen icons in src/icons/: the picture is drawn from the game's own pixel art, the 32x32 bust
 * (js/sprites-bust.js) in the OBJ palettes of js/core.js, so it changes when they do.
 *
 *   npm run icons
 *
 * The picture: BLUE (left, lower) and ORANGE (right, higher, mirrored) face each other over a field split on a slant
 * (blueDk | a white stripe | orangeDk). It covers the whole square: iOS and Android cut their own shapes out of it.
 * Every file is the same picture at a whole number of screen pixels per sprite pixel (`unit`), around the centre:
 *
 *   apple-touch-icon.png    180        unit 3       iOS (rounds the corners itself)
 *   icon-192.png / -512     192 / 512  unit 3 / 8   Android and the rest ("any")
 *   icon-maskable-192/-512  192 / 512  unit 2 / 5   Android's adaptive icon: the busts stay inside the centre circle
 *                                                   of 40 % radius that every mask keeps (the safe zone)
 *
 * No dependencies: the PNG writer is below (RGB, 8 bits, filter 0, zlib from node:zlib). tests/icons.test.mjs reads
 * the files back and holds their pixels to render(), so a changed sprite or palette fails the tests until this runs.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import vm from 'node:vm';
import { deflateSync } from 'node:zlib';
import { isProgram } from './fonts.mjs';

const SRC = new URL('./src/', import.meta.url);
const fail = msg => { throw new Error('icons: ' + msg); };
const text = async name => (await readFile(new URL(name, SRC), 'utf8')).replace(/\r\n?/g, '\n');

export const ICONS = [
  { file: 'apple-touch-icon.png', size: 180, unit: 3, purpose: null },
  { file: 'icon-192.png', size: 192, unit: 3, purpose: 'any' },
  { file: 'icon-512.png', size: 512, unit: 8, purpose: 'any' },
  { file: 'icon-maskable-192.png', size: 192, unit: 2, purpose: 'maskable' },
  { file: 'icon-maskable-512.png', size: 512, unit: 5, purpose: 'maskable' },
];
// The busts' top-left corners in sprite pixels from the centre: BLUE lower left, ORANGE (drawn on top) upper right.
export const BUSTS = [
  { name: 'bust_ready', pal: 'blue', flip: false, x: -28, y: -11 },
  { name: 'bust_ready', pal: 'orange', flip: true, x: -4, y: -21 },
];
// The slant: d = x + SLANT * y (sprite pixels from the centre, at a pixel's middle). White where STRIPE[0] <= d <
// STRIPE[1], orangeDk right of it, blueDk left of it.
const SLANT = 16 / 90, STRIPE = [-1.25, 0.75];

// ---- the art, read from src/js/ ----------------------------------------------------------------------
// a literal in core.js, as a value: the right side of `const NAME = …;`, or the overrides in
// `OBJPAL.orange = makePal('blue', {…});`
const literal = (code, re, what) => {
  const m = re.exec(code);
  if (!m) fail(`js/core.js: ${what} not found`);
  return vm.runInNewContext('(' + m[1] + ')');
};
export async function art() {
  const core = await text('js/core.js');
  const PAL = literal(core, /\n {2}const PAL = (\{[\s\S]*?\n {2}\});/, 'const PAL');
  const blue = literal(core, /\n {2}const OBJ_BLUE = (\[[\s\S]*?\]);/, 'const OBJ_BLUE');
  const over = literal(core, /\n {2}OBJPAL\.orange = makePal\('blue', (\{[^}]*\})\);/, "OBJPAL.orange = makePal('blue', {…})");
  const orange = blue.slice();
  for (const k in over) orange[/^[a-f]$/i.test(k) ? parseInt(k, 16) : +k] = over[k];   // palIndex() in core.js
  const sprites = {};
  const window = { GS: { defSprite: (name, rows) => { sprites[name] = rows; } } };
  vm.runInNewContext(await text('js/sprites-bust.js'), { window }, { filename: 'js/sprites-bust.js' });
  for (const b of BUSTS) if (!sprites[b.name]) fail(`js/sprites-bust.js: no sprite ${b.name}`);
  return { sprites, pals: { blue, orange }, field: [PAL.blueDk, PAL.white, PAL.orangeDk] };
}

// ---- the picture -------------------------------------------------------------------------------------
const rgb = hex => /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) : fail('not a colour: ' + hex);
// size x size RGB pixels (3 bytes each, rows top to bottom)
export function render({ size, unit }, { sprites, pals, field }) {
  if (size % 2 || !Number.isInteger(unit) || unit < 1) fail(`size ${size} / unit ${unit}: an even size and a whole unit`);
  const c = size / 2, px = Buffer.alloc(size * size * 3), colours = field.map(rgb);
  const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < size && y < size) px.set(col, (y * size + x) * 3); };
  // the field, cell by cell (a cell is one sprite pixel), so its steps line up with the busts' pixels
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = (Math.floor((x - c) / unit) + 0.5) + SLANT * (Math.floor((y - c) / unit) + 0.5);
    set(x, y, colours[d < STRIPE[0] ? 0 : d < STRIPE[1] ? 1 : 2]);
  }
  for (const b of BUSTS) {
    const rows = sprites[b.name], pal = pals[b.pal], w = rows[0].length;
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      const hex = ch === '.' ? null : pal[parseInt(ch, 16)];
      if (!hex) return;
      const x0 = c + (b.x + (b.flip ? w - 1 - i : i)) * unit, y0 = c + (b.y + j) * unit;
      for (let dy = 0; dy < unit; dy++) for (let dx = 0; dx < unit; dx++) set(x0 + dx, y0 + dy, rgb(hex));
    }));
  }
  return px;
}

// ---- PNG ---------------------------------------------------------------------------------------------
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = buf => { let c = 0xFFFFFFFF; for (const b of buf) c = CRC[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const chunk = (type, data) => {
  const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
};
export const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
export function png(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr.set([8, 2, 0, 0, 0], 8);   // 8 bits, RGB
  const raw = Buffer.alloc(size * (size * 3 + 1));   // each row: filter 0 (none), then its pixels
  for (let y = 0; y < size; y++) pixels.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  return Buffer.concat([PNG_SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

async function main() {
  const a = await art(), dir = new URL('icons/', SRC);
  await mkdir(dir, { recursive: true });
  for (const icon of ICONS) {
    const file = png(icon.size, render(icon, a));
    await writeFile(new URL(icon.file, dir), file);
    console.log(`icons: src/icons/${icon.file} (${icon.size}x${icon.size}, ${file.length} bytes)`);
  }
}
if (isProgram(import.meta.url)) await main();
