// server.mjs (npm start): it serves src/ to this machine only, and nothing outside src/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// the server (the repository's, or a copy given as `script`) on a free port (PORT=0), stopped when the test ends
async function start(t, script = fileURLToPath(new URL('../server.mjs', import.meta.url))) {
  const child = spawn(process.execPath, [script], { env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => child.kill());
  const port = await new Promise((resolve, reject) => {
    let out = '';
    child.stdout.on('data', d => { out += d; const m = /127\.0\.0\.1:(\d+)/.exec(out); if (m) resolve(+m[1]); });
    child.on('exit', code => reject(new Error('server.mjs exited with ' + code)));
  });
  // one request, with the path and the Host header as given (no client-side tidying of ".." or "%")
  return (path, { host = '127.0.0.1:' + port, method = 'GET' } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers: { Host: host } }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('the development server', async t => {
  const get = await start(t);

  await t.test('serves the game page and its files, with headers that keep other sites out', async () => {
    const page = await get('/');
    assert.equal(page.status, 200);
    assert.match(page.headers['content-type'], /^text\/html/);
    assert.match(page.body, /<title>ガン・スプラッシュ 復刻版<\/title>/);
    assert.equal(page.headers['x-content-type-options'], 'nosniff');
    assert.equal(page.headers['x-frame-options'], 'SAMEORIGIN');
    assert.equal(page.headers['content-security-policy'], "frame-ancestors 'self'");
    assert.equal(page.headers['cross-origin-resource-policy'], 'same-origin');
    assert.equal(page.headers['access-control-allow-origin'], undefined);
    const script = await get('/js/store.js');
    assert.equal(script.status, 200);
    assert.match(script.headers['content-type'], /^text\/javascript/);
    assert.equal((await get('/manual.html?embed=1')).status, 200);
    assert.equal((await get('/', { host: 'localhost:4173' })).status, 200);
  });

  await t.test('answers only under its own name (a page of another site reaches 127.0.0.1 under its own)', async () => {
    for (const host of ['attacker.example', 'attacker.example:4173', '127.0.0.1.attacker.example', 'localhost.attacker.example:80', '127.0.0.1:x', '[::1]']) {
      assert.equal((await get('/', { host })).status, 403, JSON.stringify(host));
    }
  });

  await t.test('returns nothing from outside src/', async () => {
    for (const path of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/package.json', '/js/../../package.json', '/..\\package.json', '/%2e%2e%5cpackage.json',
      '//etc/passwd', '/C:/Windows/win.ini', '/index.html::$DATA', '/js/core.js:stream']) {
      const res = await get(path);
      assert.ok(res.status === 403 || res.status === 404, `${path} -> ${res.status}`);
      assert.doesNotMatch(res.body, /"name": "gun-splash"|<title>/, path);
    }
    assert.equal((await get('/nothing-here.js')).status, 404);
    assert.equal((await get('/%')).status, 404, 'a malformed escape');
  });

  await t.test('only reads: GET and HEAD', async () => {
    assert.equal((await get('/', { method: 'POST' })).status, 405);
    assert.equal((await get('/', { method: 'DELETE' })).status, 405);
    const head = await get('/', { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
  });
});

test('the development server does not follow a link in src/ to a file outside it', async t => {
  // a copy in the temp folder: its src/ has one page and a folder linked in from outside
  const dir = await mkdtemp(join(tmpdir(), 'gs-serve-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, 'app', 'src'), { recursive: true });
  await mkdir(join(dir, 'outside'));
  await cp(new URL('../server.mjs', import.meta.url), join(dir, 'app', 'server.mjs'));
  await writeFile(join(dir, 'app', 'src', 'index.html'), '<!doctype html><title>copy</title>');
  await writeFile(join(dir, 'outside', 'secret.txt'), 'not for the browser');
  await symlink(join(dir, 'outside'), join(dir, 'app', 'src', 'linked'), 'junction');   // a junction on Windows, a symlink elsewhere
  const get = await start(t, join(dir, 'app', 'server.mjs'));
  assert.equal((await get('/')).status, 200);
  const res = await get('/linked/secret.txt');
  assert.equal(res.status, 403);
  assert.doesNotMatch(res.body, /not for the browser/);
});
