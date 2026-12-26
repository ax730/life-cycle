// The camera button: a picture of the game alone, without anything drawn over it, saved in a folder you pick once.
// The folder is remembered. Browsers that cannot write to a folder (Firefox, Safari) put it with the downloads.
const db = () => new Promise((ok, no) => { const r = indexedDB.open('lifecycle-pictures', 1); r.onupgradeneeded = () => r.result.createObjectStore('dir'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const load = async () => { try { return await req((await db()).transaction('dir').objectStore('dir').get('dir')); } catch { return null; } };
const store = async d => { try { await req((await db()).transaction('dir', 'readwrite').objectStore('dir').put(d, 'dir')); } catch { /* asked again next time */ } };
const two = n => String(n).padStart(2, '0');
export const pictureName = (d = new Date()) => `Life Cycle ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}`;

export function makeSnap({ canvas, draw, toast, hold }) {
  let dir, busy = false, last = '', n = 1; load().then(d => { dir ||= d; });
  const may = async d => { const o = { mode: 'readwrite' }; return (await d.queryPermission(o)) === 'granted' || (await d.requestPermission(o)) === 'granted'; };
  const pick = async () => { hold(true); try { dir = await window.showDirectoryPicker({ id: 'lifecycle', mode: 'readwrite', startIn: 'pictures' }); await store(dir); } finally { hold(false); } };
  // draw() leaves the picture on the canvas, so it is read in the same moment
  const shoot = () => new Promise(ok => { draw(); canvas.toBlob(ok, 'image/png'); });
  const name = () => { const s = pictureName(); n = s === last ? n + 1 : 1; last = s; return s + (n > 1 ? ' (' + n + ')' : '') + '.png'; };
  const download = (b, f) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); toast('Picture saved', 'It is with your downloads', 4); };
  return async other => { // other: pick another folder
    if (busy) return; busy = true;
    try {
      const shot = shoot(), f = name(); if (!window.showDirectoryPicker) return download(await shot, f);
      if (!dir || other) { try { await pick(); } catch (e) { if (e.name === 'AbortError') return toast('No picture saved', 'Pick a folder where your pictures can go', 4); return download(await shot, f); } }
      else { hold(true); let ok = false; try { ok = await may(dir); } finally { hold(false); } if (!ok) return toast('No picture saved', 'The browser may not write in ' + dir.name + '. Shift and click picks another folder', 6); }
      try { const w = await (await dir.getFileHandle(f, { create: true })).createWritable(); await w.write(await shot); await w.close(); toast('Picture saved', 'In the folder ' + dir.name, 4); }
      catch (e) { if (e.name === 'NotFoundError') { dir = null; return toast('No picture saved', 'The folder is gone. Click again to pick another', 6); } throw e; }
    } catch (e) { console.warn(e); toast('No picture saved', 'Something went wrong. Shift and click picks another folder', 6); } finally { busy = false; }
  };
}
