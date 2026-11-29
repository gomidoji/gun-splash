/* ガン・スプラッシュ 復刻版 — what reaches the pages from outside their own code
 * Plain classic script, the first one index.html and manual.html load. Two things come in from outside: what is in
 * localStorage (left by an earlier visit, or written by any other page of the same origin; under file:// that is
 * every local page), and the messages between the game page and its manual. Both are read here and neither is
 * trusted: a bad entry or a stranger's message can never stop a page from starting, nor put anything into it but a
 * value of the kind that was asked for. tests/store.test.mjs runs this file on its own.
 */
(function () {
  'use strict';
  const GS = (window.GS = window.GS || {});

  // ---------------------------------------------------------------------
  // saved entries (localStorage, JSON)
  // ---------------------------------------------------------------------
  // An entry as parsed JSON, or null: nothing saved, storage unavailable, not JSON, or longer than `max` characters.
  // No entry the game writes comes near its `max`, so a longer one is not the game's and is not parsed (megabytes of
  // nested brackets would stall every start).
  GS.readStored = function (key, max) {
    try { const raw = localStorage.getItem(key); return raw && raw.length <= max ? JSON.parse(raw) : null; } catch (e) { return null; }
  };
  // Saved settings (shell.js, manual.js, the stage progress below). Only the keys of `defaults` are read, and a saved
  // value is kept only when it fits: for a boolean default a boolean; for a key in `choices` one of its values (an
  // array) or a string its RegExp matches; otherwise a value of the default's type. Anything else falls back to the
  // default.
  GS.loadPrefs = function (key, defaults, choices) {
    const out = Object.assign({}, defaults);
    const saved = GS.readStored(key, 2048);
    if (!saved || typeof saved !== 'object') return out;
    Object.keys(defaults).forEach(k => {
      if (!Object.prototype.hasOwnProperty.call(saved, k)) return;
      const v = saved[k], d = defaults[k], c = choices && choices[k];
      const ok = typeof d === 'boolean' ? typeof v === 'boolean'
        : Array.isArray(c) ? c.indexOf(v) >= 0
        : c instanceof RegExp ? typeof v === 'string' && c.test(v)
        : typeof v === typeof d;
      if (ok) out[k] = v;
    });
    return out;
  };
  // ... and the write. Where storage is unavailable the values last while the page is open.
  GS.savePrefs = function (key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
  };
  // The stage progress (app.mjs writes it, the manual reads it too): how many stages are open, a whole number 1..max.
  GS.PROGRESS_KEY = 'gs-progress-v1';
  GS.loadProgress = function (max) {
    const opened = Math.floor(GS.loadPrefs(GS.PROGRESS_KEY, { opened: 1 }).opened) || 1;   // NaN -> 1
    return Math.min(max, Math.max(1, opened));
  };
  // A manual page id (p1, cover1, sp1 ...) as far as the game page can tell; manual.js checks it against its pages.
  // Whatever names a page (the saved one, a caller, a message from the manual) passes this before it is kept or
  // put into a URL: manualPage(x) is x when it is one, else null.
  GS.MANUAL_PAGE = /^[a-z][a-z0-9]{0,15}$/;
  GS.manualPage = x => (typeof x === 'string' && GS.MANUAL_PAGE.test(x) ? x : null);
  // The manual's MEMO page as saved: `rows` rows of one text cell per entry of `lengths`, each cut to that length
  // (an <input>'s maxLength holds typing only, not a value put in by script). A full page is about 1,000 characters
  // as saved, under 5,000 with every character escaped.
  GS.loadMemo = function (key, rows, lengths) {
    const data = GS.readStored(key, 8192);
    return Array.from({ length: rows }, (_, r) => lengths.map((max, k) => {
      const v = Array.isArray(data) && Array.isArray(data[r]) ? data[r][k] : null;
      return typeof v === 'string' ? v.slice(0, max) : '';
    }));
  };

  // ---------------------------------------------------------------------
  // messages between the game page and its manual (an iframe)
  // ---------------------------------------------------------------------
  // Where this page has an origin that can be named (http, https), a message must come from it and is addressed to
  // it: a page of another site that got into the frame, or that frames the manual, is neither heard nor told
  // anything. Under file:// (and in a sandbox) the origin is opaque: there only the window is checked, and the
  // address is "*".
  GS.ORIGIN = /^https?:\/\//.test(window.origin) ? window.origin : null;
  GS.isOwnMessage = (e, from) => !!from && e.source === from && (!GS.ORIGIN || e.origin === GS.ORIGIN);
  GS.postOwn = (to, data) => { try { to.postMessage(data, GS.ORIGIN || '*'); } catch (e) { /* ignore */ } };
})();
