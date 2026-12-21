// Playing with fingers, for tablets. One finger on the picture looks round, a tap is a click, two fingers zoom.
// A stick on the left moves you (pushed all the way: fast), and up to three buttons on the right do what Space, C and E do on a keyboard.
const $ = s => document.querySelector(s), TOUCH = { on: false };
const ARROW = { up: 'M50 22 78 56H61v22H39V56H22Z', down: 'M50 78 22 44h17V22h22v22h17Z', jump: 'M18 76C24 34 58 20 72 44l9-8-2 30-28-8 10-7C50 38 36 50 34 76Z', land: 'M20 74h60v7H20ZM50 66 30 42h13V18h14v24h13Z', drop: 'M47 12h6v36h-6ZM50 46a18 18 0 1 1 0 36 18 18 0 0 1 0-36Z', act: 'M50 16 59 40 84 41 64 57 71 82 50 67 29 82 36 57 16 41 41 40Z' };
// what the two movement buttons are called for each animal: [Space, C]; nothing where the button has no use
const FEET = ['Jump', 'jump', 'Creep', 'down'], WORDS = { free: ['Up', 'up', 'Down', 'down'], frog: ['Leap', 'jump', 'Down', 'down'], bird: ['Fly', 'up', 'Land', 'land'], raven: ['Fly', 'up', 'Land', 'land'], hawk: ['Up', 'up', 'Land', 'land'], owl: ['Up', 'up', 'Land', 'land'], duck: ['Fly', 'up', 'Dive', 'down'], fox: ['Pounce', 'jump', 'Creep', 'down'], squirrel: ['Leap', 'jump', 'Down', 'down'], mouse: FEET, rabbit: FEET, lizard: FEET, snake: [null, '', 'Creep', 'down'], spider: ['Drop', 'drop', null, ''], larva: [null, '', null, ''], caterpillar: [null, '', null, ''] };

export function makeTouch({ G, keys, click, zoom, look, act, cv }) {
  const el = document.createElement('div'); el.id = 'touch'; el.innerHTML = '<div id="stick" aria-hidden="true"><i></i></div><div id="pads">' + ['act', 'up', 'down'].map(k => `<button id="pad_${k}" hidden><i><svg viewBox="0 0 100 100" fill="#fff"><path d=""/></svg></i><b></b></button>`).join('') + '</div>'; document.body.append(el);
  const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: '', bubbles: true })), hold = (code, on) => { if (!!keys[code] !== on) keys[code] = on; };
  // ----- the stick -----
  const st = $('#stick'), knob = st.firstChild; let id = null; const rest = () => { id = null; knob.style.transform = ''; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) hold(k, false); };
  const move = e => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const d = Math.hypot(x, y), m = Math.min(1, d) / Math.max(d, .001); x *= m; y *= m; knob.style.transform = `translate(${x * R * .62}px,${y * R * .62}px)`; const on = d > .24; hold('KeyW', on && y < -.3); hold('KeyS', on && y > .3); hold('KeyA', on && x < -.36); hold('KeyD', on && x > .36); hold('ShiftLeft', d > .97); G.idle = 0; };
  st.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { st.setPointerCapture(id); } catch { } move(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) st.addEventListener(n, e => { if (e.pointerId === id) rest(); });
  // ----- the buttons -----
  const pad = { up: ['Space', $('#pad_up')], down: ['KeyC', $('#pad_down')] }; for (const [code, b] of Object.values(pad)) { b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } b.classList.add('held'); G.idle = 0; key(code, true); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { if (b.classList.contains('held')) { b.classList.remove('held'); key(code, false); } }); }
  $('#pad_act').addEventListener('click', () => { G.idle = 0; act(); });
  // ----- fingers on the picture -----
  const F = new Map(); let gap = 0, moved = 0, t0 = 0; cv.style.touchAction = 'none'; for (const n of ['touchstart', 'touchmove', 'touchend']) cv.addEventListener(n, e => e.preventDefault(), { passive: false });
  cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; start(); if (G.paused) return; F.set(e.pointerId, [e.clientX, e.clientY]); if (F.size === 1) { moved = 0; t0 = performance.now(); } else { moved = 99; const [a, b] = [...F.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } try { cv.setPointerCapture(e.pointerId); } catch { } G.idle = 0; });
  cv.addEventListener('pointermove', e => { const p = F.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; G.idle = 0; if (F.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 9) look(dx * 1.5, dy * 1.5); } else if (F.size === 2) { const [a, b] = [...F.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); while (g > gap * 1.09) { gap *= 1.09; zoom(-1); } while (g < gap / 1.09) { gap /= 1.09; zoom(1); } } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (!F.delete(e.pointerId)) return; if (n === 'pointerup' && F.size === 0 && moved < 10 && performance.now() - t0 < 600 && !G.paused) click(e.clientX, e.clientY); });
  // ----- words: tap instead of click, and no keys nobody can press -----
  const say = s => s.replace(/Press Tab at any time to come back\./g, 'Tap the book at any time to come back.').replace(/Press Tab and pick/g, 'Open the field guide and pick').replace(/Press (?:Shift\+)?[^ ]{1,2} to (live on as|be) /g, 'Open the field guide to $1 ').replace(/press Space to (climb|drop)/gi, 'use the button to $1').replace(/Press Space to/g, 'Use the button to').replace(/Space drops you/g, 'The Drop button takes you').replace(/\bShift rushes\b/g, 'push the stick all the way to rush').replace(/\bClicking\b/g, 'Tapping').replace(/\bclicking\b/g, 'tapping').replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap');
  const fix = n => { if (n.nodeType === 3) { const s = say(n.data); if (s !== n.data) n.data = s; } else for (const c of n.childNodes) fix(c); };
  function start() {
    if (TOUCH.on) return; TOUCH.on = true; document.body.classList.add('touch'); const ob = new MutationObserver(l => { for (const m of l) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(fix); } });
    for (const s of ['#toast', '#hint', '#title', '#L', '#R', '#eaten', '#cap', '#doc']) { const q = $(s); if (q) { fix(q); ob.observe(q, { childList: true, characterData: true, subtree: true }); } } TOUCH.begin?.();
  }
  let shown = '';
  // once per picture: which buttons there are, and what they are called
  function update(ready) {
    if (!TOUCH.on) return; const me = G.me, w = me ? WORDS[me.kind] || WORDS.free : WORDS.free, a = ready ? ready[0].toUpperCase() + ready.slice(1) : '', k = (me?.kind || 'free') + '|' + a + '|' + (G.killer ? 'x' : ''); if (k === shown) return; shown = k; if (G.killer) rest();
    const set = (n, t, i) => { const b = $('#pad_' + n); b.hidden = !t; if (t) { b.lastChild.textContent = t; b.querySelector('path').setAttribute('d', ARROW[i]); } }; set('up', w[0], w[1]); set('down', w[2], w[3]); set('act', a, 'act');
  }
  if (matchMedia('(pointer: coarse)').matches || /[?&]touch\b/.test(location.search)) queueMicrotask(start);
  return Object.assign(TOUCH, { update, start, rest });
}
