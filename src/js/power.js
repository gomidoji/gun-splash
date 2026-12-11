// ?power=1 (the package page's 起動する, box.html) and ?lab=<id> (a lab stage's card): the page goes straight into the
// game (js/shell.js). This runs in <head>, before the page is first drawn, so the launcher (#boot, up as the page
// opens) is never seen for a moment: style.css keeps it down, and the game screen (not yet placed) out of sight, while
// <html> has the class; js/shell.js takes the class off once it has placed the game screen (layout()), on every start,
// routed or not.
(function () {
  'use strict';
  // read as js/shell.js reads it (?power=1 anywhere in the query, or any ?lab=), so that the two never disagree
  const q = new URLSearchParams(location.search);
  if (q.getAll('power').indexOf('1') >= 0 || q.has('lab')) document.documentElement.classList.add('power-on');
})();
