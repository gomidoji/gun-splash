// standalone.mjs: play.html as it is built (in memory: nothing is written into the working tree), the module
// conversion on its own, and the script run as a program on a copy in the temp folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import vm from 'node:vm';
import { FACES } from '../fonts.mjs';
import { build, convertModule, MANIFEST_LINK } from '../standalone.mjs';

const built = await build();
const { html } = built;

test('play.html carries the single file\'s Content-Security-Policy, once, before anything it governs', () => {
  const metas = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)];
  assert.equal(metas.length, 1);
  assert.ok(metas[0].index < html.search(/<(?:script|link|style)\b/));
  // The whole policy, word for word: nothing of the network in it (no host, no scheme but data: and blob:, and
  // 'self' only for the manifest on the site: file:// has none). Whoever changes it in standalone.mjs has to change
  // it here too.
  assert.equal(metas[0][1], "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; " +
    "font-src data:; manifest-src 'self'; frame-src blob:; base-uri 'none'; form-action 'none'");
});

test('the embedded manual has no policy of its own (it inherits play.html\'s) and no file to load', () => {
  const embed = JSON.parse(/<script type="application\/json" id="gs-embed">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.deepEqual(Object.keys(embed).sort(), [...built.embedded].sort());
  assert.doesNotMatch(embed['manual.html'], /Content-Security-Policy/);
  assert.match(embed['manual.html'], /<script type="module">/);
  // every script the manual asks for is in the single file: inlined for the game page, or embedded for the manual
  for (const [, name] of embed['manual.html'].matchAll(/<script src="(?:\.\/)?(js\/[\w.-]+\.js)"><\/script>/g)) {
    assert.ok(built.inlined.includes(name) || name in embed, name);
  }
});

test('play.html says what it is at the top, and <meta charset> still ends within the first 1024 bytes', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const license = (await readFile(new URL('../LICENSE', import.meta.url), 'utf8')).replace(/\r\n?/g, '\n').trim();
  const top = /^<!doctype html>\n<!--\n([\s\S]*?)\n-->\n/.exec(html);
  assert.ok(top, 'a comment right after the doctype');
  assert.ok(top[1].includes(`Gun Splash ${pkg.version}`));
  assert.ok(top[1].includes(pkg.homepage));
  assert.match(top[1], /MIT License\. Copyright \(c\) \d{4} /);
  // browsers look for the encoding in the first 1024 bytes when no server names it (file://)
  const charset = '<meta charset="utf-8">';
  assert.ok(Buffer.byteLength(html.slice(0, html.indexOf(charset) + charset.length)) <= 1024);
  // the license text itself: a comment of its own, after the meta elements (MIT: the notice goes with every copy)
  assert.ok(html.includes(`\n<!--\n${license}\n-->\n`), 'the whole LICENSE text');
  assert.ok(html.indexOf(license) < html.search(/<script\b/));
});

test('play.html carries the license text of every bundled font', () => {
  const css = /<style data-gs-src="fonts\/fonts\.css">([\s\S]*?)<\/style>/.exec(html)[1];
  for (const name of new Set(FACES.map(f => f.license))) assert.ok(css.includes(`---- ${name} ----\nCopyright `), name);
  assert.equal(css.split('SIL OPEN FONT LICENSE Version 1.1').length - 1, new Set(FACES.map(f => f.license)).size);
});

test('play.html is the same on every machine: LF only, nothing loaded from a file or the network', () => {
  assert.ok(!html.includes('\r'));
  // the manifest link is the one file named (for the site, next to play.html: see standalone.mjs), once
  assert.equal(html.split(MANIFEST_LINK).length, 2, 'the manifest link, once');
  const markup = html.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1</script>').replace(/(<style\b[^>]*>)[\s\S]*?<\/style>/gi, '$1</style>')
    .replace(MANIFEST_LINK, '');
  // any tag, any quoting; data: URLs and "#…" are not loads
  assert.doesNotMatch(markup, /<[a-z][^>]*?\s(?:src|href|srcset|poster|data)\s*=\s*(?:"(?!data:|#)[^"]*"|'(?!data:|#)[^']*'|(?!["']|data:|#)[^\s>]+)/i);
  for (const [, sheet] of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    assert.doesNotMatch(sheet, /@import\b|url\(\s*(?!["']?data:)/i);
  }
});

test('play.html carries the iOS home-screen icon itself, byte for byte', async () => {
  const icon = await readFile(new URL('../src/icons/apple-touch-icon.png', import.meta.url));
  const links = [...html.matchAll(/<link rel="apple-touch-icon" href="([^"]*)">/g)];
  assert.equal(links.length, 1);
  assert.equal(links[0][1], 'data:image/png;base64,' + icon.toString('base64'));
});

test('play.html runs js/store.js and then js/power.js in <head>, before the page is first drawn (as index.html does)', () => {
  const head = html.slice(0, html.indexOf('</head>'));
  assert.deepEqual([...head.matchAll(/<script data-gs-src="([^"]+)">/g)].map(m => m[1]), ['js/store.js', 'js/power.js']);
});

test('every inlined script compiles as it stands in the file', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/application\/json/.test(m[1]));
  assert.equal(scripts.length, built.inlined.length);
  for (const [, attrs, text] of scripts) assert.doesNotThrow(() => new vm.Script(text), attrs);
});

test('convertModule: imports and exports become reads and a frozen object of window.GS_MODULES', () => {
  const { deps, text } = convertModule('m.mjs', "import { a, b as c } from './dep.mjs';\nimport * as ns from './other.mjs';\nexport const x = a + c;\nexport function f() { return ns; }\nconst y = 2;\nexport { y as z };\n");
  assert.deepEqual(deps, ['dep.mjs', 'other.mjs']);
  const window = { GS_MODULES: { 'dep.mjs': { a: 1, b: 2 }, 'other.mjs': { k: 9 } } };
  vm.runInNewContext(text, { window });
  const m = window.GS_MODULES['m.mjs'];
  assert.deepEqual([m.x, m.z, m.f().k], [3, 2, 9]);
  assert.ok(Object.isFrozen(m));
});

test('convertModule: a commented-out export or import is no export or import', () => {
  const { deps, text } = convertModule('m.mjs', "/*\nexport const gone = 1;\nimport { q } from './nowhere.mjs';\n*/\n// export const alsoGone = 2;\nexport const kept = 3;\n");
  assert.deepEqual(deps, []);
  const window = {};
  vm.runInNewContext(text, { window });
  assert.deepEqual(Object.keys(window.GS_MODULES['m.mjs']), ['kept']);
});

test('convertModule: what it cannot convert fails the build instead of changing the program', () => {
  assert.throws(() => convertModule('m.mjs', "import d from './dep.mjs';\n"), /unsupported import/);
  assert.throws(() => convertModule('m.mjs', 'export default 1;\n'), /unsupported export/);
  // a second name in one declaration would stay unexported without a word, on the same line or on the next
  assert.throws(() => convertModule('m.mjs', 'export const a = 1, b = 2;\n'), /one name per export declaration/);
  assert.throws(() => convertModule('m.mjs', 'export const a = 1\n  , b = 2;\n'), /one name per export declaration/);
  // a binding that changes after the module has run would be stale for its importers
  assert.throws(() => convertModule('m.mjs', 'export let n = 0;\nexport function inc() { n++; }\n'), /cannot be kept up to date/);
  assert.throws(() => convertModule('m.mjs', 'export var v = 0;\n'), /cannot be kept up to date/);
  // the single file has no file to load
  assert.throws(() => convertModule('m.mjs', "export const later = () => import('./extra.mjs');\n"), /import\(\) is not supported/);
  // text that would end the <script> element, or change inside a tagged template if it were rewritten
  assert.throws(() => convertModule('m.mjs', 'export const r = 1 </script/i.test("x");\n'), /contains "<\/script"/);
  assert.throws(() => convertModule('m.mjs', 'export const tag = String.raw`</script>`;\n'), /contains "<\/script"/);
  assert.throws(() => convertModule('m.mjs', 'export const s = "<!--";\n'), /contains "<!--"/);
  // a string carried over a line break: its second line would be read as a declaration
  assert.throws(() => convertModule('m.mjs', "const s = 'a \\\nexport const x = 1';\nexport const y = 2;\n"), /continued over a line break/);
});

test('node standalone.mjs: writes play.html (also through a link), and refuses sources it must not build from', async () => {
  const run = promisify(execFile);
  const dir = await mkdtemp(join(tmpdir(), 'gs-build-'));
  try {
    const copy = join(dir, 'copy'), link = join(dir, 'link');
    await mkdir(copy);
    for (const name of ['standalone.mjs', 'strip.mjs', 'fonts.mjs', 'package.json', 'LICENSE', 'src']) {
      await cp(new URL('../' + name, import.meta.url), join(copy, name), { recursive: true });
    }
    await symlink(copy, link, 'junction');   // a junction on Windows (needs no privilege), a symlink elsewhere
    // Node resolves links in the entry's path, so "is this the program?" must not compare the paths as given
    for (const [cwd, script] of [[copy, 'standalone.mjs'], [link, 'standalone.mjs'], [dir, join(link, 'standalone.mjs')]]) {
      await rm(join(copy, 'play.html'), { force: true });
      const { stdout } = await run(process.execPath, [script], { cwd });
      assert.match(stdout, /^Standalone: play\.html /, `${script} in ${cwd} printed nothing`);
      assert.equal(await readFile(join(copy, 'play.html'), 'utf8'), html, 'the copy builds the same file');
    }
    const fails = (what, pattern) => assert.rejects(run(process.execPath, ['standalone.mjs'], { cwd: copy }), e => pattern.test(e.stderr), what);
    // the manual is served with its own files, but inside play.html a file it names would be missing
    const manual = join(copy, 'src', 'manual.html'), manualText = await readFile(manual, 'utf8');
    await writeFile(manual, manualText.replace('</body>', '<img src="extra.png" alt="">\n</body>'));
    await fails('an image in the manual', /the manual inside play\.html would still load a file: <img src="extra\.png"/);
    await writeFile(manual, manualText.replace('<script src="js/manual.js"></script>', '<script src="js/manual.js" defer></script>'));
    await fails('a script tag js/shell.js would not swap', /would still load a file: <script src="js\/manual\.js"/);
    await writeFile(manual, manualText);
    // a folder linked into src/ could bring in files from anywhere on the machine
    await rename(join(copy, 'src', 'js'), join(dir, 'outside-js'));
    await symlink(join(dir, 'outside-js'), join(copy, 'src', 'js'), 'junction');
    await fails('src/js as a link', /is not inside .*\(a link\?\)/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
