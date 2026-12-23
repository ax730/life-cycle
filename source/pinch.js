// The field guide under your fingers: two fingers make the page larger or smaller, one finger moves the enlarged page. At normal size nothing here is in the way.
const MAX = 4;
export function makePinch(book, may) {
  const F = new Map(), css = book.style; let z = 1, ox = 0, oy = 0, moved = 0, gap = 0, eat = 0;
  const base = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1, mid = () => [innerWidth / 2 + 22, innerHeight / 2 + 8]; // the middle of the book, see #book in page.html
  // the page cannot be lost: its edges never come further in than where they are at normal size
  const set = () => { if (z <= 1.001) z = 1, ox = oy = 0; const k = base() * (z - 1), lx = 553 * k, ly = 340 * k; ox = Math.min(lx, Math.max(-lx, ox)); oy = Math.min(ly, Math.max(-ly, oy)); css.setProperty('--z', z); css.setProperty('--zx', ox + 'px'); css.setProperty('--zy', oy + 'px'); };
  const by = (k, x, y) => { const z1 = Math.min(MAX, Math.max(1, z * k)), r = z1 / z, [cx, cy] = mid(); ox = x - cx - (x - cx - ox) * r; oy = y - cy - (y - cy - oy) * r; z = z1; set(); }; // what is under the fingers stays there
  const two = () => { const [a, b] = [...F.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !may()) return; if (e.isPrimary) { F.clear(); moved = 0; } F.set(e.pointerId, [e.clientX, e.clientY]); if (F.size === 2) { moved = 99; gap = two(); } }, true);
  addEventListener('pointermove', e => {
    const p = F.get(e.pointerId); if (!p) return; if (!may()) return F.clear(); const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (F.size === 1) { if (z > 1 && moved > 9) { ox += dx; oy += dy; set(); } } else if (F.size === 2) { const g = two(); ox += g[1] - gap[1]; oy += g[2] - gap[2]; by(g[0] / gap[0], g[1], g[2]); gap = g; }
  }, true);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (F.delete(e.pointerId) && moved > 9) eat = performance.now(); }, true);
  addEventListener('click', e => { if (eat && performance.now() - eat < 350) { e.stopPropagation(); e.preventDefault(); } eat = 0; }, true); // lifting a finger after moving the page is not a tap
  addEventListener('resize', set);
  return { reset() { z = 1; ox = oy = 0; F.clear(); set(); }, by, get at() { return [z, ox, oy]; } };
}
