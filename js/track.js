// Pist: dağın çevresini dolanan kapalı bir geçit yolu. Saf matematik, three.js'e bağlı değil.
export const ROAD_HALF = 5.4;      // asfaltın yarı genişliği (m)
export const WALL_IN = 6.7;        // sol taraf: dağ, istinat duvarı
export const WALL_OUT = 6.5;       // sağ taraf: uçurum, bariyer
const TAU = Math.PI * 2;

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Virajlar: yavaş büyük dalga + sırt/vadi girintileri. Hız kesmeden drift bağlamaya uygun yarıçaplar.
function radius(t) {
  return 310
    + 62 * Math.sin(2 * t + 0.6)
    + 50 * Math.sin(5 * t + 1.2)
    + 14 * Math.sin(9 * t + 2.4) * (0.6 + 0.4 * Math.sin(2 * t - 0.4))
    + 5 * Math.sin(14 * t + 0.5) * smooth(-0.2, 0.8, Math.sin(t + 2.2));
}
function height(t) {
  return 22 * Math.sin(t - 0.9) + 7 * Math.sin(2 * t + 0.4) + 2.4 * Math.sin(5 * t + 2.0);
}

export function buildTrack() {
  const raw = [], N = 6000;
  for (let i = 0; i < N; i++) { const a = -i / N * TAU, r = radius(a); raw.push([r * Math.cos(a), height(a), r * Math.sin(a)]); }
  // eşit aralıklı örnekle
  let L = 0; const cum = [0];
  for (let i = 0; i < N; i++) { const p = raw[i], q = raw[(i + 1) % N]; L += Math.hypot(q[0] - p[0], q[2] - p[2]); cum.push(L); }
  const n = Math.round(L / 2), ds = L / n;
  const px = new Float64Array(n), py = new Float64Array(n), pz = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = i * ds; while (cum[j + 1] < s) j++;
    const f = (s - cum[j]) / (cum[j + 1] - cum[j]), p = raw[j % N], q = raw[(j + 1) % N];
    px[i] = p[0] + (q[0] - p[0]) * f; py[i] = p[1] + (q[1] - p[1]) * f; pz[i] = p[2] + (q[2] - p[2]) * f;
  }
  const tx = new Float64Array(n), tz = new Float64Array(n), slope = new Float64Array(n), curv = new Float64Array(n), bank = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n; let x = px[b] - px[a], z = pz[b] - pz[a]; const l = Math.hypot(x, z);
    tx[i] = x / l; tz[i] = z / l; slope[i] = (py[b] - py[a]) / l;
  }
  for (let i = 0; i < n; i++) {
    const a = (i + n - 2) % n, b = (i + 2) % n;
    curv[i] = Math.asin(Math.max(-1, Math.min(1, tz[a] * tx[b] - tx[a] * tz[b]))) / (4 * ds); // + : sola (dağa) dönüş
  }
  for (let i = 0; i < n; i++) { let c = 0; for (let k = -7; k <= 7; k++) c += curv[(i + k + n) % n]; bank[i] = Math.max(-0.06, Math.min(0.06, c / 15 * 2.2)); }
  // istinat duvarının yüksekliği yol boyunca değişir; bazı yerlerde yalnız alçak bordür kalır
  const wallH = new Float64Array(n);
  for (let i = 0; i < n; i++) { const u = i / n * TAU; const k = 0.5 + 0.5 * Math.sin(4 * u + 1.1) + 0.22 * Math.sin(11 * u); wallH[i] = 0.75 + 2.7 * smooth(0.28, 0.62, k); }

  const T = { n, ds, length: L, px, py, pz, tx, tz, slope, curv, bank, wallH };
  // hızlı en yakın nokta: önce verilen ipucunun çevresine, yoksa tümüne bak
  T.nearest = (x, z, hint = -1) => {
    let best = 1e18, bi = 0;
    if (hint >= 0) { for (let k = -14; k <= 14; k++) { const i = (hint + k + n) % n, d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < best) { best = d; bi = i; } } }
    else for (let i = 0; i < n; i += 4) { const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
    if (hint < 0) { const c = bi; for (let k = -4; k <= 4; k++) { const i = (c + k + n) % n, d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < best) { best = d; bi = i; } } }
    return bi;
  };
  // (x,z) -> yol koordinatı. out: i, s, d (+ sol/dağ), y, teğet, eğim
  T.locate = (x, z, hint, out) => {
    const i = T.nearest(x, z, hint); let dx = x - px[i], dz = z - pz[i];
    let al = dx * tx[i] + dz * tz[i]; const a = al >= 0 ? i : (i + n - 1) % n, b = (a + 1) % n;
    const ex = px[b] - px[a], ez = pz[b] - pz[a], el = ex * ex + ez * ez;
    const f = Math.max(0, Math.min(1, ((x - px[a]) * ex + (z - pz[a]) * ez) / el));
    let ttx = tx[a] + (tx[b] - tx[a]) * f, ttz = tz[a] + (tz[b] - tz[a]) * f; const tl = Math.hypot(ttx, ttz); ttx /= tl; ttz /= tl;
    const cx = px[a] + ex * f, cz = pz[a] + ez * f;
    out.i = i; out.s = (a + f) * ds; out.tx = ttx; out.tz = ttz;
    out.d = (x - cx) * ttz - (z - cz) * ttx;
    out.slope = slope[a] + (slope[b] - slope[a]) * f; out.curv = curv[a] + (curv[b] - curv[a]) * f; out.bank = bank[a] + (bank[b] - bank[a]) * f;
    out.y = py[a] + (py[b] - py[a]) * f - out.bank * out.d;
    return out;
  };
  // yol boyunca nokta: s metre, d yanal
  T.at = (s, d, out = {}) => {
    let f = ((s / ds) % n + n) % n; const a = Math.floor(f) % n, b = (a + 1) % n; f -= Math.floor(f);
    let ttx = tx[a] + (tx[b] - tx[a]) * f, ttz = tz[a] + (tz[b] - tz[a]) * f; const l = Math.hypot(ttx, ttz); ttx /= l; ttz /= l;
    out.tx = ttx; out.tz = ttz; out.yaw = Math.atan2(ttx, ttz); out.i = a;
    out.x = px[a] + (px[b] - px[a]) * f + ttz * d; out.z = pz[a] + (pz[b] - pz[a]) * f - ttx * d;
    out.bank = bank[a] + (bank[b] - bank[a]) * f; out.y = py[a] + (py[b] - py[a]) * f - out.bank * Math.max(-7, Math.min(7, d));
    return out;
  };
  return T;
}
