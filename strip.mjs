/* Comment and whitespace stripping for the single-file build (standalone.mjs) and the font character list (fonts.mjs).
 * Nothing is renamed or reordered, and the text of strings, template literals and regular expressions is never touched:
 *
 *  - stripJs:   drops // and /* *\/ comments; a run of whitespace (comments included) becomes one newline when it held
 *               a line break (so automatic semicolon insertion sees the same lines) and one space otherwise. So the
 *               indentation, trailing spaces and blank lines go.
 *  - stripCss:  the same for CSS (/* *\/ comments; strings kept). A comment with no white space on either side is an
 *               error: whether it separates two tokens depends on what they are.
 *  - stripHtml: drops <!-- --> comments outside <script> and <style>, and runs stripJs / stripCss over the text of those
 *               elements. Other whitespace in the markup is kept (it can matter for inline layout).
 *
 * A "/" starts a regular expression or is a division depending on the token before it (the usual rule: after a value
 * — a name, number, string, ")" or "]" — it divides; so does it after a postfix ++ / --). The ")" that closes the
 * head of an if / while / for / with is not a value: a "/" after it starts a regular expression. One reading is still
 * a guess: a "/" right after a "}" is taken as a regular expression, which is wrong after an object literal or a
 * function expression (`x = {} / 2`). standalone.mjs compiles every stripped script, which catches most misreadings
 * but not all of them, so keep a "/" off the token after a "}".
 */

// keywords after which a "/" starts a regular expression (after any other name it divides)
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case',
  'do', 'else', 'yield', 'await']);
// keywords whose "( … )" is a statement head: a "/" after its ")" starts a regular expression
const HEAD_WORD = new Set(['if', 'while', 'for', 'with']);
const LINE_BREAK = /[\n\r\u2028\u2029]/;
// the language's white space that is not a line break: tab, FF, VT, the BOM and every space separator (U+0020,
// U+00A0, the full-width U+3000 ...). Read as part of a name, one of them after `return` would hide the keyword.
const SPACE = /[\t\f\v\ufeff\p{Zs}]/u;
// a character of a name, number or keyword (WORD takes everything above U+007F: the spaces and line breaks up there
// are taken out again)
const wordChar = c => WORD.test(c) && !(c > '\x7f' && (SPACE.test(c) || LINE_BREAK.test(c)));
const WORD = /[\w$\u0080-\uffff]/;

export function stripJs(code) {
  let out = '', i = 0, ws = '';   // ws: pending whitespace, '' | ' ' | '\n'
  let prev = '';                   // the last token: 'value' (a "/" after it divides), 'op' (a "/" after it is a regex)
  let last = '', last2 = '';       // the text of the last token and of the one before it
  const templates = [];            // brace depth at each open ${ … } of a template literal
  const parens = [];               // per open "(": true when it opens the head of an if / while / for / with
  let depth = 0;
  const n = code.length;
  const space = s => { if (s === '\n' || ws === '\n') ws = '\n'; else ws = ' '; };
  // the pending whitespace goes out before the next token (none before the first: leading whitespace is dropped)
  const emit = s => {
    if (ws && out) out += ws;
    ws = '';
    out += s;
    last2 = last; last = s;
  };
  // a template literal's text from i (just after ` or }) to its end (`) or to the next ${
  const templateText = () => {
    const start = i;
    for (; i < n; i++) {
      if (code[i] === '\\') { i++; continue; }
      if (code[i] === '`') { i++; return { text: code.slice(start, i), open: false }; }
      if (code[i] === '$' && code[i + 1] === '{') { i += 2; return { text: code.slice(start, i), open: true }; }
    }
    throw new Error('strip: unterminated template literal');
  };
  while (i < n) {
    const c = code[i];
    // every line terminator of the language counts as a line break (a lone \r or U+2028 ends a // comment too)
    if (c === '\n' || c === '\r' || c === '\u2028' || c === '\u2029') { space('\n'); i++; continue; }
    if (SPACE.test(c)) { space(' '); i++; continue; }
    if (c === '/' && code[i + 1] === '/') {   // line comment: up to (not including) the line break
      while (i < n && !LINE_BREAK.test(code[i])) i++;
      space(' '); continue;
    }
    if (c === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      if (end < 0) throw new Error('strip: unterminated comment');
      space(LINE_BREAK.test(code.slice(i, end)) ? '\n' : ' ');
      i = end + 2; continue;
    }
    if (c === '"' || c === "'") {
      const start = i++;
      for (; i < n && code[i] !== c; i++) {
        if (code[i] === '\\') {
          // a string carried over a line break: its second line could start with "export" (standalone.mjs reads lines)
          if (LINE_BREAK.test(code[i + 1] || '')) throw new Error('strip: a string continued over a line break (use + or a template literal)');
          i++;
        } else if (code[i] === '\n') throw new Error('strip: unterminated string');
      }
      i++; emit(code.slice(start, i)); prev = 'value'; continue;
    }
    if (c === '`') {
      i++;
      const t = templateText();
      emit('`' + t.text);
      if (t.open) { templates.push(depth); depth++; prev = 'op'; } else prev = 'value';
      continue;
    }
    if (c === '/') {
      if (prev !== 'value') {   // a regular expression literal
        const start = i++;
        let inClass = false;
        for (; i < n; i++) {
          const d = code[i];
          if (d === '\\') { i++; continue; }
          if (d === '\n') throw new Error('strip: unterminated regular expression');
          if (d === '[') inClass = true;
          else if (d === ']') inClass = false;
          else if (d === '/' && !inClass) break;
        }
        i++;
        while (i < n && WORD.test(code[i])) i++;   // flags
        emit(code.slice(start, i)); prev = 'value'; continue;
      }
      emit('/'); i++; prev = 'op'; continue;
    }
    if (wordChar(c)) {
      const start = i;
      while (i < n && wordChar(code[i])) i++;
      const word = code.slice(start, i);
      emit(word);   // a space between two words stays: emit() writes the pending one
      prev = REGEX_AFTER_WORD.has(word) ? 'op' : 'value';
      continue;
    }
    if (c === '{') { depth++; emit(c); i++; prev = 'op'; continue; }
    if (c === '}') {
      if (templates.length && templates[templates.length - 1] === depth - 1) {   // the } that closes a ${ … }
        templates.pop(); depth--; i++;
        const t = templateText();
        emit('}' + t.text);
        if (t.open) { templates.push(depth); depth++; prev = 'op'; } else prev = 'value';
        continue;
      }
      depth--; emit(c); i++; prev = 'op'; continue;
    }
    // a postfix ++ / -- leaves a value: in `a++ / 2` the "/" divides
    if ((c === '+' || c === '-') && code[i + 1] === c && prev === 'value') { emit(c + c); i += 2; continue; }
    if (c === '(') parens.push((HEAD_WORD.has(last) && last2 !== '.') || (last === 'await' && last2 === 'for'));
    emit(c); i++;
    prev = c === ')' ? (parens.pop() ? 'op' : 'value') : c === ']' ? 'value' : 'op';
  }
  if (templates.length) throw new Error('strip: unterminated template literal');
  return out + '\n';
}

export function stripCss(css) {
  let out = '', i = 0, ws = '';
  const n = css.length;
  const emit = s => { if (ws && out) out += ws; ws = ''; out += s; };
  while (i < n) {
    const c = css[i];
    if (/\s/.test(c)) { ws = c === '\n' || ws === '\n' ? '\n' : ' '; i++; continue; }
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end < 0) throw new Error('strip: unterminated CSS comment');
      // with no white space on either side, neither taking the comment out (.a/**/.b -> .a.b is right, but
      // 1px/**/2px -> 1px2px is not) nor a space in its place (.a .b) is always what the sheet meant
      if (out && !ws && end + 2 < n && !/\s/.test(css[end + 2])) throw new Error('strip: a CSS comment with no space next to it: ' + css.slice(i, end + 2).slice(0, 40));
      ws = ws === '\n' || css.slice(i, end).includes('\n') ? '\n' : (ws || ' ');
      i = end + 2; continue;
    }
    if (c === '"' || c === "'") {
      const start = i++;
      for (; i < n && css[i] !== c; i++) if (css[i] === '\\') i++;
      i++; emit(css.slice(start, i)); continue;
    }
    emit(c); i++;
  }
  return out + '\n';
}

// <!-- --> comments out of the markup; the text of each <script> / <style> stripped as JavaScript / CSS
// (a <script> with a src, or of a type that is not JavaScript, is left as it is)
export function stripHtml(html) {
  const re = /<!--[\s\S]*?-->|(<script\b([^>]*)>)([\s\S]*?)(<\/script>)|(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi;
  return html.replace(re, (m, sOpen, sAttrs, sBody, sClose, cOpen, cBody, cClose) => {
    if (sOpen) {
      const type = /\btype="([^"]*)"/i.exec(sAttrs);
      const js = !/\bsrc=/i.test(sAttrs) && (!type || /^(?:module|text\/javascript)$/i.test(type[1]));
      return js && sBody.trim() ? sOpen + '\n' + stripJs(sBody) + sClose : m;
    }
    if (cOpen) return cOpen + '\n' + stripCss(cBody) + cClose;
    return '';
  });
}
