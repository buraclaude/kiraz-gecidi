// Dokunmatik sürüş: solda kaydırmalı direksiyon, sağda pedallar. Parmak kaldırılmadan düğmeden düğmeye geçilebilir.
const $ = i => document.getElementById(i);
export function makeTouch(keys, use) {
  const S = { on: false, steer: 0, active: false }, zone = $('sz'), pad = $('steer'), knob = $('knob'), btn = [...document.querySelectorAll('#touch .r button')], P = new Map(); let id = null, x0 = 0;
  const reach = () => Math.max(40, (pad.clientWidth - knob.clientWidth) / 2 - 4), show = dx => { knob.style.transform = `translateX(${dx.toFixed(1)}px)`; };
  const turn = e => { const r = reach(); let d = e.clientX - x0; if (Math.abs(d) > r) { x0 = e.clientX - Math.sign(d) * r; d = Math.sign(d) * r; } const m = Math.max(0, Math.abs(d) / r - .06) / .94; S.steer = -Math.sign(d) * Math.pow(m, 1.15); show(d); };
  zone.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { zone.setPointerCapture(id); } catch { } x0 = e.clientX; S.active = true; use(); pad.classList.add('on'); turn(e); });
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) turn(e); });
  const off = e => { if (e && e.pointerId !== id) return; id = null; S.steer = 0; S.active = false; pad.classList.remove('on'); show(0); }; for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(v, off);
  // pedallar: parmağın altındaki (ya da iki düğmenin arasındaysa ikisi birden) basılı sayılır
  const paint = () => { for (const b of btn) { const on = [...P.values()].some(s => s.has(b)); if (on !== b.classList.contains('on')) { b.classList.toggle('on', on); keys[b.dataset.k] = on ? 1 : 0; } } };
  const hit = e => { const s = new Set(); let near = null, nd = 1e9; for (const b of btn) { const r = b.getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (d < 7) s.add(b); if (d < nd) { nd = d; near = b; } } if (near && nd < 60) s.add(near); P.set(e.pointerId, s); paint(); };
  const box = document.querySelector('#touch .r'); box.addEventListener('pointerdown', e => { e.preventDefault(); use(); try { box.setPointerCapture(e.pointerId); } catch { } hit(e); }); box.addEventListener('pointermove', e => { if (P.has(e.pointerId)) hit(e); });
  for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(v, e => { if (P.delete(e.pointerId)) paint(); });
  for (const el of [zone, box]) for (const v of ['touchstart', 'contextmenu']) el.addEventListener(v, e => e.preventDefault(), { passive: false });
  S.clear = () => { off(); P.clear(); paint(); }; return S;
}
