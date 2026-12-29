// Pistler: her harita kapalı bir yol. Saf matematik, three.js'e bağlı değil.
export let WALL_IN = 6.7;        // sol duvarın yoldan uzaklığı (m); harita değişince yenilenir
export let WALL_OUT = 6.5;       // sağ bariyerin uzaklığı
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

// Yeni haritaların planı: köşeleri yuvarlatılmış çokgen. Kuş bakışı [X sağ, Y yukarı, yarıçap, yükseklik]; s0: başlangıç çizgisi (m).
const PLANS = {
  sonbahar: { w: [6.7, 6.7], s0: 60, wig: 2.2, p: [[-200, -122, 45, -5], [172, -132, 24, 0], [172, -84, 24, 2], [-20, -76, 23.5, 11], [-20, -29, 23.5, 13], [188, -36, 23.5, 22], [188, 11, 23.5, 24], [0, 20, 23.5, 32], [0, 67, 23.5, 34], [150, 60, 38, 38], [178, 168, 55, 34], [20, 214, 60, 24], [-112, 150, 48, 12], [-92, 40, 40, 3], [-205, 8, 45, -5]] },
  kar: { w: [6.8, 6.8], s0: 70, wig: 1.6, p: [[-225, -40, 60, -4], [-150, -172, 52, -8], [40, -152, 60, -4], [112, -66, 38, 3], [212, -92, 40, 6], [252, 122, 60, 18], [56, 132, 25, 24], [56, 82, 25, 25], [152, 72, 32, 20], [132, -2, 30, 17], [0, -18, 45, 12], [-62, 62, 45, 8], [-165, 92, 52, 2]] },
  tokyo: { w: [8.7, 8.7], s0: 40, wig: 0, p: [[-335, -60, 105, 15], [-232, -232, 90, 15], [0, -200, 120, 19], [130, -262, 70, 17], [302, -190, 90, 15], [302, -20, 60, 16], [168, 18, 45, 20], [190, 132, 50, 21], [332, 190, 50, 17], [262, 312, 70, 15], [20, 270, 120, 17], [-62, 150, 55, 20], [-200, 172, 55, 18]] },
  liman: { flat: 1, w: [8.4, 8.4], s0: 90, wig: 0, p: [[-205, -112, 40, 0], [150, -112, 55, 0], [207, 20, 50, 0], [150, 112, 42, 0], [58, 98, 32, 0], [56, 4, 25, 0], [4, 4, 25, 0], [-6, 106, 35, 0], [-108, 112, 34, 0], [-112, -12, 32, 0], [-205, -22, 32, 0]] },
};
function plan({ p, s0, wig }) {
  const n = p.length, pts = [], ys = []; let L = 0; const push = (x, y) => { const q = pts.at(-1); if (q) { const l = Math.hypot(x - q[0], y - q[1]); if (l < .4) return; L += l; } pts.push([x, y]); };
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n]; let ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1]; const ul = Math.hypot(ux, uy), vl = Math.hypot(vx, vy); ux /= ul; uy /= ul; vx /= vl; vy /= vl;
    const th = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy), t = b[2] * Math.tan(Math.abs(th) / 2), sg = Math.sign(th), x0 = b[0] - ux * t, y0 = b[1] - uy * t, cx = x0 - uy * b[2] * sg, cy = y0 + ux * b[2] * sg;
    if (pts.length) { const q = pts.at(-1), l = Math.hypot(x0 - q[0], y0 - q[1]), m = Math.floor(l); for (let k = 1; k < m; k++) push(q[0] + (x0 - q[0]) * k / m, q[1] + (y0 - q[1]) * k / m); }
    const m = Math.ceil(Math.abs(th) * b[2]), a0 = Math.atan2(y0 - cy, x0 - cx), l0 = L; for (let k = 0; k <= m; k++) push(cx + Math.cos(a0 + th * k / m) * b[2], cy + Math.sin(a0 + th * k / m) * b[2]); ys.push([(l0 + L) / 2, b[3]]);
  }
  { const q = pts.at(-1), z = pts[0], l = Math.hypot(z[0] - q[0], z[1] - q[1]), m = Math.floor(l); for (let k = 1; k < m; k++) push(q[0] + (z[0] - q[0]) * k / m, q[1] + (z[1] - q[1]) * k / m); L += l / m; }
  // eşit adım, sonra yumuşatma: virajlar düzlüğe aniden değil, kıvrılarak bağlanır
  const N = pts.length; let X = pts.map(q => q[0]), Y = pts.map(q => q[1]), H = pts.map((_, i) => { const s = i / N * L; let k = ys.findIndex(q => q[0] > s); if (k < 0) k = 0; const b = ys[k], a = ys[(k + n - 1) % n], sa = a[0] > b[0] || (k === 0 && s <= b[0]) ? a[0] - L : a[0], sb = b[0] < s ? b[0] + L : b[0], a0 = sb === b[0] ? sa : a[0], f = (s - a0) / (sb - a0); return a[1] + (b[1] - a[1]) * f; });
  const blur = (A, w) => { const o = new Array(N); let s = 0; for (let k = -w; k <= w; k++) s += A[(k + N) % N]; for (let i = 0; i < N; i++) { o[i] = s / (2 * w + 1); s += A[(i + w + 1) % N] - A[(i - w + N) % N]; } return o; };
  for (let q = 0; q < 2; q++) { X = blur(X, 5); Y = blur(Y, 5); } for (let q = 0; q < 3; q++) H = blur(H, 24);
  const out = []; for (let i = 0; i < N; i++) { const j = (i + s0) % N, a = (j + N - 2) % N, b = (j + 2) % N, dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.hypot(dx, dy) || 1, u = j / N * TAU, w = wig * (Math.sin(u * 17 + 1) + .7 * Math.sin(u * 27 + 2.2)); out.push([-(X[j] - dy / l * w), H[j], Y[j] + dx / l * w]); }
  return out;
}

export function buildTrack(id = 'kiraz') {
  const PL = PLANS[id]; [WALL_IN, WALL_OUT] = PL ? PL.w : [6.7, 6.5]; let raw = []; let N = 6000;
  if (PL) { raw = plan(PL); N = raw.length; } else for (let i = 0; i < N; i++) { const a = -i / N * TAU, r = radius(a); raw.push([r * Math.cos(a), height(a), r * Math.sin(a)]); }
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
  for (let i = 0; i < n; i++) { let c = 0; for (let k = -7; k <= 7; k++) c += curv[(i + k + n) % n]; bank[i] = PL?.flat ? 0 : Math.max(-0.06, Math.min(0.06, c / 15 * 2.2)); }
  // istinat duvarının yüksekliği yol boyunca değişir; bazı yerlerde yalnız alçak bordür kalır
  const wallH = new Float64Array(n);
  for (let i = 0; i < n; i++) { const u = i / n * TAU; const k = 0.5 + 0.5 * Math.sin(4 * u + 1.1) + 0.22 * Math.sin(11 * u); wallH[i] = 0.75 + 2.7 * smooth(0.28, 0.62, k); }

  const T = { id, bw: Math.max(7, WALL_IN + .3), n, ds, length: L, px, py, pz, tx, tz, slope, curv, bank, wallH };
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
    out.bank = bank[a] + (bank[b] - bank[a]) * f; out.y = py[a] + (py[b] - py[a]) * f - out.bank * Math.max(-T.bw, Math.min(T.bw, d));
    return out;
  };
  return T;
}
