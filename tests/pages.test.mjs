// The two pages of src/ (index.html, manual.html) as they are served: each carries a Content-Security-Policy that
// lets it load its own files and nothing else, and is written so that the policy never has to be loosened.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// a page as the browser's parser sees it: line ends are LF whatever the checkout's are
const page = async name => (await readFile(new URL('../src/' + name, import.meta.url), 'utf8')).replace(/\r\n?/g, '\n');
const policy = html => {
  const metas = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g)];
  assert.equal(metas.length, 1, 'one Content-Security-Policy meta');
  // it must come before anything it governs
  assert.ok(metas[0].index < html.search(/<(?:script|link|style)\b/), 'the policy comes before the first script, link or style');
  const directives = metas[0][1].split(';').map(d => d.trim().split(/\s+/));
  // a directive named twice: the browser keeps the first, Object.fromEntries the last
  assert.equal(new Set(directives.map(d => d[0])).size, directives.length, 'no directive twice');
  return Object.fromEntries(directives.map(([name, ...values]) => [name, values]));
};
const inlineScripts = html => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/\bsrc=/.test(m[1])).map(m => m[2]);

test('index.html: only its own files, and no inline script or style that would need the policy loosened', async () => {
  const html = await page('index.html');
  assert.deepEqual(policy(html), {
    'default-src': ["'none'"], 'script-src': ["'self'"], 'style-src': ["'self'"], 'img-src': ["'self'", 'data:'],
    'font-src': ["'self'"], 'manifest-src': ["'self'"], 'frame-src': ["'self'"], 'base-uri': ["'none'"], 'form-action': ["'none'"],
  });
  assert.deepEqual(inlineScripts(html), [], 'no inline script');
  assert.doesNotMatch(html, /<style\b/, 'no inline stylesheet');
  assert.doesNotMatch(html, /<[^>]+\sstyle=/, 'no style="" attribute');
  assert.doesNotMatch(html, /<[^>]+\son[a-z]+=/, 'no inline event handler');
});

test('manual.html: only its own files; its one inline script is the one the policy names by hash', async () => {
  const html = await page('manual.html');
  const csp = policy(html);
  const scripts = inlineScripts(html);
  assert.equal(scripts.length, 1, 'one inline script (the module that loads game.mjs)');
  const hash = "'sha256-" + createHash('sha256').update(scripts[0]).digest('base64') + "'";
  assert.deepEqual(csp['script-src'], ["'self'", hash],
    `the inline module changed: put ${hash} into the Content-Security-Policy meta of src/manual.html`);
  delete csp['script-src'];
  assert.deepEqual(csp, {
    'default-src': ["'none'"], 'style-src': ["'self'", "'unsafe-inline'"], 'img-src': ["'self'"],
    'font-src': ["'self'"], 'base-uri': ["'none'"], 'form-action': ["'none'"],
  });
  assert.doesNotMatch(html, /<style\b/, 'no inline stylesheet');
  assert.doesNotMatch(html, /<[^>]+\son[a-z]+=/, 'no inline event handler');
});

test('index.html shows the version in package.json on the start screen', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const shown = [...(await page('index.html')).matchAll(/<p class="version">復刻版 Ver\.([^<]*)<\/p>/g)].map(m => m[1]);
  assert.deepEqual(shown, [pkg.version], `write 復刻版 Ver.${pkg.version} into src/index.html, once`);
});

test('both pages load js/store.js first: every other script reads saved data and messages through it', async () => {
  for (const name of ['index.html', 'manual.html']) {
    const first = /<script\b[^>]*\bsrc="([^"]*)"/.exec(await page(name));
    assert.match(first[1], /^(?:\.\/)?js\/store\.js$/, name);
  }
});

test('no script of src/ turns text into markup or code', async () => {
  // The pages build their DOM with createElement / textContent only. One of these would be where a saved value or
  // a message could become markup or code (play.html's policy allows inline scripts, so an event-handler attribute
  // or a script element made from text would run); if one is ever needed, it is added here with the reason it is
  // safe. A check of the words only: it cannot see a name built at run time.
  const { readdir } = await import('node:fs/promises');
  const SRC = new URL('../src/', import.meta.url);
  const sinks = new RegExp([
    String.raw`\b(?:innerHTML|outerHTML|insertAdjacentHTML|document\.write(?:ln)?|srcdoc|eval|execScript|createContextualFragment|DOMParser)\b`,
    String.raw`\bnew\s+Function\b|\bFunction\s*\(`,
    String.raw`\bset(?:Timeout|Interval)\s*\(\s*['"` + '`]',
    String.raw`javascript:`,
    String.raw`createElement\(\s*['"](?:script|iframe|object|embed|style)['"]`,
    String.raw`setAttribute\(\s*['"](?:on\w+|style|src|href|srcdoc)['"]`,
    String.raw`\[\s*['"](?:inner|outer)HTML`,
  ].join('|'));
  const files = (await readdir(SRC, { recursive: true })).map(p => p.split('\\').join('/')).filter(p => /\.(?:js|mjs|html)$/.test(p));
  assert.ok(files.length > 10);
  for (const name of files) {
    if (name === 'js/j16-atlas.js') continue;   // data (tests/fonts.test.mjs holds it to that)
    const lines = (await readFile(new URL(name, SRC), 'utf8')).split('\n');
    lines.forEach((line, i) => assert.doesNotMatch(line, sinks, `${name}:${i + 1}`));
  }
});
