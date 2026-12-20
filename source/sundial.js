// The sundial in the top left corner: its shadow shows the time of day, and its color goes from pale orange at sunrise to deep blue at night. Nothing behind it.
const RAMP = [[0, 255, 207, 156], [.14, 251, 224, 180], [.32, 201, 220, 217], [.5, 141, 185, 216], [.64, 79, 127, 186], [.76, 39, 74, 144], [1, 13, 29, 82]], el = document.querySelector('#dial');
const tick = i => { const a = i * Math.PI / 6, p = (r, w) => (50 + Math.cos(a) * r - Math.sin(a) * w).toFixed(2) + ' ' + (58 + (Math.sin(a) * r + Math.cos(a) * w) * .44).toFixed(2); return `<path d="M${p(30, -2)}L${p(38.5, -2)}L${p(38.5, 2)}L${p(30, 2)}Z"/>`; };
el.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><g class="ink" transform="translate(50 50) scale(1.24) translate(-50 -47)">${Array.from({ length: 12 }, (_, i) => i).filter(i => i !== 9).map(tick).join('')}<path class="shade"/><path d="M42 57L48.9 13.5Q50 11.6 51.1 13.5L58 57Z"/></g></svg>`;
const ink = el.querySelector('.ink'), shade = el.querySelector('.shade'); let was = '';
export function sundial(t, grey, clock) {
  const key = (t * 700 | 0) + ' ' + (grey * 20 | 0) + clock; if (key === was) return; was = key;
  let i = 0; while (i < RAMP.length - 2 && RAMP[i + 1][0] < t) i++; const a = RAMP[i], b = RAMP[i + 1], k = (t - a[0]) / (b[0] - a[0]), c = [1, 2, 3].map(n => Math.round(a[n] + (b[n] - a[n]) * k)), light = c[0] * .3 + c[1] * .59 + c[2] * .11;
  ink.setAttribute('fill', `rgb(${c})`); ink.setAttribute('stroke', light > 120 ? 'rgba(24,32,18,.75)' : 'rgba(246,244,230,.9)'); // a thin edge, so it can be read against any sky
  // the sun crosses from dawn to dusk, then the moon: the shadow goes from left to right, long at both ends and short in the middle
  const sun = t < .7, u = sun ? t / .7 : (t - .7) / .3, w = Math.PI * (.97 - .94 * u), r = 17 + 20 * Math.abs(u * 2 - 1) ** 1.6;
  shade.setAttribute('d', `M42 59.5L58 59.5L${(50 + Math.cos(w) * r).toFixed(1)} ${(60 + Math.sin(w) * r * .5 + 3).toFixed(1)}Z`); shade.setAttribute('opacity', ((sun ? .9 : .42) * (1 - .85 * grey)).toFixed(2));
  el.title = clock + '. Click to change the time, season or weather'; el.setAttribute('aria-label', 'Time of day: ' + clock);
}
