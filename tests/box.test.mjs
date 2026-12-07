// box.html, the package in 3D: its Content-Security-Policy lets it load its own files and nothing else, every file
// it names is there, the faces' pictures fit the box they are printed on, and three.js (src/vendor/three/) is the
// published release, byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';

const SRC = new URL('../src/', import.meta.url);
const text = async name => (await readFile(new URL(name, SRC), 'utf8')).replace(/\r\n?/g, '\n');
// a folder's files, but for what the OS leaves in a folder that was opened (not the repository's: .gitignore lists
// the same names, and the fonts test leaves them out too)
const list = async dir => (await readdir(new URL(dir, SRC))).filter(f => !/^(?:\.DS_Store|Thumbs\.db|desktop\.ini)$/.test(f));

test('box.html: only its own files, and no inline script or style that would need the policy loosened', async () => {
  const html = await text('box.html');
  const metas = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)];
  assert.equal(metas.length, 1, 'one Content-Security-Policy meta');
  assert.ok(metas[0].index < html.search(/<(?:script|link|style)\b/), 'the policy comes before the first script, link or style');
  const directives = metas[0][1].split(';').map(d => d.trim().split(/\s+/));
  assert.equal(new Set(directives.map(d => d[0])).size, directives.length, 'no directive twice');
  assert.deepEqual(Object.fromEntries(directives.map(([name, ...values]) => [name, values])), {
    'default-src': ["'none'"], 'script-src': ["'self'"], 'style-src': ["'self'"], 'img-src': ["'self'"],
    'font-src': ["'self'"], 'base-uri': ["'none'"], 'form-action': ["'none'"],
  });
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.deepEqual(scripts.map(m => m[1].trim()), ['type="module" src="./box/main.mjs"'], 'one script: the module');
  assert.ok(scripts.every(m => m[2] === ''), 'no inline script');
  assert.doesNotMatch(html, /<style\b/, 'no inline stylesheet');
  assert.doesNotMatch(html, /<[^>]+\sstyle=/, 'no style="" attribute');
  assert.doesNotMatch(html, /<[^>]+\son[a-z]+=/, 'no inline event handler');
});

test('every file box.html and its modules name is in src/', async () => {
  const html = await text('box.html');
  const named = [...html.matchAll(/\s(?:src|href)="\.\/([^"#?]+)"/g)].map(m => m[1]).filter(p => p !== '');
  assert.ok(named.length >= 6);
  for (const name of named) assert.ok((await stat(new URL(name, SRC))).isFile(), name);
  // the modules' imports, static (import ... from '...') and dynamic (import('...')): relative, and there
  for (const mod of (await readdir(new URL('box/', SRC))).filter(f => f.endsWith('.mjs'))) {
    const code = await text('box/' + mod);
    const specs = [...code.matchAll(/^import\b[^'"(]*['"]([^'"]+)['"]/gm), ...code.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)];
    assert.doesNotMatch(code.replace(/\bimport\(\s*['"][^'"]+['"]\s*\)/g, ''), /\bimport\(/, `${mod}: import() of a fixed path only`);
    for (const [, spec] of specs) {
      assert.match(spec, /^\.\.?\//, `${mod} imports ${spec}: a relative path`);
      assert.ok((await stat(new URL(spec, new URL('box/' + mod, SRC)))).isFile(), `${mod} imports ${spec}`);
    }
  }
});

test('the site (.github/workflows/pages.yml) packs the package page with every file it and the manual load', async () => {
  // what the "Pack the site" step copies from src/: each cp line's sources (a * in a file name only) into a folder
  const yml = (await readFile(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8')).replace(/\r\n?/g, '\n');
  const site = new Set();
  for (const [, sources, to] of yml.matchAll(/^ *cp ((?:src\/\S+ )+)_site\/(\S*)$/gm)) {
    for (const source of sources.trim().split(' ')) {
      const path = source.slice('src/'.length), slash = path.lastIndexOf('/') + 1, dir = path.slice(0, slash);
      const like = new RegExp('^' + path.slice(slash).replace(/[.]/g, '\\.').replace(/\*/g, '[^/]*') + '$');
      const names = (await list(dir || './')).filter(f => like.test(f));
      assert.ok(names.length, `${source} copies something`);
      for (const f of names) site.add(to + f);
    }
  }
  // the page, what it names, the modules it imports (from main.mjs on), their pictures, the fonts' files and
  // licenses; the manual, what it names (but ./, the game: play.html, packed as the site's index.html) and what its
  // inline module imports (import('./game.mjs'): the game rules, for its screen photos and stage maps)
  const local = html => [...html.matchAll(/\s(?:src|href)="(?:\.\/)?([^"#?:]+)"/g)].map(m => m[1]).filter(p => p !== './');
  const imports = html => [...html.matchAll(/\bimport\(\s*['"]\.\/([^'"]+)['"]\s*\)/g)].map(m => m[1]);
  const manual = await text('manual.html');
  const need = ['box.html', 'manual.html', ...local(await text('box.html')), ...local(manual), ...imports(manual)];
  assert.ok(need.includes('game.mjs'), 'the manual imports the game rules');
  for (const mod of (await list('box/')).filter(f => f.endsWith('.mjs'))) {
    need.push('box/' + mod);
    for (const [, spec] of (await text('box/' + mod)).matchAll(/^import\b[^'"(]*['"]([^'"]+)['"]/gm)) {
      need.push(new URL(spec, new URL('box/' + mod, SRC)).href.slice(SRC.href.length));
    }
  }
  need.push(...(await list('box/tex/')).map(f => 'box/tex/' + f));
  need.push(...[...(await text('fonts/fonts.css')).matchAll(/url\(([^)]+)\)/g)].map(m => 'fonts/' + m[1]));
  need.push(...(await list('fonts/')).filter(f => f.endsWith('-OFL.txt')).map(f => 'fonts/' + f), 'vendor/three/LICENSE');
  for (const name of new Set(need)) assert.ok(site.has(name), `the site has ${name}`);
});

test('each face of the box has its picture, at twice the size of the face in the design', async () => {
  const model = await text('box/model.mjs');
  const size = /export const BOX = \{ w: ([\d.]+), h: ([\d.]+), d: ([\d.]+) \}/.exec(model);
  assert.ok(size, 'BOX in box/model.mjs');
  const [w, h, d] = size.slice(1).map(v => Math.round(Number(v) * 200));   // 1 unit = 100 px of the design, at 2x
  const files = Object.fromEntries([...model.matchAll(/(\w+): '([\w-]+\.png)'/g)].map(m => [m[1], m[2]]));
  const want = { front: [w, h], back: [w, h], left: [d, h], right: [d, h], top: [w, d], bottom: [w, d] };
  assert.deepEqual(Object.keys(files).sort(), Object.keys(want).sort(), 'BOX_TEXTURES names the six faces');
  for (const [face, file] of Object.entries(files)) {
    const png = await readFile(new URL('box/tex/' + file, SRC));
    assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG', file);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], want[face], `${file}: width and height`);
  }
});

test('the cartridge, its sticker and the manual have their pictures, at twice their size in the design', async () => {
  const cart = await text('box/cart.mjs');
  const files = Object.fromEntries([...cart.matchAll(/(\w+): '([\w-]+\.png)'/g)].map(m => [m[1], m[2]]));
  // the cartridge's front is the 2D board's body (760 x 520 px), the sticker 400 x 220, the manual's page 340 x 496
  const want = { cartFront: [1520, 1040], cartBack: [800, 440], manual: [680, 992] };
  assert.deepEqual(Object.keys(files).sort(), Object.keys(want).sort(), 'CART_TEXTURES names the three pictures');
  for (const [key, file] of Object.entries(files)) {
    const png = await readFile(new URL('box/tex/' + file, SRC));
    assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG', file);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], want[key], `${file}: width and height`);
  }
  // and nothing else lies in box/tex/: every picture there is one a model loads
  const used = new Set([...Object.values(files), ...[...(await text('box/model.mjs')).matchAll(/'([\w-]+\.png)'/g)].map(m => m[1])]);
  assert.deepEqual((await list('box/tex/')).sort(), [...used].sort(), 'box/tex/ holds the pictures the models load');
});

test('src/vendor/three/ holds three.js as published: the files SOURCE.txt lists, with those SHA-256', async () => {
  // vendor/ is left out of the checks of src/'s own code (pages, strip and fonts tests): it holds this and nothing else
  assert.deepEqual(await list('vendor/'), ['three'], 'src/vendor/ holds three/ only');
  const DIR = new URL('vendor/three/', SRC);
  const source = await readFile(new URL('SOURCE.txt', DIR), 'utf8');
  const sums = [...source.matchAll(/^([0-9a-f]{64}) {2}(\S+)$/gm)].map(m => [m[2], m[1]]);
  assert.ok(sums.length >= 3, 'SOURCE.txt lists the files');
  const files = (await list('vendor/three/')).filter(f => f !== 'SOURCE.txt').sort();
  assert.deepEqual(files, sums.map(([f]) => f).sort(), 'the folder holds exactly the files SOURCE.txt lists');
  for (const [file, sum] of sums) {
    const bytes = await readFile(new URL(file, DIR));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sum, `${file} changed: vendor files are kept as published`);
  }
});

test('every element the box modules look up is in box.html, once', async () => {
  const html = await text('box.html');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  let looked = 0;
  for (const mod of (await readdir(new URL('box/', SRC))).filter(f => f.endsWith('.mjs'))) {
    const code = await text('box/' + mod);
    for (const [, id] of code.matchAll(/(?:\$|getElementById)\('([^']+)'\)/g)) {
      looked++;
      assert.equal(ids.filter(x => x === id).length, 1, `${mod} looks up #${id}`);
    }
  }
  assert.ok(looked >= 15, 'the modules look up their elements by id');
});

test('起動する and ゲームへ go to the game and せつめいしょ to the manual, as plain links of this site, in this tab', async () => {
  const html = await text('box.html');
  const tag = id => new RegExp(String.raw`<a\b[^>]*\sid="${id}"[^>]*>`).exec(html)?.[0] ?? '';
  assert.match(tag('launch'), /\shref="\.\/\?power=1"/);
  assert.match(tag('manual'), /\shref="\.\/manual\.html"/);
  assert.match(html, /<a class="btn" href="\.\/">ゲームへ<\/a>/);
  for (const a of html.match(/<a\b[^>]*>/g)) {
    assert.doesNotMatch(a, /\starget=/, `${a}: opens in this tab`);
    assert.match(a, /\shref="\.\/[^"]*"/, `${a}: a page of this site`);
  }
});

test('the box sounds are notes of the kind the game plays, and every sound the view plays is one of them', async () => {
  const { SFX } = await import('../src/box/sound.mjs');
  const [box, core] = await Promise.all([text('box/sound.mjs'), text('js/core.js')]);
  // made as GS.sfx makes its notes: the same base gains and the same frame of 1/60 s
  const gains = code => /n\.w === 'sq' \? ([\d.]+) : n\.w === 'tri' \? ([\d.]+) : ([\d.]+)/.exec(code)?.slice(1);
  assert.ok(gains(core), 'the gains in js/core.js');
  assert.deepEqual(gains(box), gains(core), 'the same gains as the game');
  assert.match(box, /fr = 1 \/ 60\b/);
  assert.match(core, /fr = 1 \/ 60\b/);
  for (const [name, notes] of Object.entries(SFX)) {
    assert.ok(notes.length > 0, name);
    for (const n of notes) {
      assert.ok(['sq', 'tri', 'noise'].includes(n.w), `${name}: ${n.w}`);
      assert.ok(Number.isInteger(n.d) && n.d > 0, `${name}: a whole number of frames`);
      assert.ok(n.at === undefined || (Number.isInteger(n.at) && n.at >= 0), `${name}: starts on a frame`);
      if (n.w !== 'noise') assert.ok(n.f > 0 && (n.f1 === undefined || n.f1 > 0), `${name}: a pitch`);
      assert.ok(n.g === undefined || (n.g > 0 && n.g <= 2), `${name}: no louder than twice a note`);
      assert.ok((n.at || 0) + n.d <= 60, `${name}: over within a second`);
    }
  }
  const view = await text('box/view.mjs');
  const played = [...view.matchAll(/\bsfx\('(\w+)'\)/g), ...view.matchAll(/\bsound\([^,]+, '(\w+)'/g)].map(m => m[1]);
  assert.ok(played.length >= 8, 'the view plays its sounds by name');
  for (const name of played) assert.ok(name in SFX, `view.mjs plays '${name}'`);
});

test('the timeline: beats start once, step to 1 and end in time order; hurried, finished, cancelled and at once', async () => {
  const { Timeline, ease } = await import('../src/box/timeline.mjs');
  const log = [];
  const beat = (name, at, dur) => ({
    at, dur, ease: ease.linear,
    begin: () => log.push(name + ' begin'), step: k => log.push(`${name} ${k.toFixed(2)}`), end: () => log.push(name + ' end'),
  });
  const tl = new Timeline();
  assert.equal(tl.update(0), false, 'idle: nothing moves');
  const played = tl.play([beat('b', 1, 1), beat('a', 0, 1)], 0);
  assert.equal(tl.busy, true);
  tl.update(500);
  tl.update(1500);
  assert.deepEqual(log, ['a begin', 'a 0.50', 'a 1.00', 'a end', 'b begin', 'b 0.50']);
  // twice as fast from 1.5 s: what is left of b takes a quarter of a second
  tl.speedUp(1500, 2);
  log.length = 0;
  tl.update(1625);
  tl.update(1750);
  assert.deepEqual(log, ['b 0.75', 'b 1.00', 'b end']);
  await played;
  assert.equal(tl.busy, false);
  assert.equal(tl.update(2000), false);

  // a new move ends the one still running, at its end, first
  log.length = 0;
  tl.play([beat('c', 0, 1), beat('d', 0.5, 1)], 0);
  tl.update(250);
  const next = tl.play([beat('e', 0, 1)], 250);
  assert.deepEqual(log, ['c begin', 'c 0.25', 'c 1.00', 'c end', 'd begin', 'd 1.00', 'd end']);
  // finish(): every beat to its end now, and the move is over
  log.length = 0;
  tl.finish();
  await next;
  assert.deepEqual(log, ['e begin', 'e 1.00', 'e end']);

  // speed Infinity (reduced motion): every beat ends at the first update, in time order
  log.length = 0;
  const instant = tl.play([beat('g', 2, 1), beat('f', 0, 3)], 0, Infinity);
  tl.update(0);
  await instant;
  assert.deepEqual(log, ['f begin', 'f 1.00', 'f end', 'g begin', 'g 1.00', 'g end']);

  // cancel(): the beats left are dropped, none ends, and the move never settles
  log.length = 0;
  let settled = false;
  tl.play([beat('h', 0, 1)], 0).then(() => { settled = true; });
  tl.update(500);
  tl.cancel();
  tl.update(2000);
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(log, ['h begin', 'h 0.50']);
  assert.equal(settled, false);
  assert.equal(tl.busy, false);
});

test('the package names no real console or its maker: its platform is only a 16ビット家庭用ゲーム機', async () => {
  // the cartridge and the box are an original design, for a console that is never named; the pictures in box/tex/
  // cannot be read here, but box.html's transcript says what is printed on them (kept in step with them by hand)
  const banned = /nintendo|任天堂|ファミコン|famicom|super\s*nes|\bSFC\b|\bSNES\b|SHVC/i;
  const files = ['box.html', 'index.html', 'manual.html', ...(await list('box/')).filter(f => /\.(?:mjs|css)$/.test(f)).map(f => 'box/' + f)];
  for (const name of files) assert.doesNotMatch(await text(name), banned, name);
  for (const name of ['README.md', 'SECURITY.md']) {
    assert.doesNotMatch(await readFile(new URL('../' + name, import.meta.url), 'utf8'), banned, name);
  }
  assert.match(await text('box.html'), /16ビット家庭用ゲーム機用/);
});
