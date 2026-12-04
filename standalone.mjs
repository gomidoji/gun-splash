/* Builds play.html: ガン・スプラッシュ 復刻版 as ONE self-contained file (works from file://, no server).
 *
 *   node standalone.mjs
 *
 * Source: src/index.html and everything it loads. The transformation:
 *  - <link rel="stylesheet" href="./fonts/fonts.css"> -> <style data-gs-src="fonts/fonts.css">…</style> with each
 *    url(X.woff2) as a data: URL (base64), and the fonts' license texts (fonts/*-OFL.txt) in a comment. The fonts
 *    are in the file once: js/shell.js copies this element's text into the embedded manual.
 *  - <link rel="stylesheet" href="./style.css">     -> <style>…</style>
 *  - <link rel="icon" href="./icon.svg">            -> data: URL (base64)
 *  - <link rel="apple-touch-icon" href="./icons/…"> -> data: URL (base64)
 *  - <link rel="manifest" href="./manifest.webmanifest"> stays as it is: the one file the page names. The manifest and
 *    its icons are not in play.html; on the site (.github/workflows/pages.yml) they lie next to it, so Android can
 *    add the game to the home screen. Opened from file://, the browser finds no manifest, and nothing changes.
 *  - <link rel="modulepreload">                     -> removed
 *  - <script src="./js/X.js"></script>              -> <script data-gs-src="js/X.js">…</script> (classic, same order)
 *  - <script type="module" src="./app.mjs">         -> app.mjs and its static imports (game.mjs, aim.mjs), dependencies
 *    first, each as <script type="module" data-gs-src="X.mjs"> that stores its exports in window.GS_MODULES['X.mjs']:
 *    `import … from './X.mjs'` becomes a read of that object, the `export` keywords are dropped.
 *  - manual.html + manual.css (+ any script the manual needs that the game page does not load, e.g. js/manual.js)
 *    -> JSON in <script type="application/json" id="gs-embed">. js/shell.js builds the manual iframe from it
 *    (a blob: document with the scripts above inlined), so the manual opens offline inside the single file.
 *  - the page's Content-Security-Policy -> CSP below (the manual's own is dropped: a blob: document inherits the
 *    policy of the page that made it)
 * Nothing comes from the network except the manifest from the page's own site, and the policy makes the browser hold
 * the file to that. To keep the file small, comments and indentation are stripped (strip.mjs) from every inlined
 * script and stylesheet and from the markup's <!-- --> comments; each script must compile as it is inlined.
 *
 * The same commit gives the same play.html, byte for byte, on every machine: text is read with LF line ends
 * whatever the checkout's are, and nothing of the machine or the time goes into the file. The file starts with the
 * version and where the source is, and carries the license (a copy of play.html is a copy of the software).
 *
 * Supported module syntax (fails loudly otherwise): one `import … from './x.mjs'` per line (`* as ns` or
 * `{ a, b as c }`), `export const|let|var|function|async function|class name` at the start of a line (one name per
 * declaration; not `let` / `var`, whose later changes the importers would not see), and `export { a, b as c }`.
 * No import(). Comments are stripped before these lines are looked for; a line of a template literal that starts
 * with `import` or `export` is still taken for one. Inline text may not contain "<!--" nor "</script" (the source
 * writes "<\/script"). style.css, manual.css and fonts/fonts.css may not contain "</style" nor load anything.
 */
import { lstat, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { FACES, isProgram } from './fonts.mjs';
import { stripCss, stripHtml, stripJs } from './strip.mjs';

const ROOT = new URL('./', import.meta.url);
const SRC = new URL('./src/', import.meta.url);
const fail = msg => { throw new Error('standalone: ' + msg); };
// A file to build from must be a regular file inside the folder it is read from: a link in the tree (the file
// itself, or a folder linked in on the way to it) could point anywhere on the machine that builds.
const realBase = new Map();   // a base folder's URL -> its real path
const regular = async (name, base = SRC) => {
  const url = new URL(name, base);
  if (!(await lstat(url)).isFile()) fail(name + ' is not a regular file');
  if (!realBase.has(base.href)) realBase.set(base.href, await realpath(fileURLToPath(base)));
  if (!(await realpath(url)).startsWith(realBase.get(base.href) + path.sep)) fail(name + ' is not inside ' + fileURLToPath(base) + ' (a link?)');
  return url;
};
// text files without a UTF-8 BOM (a file saved with one would put a stray U+FEFF into the inlined script), and
// with LF line ends (a checkout with CRLF must not give a different play.html)
const BOM = String.fromCharCode(0xFEFF);
const read = async (name, base = SRC) => {
  const text = await readFile(await regular(name, base), 'utf8');
  return (text.startsWith(BOM) ? text.slice(1) : text).replace(/\r\n?/g, '\n');
};
const NAME = '[A-Za-z0-9_.-]+';          // a file name in src/ or src/js/
const ID = String.raw`[A-Za-z_$][\w$]*`; // a JavaScript identifier (ASCII)
const IMPORT_RE = new RegExp(String.raw`^import\s+(.+?)\s+from\s+(['"])\./(${NAME}\.mjs)\2\s*;?$`);
const STAR_RE = new RegExp(String.raw`^\*\s+as\s+(${ID})$`);
const BINDING_RE = new RegExp(String.raw`^(${ID})(?:\s+as\s+(${ID}))?$`);
const DECL_RE = new RegExp(String.raw`^export\s+((?:async\s+)?function\*?|class|const|let|var)\s+(${ID})`);

// What the browser lets play.html do: run the scripts and styles written in it, use the fonts and images written
// in it as data: URLs, and frame the manual it builds as a blob: document. Nothing can be loaded from, or sent to,
// anywhere else (default-src 'none' covers fetch, XHR, WebSocket, workers, media and the rest). The one exception is
// the web app manifest from the page's own site (manifest-src 'self'): a file the browser reads, never sends to.
export const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; " +
  "font-src data:; manifest-src 'self'; frame-src blob:; base-uri 'none'; form-action 'none'";
const CSP_META = /<meta http-equiv="Content-Security-Policy" content="[^"]*">/g;
// the one link to a file that play.html keeps (see the top of this file)
export const MANIFEST_LINK = '<link rel="manifest" href="./manifest.webmanifest">';
// an attribute that loads a file: any tag, any quoting; data: URLs and "#…" (a place in the page) are not loads
const LOADS_RE = /<[a-z][^>]*?\s(?:src|href|srcset|poster|data)\s*=\s*(?:"(?!data:|#)[^"]*"|'(?!data:|#)[^']*'|(?!["']|data:|#)[^\s>]+)/i;

// Text inside <script> must not end the element early nor enter the "script data escaped" state. It is refused,
// not rewritten (a rewrite would change the text of a tagged template): the source writes "<\/script" itself.
function scriptText(code, name) {
  if (code.includes('<!--')) fail(name + ' contains "<!--"');
  if (/<\/script/i.test(code)) fail(name + ' contains "</script": write it as "<\\/script"');
  return code;
}
// a script as inlined: stripped (strip.mjs), checked for <script>, and checked to compile in that final form
function jsText(code, name) {
  const text = scriptText(stripJs(code), name);
  try { new vm.Script(text, { filename: name }); } catch (e) { fail(`${name} does not compile after stripping: ${e.message}`); }
  return text;
}
// text inside <style> must not end the element early (style.css here; manual.css in the manual document that
// js/shell.js assembles from the embedded copy)
function styleText(css, name) {
  if (/<\/style/i.test(css)) fail(name + ' contains "</style"');
  return css;
}

// ---- ES modules -> ordered wrappers filling window.GS_MODULES -------------------------------------
// the items of an import / export list, without its braces: "a, b as c"
const listItems = body => body.split(',').map(s => s.trim()).filter(Boolean);
// one list item, "a" or "a as b" -> [a, b] (b undefined without "as"); anything else fails as an unsupported `what`
function parseBinding(s, name, what) {
  const m = BINDING_RE.exec(s);
  if (!m) fail(`${name}: unsupported ${what} "${s}"`);
  return [m[1], m[2]];
}
function importBindings(clause, name) {
  let m;
  if ((m = STAR_RE.exec(clause))) return m[1];
  if ((m = /^\{([^}]*)\}$/.exec(clause))) {
    const parts = listItems(m[1]).map(s => {
      const [imported, local] = parseBinding(s, name, 'import binding');
      return local ? `${imported}: ${local}` : imported;
    });
    return `{ ${parts.join(', ')} }`;
  }
  return fail(`${name}: unsupported import clause "${clause}" (default imports are not supported)`);
}
// `export const|let|var` must declare one name: in `export const a = 1, b = 2;` b would stay unexported without a
// word. True when the declaration whose name ends at code[i] has a comma at bracket depth 0. The scan skips
// strings, template literals (whole, ${…} included), comments and regex literals, and ends at a ";" at depth 0 or
// at the end of the line on which the brackets are balanced.
function hasSecondDeclarator(code, i) {
  let depth = 0, prev = '';   // prev: the last character outside a literal, to tell a regex literal from a division
  for (; i < code.length; i++) {
    const c = code[i];
    if (c === '\n') {   // the end of the declaration, unless the next line goes on with ", b = 2"
      if (depth > 0) continue;
      let j = i + 1; while (j < code.length && /\s/.test(code[j])) j++;
      return code[j] === ',';
    }
    if (c === ' ' || c === '\t' || c === '\r') continue;
    if (c === '/' && code[i + 1] === '/') { const e = code.indexOf('\n', i); if (e < 0) return false; i = e - 1; continue; }
    if (c === '/' && code[i + 1] === '*') { const e = code.indexOf('*/', i + 2); if (e < 0) return false; i = e + 1; continue; }
    if (c === '"' || c === "'" || c === '`' || (c === '/' && /[(,=:[!&|?{};+\-*%<>~^]/.test(prev))) {
      let inClass = false;   // inside a regex [...] class, where "/" does not end the literal
      for (i++; i < code.length && (code[i] !== c || inClass); i++) {
        if (code[i] === '\\') i++;
        else if (c === '/' && code[i] === '[') inClass = true;
        else if (c === '/' && code[i] === ']') inClass = false;
      }
      prev = c;   // a literal is a value: a "/" after it divides
      continue;
    }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (depth === 0 && c === ',') return true;
    else if (depth === 0 && c === ';') return false;
    prev = c;
  }
  return false;
}
// One module's source -> { deps: the modules it imports, text: its wrapper as inlined }. The comments go first, so
// that a commented-out `export` or `import` line is not taken for a real one.
export function convertModule(name, source) {
  const code = stripJs(source);
  // the single file has no file for import() to load (js/shell.js swaps the one in manual.html's own module)
  if (/\bimport\s*\(/.test(code)) fail(`${name}: import() is not supported in a module`);
  const deps = [], names = [];
  let lineStart = 0;   // offset in code of the line being converted
  const lines = code.split('\n').map(line => {
    const at = lineStart;
    lineStart += line.length + 1;
    const t = line.trim();
    if (/^import[\s{*]/.test(t)) {
      const m = IMPORT_RE.exec(t);
      if (!m) fail(`${name}: unsupported import "${t}"`);
      deps.push(m[3]);
      return `const ${importBindings(m[1].trim(), name)} = window.GS_MODULES[${JSON.stringify(m[3])}];`;
    }
    if (!/^export\b/.test(line)) return line;
    let m;
    if ((m = DECL_RE.exec(line))) {
      // the wrapper hands out each export's value once, when the module has run: a binding that changes later
      // (export let / var) would be stale for its importers
      if (m[1] === 'let' || m[1] === 'var') fail(`${name}: "export ${m[1]} ${m[2]}" cannot be kept up to date: export a const or a function`);
      if (m[1] === 'const' && hasSecondDeclarator(code, at + m[0].length)) {
        fail(`${name}: one name per export declaration, split "${t}"`);
      }
      names.push(m[2]);
      return line.replace(/^export\s+/, '');
    }
    if ((m = /^export\s*\{([^}]*)\}\s*;?\s*$/.exec(line))) {
      listItems(m[1]).forEach(s => {
        const [local, exported] = parseBinding(s, name, 'export');
        names.push(exported ? `${exported}: ${local}` : local);
      });
      return '';
    }
    return fail(`${name}: unsupported export "${t}"`);
  });
  let body = lines.join('\n');
  if (!body.endsWith('\n')) body += '\n';
  const ns = names.length ? ', ' + names.join(', ') : '';
  const text = `(window.GS_MODULES = window.GS_MODULES || {})[${JSON.stringify(name)}] = (() => {\n${body}` +
    `return Object.freeze({ __proto__: null${ns} });\n})();\n`;
  return { deps, text: jsText(text, name) };
}

// ---- index.html -> play.html ------------------------------------------------------------------------
// The text of play.html, and what went into it: { html, inlined: [script names], embedded: [names in gs-embed] }.
export async function build() {
  const modules = new Map(); // name -> { deps, text }, insertion order = dependencies first
  async function loadModule(name, stack = []) {
    if (modules.has(name)) return;
    if (stack.includes(name)) fail('import cycle ' + [...stack, name].join(' -> '));
    const mod = convertModule(name, await read(name));
    for (const d of mod.deps) await loadModule(d, [...stack, name]);
    modules.set(name, mod);
  }

  let html = stripHtml(await read('index.html'));
  const inlined = new Set();
  function replaceOnce(re, fn, what) {
    let n = 0;
    html = html.replace(re, (...a) => { n++; return fn(...a); });
    if (n !== 1) fail(`index.html: expected one ${what}, found ${n}`);
  }

  replaceOnce(CSP_META, () => `<meta http-equiv="Content-Security-Policy" content="${CSP}">`, 'Content-Security-Policy meta');

  // the bundled fonts (fonts/fonts.css, made by fonts.mjs), their files as data: URLs
  const FONTS_CSS = 'fonts/fonts.css', WOFF2_RE = /url\(([\w.-]+\.woff2)\)/g;
  let fontsCss = stripCss(await read(FONTS_CSS));
  const fontData = new Map();
  for (const [, f] of fontsCss.matchAll(WOFF2_RE)) {
    if (!fontData.has(f)) fontData.set(f, (await readFile(await regular('fonts/' + f))).toString('base64'));
  }
  if (!fontData.size) fail(FONTS_CSS + ': no url(*.woff2)');
  // OFL 1.1: every copy of the fonts carries its copyright notice and the license. The subsets keep the copyright in
  // their own metadata but not the license text, so play.html carries the license files of the faces (fonts.mjs
  // names them: no other file of src/fonts/ gets in) as a comment.
  const licenses = [];
  for (const f of [...new Set(FACES.map(face => face.license))].sort()) {
    const t = (await read('fonts/' + f)).trimEnd();
    if (t.includes('*/')) fail(`fonts/${f} contains "*/"`);
    licenses.push(`---- ${f} ----\n${t}`);
  }
  if (!licenses.length) fail('fonts.mjs: no license texts');
  fontsCss = `/* The fonts in this file are under the SIL Open Font License 1.1. Their license texts:\n\n${licenses.join('\n\n')}\n*/\n` +
    fontsCss.replace(WOFF2_RE, (m, f) => `url(data:font/woff2;base64,${fontData.get(f)})`);
  fontsCss = styleText(fontsCss, FONTS_CSS);
  replaceOnce(/<link rel="stylesheet" href="\.\/fonts\/fonts\.css">/g,
    () => `<style data-gs-src="${FONTS_CSS}">\n${fontsCss}</style>`, 'fonts/fonts.css link');

  const css = styleText(stripCss(await read('style.css')), 'style.css');
  replaceOnce(/<link rel="stylesheet" href="\.\/style\.css">/g, () => `<style>\n${css}</style>`, 'style.css link');

  const icon = Buffer.from(await read('icon.svg'));
  replaceOnce(/<link rel="icon" href="\.\/icon\.svg" type="image\/svg\+xml">/g,
    () => `<link rel="icon" href="data:image/svg+xml;base64,${icon.toString('base64')}" type="image/svg+xml">`, 'icon link');
  const touchIcon = await readFile(await regular('icons/apple-touch-icon.png'));
  replaceOnce(/<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/g,
    () => `<link rel="apple-touch-icon" href="data:image/png;base64,${touchIcon.toString('base64')}">`, 'apple-touch-icon link');
  if (html.split(MANIFEST_LINK).length !== 2) fail(`index.html: expected ${MANIFEST_LINK} once`);

  html = html.replace(/^<link rel="modulepreload" href="[^"]*">\n/gm, '');

  // one pass over the page's own tags (inlined text is never scanned again)
  const tagRe = new RegExp(`<script src="\\./(js/${NAME}\\.js)"></script>|<script type="module" src="\\./(${NAME}\\.mjs)"></script>`, 'g');
  const classic = {};
  let entries = 0;
  for (const [, js, mjs] of html.matchAll(tagRe)) {
    if (js) classic[js] = jsText(await read(js), js);
    else { entries++; await loadModule(mjs); }
  }
  if (!Object.keys(classic).length || !entries) fail('index.html: classic scripts or the module script not found');
  html = html.replace(tagRe, (m, js) => {
    if (js) { inlined.add(js); return `<script data-gs-src="${js}">\n${classic[js]}</script>`; }
    const out = [];
    for (const [name, mod] of modules) {
      if (inlined.has(name)) continue;
      inlined.add(name);
      out.push(`<script type="module" data-gs-src="${name}">\n${mod.text}</script>`);
    }
    return out.join('\n');
  });

  // ---- the manual, embedded for js/shell.js (blob: iframe) -------------------------------------------
  let manualHtml = stripHtml(await read('manual.html'));
  // its own policy is written for the served page ('self'); as a blob: document it inherits play.html's instead
  if ((manualHtml.match(CSP_META) || []).length !== 1) fail('manual.html: expected one Content-Security-Policy meta');
  manualHtml = manualHtml.replace(new RegExp(CSP_META.source + '\\n?'), '');
  for (const sheet of ['manual.css', FONTS_CSS]) {   // js/shell.js swaps these two for <style> in the manual
    if (!manualHtml.includes(`<link rel="stylesheet" href="${sheet}">`)) fail(`manual.html: no <link rel="stylesheet" href="${sheet}">`);
  }
  const embed = { 'manual.html': manualHtml, 'manual.css': styleText(stripCss(await read('manual.css')), 'manual.css') };
  for (const [, name] of manualHtml.matchAll(new RegExp(`<script src="(?:\\./)?(js/${NAME}\\.js)"></script>`, 'g'))) {
    if (!inlined.has(name) && !(name in embed)) embed[name] = jsText(await read(name), name);
  }
  for (const [, , name] of manualHtml.matchAll(new RegExp(`import\\((['"])\\./(${NAME}\\.mjs)\\1\\)`, 'g'))) {
    if (!inlined.has(name)) fail(`manual.html imports ${name}, which the game page does not load`);
  }
  const json = JSON.stringify(embed).replace(/</g, '\\u003c');
  const bodyEnd = html.lastIndexOf('</body>');
  if (bodyEnd < 0) fail('index.html: no </body>');
  html = html.slice(0, bodyEnd) + `<script type="application/json" id="gs-embed">${json}</script>\n` + html.slice(bodyEnd);

  // What this file is and where it comes from, with the license: MIT asks for the notice in every copy. The top says
  // it in three lines; the license text comes after the meta elements, because <meta charset> has to end within the
  // first 1024 bytes of the file (HTML: browsers look for it there when no server names the encoding, as on file://).
  const pkg = JSON.parse(await read('package.json', ROOT));
  const license = (await read('LICENSE', ROOT)).trim();
  const copyright = license.split('\n').find(l => /^Copyright /.test(l)) || fail('LICENSE: no "Copyright ..." line');
  const top = `Gun Splash ${pkg.version}: play.html, generated by standalone.mjs from src/ (do not edit by hand).\n` +
    `Source and official builds: ${pkg.homepage}\n` +
    `${license.split('\n')[0]}. ${copyright}. The full text is the next comment in this file.`;
  if (/--|[<>]/.test(top + license)) fail('package.json or LICENSE has "--", "<" or ">", which cannot go into an HTML comment');
  if (!/^<!doctype html>\n/i.test(html)) fail('index.html: no <!doctype html> on the first line');
  html = html.replace(/^<!doctype html>\n/i, m => `${m}<!--\n${top}\n-->\n`);
  const policy = `<meta http-equiv="Content-Security-Policy" content="${CSP}">`;
  if (html.split(policy).length !== 2) fail('play.html: expected its Content-Security-Policy meta once');
  html = html.replace(policy, () => `${policy}\n<!--\n${license}\n-->`);
  const CHARSET = '<meta charset="utf-8">', charsetEnd = Buffer.byteLength(html.slice(0, html.indexOf(CHARSET) + CHARSET.length));
  if (!html.includes(CHARSET) || charsetEnd > 1024) fail(`play.html: ${CHARSET} must end within the first 1024 bytes (it ends at ${charsetEnd})`);

  // Nothing but data: URLs may be loaded ("#…" is a place in the page, not a load): the markup outside the inline
  // scripts / styles (MANIFEST_LINK aside), the styles' url() and @import; and the same for the manual as js/shell.js
  // will assemble it (the two stylesheet links and the <script src="js/X.js"></script> tags it swaps are taken out
  // first: whatever else names a file would be missing inside the single file, where the served manual finds it).
  const noScripts = text => text.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1</script>');
  const noStyles = text => text.replace(/(<style\b[^>]*>)[\s\S]*?<\/style>/gi, '$1</style>');
  const cssLoad = sheet => /@import\b/i.exec(sheet) || /url\(\s*(?!["']?data:)[^)]*\)/i.exec(sheet);
  const withStyles = noScripts(html);
  let loads = LOADS_RE.exec(noStyles(withStyles).replace(MANIFEST_LINK, ''));
  if (loads) fail('play.html still loads a file: ' + loads[0]);
  for (const [, sheet] of withStyles.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    if ((loads = cssLoad(sheet))) fail('play.html still loads a file from CSS: ' + loads[0]);
  }
  const manualRest = noStyles(noScripts(manualHtml
    .replace(/<link rel="stylesheet" href="(?:\.\/)?(?:manual\.css|fonts\/fonts\.css)">/g, '')
    .replace(new RegExp(`<script src="(?:\\./)?js/${NAME}\\.js"></script>`, 'g'), '')));
  if ((loads = LOADS_RE.exec(manualRest))) fail('the manual inside play.html would still load a file: ' + loads[0]);
  if (/<style\b/i.test(manualHtml)) fail('manual.html has a <style> element: put the rules into manual.css');
  if ((loads = cssLoad(embed['manual.css']))) fail('manual.css would load a file inside play.html: ' + loads[0]);
  if (html.includes('\r')) fail('play.html has a carriage return');
  return { html, inlined: [...inlined], embedded: Object.keys(embed) };
}

if (isProgram(import.meta.url)) {
  const { html, inlined, embedded } = await build();
  await writeFile(new URL('./play.html', import.meta.url), html, 'utf8');
  console.log(`Standalone: play.html (${Math.round(Buffer.byteLength(html) / 1024)} KB; ${inlined.join(', ')}; embedded ${embedded.join(', ')})`);
}
