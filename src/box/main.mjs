// box.html's script. It imports nothing at the top, so it runs even where the 3D view cannot: a browser that cannot
// read three.js, or a file that did not arrive. It loads the view (view.mjs, with three.js) and, where that fails,
// leaves the picture of the front with a line that says why.
const $ = id => document.getElementById(id);
const canvas = $('view'), still = $('still'), statusLine = $('status'), hint = $('hint'), crt = $('crt');
const actions = $('actions'), soundButton = $('sound');

const TEXT = {
  loading: 'よみこみちゅう…',
  noGl: 'この画面では 3D を表示できません。',
  noPictures: 'がぞうを よみこめませんでした。',
  lost: '3D の表示が とまりました。ページを よみこみなおしてください。',
};

let slow = setTimeout(() => { statusLine.textContent = TEXT.loading; }, 300);
const quiet = () => { clearTimeout(slow); slow = 0; };

// the 3D view cannot be shown, or has stopped: back to the picture, and the reason on the status line (read out, as
// it is a live region; and where the canvas, one of the actions or the sound button had the focus, the focus goes to
// the reason, not to the page's top). The sound button goes too: only the view plays sounds.
function giveUp(reason) {
  quiet();
  const focused = document.activeElement;
  const hadFocus = focused === canvas || focused === soundButton || actions.contains(focused);
  document.body.classList.remove('ready');
  canvas.hidden = true;
  canvas.removeAttribute('tabindex');
  still.hidden = false;
  hint.hidden = true;
  actions.hidden = true;
  soundButton.hidden = true;
  crt.classList.remove('on', 'fade');
  statusLine.textContent = TEXT[reason] || TEXT.noGl;
  if (hadFocus) {
    statusLine.tabIndex = -1;
    statusLine.focus();
  }
}

const loading = import('./view.mjs');
loading
  .then(view => view.start({ fail: giveUp }))
  .then(shown => {
    if (!shown) return;
    quiet();
    statusLine.textContent = '';
  }, () => giveUp('noGl'));
