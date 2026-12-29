// Dağ haritaları: Akçaağaç Virajları (sonbahar) ve Kar Geçidi. Arazi, üst üste binen virajların hepsine birden oturur.
import * as THREE from 'three';
import { LITE } from './device.js';
import { std, merge, paint, box, cyl } from './shared.js';
import { World, vc, sstep } from './world.js';
import { makeFoliage, Forest } from './foliage.js';
import { A } from './assets.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const blur = (a, w) => { const n = a.length, o = new Float64Array(n); let s = 0; for (let k = -w; k <= w; k++) s += a[(k + n) % n]; for (let i = 0; i < n; i++) { o[i] = s / (2 * w + 1); s += a[(i + w + 1) % n] - a[(i - w + n) % n]; } return o; };
// ön ve arkası üçgen, çift eğimli çatı
export function gable(w, h, d, y = 0) { const a = w / 2, b = d / 2, V = [[-a, 0, b], [a, 0, b], [0, h, b], [-a, 0, -b], [a, 0, -b], [0, h, -b]], F = [0, 1, 2, 4, 3, 5, 1, 4, 5, 1, 5, 2, 3, 0, 2, 3, 2, 5, 0, 3, 4, 0, 4, 1], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap(i => [V[i][0], V[i][1] + y, V[i][2]]), 3)); g.computeVertexNormals(); return g; }
const hip = (w, h, d, y, top = .12) => { const g = cyl(Math.SQRT1_2, Math.SQRT1_2 * top, 1, 0, .5, 0, 4); g.rotateY(Math.PI / 4); const f = g.toNonIndexed(); f.scale(w, h, d); f.translate(0, y, 0); f.computeVertexNormals(); return f; };
const WARM = [1.7, 1.02, .42];

class Hills extends World {
  constructor(...a) { super(...a); this.sides(); }
  hill() { return 0; } carve(h) { return h; } open() { return false; }
  // hangi yanda yamaç, hangi yanda boşluk var: yamaca duvar, boşluğa bariyer
  sides() {
    const T = this.T, w = q => { const d = blur(Array.from(T.px, (_, i) => { const x = T.px[i] + T.tz[i] * 15 * q, z = T.pz[i] - T.tx[i] * 15 * q; return this.ground(x, z, i) - T.py[i]; }), 8); return blur(Array.from(d, v => v > .8 ? clamp(.55 + v * .42, .8, 3.4) : 0), 3); };
    const L = w(1), R = w(-1); this.WL = L; this.WR = R;
  }
  ground(x, z, hint = -1) {
    const T = this.T, o = this._o || (this._o = {}); T.locate(x, z, hint, o); const { d, i } = o, py = T.py[i], e = Math.max(0, Math.abs(d) - 7.4); let H = py;
    if (e > 0) { let sw = 0, sh = 0; for (let k = 0; k < T.n; k += 5) { const q = (T.px[k] - x) ** 2 + (T.pz[k] - z) ** 2 + 40, w = 1 / (q * q); sw += w; sh += w * T.py[k]; } H = py + (sh / sw - py) * sstep(0, 13, e); }
    const no = this.n2(x, z, .62) - .5, nb = this.n2(x + 70, z - 30, .16) - .5; H += no * 4.6 * (1 - Math.exp(-e / 7)) - .16 * sstep(0, 1, e) + nb * 30 * sstep(14, 90, e) + this.hill(x, z, e);
    const W = d > 0 ? this.WL : this.WR; if (W && e > 0) H += W[i] * (1 - sstep(3, 22, e)); return Math.max(this.carve(H, o, e), this.lake - 9 + no * 6);
  }
  under(d, i) { const W = d > 0 ? this.WL : this.WR; return Math.abs(d) < 11 ? W[i] * .9 : 0; }
  runs(f, cb) { const n = this.T.n; for (let i = 0; i < n;) { const k = f(i); let j = i + 1; while (j < n && f(j) === k) j++; if (k) cb(i, Math.min(n, j)); i = j; } }
  strips() {
    const T = this.T, gm = this.groundMat, gy = (i, d) => this.ground(T.px[i] + T.tz[i] * d, T.pz[i] - T.tx[i] * d, i);
    this.runs(i => !this.open(i), (from, to) => {
      this.sweep(i => { const h = this.WL[i]; return [[7.3, T.py[i] - T.bank[i] * 7 + (h > .05 ? h - .02 : -.12)], ...[8.2, 9.4, 11].map(d => [d, gy(i, d)]), [13, gy(i, 13) - .1], [14.6, gy(i, 14.6) - .9]]; }, gm, { abs: true, from, to });
      this.sweep(i => { const h = this.WR[i]; return [[-14.6, gy(i, -14.6) - .9], [-13, gy(i, -13) - .1], ...[-11, -9.4, -8.2].map(d => [d, gy(i, d)]), [-7.3, T.py[i] + T.bank[i] * 7 + (h > .05 ? h - .02 : -.12)]]; }, gm, { abs: true, from, to });
    });
  }
  walls() {
    const wm = this.mkWall(), rm = this.mkRail(), rp = [[0, .44], [.05, .47], [.07, .53], [.015, .58], [.015, .62], [.07, .67], [.05, .73], [0, .76]]; this.rail = [];
    for (const [W, q] of [[this.WL, 1], [this.WR, -1]]) {
      this.runs(i => W[i] > .05, (from, to) => this.sweep(i => { const h = W[i]; return [[6.86 * q, -.2, -.2], [6.92 * q, h * .5, h * .5], [7 * q, h, h], [7 * q, h, 4.02], [7.42 * q, h + .01, 4.4]]; }, wm, { flip: q < 0, from, to }));
      this.runs(i => W[i] <= .05, (from, to) => { this.sweep(() => rp.map(([o, y]) => [(6.8 - o) * q, y, y]), rm, { from, to }); for (let i = from; i < to; i += 2) this.rail.push([i * this.T.ds, q]); });
    } this.strips();
  }
  posts() { this.inst('post', merge([paint(cyl(.055, .055, 1.0, 0, .3, 0, 8), .55, .56, .58), paint(box(.09, .09, .06, 0, .84, 0), 1.6, .75, .2)]), this.glowMat, this.rail.map(([s, q]) => this.at(s, 6.88 * q)), { far: 200 }); }
  // c: {road, forest, low: yer örtüsü yoğunluğu, grass, fern, rock, tint}
  plants() {
    const c = LITE ? { ...this.C, forest: this.C.forest * .58, low: this.C.low * .6, grass: Math.min(1, this.C.grass), fern: this.C.fern * .5, rock: this.C.rock * .6 } : this.C, F = this.F = makeFoliage(this.M.id), T = this.T, r = this.r, L = {}, trees = {}, o = {}, LN = T.length; const m4 = (x, y, z, s, sy, t) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .5) * t, r() * 6.28, (r() - .5) * t)), new THREE.Vector3(s, sy, s));
    // yoldan en az min uzakta bir nokta; üst üste binen virajlarda komşu yola taşanları eler
    const pt = (s, d, min) => { const p = T.at(s, d); if (Math.abs(d) > 9.5) { T.locate(p.x, p.z, -1, o); if (Math.abs(o.d) < min || c.near && min > 9 && (o.d > 0 ? this.WL : this.WR)[o.i] > 2.2 && Math.abs(o.d) < 18.5) return null; } if (this.open(p.i) && Math.abs(d) < 40) return null; const y = Math.abs(d) < 13 ? this.ground(p.x, p.z, p.i) : this.gridY(p.x, p.z); return y < this.lake + 1 ? null : [p.x, y, p.z]; };
    const tree = (q, s, t) => { if (!q) return; const [k, col] = c.pick(this.n2(q[0], q[2], .22), r); if (!k) return; const m = m4(q[0], q[1] - .25, q[2], s, s * (.94 + r() * .14), t); (trees[k] ||= []).push({ m, s, c: col }); }, add = (k, q, s, sy, t) => { if (q) (L[k] ||= []).push(m4(q[0], q[1] - .06, q[2], s, sy, t)); };
    for (let s = 4; s < LN; s += 5.2) for (const q of [1, -1]) if (r() < c.road) tree(pt(s + r() * 3, q * (10.2 + (c.near || 0) + r() * 5), 9.6), .78 + r() * .42, .12);
    for (let i = 0; i < c.forest; i++) { const d = 14 + (c.near || 0) + Math.pow(r(), 1.35) * (c.reach || 115); tree(pt(r() * LN, r() < .5 ? d : -d, 10.4), .75 + r() * .6, .06); }
    for (let s = 0; s < LN; s += 1.05) for (const q of [1, -1]) {
      if (r() < c.low) { const z = .55 + r() * .9; add((r() < c.dry ? 'dry' : 'bush') + (r() * 3 | 0), pt(s + r(), q * (7.9 + Math.pow(r(), 1.6) * 9), 7.6), z, z * (.7 + r() * .5), .2); }
      for (let k = 0; k < c.grass; k++) add('grass' + (r() * 2 | 0), pt(s + r(), q * (7.6 + Math.pow(r(), 1.4) * 8), 7.4), .8 + r() * .7, .7 + r() * .9, .12); if (r() < c.fern) { const z = .9 + r() * .9; add('fern' + (r() * 4 | 0), pt(s + r(), q * (7.9 + r() * 7), 7.6), z, z, .3); }
    }
    for (const k in L) { const t = k.slice(0, -1), v = +k.slice(-1); if (t === 'bush' || t === 'dry') this.inst(k, F[t][v], F.M.plant, L[k], { far: 170, cell: 90 }); else if (t === 'grass') this.inst(k, F.grass[v], F.M.grass, L[k], { shadow: false, far: 85, cell: 60 }); else this.inst(k, F.ferns[v], F.M.fern, L[k], { shadow: false, far: 70, cell: 60 }); }
    this.forest = new Forest(this.scene, F.species, trees);
    const rm = std({ map: A.t.rock, normalMap: A.t.rockN, normalScale: new THREE.Vector2(1.2, 1.2), vertexColors: true, roughness: .92 }, { frag: `diffuseColor.rgb *= vec3(.92, .95, 1.) * (1. - .35 * uWet); ${c.snow ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .85, .95), smoothstep(.15, .55, vONor.y));' : ''}`, rough: `roughnessFactor = mix(.92, .45, uWet);` }), rl = [[], [], [], [], [], []];
    for (let i = 0; i < c.rock; i++) { const s = .3 + Math.pow(r(), 3) * 1.9, q = pt(r() * LN, (r() < .5 ? 1 : -1) * (9 + r() * 14), 8.6); if (q) rl[i % 6].push(m4(q[0], q[1] + s * .12, q[2], s, s, .7)); } rl.forEach((l, i) => l.length && this.inst('rock' + i, F.rocks[i], rm, l, { far: 260, cell: 200 }));
  }
  // ahşap direkli köy lambaları
  lampsAt(list, h = 3.6) { const l = []; for (const [s, q] of list) { l.push(this.at(s, q * 7.9, 0, q > 0 ? 0 : Math.PI)); const p = this.T.at(s, q * 6); this.lamps.push(new THREE.Vector3(p.x, p.y + h + .3, p.z)); } const w = [.16, .11, .08]; this.inst('lamp', merge([paint(box(.16, h + 1, .16, 0, h / 2 - .5, 0), ...w), paint(box(1.3, .1, .1, -.5, h, 0), ...w), paint(box(.34, .46, .34, -.95, h - .34, 0), ...WARM), paint(hip(.56, .22, .56, h - .1), ...w).translate(-.95, 0, 0)]), this.glowMat, l, { far: 360 }); }
  houses(list, geo) { const m = list.map(([s, d, ry = 0]) => { const p = this.T.at(s, d); const y = this.ground(p.x, p.z, p.i); return new THREE.Matrix4().compose(new THREE.Vector3(p.x, y + .5, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw + ry), new THREE.Vector3(1, 1, 1)); }); this.inst('ev', geo, this.glowMat, m, { cell: 500 }); }
}

// ---------- Akçaağaç Virajları
export class Autumn extends Hills {
  constructor(...a) { super(...a); this.C = { reach: 215, road: .78, forest: 3300, low: .55, dry: .55, grass: 3, fern: .4, rock: 380, pick: (k, r) => {
    const v = .8 + r() * .3; if (k > .60) return ['ce0', new THREE.Color(v * .85, v * .9, v * .75)]; if (k > .545 && r() < .6) return ['ma0', new THREE.Color(v * 2.1, v * 1.15, v * .25)];
    const q = this.n2(k * 900, r() * 60, .9) * .6 + r() * .4, C = q < .42 ? [.86, .10, .035] : q < .56 ? [.98, .25, .03] : q < .74 ? [1.05, .46, .045] : [1.02, .72, .09]; return ['ch' + [0, 1, 2, 3, 3][r() * 5 | 0], new THREE.Color(C[0] * v, C[1] * v, C[2] * v)]; } }; }
  gorge(s) { const [a, b] = this.M.bridge; return sstep(a - 14, a, s) * (1 - sstep(b, b + 14, s)); }
  open(i) { return this.gorge(i * this.T.ds) > .02; }
  hill(x, z, e) { const up = clamp((z + 140) / 180, -1, 1); return sstep(16, 62, e) * (up > 0 ? up * Math.min(e, 190) * .52 : up * Math.min(e, 110) * .5); }
  carve(h, o) { const g = this.gorge(o.s) * (o.d > 0 ? 1 - sstep(24, 45, o.d) : 1); return h - g * (h - this.lake + 5) * .98; }
  props() {
    this.mats0(); this.posts(); this.chevrons(); this.mirrors(); this.bridge();
    const T = this.T, w = [.13, .085, .06], pl = [.62, .57, .47], tile = [.055, .065, .075];
    // ryokan: iki katlı, kiremit çatılı
    const win = (y, z, n, W, d) => { const o = []; for (let i = 0; i < n; i++) for (const q of [1, -1]) { const x = (i - (n - 1) / 2) * W / n; o.push(paint(box(W / n * .72, 1.35, .08, x, y, q * z), ...WARM), paint(box(.06, 1.35, .12, x, y, q * z), ...w), paint(box(W / n * .72, .05, .12, x, y + .2, q * z), ...w)); } return o; };
    const g = merge([paint(box(12.6, 5, 9, 0, -2.4, 0), .22, .21, .2), paint(box(12, 3, 8, 0, 1.6, 0), ...pl), ...win(1.55, 4.02, 5, 11), paint(hip(14.6, 1.7, 10.8, 3.05, .62), ...tile), paint(box(8.4, 2.7, 6, 0, 5.4, 0), ...pl), ...win(5.4, 3.02, 4, 7.6), paint(hip(11, 2.6, 8.4, 6.7, .3), ...tile), paint(box(3.8, .35, .5, 0, 9.3, 0), ...tile), ...[-6, -3, 0, 3, 6].map(x => paint(box(.22, 3, .22, x, 1.6, 4.9), ...w)), paint(box(12.6, .2, 1.2, 0, .2, 4.6), ...w)]);
    this.houses([[1392, -19, Math.PI / 2], [1424, -21, Math.PI / 2 + .2], [1462, -20, Math.PI / 2 - .1], [1500, -22, Math.PI / 2], [1846, 20, -Math.PI / 2]], g);
    const l = []; for (let s = 1372; s < 1530; s += 22) l.push([s, -1]); for (const s of [40, 52, 168, 180, 300, 340, 560, 610, 760, 810, 960, 1010, 1230, 1300, 1620, 1740, 1840]) l.push([s, s % 4 ? 1 : -1]); this.lampsAt(l.filter(([s]) => !this.open(Math.round(s / T.ds) % T.n)));
  }
  bridge() {
    const T = this.T, [a, b] = this.M.bridge, R = [.62, .055, .03], G = [], up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Q = new THREE.Vector3(), M = new THREE.Matrix4(); const cc = vc({ color: 0x8d8a86, vertexColors: false, map: A.t.conc, roughness: .9 });
    const beam = (p, q, w, h) => { const l = p.distanceTo(q), g = paint(box(w, h, l), ...R); M.lookAt(q, p, Math.abs(q.y - p.y) > l * .95 ? new THREE.Vector3(1, 0, 0) : up); g.applyMatrix4(M); g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); G.push(g); };
    const N = 22, s0 = a - 8, s1 = b + 8, pos = (i, q) => { const t = i / N, p = T.at(s0 + (s1 - s0) * t, q * 7.9); return new THREE.Vector3(p.x, p.y - 5 + 21 * 4 * t * (1 - t), p.z); }, dk = (i, q) => { const p = T.at(s0 + (s1 - s0) * i / N, q * 7.9); return new THREE.Vector3(p.x, p.y - .5, p.z); };
    for (const q of [1, -1]) for (let i = 0; i < N; i++) { const p = pos(i, q), n = pos(i + 1, q); beam(p, n, .75, 1.15); beam(dk(i, q), dk(i + 1, q), .5, 1.1); if (i) { const e = dk(i, q); if (p.y > e.y + 1) beam(e, p, .16, .16); } }
    for (let i = 5; i <= N - 5; i++) { const p = pos(i, 1), q = pos(i, -1); beam(p, q, .4, .5); if (i < N - 5) beam(p, pos(i + 1, -1), .2, .2); } for (let i = 1; i < N; i++) beam(dk(i, 1), dk(i, -1), .45, .9);
    this.put(merge(G), new THREE.Matrix4(), this.red); const n = i => Math.round(i / T.ds);
    this.sweep(() => [[7.35, -.12], [7.35, -1.3], [-7.35, -1.3], [-7.35, -.12]], cc, { from: n(a - 18), to: n(b + 18), flip: true }); for (const [s, d] of [[a - 10, 0], [b + 10, 0]]) { const p = T.at(s, d); this.put(box(17.5, 34, 7, 0, -18, 0), M.makeRotationY(p.yaw).setPosition(p.x, p.y, p.z).clone(), cc); }
    // vadinin başındaki şelale
    const W = [], U = [], I = [], c = (a + b) / 2, rows = 14; for (let i = 0; i <= rows; i++) { const t = i / rows, d = 47 - 21 * t; for (let k = 0; k <= 4; k++) { const p = T.at(c + (k - 2) * (1.9 + t * .9), d), y = this.ground(p.x, p.z, p.i); W.push(p.x, Math.max(y, this.lake) + .7 + .5 * Math.sin(k * 2.1), p.z); U.push(k / 4, t); } if (i) for (let k = 0; k < 4; k++) { const A = (i - 1) * 5 + k, B = A + 5; I.push(A, B, A + 1, A + 1, B, B + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    this.scene.add(new THREE.Mesh(g, std({ color: 0xffffff, transparent: true, roughness: .4, side: THREE.DoubleSide, depthWrite: false }, { uniforms: { nT: { value: this.noiseT } }, pars: 'uniform sampler2D nT; varying vec2 vRd;', vpars: 'varying vec2 vRd;', vert: 'vRd = uv;', frag: `float w1 = texture2D(nT, vec2(vRd.x * .55, vRd.y * .5 - uTime * .32)).r, w2 = texture2D(nT, vec2(vRd.x * 1.7 + .3, vRd.y * .9 - uTime * .55)).g; float fo = smoothstep(.30, .62, w1 * .6 + w2 * .5); diffuseColor = vec4(mix(vec3(.42, .55, .60), vec3(.95), fo), smoothstep(0., .16, vRd.x) * smoothstep(1., .84, vRd.x) * (.45 + .55 * fo));` })));
  }
  far() { this.water(); this.ring(1050, 170, 1, [.15, .062, .022]); this.ring(1500, 300, 2, [.10, .06, .035]); this.ring(2050, 430, 3, [.07, .066, .062]); this.fuji([-700, 230, -3100]); }
}

// ---------- Kar Geçidi
export class Snow extends Hills {
  constructor(...a) { super(...a); this.C = { near: 5, reach: 235, road: .34, forest: 2900, low: .16, dry: .7, grass: 0, fern: 0, rock: 260, snow: 1, pick: (k, r) => { const v = .85 + r() * .25; if (k > .49) return ['ce0', new THREE.Color(v * .75, v * .92, v * .95)]; if (r() < .35) return [null]; return ['ch' + [0, 1, 2, 3, 3][r() * 5 | 0], new THREE.Color(v, v * 1.35, v * 1.22)]; } }; }
  // küreyicinin açtığı koridor: yer yer sekiz metreyi bulan kar duvarları
  sides() { const n = this.T.n, f = k => blur(Array.from(this.T.px, (_, i) => { const u = i / n * 256; return 1.15 + 6.6 * sstep(.44, .68, this.n2(u * 4, k, 1) * .5 + this.n2(u * 9, k + 40, 1) * .5) + .5 * this.n2(u * 40, k, 1); }), 5); this.WL = f(20); this.WR = f(120); }
  hill(x, z, e) { const up = clamp((z + 60) / 160, -1, 1); return sstep(18, 70, e) * (up > 0 ? up * Math.min(e, 200) * .5 : up * Math.min(e, 60) * .30); }
  soil() {
    const T_ = A.t; return std({ roughness: .8, color: 0xffffff }, { uniforms: { nT: { value: this.noiseT }, tC: { value: T_.cliff }, nC: { value: T_.cliffN }, nL: { value: T_.leavesN } }, pars: `uniform sampler2D nT, tC, nC, nL; vec2 gN; float gR;`, frag: `
      vec2 g = vWPos.xz; vec3 q1 = texture2D(nT, g * .013).rgb, q2 = texture2D(nT, g.yx * .11).rgb, q3 = texture2D(nT, g * .41).rgb; vec3 wn = normalize(vONor); float sl = 1. - wn.y; vec2 cu = abs(wn.x) > abs(wn.z) ? vWPos.zy : vWPos.xy; vec3 c = texture2D(tC, cu * .16).rgb * vec3(.62, .66, .74);
      gR = smoothstep(.46, .60, sl + q2.r * .20 + (q3.g - .5) * .16 - .06); vec3 sn = vec3(.80, .86, .95) * (.86 + .22 * q1.r); { float fa = smoothstep(16., 90., length(vFogRay)); vec2 r2 = mat2(.8, .6, -.6, .8) * g; gN = (texture2D(nC, r2 * .043).xy - .5) * 1.3 + (texture2D(nL, g * .31).xy - .5) * .8 * (1. - fa); } diffuseColor.rgb = mix(sn, c, gR);`, rough: `roughnessFactor = mix(.72, .95, gR);`, norm: `{ vec3 nw = normalize(normalize(vONor) + vec3(gN.x, 0., -gN.y) * .5 * (1. - gR)); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); }`,
      end: `{ vec3 gl = floor(vWPos * 16.); float sp = fract(sin(dot(gl, vec3(12.98, 78.23, 37.7))) * 43758.5); float tw = fract(sp * 91.7 + dot(normalize(vFogRay), vec3(9., 7., 11.)) * 2.); gl_FragColor.rgb += uSunCol * step(.994, sp) * smoothstep(.75, 1., tw) * (1. - gR) * smoothstep(34., 6., length(vFogRay)) * 1.6; }` });
  }
  road() {
    this.roadMat = this.asphalt({ frag: `float tr = exp(-pow((abs(abs(d) - 2.7) - .85) * 1.35, 2.)); float sn = smoothstep(.40, .74, a1.r * .42 + a3.g * .26 + a2.b * .30 + .20 - tr * .34 + smoothstep(3.4, 5.4, abs(d) + a4.g * .8) * .6); gX = sn; diffuseColor.rgb = mix(diffuseColor.rgb * .9, vec3(.70, .77, .88) * (.84 + .26 * a4.r), sn);`, rough: `roughnessFactor = mix(.34 + .3 * a2.g, .82, gX);`, lines: [['0.', '.075', '.80, .36, .045']], norm: 'normal = normalize(mix(normal, normalize(vNormal), gX * .86));' });
    const D = [-7.2, -6.2, -5, -3.4, -1.7, 0, 1.7, 3.4, 5, 6.2, 7.2]; this.sweep(() => D.map(d => [d, Math.max(0, Math.abs(d) - 5.4) * .12]), this.roadMat, { shadow: 0 });
  }
  walls() {
    this.mkRail(); const nT = { value: this.noiseT }, sm = std({ color: 0xffffff, roughness: .85 }, { uniforms: { nT }, pars: 'uniform sampler2D nT; varying vec2 vRd;', vpars: 'varying vec2 vRd;', vert: 'vRd = uv;', frag: `
      vec3 b1 = texture2D(nT, vec2(vRd.x * .006, vRd.y * .21)).rgb, b2 = texture2D(nT, vec2(vRd.x * .19, vRd.y * .03)).rgb, b3 = texture2D(nT, vRd * .47).rgb; float ly = smoothstep(.38, .62, b1.r * .8 + b3.g * .2), cu = smoothstep(.44, .60, b2.g * .7 + b3.r * .3), l2 = smoothstep(.035, .0, abs(texture2D(nT, vec2(vRd.x * .004 + .3, vRd.y * .36)).g - .5)); vec3 c = mix(vec3(.60, .72, .88), vec3(.84, .89, .96), ly) * (.90 + .12 * b3.r) * (1. - .08 * cu) * (1. - .14 * l2); c = mix(c, vec3(.50, .47, .45), .32 * smoothstep(.62, .74, b1.g) * smoothstep(3., .4, vRd.y)); diffuseColor.rgb = c;`, norm: `{ float x0 = texture2D(nT, vec2(vRd.x * .19, vRd.y * .03)).g, x1 = texture2D(nT, vec2(vRd.x * .19 + .012, vRd.y * .03)).g; normal = normalize(normal + (viewMatrix * vec4(normalize(cross(vONor, vec3(0., 1., 0.))), 0.)).xyz * (x1 - x0) * 1.7 * smoothstep(70., 12., length(vFogRay))); }` });
    const T = this.T, W = q => q > 0 ? this.WL : this.WR, J = (i, k) => (this.n2(i * 1.9, k * 50, 1) - .5) * 2.2; for (const q of [1, -1]) this.sweep(i => { const h = W(q)[i]; return [[(6.85 + J(i, 1) * .2) * q, -.1, 0], [(7.0 + J(i, 2) * .45) * q, h * .35, h * .35], [(7.12 + J(i, 3) * .5) * q, h * .7, h * .7], [(7.2 + J(i, 4) * .4) * q, h - .22, h - .2], [(7.5 + J(i, 5) * .4) * q, h + .05, h + .1], [8.35 * q, h + .16, h + 1]]; }, sm, { flip: q < 0 });
    const gm = this.groundMat, gy = (i, d) => this.ground(T.px[i] + T.tz[i] * d, T.pz[i] - T.tx[i] * d, i);
    this.sweep(i => [[8.2, T.py[i] - T.bank[i] * 7 + this.WL[i] + .1], ...[9.4, 11].map(d => [d, gy(i, d)]), [13, gy(i, 13) - .1], [14.6, gy(i, 14.6) - .9]], gm, { abs: true }); this.sweep(i => [[-14.6, gy(i, -14.6) - .9], [-13, gy(i, -13) - .1], ...[-11, -9.4].map(d => [d, gy(i, d)]), [-8.2, T.py[i] + T.bank[i] * 7 + this.WR[i] + .1]], gm, { abs: true });
  }
  props() {
    this.mats0(); const T = this.T, LN = T.length, w = [.12, .08, .055], sn = [.80, .87, .97];
    // Hokkaido'nun ok direkleri: yol kenarını tipide yukarıdan gösterir
    { const l = []; for (let s = 6; s < LN; s += 38) for (const q of [1, -1]) l.push(this.at2(s, q * 7.35, 0, q > 0 ? 0 : Math.PI)); const g = [paint(cyl(.06, .06, 10.2, 0, 5.1, 0, 8), .62, .64, .66), paint(box(1.7, .07, .07, -.8, 10.1, 0), .62, .64, .66)]; for (let k = 0; k < 4; k++) g.push(paint(box(.34, .3, .04, -1.45, 9.7 - k * .3, 0), ...(k % 2 ? [.9, .9, .9] : [1.35, .10, .05]))); const tip = new THREE.CylinderGeometry(.24, 0, .3, 3); tip.scale(1, 1, .12); tip.translate(-1.45, 8.4, 0); g.push(paint(tip, 1.35, .10, .05)); this.inst('ok', merge(g), this.glowMat, l, { far: 330 }); }
    { const l = []; for (let s = 0; s < LN; s += 12) for (const q of [1, -1]) l.push(this.at2(s, q * 7.6, (q > 0 ? this.WL : this.WR)[Math.round(s / T.ds) % T.n] - .3)); this.inst('kazik', merge([0, 1, 2, 3, 4].map(k => paint(cyl(.035, .035, .4, 0, .2 + k * .4, 0, 6), ...(k % 2 ? [.92, .92, .92] : [1.3, .12, .06])))), this.glowMat, l, { far: 190 }); }
    // gassho köyü: dik saz çatılar, üstünde kalın kar
    const win = [], roof = gable(10.4, 9.4, 13.6, 2.7), snow = gable(10.9, 9.9, 13.2, 2.95); for (const q of [1, -1]) { for (const x of [-2.6, 0, 2.6]) win.push(paint(box(1.7, 1.4, .08, x, 1.5, q * 6.03), ...WARM), paint(box(.07, 1.4, .12, x, 1.5, q * 6.03), ...w)); win.push(paint(box(1.9, 1.3, .08, 0, 4.4, q * 6.83), ...WARM), paint(box(1.1, 1, .08, 0, 7.2, q * 6.83), ...WARM)); for (const z of [-3.6, 0, 3.6]) win.push(paint(box(.08, 1.3, 2, q * 4.03, 1.5, z), ...WARM)); }
    const g = merge([paint(box(8.6, 6, 12.6, 0, -2.6, 0), .2, .2, .2), paint(box(8, 3, 12, 0, 1.3, 0), .20, .13, .085), ...win, paint(roof, .17, .125, .085), paint(snow, ...sn)]);
    this.houses([[1010, -26, .3], [1034, -44, .1], [1056, -25, -.2], [1082, -42, .2], [1108, -26, .4], [1392, 27, 1.2], [1418, 30, 1.5], [1445, 27, 1.3], [80, -34, .8], [112, -30, .5]], g);
    { const l = []; for (let s = 24; s < LN; s += 62) l.push(s); this.inst('lamp', merge([paint(cyl(.08, .06, 9.6, 0, 4.8, 0, 8), .30, .31, .32), paint(box(1.7, .08, .08, -.8, 9.5, 0), .30, .31, .32), paint(box(.6, .12, .26, -1.5, 9.42, 0), .3, .3, .32), paint(box(.5, .05, .2, -1.5, 9.33, 0), 1.7, 1.2, .62)]), this.glowMat, l.map((s, k) => this.at2(s, k % 2 ? 7.5 : -7.5, 0, k % 2 ? 0 : Math.PI)), { far: 420 }); l.forEach((s, k) => { const p = T.at(s, k % 2 ? 5.2 : -5.2); this.lamps.push(new THREE.Vector3(p.x, p.y + 7.2, p.z)); }); }
    // karlı torii: biri başlangıçta, biri yolun ikinci yarısında
    { const m = std({ map: A.t.torii, normalMap: A.t.toriiN, roughnessMap: A.t.toriiM, metalnessMap: A.t.toriiM, metalness: 1, roughness: .85 }, { frag: `diffuseColor.rgb = mix(diffuseColor.rgb * 1.12, vec3(.80, .87, .97), smoothstep(.45, .8, vONor.y));` }); for (const [s, d, k] of [[14, 0, 1.17], [T.length * .62, 0, 1.17]]) { const p = T.at(s, d); this.put(A.g.to0, new THREE.Matrix4().makeRotationY(p.yaw).scale(new THREE.Vector3(k, k, k)).setPosition(p.x, p.y - .25, p.z), m); } }
  }
  at2(s, d, y = 0, ry = 0) { const p = this.T.at(s, d); return new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y + y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw + ry), new THREE.Vector3(1, 1, 1)); }
  water() { const m = this.lakeMat = std({ color: 0x9db9cc, roughness: .22 }, { uniforms: { nT: { value: this.noiseT } }, pars: 'uniform sampler2D nT; float gI;', frag: `{ vec2 p = vWPos.xz; float a = texture2D(nT, p * .008).r, b = texture2D(nT, p.yx * .05).g; gI = smoothstep(.42, .6, a * .7 + b * .3); diffuseColor.rgb = mix(vec3(.16, .27, .34), vec3(.78, .85, .94), gI); }`, rough: 'roughnessFactor = mix(.12, .85, gI);' }); const l = new THREE.Mesh(new THREE.CircleGeometry(2600, 48).rotateX(-Math.PI / 2), m); l.position.y = this.lake; l.receiveShadow = true; this.scene.add(l); }
  far() { this.water(); this.ring(1050, 190, 1, [.62, .70, .82]); this.ring(1500, 340, 2, [.60, .68, .82]); this.ring(2050, 520, 3, [.62, .70, .84]); }
}
