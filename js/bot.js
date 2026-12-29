// Yapay sürücü: gösteri sürüşü ve sürüş testleri için. Oyuncuyla aynı girdileri kullanır:
// viraja el freniyle girer, açıyı direksiyonla, çizgiyi gazla tutar.
export function botInput(car, T, o = {}) {
  const P = o.P || BOT, L = car.loc, sp = Math.max(car.speed, 6), at = (m) => T.curv[((L.i + Math.round(m / T.ds)) % T.n + T.n) % T.n];
  let k = 0, mk = 0; for (let i = 0; i < 9; i++) k += at(3 + i * sp * P.see / 9) / 9; for (let i = 0; i < 30; i++) mk = Math.max(mk, Math.abs(at(i * 2)));
  const p = T.at(L.s + 6 + sp * P.look, Math.max(-1.8, Math.min(1.8, k * P.line)));
  const cur = car.speed > 2 ? Math.atan2(car.vx, car.vz) : car.yaw; let e = Math.atan2(p.x - car.x, p.z - car.z) - cur; e = Math.atan2(Math.sin(e), Math.cos(e));
  const bd = Math.max(-P.max, Math.min(P.max, k * P.ang)); let st = bd / .6 + e * P.e - (car.r - sp * k) * P.r; st = Math.max(-1, Math.min(1, st)); if (o.digital) st = Math.abs(st) < .3 ? 0 : Math.sign(st);
  const gr = car.grip || 1; let v = Math.sqrt(P.g * gr / Math.max(mk, .005));
  for (let m = 60; m < 60 + sp * 3.2; m += 5) v = Math.min(v, Math.sqrt(P.g * gr / Math.max(Math.abs(at(m)), .005) + 2 * 4.6 * gr * (m - 45))); v *= o.pace || 1; // uzaktaki viraja frenle yetişebileceği hız
  const corner = Math.abs(k) > P.kmin, b = car.beta * Math.sign(k); o.t = (o.t || 0) - 1 / 60; o.h = (o.h || 0) - 1 / 60;
  if (corner && b < .16 && sp > 11 && o.t < 0) { o.h = P.hb; o.t = .9; }
  const hand = o.h > 0 && b < .35 ? 1 : 0; return { steer: hand ? Math.sign(k) : st, gas: sp < v ? 1 : corner && b > .15 ? .55 : .2, brake: sp > v * 1.12 ? Math.min(1, (sp / v - 1.05) * 3) : 0, hand, kick: 0, analog: !o.digital };
}
export const BOT = { see: 1.3697, look: .0513, line: 28.433, max: .1296, ang: 71.6573, e: 5.3936, r: .0412, g: 13.0493, kmin: .0036, hb: .1032 }; // jsc aramasıyla ayarlandı
