// Mini harita: yakın görünüm yolun yönüne döner ve öndeki virajları gösterir; tam görünüm bütün geçidi çizer.
// Dünya (x, z) → harita (-x, -z): araba yaw = 0 iken yukarı bakar.
const SIZE = 360, C = SIZE / 2, R = 172;
export class MiniMap {
  constructor(canvas, T) {
    canvas.width = canvas.height = SIZE; this.g = canvas.getContext('2d'); this.T = T; this.mode = 0; this.a = null; this.dir = 1;
    const { n, px, pz, curv } = T, road = this.road = new Path2D(), bend = this.bend = new Path2D(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    // eğriliği ~30 m'lik pencerede yumuşat: tek tek noktalar değil, virajın tamamı renklensin
    const tight = i => { let c = 0; for (let k = -7; k <= 7; k++) c += curv[(i + k + n) % n]; return Math.abs(c / 15) > BEND; };
    for (let i = 0; i < n; i++) { const x = -px[i], z = -pz[i]; i ? road.lineTo(x, z) : road.moveTo(x, z); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); if (tight(i)) { const j = (i + 1) % n; bend.moveTo(x, z); bend.lineTo(-px[j], -pz[j]); } }
    this.gates = [16, T.length * .36, T.length * .69].map(s => T.at(s, 0));
    road.closePath(); this.cx = (x0 + x1) / 2; this.cz = (z0 + z1) / 2; this.fit = (R - 30) / Math.max(...Array.from(px, (x, i) => Math.hypot(-x - this.cx, -pz[i] - this.cz)));
  }
  draw(st, dt) {
    const { g, T } = this, near = this.mode === 0, i = st.i, sy = Math.sin(st.yaw), cy = Math.cos(st.yaw);
    // yola ters gidiliyorsa harita da döner; yan yan kayarken titremesin diye arada pay var
    const f = sy * T.tx[i] + cy * T.tz[i]; if (f > .5) this.dir = 1; else if (f < -.5) this.dir = -1;
    const to = Math.atan2(T.tx[i] * this.dir, T.tz[i] * this.dir); if (this.a === null) this.a = to; const da = Math.atan2(Math.sin(to - this.a), Math.cos(to - this.a)); this.a += da * (1 - Math.exp(-dt * 7));
    const want = 1.75 - .55 * Math.min(1, Math.abs(st.speed) / 40); this.k = this.k ? this.k + (want - this.k) * (1 - Math.exp(-dt * 2)) : want;
    const k = near ? this.k : this.fit, rot = near ? this.a : 0, ox = near ? -st.x : this.cx, oz = near ? -st.z : this.cz, oy = near ? 74 : 0;
    g.setTransform(1, 0, 0, 1, C, C); g.clearRect(-C, -C, SIZE, SIZE); g.save(); g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = 'rgba(26,14,24,.62)'; g.fill(); g.clip();
    g.translate(0, oy); g.rotate(rot); g.scale(k, k); g.translate(-ox, -oz); g.lineJoin = 'round'; g.lineCap = 'round';
    const w = near ? 11 : 10 / k; g.lineWidth = w + 7 / k; g.strokeStyle = 'rgba(20,8,16,.85)'; g.stroke(this.road); g.lineWidth = w; g.strokeStyle = '#fff7f5'; g.stroke(this.road); g.strokeStyle = '#ff9fb6'; g.stroke(this.bend);
    // torii kapıları (world.js props ile aynı yerler)
    g.lineCap = 'butt'; g.lineWidth = near ? 3.4 : 6 / k; g.strokeStyle = '#d8341c'; g.beginPath(); for (const p of this.gates) { const q = near ? 11 : 13 / k; g.moveTo(-p.x - p.tz * q, -p.z + p.tx * q); g.lineTo(-p.x + p.tz * q, -p.z - p.tx * q); } g.stroke(); g.restore();
    // araba: burnunun baktığı yön, yani drift açısı görünür
    const X = near ? 0 : (-st.x - ox) * k, Y = near ? oy : (-st.z - oz) * k, s = near ? 1.15 : 1; g.save(); g.translate(X, Y); g.rotate(rot - st.yaw); g.scale(s, s); g.beginPath(); g.moveTo(0, -23); g.lineTo(15, 17); g.lineTo(0, 9); g.lineTo(-15, 17); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#1a1019'; g.stroke(); g.fillStyle = '#ff4a2e'; g.fill(); g.restore();
    g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(0, 0, R - 1, 0, 7); g.stroke();
  }
}
const BEND = 1 / 75; // bundan dar virajlar pembe (yarıçap, m)
