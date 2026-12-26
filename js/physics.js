// Sürüş fiziği: dört tekerlek, birleşik kayma (sürtünme çemberi), ağırlık transferi,
// arkadan itiş, kilitli diferansiyel, kavramalı motor. Saf JS; 480 Hz adımla çalışır.
import { WALL_IN, WALL_OUT } from './track.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const CAR = {
  m: 1240, Iz: 1900, a: 1.27, b: 1.33, h: 0.47, tw: 1.56, R: 0.325,
  Ie: 0.17, Iw: 2.6, gears: [3.35, 2.08, 1.48, 1.14, 0.9], final: 3.95,
  idle: 950, red: 7800, limit: 7950, muF: 1.24, muR: 1.17, tq: 1, hw: .86, hf: 2.12, hr: -2.1,
};
const BASE = { ...CAR };
export function setCar(o) { Object.assign(CAR, BASE, o); }
const TQ = [[0, 120], [1000, 190], [2000, 270], [3000, 370], [4000, 440], [5000, 455], [6000, 445], [7000, 405], [7800, 340], [9000, 200]];
function torque(rpm) { for (let i = 1; i < TQ.length; i++) if (rpm < TQ[i][0]) { const [x0, y0] = TQ[i - 1], [x1, y1] = TQ[i]; return lerp(y0, y1, (rpm - x0) / (x1 - x0)); } return 200; }
const RPM = 30 / Math.PI;
// yanal/boyuna ortak lastik eğrisi: 0.16 kaymada tepe, sonra yumuşakça %84'e iner
const B = 9.2, C = 1.38; const tire = s => Math.sin(C * Math.atan(B * s));

// Yardım düzeyleri: karşı direksiyon, savrulma koruması, kalkışta çekiş, açı tutma
export const ASSIST = {
  rahat:   { counter: 0.97, spin: 1.0, launch: 1, hold: 1.0, range: 0.34 },
  dengeli: { counter: 0.86, spin: 0.5, launch: 0.5, hold: 0.5, range: 0.40 },
  gercek:  { counter: 0.42, spin: 0.0, launch: 0, hold: 0.0, range: 0.56 },
};

export class Car {
  constructor(track) { this.T = track; this.assist = ASSIST.rahat; this.grip = 1; this.loc = {}; this.hit = 0; this.scrape = 0; this.place(0, -2.4); }
  place(s, d) {
    const p = this.T.at(s, d); this.x = p.x; this.z = p.z; this.yaw = p.yaw; this.vx = this.vz = this.r = 0;
    this.we = CAR.idle / RPM; this.wr = 0; this.wf = 0; this.gear = 1; this.steer = 0; this.sin = 0; this.kick = 0; this.shiftT = 0; this.boost = 0;
    this.ax = this.ay = 0; this.roll = this.pitch = this.vroll = this.vpitch = 0; this.rotF = this.rotR = 0; this.limT = 0; this.hbT = 0;
    this.u = this.v = 0; this.beta = 0; this.speed = 0; this.slipR = 0; this.slipF = 0; this.thr = 0; this.brk = 0; this.blow = 0; this.flame = 0;
    this.T.locate(this.x, this.z, -1, this.loc); this.y = this.loc.y; this.drift = 0; this.Fz = [3000, 3000, 3000, 3000];
  }
  get rpm() { return this.we * RPM; }

  // inp: {steer -1..1 (+ sol), gas, brake, hand, kick, analog}
  update(dt, inp) {
    const n = Math.max(1, Math.round(dt * 480)), h = dt / n;
    // klavye basışlarını gerçek bir direksiyon eli gibi yumuşat
    const tgt = inp.steer, away = Math.abs(tgt) < Math.abs(this.sin) || tgt * this.sin < 0;
    const rate = inp.analog ? 14 : away ? 6.4 : lerp(4.4, 3.0, sstep(8, 35, this.speed));
    this.sin += clamp(tgt - this.sin, -rate * dt, rate * dt);
    this.thr += clamp(inp.gas - this.thr, -9 * dt, 6 * dt);
    this.brk += clamp(inp.brake - this.brk, -10 * dt, 7 * dt);
    if (inp.kick && this.kick <= -0.25) { this.kick = 0.2; }
    this.kick -= dt; this.hit = 0;
    // direksiyonu tam basılı tutmak ya da el freni/debriyaj, çekiş yardımını bırakır: tık = tutunma, bas-tut = drift
    this.held = Math.abs(this.sin) > 0.8 ? (this.held || 0) + dt : 0; this.loose = inp.hand || this.kick > 0 || this.held > 0.5 || Math.abs(this.beta) > 0.2 ? 0.7 : Math.max(0, (this.loose || 0) - dt); this.scrape = 0;
    this.gearbox(dt, inp);
    for (let i = 0; i < n; i++) this.step(h, inp);
    // gövde yaylanması
    const kr = 95, cr = 11; const tr = clamp(this.ay * 0.0062, -0.08, 0.08), tp = clamp(-this.ax * 0.0048, -0.05, 0.06);
    const m = Math.max(1, Math.ceil(dt / 0.008)), hh = dt / m;
    for (let i = 0; i < m; i++) { this.vroll += ((tr - this.roll) * kr - this.vroll * cr) * hh; this.roll += this.vroll * hh; this.vpitch += ((tp - this.pitch) * kr - this.vpitch * cr) * hh; this.pitch += this.vpitch * hh; }
    this.blow = Math.max(0, this.blow - dt * 3); this.flame = Math.max(0, this.flame - dt * 7);
  }

  gearbox(dt, inp) {
    this.shiftT = Math.max(0, this.shiftT - dt);
    const g = this.gear, rpm = this.rpm, u = this.u;
    if (g === -1) { if (inp.gas > 0.1 && u > -1.5) this.gear = 1; return; }
    if (inp.brake > 0.3 && u < 0.8 && this.speed < 1.5 && inp.gas < 0.1) { this.gear = -1; return; }
    if (this.shiftT > 0) return;
    const drifting = Math.abs(this.beta) > 0.17 && this.speed > 7;
    this.limT = rpm > 7550 ? this.limT + dt : 0;
    const ratio = i => CAR.gears[i - 1] * CAR.final;
    const road = i => this.speed / CAR.R * ratio(i) * RPM;       // yol hızına göre devir
    const up = drifting ? (this.limT > 0.35 && road(g + 1) > 3600) : rpm > 7450 && road(g) > 5600;
    if (g < 5 && up) { this.gear++; this.shiftT = 0.16; this.limT = 0; this.blow = 1; this.flame = 1; }
    else if (g > 1 && road(g) < (drifting ? (g === 2 ? 1500 : 3500) : g === 2 ? 1900 : 2900) && road(g - 1) < 6300) { this.gear--; this.shiftT = 0.14; if (rpm > 3500) this.flame = 0.8; }
  }

  step(h, inp) {
    const A = this.assist, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), m = CAR.m;
    const u = this.vx * sy + this.vz * cy, v = this.vx * cy - this.vz * sy, r = this.r;
    const sp = Math.hypot(u, v); this.u = u; this.v = v; this.speed = sp;
    const beta = sp > 1.5 ? Math.atan2(-v, Math.max(u, 0.01) === u ? u : (Math.abs(u) + 0.01)) : 0; this.beta = beta; // + : burun sola bakıyor
    // --- direksiyon: teker gidiş yönüne döner (kaster etkisi/karşı direksiyon), oyuncu bunun üstüne açı ekler
    const fwd = sstep(2.5, 7, u), bf = Math.atan2(v + r * CAR.a, Math.max(Math.abs(u), 1.5));
    const sliding = sstep(0.08, 0.3, Math.abs(beta));
    const free = lerp(0.60, 0.17, sstep(3, 24, sp));             // tutunurken direksiyon açısı
    const ctr = A.counter * fwd * lerp(0.75, 1, sliding);
    let del = bf * ctr + this.sin * lerp(free, A.range, sliding * fwd);
    del = clamp(del, -0.98, 0.98); this.steer += clamp(del - this.steer, -9 * h, 9 * h);
    const d = this.steer, cd = Math.cos(d), sd = Math.sin(d);
    // --- yükler
    const g = 9.81, L = CAR.a + CAR.b, W = m * g + 0.55 * sp * sp;
    const lt = clamp(this.ax * m * CAR.h / L, -3600, 3600), ls = clamp(this.ay * m * CAR.h / CAR.tw, -5200, 5200);
    const Wf = W * CAR.b / L - lt, Wr = W * CAR.a / L + lt;
    const Fz = this.Fz; // FL FR RL RR ; + ay (sola ivme) yükü sağa taşır
    Fz[0] = Math.max(150, Wf / 2 - ls * 0.54); Fz[1] = Math.max(150, Wf / 2 + ls * 0.54); Fz[2] = Math.max(150, Wr / 2 - ls * 0.46); Fz[3] = Math.max(150, Wr / 2 + ls * 0.46);
    const muF = CAR.muF * this.grip, muR = CAR.muR * this.grip;
    let Fx = 0, Fy = 0, Mz = 0, tr = 0, sr = 0, sf = 0;
    // --- ön tekerlekler: serbest döner + fren, sürtünme çemberiyle sınırlı
    const rev = this.gear === -1; const bTot = (rev ? this.thr : this.brk) * 9.516 * m * Math.min(1, sp / 0.7);
    for (let i = 0; i < 2; i++) {
      const yl = i ? -CAR.tw / 2 : CAR.tw / 2, wx = u - r * yl, wy = v + r * CAR.a;
      const vl = cd * wx + sd * wy, vt = -sd * wx + cd * wy, D = Math.max(Math.abs(vl), 2.6);
      const mx = muF * Fz[i] * (1 - 0.000012 * (Fz[i] - 3000));
      const fb = clamp(bTot * 0.31, 0, mx * 0.88) * Math.sign(-vl), s = -vt / D;
      const ft = mx * Math.sign(s) * tire(Math.abs(s)) * Math.sqrt(1 - (fb / mx) ** 2);
      const X = cd * fb - sd * ft, Y = sd * fb + cd * ft; Fx += X; Fy += Y; Mz += CAR.a * Y - yl * X; sf = Math.max(sf, Math.abs(vt));
    }
    // --- arka tekerlekler: kilitli dif, güç ve yanal tutunma aynı çemberi paylaşır
    const wR = this.wr * CAR.R;
    for (let i = 0; i < 2; i++) {
      const yl = i ? -CAR.tw / 2 : CAR.tw / 2, vl = u - r * yl, vt = v - r * CAR.b;
      const D = Math.max(Math.abs(wR), Math.abs(vl), 2.6), sx = (wR - vl) / D, ss = -vt / D, s = Math.hypot(sx, ss);
      const mx = muR * Fz[i + 2] * (1 - 0.000012 * (Fz[i + 2] - 3000)), F = mx * tire(s) / Math.max(s, 1e-4);
      const X = F * sx, Y = F * ss; Fx += X; Fy += Y; Mz += -CAR.b * Y - yl * X; tr += X * CAR.R; sr = Math.max(sr, Math.hypot(wR - vl, vt));
    }
    this.slipR = sr; this.slipF = sf;
    // --- motor + kavrama
    const gr = rev ? -3.3 * CAR.final : CAR.gears[this.gear - 1] * CAR.final;
    let thr = rev ? this.brk : this.thr; const rpm = this.we * RPM;
    if (this.kick > 0) thr = 1;
    if (A.launch && !rev && this.loose <= 0) { const sx = (wR - u - 2.2 * (1 - sstep(4, 14, u))) / Math.max(7, u); thr *= 1 - A.launch * 0.8 * sstep(0.15, 0.6, sx + Math.abs(this.sin) * 0.10); }
    this.boost += (sstep(2300, 4300, rpm) * thr - this.boost) * h * (thr > 0.5 ? 5 : 9);
    let Te = CAR.tq * torque(rpm) * (0.62 + 0.42 * this.boost) * thr - (1 - thr) * (18 + rpm * 0.0085) - 6;
    if (rpm > CAR.limit) Te = -90; if (rpm < CAR.idle) Te += (CAR.idle - rpm) * 0.5;
    const open = inp.hand || this.kick > 0 || this.shiftT > 0.05;
    const cap = open ? 0 : 980 * Math.max(1, CAR.tq) * sstep(300, 1300, rpm + (thr < 0.05 && sp > 3 ? 900 : 0));
    const Tc = clamp((this.we - this.wr * gr) * 42, -cap, cap);
    this.we = Math.max(40, this.we + (Te - Tc) / CAR.Ie * h);
    let Tb = (inp.hand ? 5200 : 0) + bTot * 0.19 * CAR.R * 2;
    let nw = this.wr + (Tc * gr - tr) / CAR.Iw * h; const bd = Tb / CAR.Iw * h; nw = Math.abs(nw) <= bd ? 0 : nw - Math.sign(nw) * bd; this.wr = nw;
    // --- hava, yuvarlanma, yokuş
    const drag = 0.42 * sp + (sp > 0.3 ? 170 / sp : 0); Fx -= drag * u; Fy -= drag * v;
    const loc = this.loc, gt = -m * g * loc.slope, gn = m * g * loc.bank * 0.9;
    const gx = gt * loc.tx + gn * loc.tz, gz = gt * loc.tz - gn * loc.tx; const still = sp < 0.4 && this.thr < 0.05 && !rev;
    // --- yardımlar (tork olarak; hız yaratmaz), aracın dönme ataletiyle ölçekli
    const M0 = Mz; Mz = 0;
    if (A.hold && sp > 6 && u > 0) {
      const inDrift = sstep(0.13, 0.32, Math.abs(beta)) * sstep(6, 11, sp);
      const want = this.sin * 0.60, onGas = 0.35 + 0.65 * this.thr;           // hedef açı ~40°
      const dirv = sp > 0 ? (this.vx * loc.tx + this.vz * loc.tz) / sp : 1;
      if (dirv > 0) Mz += A.hold * inDrift * onGas * clamp((want - beta) * 12500, -8000, 8000);
      Mz -= A.hold * inDrift * (r - sp * loc.curv * dirv) * 3300;
    }
    if (A.spin) { const over = Math.abs(beta) - 0.80; if (over > 0 && sp > 4) Mz -= A.spin * Math.sign(beta) * clamp(over * 42000, 0, 17000) + (r * beta > 0 ? A.spin * r * 5200 : 0); }
    Mz -= r * 260; Mz = M0 + Mz * CAR.Iz / 1900;
    // --- entegrasyon
    const axb = Fx / m, ayb = Fy / m; this.ax += (axb - this.ax) * Math.min(1, h * 14); this.ay += (ayb - this.ay) * Math.min(1, h * 14);
    this.vx += (axb * sy + ayb * cy + (still ? 0 : gx / m)) * h; this.vz += (axb * cy - ayb * sy + (still ? 0 : gz / m)) * h;
    if (still) { this.vx *= 1 - 6 * h; this.vz *= 1 - 6 * h; }
    this.r += Mz / CAR.Iz * h; if (sp < 1) this.r *= 1 - 8 * h;
    this.x += this.vx * h; this.z += this.vz * h; this.yaw += this.r * h;
    this.rotR += this.wr * h; this.wf = lerp(this.wf, (cd * u + sd * (v + r * CAR.a)) / CAR.R * (this.brk > 0.95 && sp > 3 ? 0.9 : 1), Math.min(1, h * 60)); this.rotF += this.wf * h;
    this.T.locate(this.x, this.z, loc.i, loc); this.y = loc.y;
    this.walls();
  }

  walls() {
    const loc = this.loc; if (loc.d < WALL_IN - 2.4 && loc.d > -(WALL_OUT - 2.4)) return;
    const nx = loc.tz, nz = -loc.tx, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    for (let k = 0; k < 4; k++) {
      const f = k < 2 ? CAR.hf : CAR.hr, l = k & 1 ? -CAR.hw : CAR.hw, rx = sy * f + cy * l, rz = cy * f - sy * l, dc = loc.d + rx * nx + rz * nz;
      let pen = 0, sgn = 0; if (dc > WALL_IN) { pen = dc - WALL_IN; sgn = -1; } else if (dc < -WALL_OUT) { pen = -WALL_OUT - dc; sgn = 1; } else continue;
      this.x += nx * sgn * pen; this.z += nz * sgn * pen; loc.d += sgn * pen;
      const vx = this.vx + this.r * rz, vz = this.vz - this.r * rx;                // temas noktasının hızı
      const vn = (vx * nx + vz * nz) * sgn; if (vn >= 0) continue;
      const rn = (rz * nx - rx * nz) * sgn, K = 1 / CAR.m + rn * rn / CAR.Iz, j = -(1.18) * vn / K;
      const vt = vx * loc.tx + vz * loc.tz, rt = rz * loc.tx - rx * loc.tz, Kt = 1 / CAR.m + rt * rt / CAR.Iz, jt = clamp(-vt / Kt, -0.2 * j, 0.2 * j);
      const ix = nx * sgn * j + loc.tx * jt, iz = nz * sgn * j + loc.tz * jt;
      this.vx += ix / CAR.m; this.vz += iz / CAR.m; this.r += clamp((rz * ix - rx * iz) / CAR.Iz, -2.2, 2.2);
      this.hit = Math.max(this.hit, -vn); this.scrape = Math.max(this.scrape, Math.abs(vt)); this.hx = this.x + rx; this.hz = this.z + rz; this.hs = sgn;
    }
  }
}
