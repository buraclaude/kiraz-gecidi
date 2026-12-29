// Dünya: gökyüzü, arazi, yol, duvar, bariyer, bitki örtüsü, torii, göl, dağlar.
import * as THREE from 'three';
import { LITE } from './device.js';
import { rng, WALL_IN, WALL_OUT } from './track.js';
import { G, std, patch, canvas, tex, made, noiseField, merge, paint, box, cyl } from './shared.js';
import { makeFoliage, Forest } from './foliage.js';
import { A, loadAssets, loadSky } from './assets.js';

export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// sk: fotoğraf parlaklığı, u0: fotoğrafta güneşin yatay yeri, tint: ton, pw: karşıtlık, disc: güneş/ay diski
export const TIMES = {
  gunbatimi: { sky: 'gunbatimi', u0: .618, sk: .50, pw: 1.12, tint: [1.06, 1, 1], disc: 16, sun: [-0.86, 0.30, -0.46], sunCol: 0xffc592, sunI: 7.8, hemiS: 0x9fbcf0, hemiG: 0x7a5840, hemi: 1.05, fa: [.40, .46, .56], fog: .00085, fogS: 1.25, exp: .92, env: .95, night: 0 },
  gunduz: { sky: 'gunduz', u0: .597, sk: .60, pw: 1.18, tint: [.92, 1, 1.06], disc: 0, sun: [-0.55, 0.72, -0.42], sunCol: 0xfff2de, sunI: 5.6, hemiS: 0xbfd8ff, hemiG: 0x77734c, hemi: 1.1, fa: [.60, .74, .95], fog: .0007, fogS: 1.2, exp: .80, env: .85, night: 0 },
  gece: { sky: 'gece', u0: .32, sk: .030, pw: 2.1, tint: [.72, .92, 1.45], disc: 7, sun: [0.42, 0.60, 0.55], sunCol: 0x9db8ff, sunI: 1.5, hemiS: 0x4a5fa8, hemiG: 0x1c1a26, hemi: .62, fa: [.030, .038, .080], fog: .0011, fogS: 1, exp: 1.6, env: 1.3, night: 1 },
};
const WETSKY = { sky: 'yagmur', u0: .589, sk: .62, pw: 1.25, tint: [.95, 1, 1.06], disc: 0 };
// yerdeki yapraklar: üç katman rastgele elips, uzakta ortalama kapsamaya döner. a, b: iki uç renk
export const petal = (a = '.80, .43, .52', b = '.95, .74, .79') => `float ph1(vec2 p){ uvec2 q = uvec2(ivec2(floor(p * 10. + .5))); uint h = q.x * 1597334677u ^ q.y * 3812015801u; h = (h ^ (h >> 15)) * 2246822519u; h ^= h >> 13; return float(h & 0xffffffu) / 16777215.; }
  vec4 petals(vec2 p, float dens){ float a = 0., sh = 0.; float fw = max(fwidth(p.x), fwidth(p.y)) * 24.; for (int i = 0; i < 3; i++) { float fi = float(i); mat2 m = mat2(cos(fi*1.9+.4), sin(fi*1.9+.4), -sin(fi*1.9+.4), cos(fi*1.9+.4)); vec2 q = m * p * (24. + fi * 5.) + fi * 17.3, id = floor(q), f = fract(q) - .5; float h = ph1(id), h2 = ph1(id + 31.7), an = h2 * 6.283; f += (vec2(ph1(id + 5.1), ph1(id + 9.4)) - .5) * .34; f = mat2(cos(an), sin(an), -sin(an), cos(an)) * f; float e = 1. - smoothstep(.30, .30 + .05 + fw * .5, length(f * vec2(1., 1.55))); e *= step(h, dens); if (e > a) { a = e; sh = h2 + f.x * .7; } } float k = smoothstep(.5, 1.6, fw); a = mix(a, min(1., dens * .62), k); return vec4(mix(vec3(${a}), vec3(${b}), clamp(mix(sh, .5, k), 0., 1.)), a); }`;

export const vc = (o = {}, e) => std({ vertexColors: true, roughness: .75, ...o }, e);

export class World {
  constructor(renderer, scene, T, M = {}) { this.R = renderer; this.top = scene; this.scene = new THREE.Group(); scene.add(this.scene); this.T = T; this.M = M; this.lake = M.lake ?? -52; this.PET = petal(...(M.pet || [])); this.lamps = []; this.lampC = 0xffc27a; this.tun = 0; this.cells = []; this.r = rng(42); this.noise = noiseField(256, 3, 5, 4); }
  n2(x, z, f) { const n = 256, u = ((x * f) % n + n) % n, v = ((z * f) % n + n) % n, x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, N = this.noise, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; return (N[y0 * n + x0] * (1 - fx) + N[y0 * n + x1] * fx) * (1 - fy) + (N[y1 * n + x0] * (1 - fx) + N[y1 * n + x1] * fx) * fy; }

  // ---------- arazi yüksekliği: yola uzaklıktan türetilir
  ground(x, z, hint = -1) {
    const T = this.T, o = this._o || (this._o = {}); T.locate(x, z, hint, o); const d = o.d, i = o.i, py = T.py[i];
    let H = py; const ad = Math.abs(d);
    if (ad > 16) { let sw = 0, sh = 0; for (let k = 0; k < T.n; k += 6) { const q = (T.px[k] - x) ** 2 + (T.pz[k] - z) ** 2 + 30, w = 1 / (q * q); sw += w; sh += w * T.py[k]; } H = py + (sh / sw - py) * sstep(16, 60, ad); }
    const no = (this.n2(x, z, .62) - .5), nb = (this.n2(x + 70, z - 30, .16) - .5);
    if (d > 0) { const e = Math.max(0, d - 7.3), ramp = 1 - Math.exp(-e / 7); let h = H + T.wallH[i] + e * .60 * (1 - .35 * sstep(50, 170, e)) + no * 5.5 * ramp + nb * 34 * sstep(8, 80, e); return h; }
    const e = Math.max(0, ad - 7.6); let h = H - .18 - e * .62 * sstep(0, 9, e) + no * 4.2 * (1 - Math.exp(-e / 7)) + nb * 22 * sstep(10, 70, e);
    return Math.max(h, this.lake - 9 + no * 6);
  }
  async build(step) {
    made.length = 0; await step('y_foto'); await loadAssets(this.M.set); this.sky(); await step('y_dag'); this.terrain(); await step('y_yol'); this.road(); this.walls(); await step('y_kiraz'); this.plants(); await step('y_tabela'); this.props(); this.far(); this.tx = made.splice(0);
  }
  // harita değişirken: önce geometri ve dokular, yeni harita derlendikten sonra malzemeler bırakılır (ortak gölgelendiriciler yeniden derlenmesin)
  free() { const S = new Set(); this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) S.add(o.material); }); this.scene.removeFromParent(); this.mats = S; this.tx.forEach(t => t.dispose()); this.skyRT.dispose(); this.envRT?.dispose(); this.pmrem.dispose(); this.sun.dispose(); this.lampL.forEach(l => l.dispose()); if (this.top.environment === this.envRT?.texture) this.top.environment = null; this.gridInfo = this.forest = this.cells = null; }
  done() { this.mats.forEach(m => m.dispose()); this.bakeMat.dispose(); }

  // ---------- gökyüzü: her saat için bir kez dokuya pişirilir
  sky() {
    this.skyRT = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false, generateMipmaps: false }); const t = this.skyRT.texture; t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter;
    const U = this.skyU = { map: { value: null }, uSunDir: G.uSunDir, uSunCol: G.uSunCol, uFogA: G.uFogA, uNight: G.uNight, sk: { value: 1 }, pw: { value: 1 }, off: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, disc: { value: 0 }, gnd: { value: new THREE.Color() } };
    const get = `uniform sampler2D map; uniform vec3 uSunDir, uSunCol, uFogA, tint, gnd; uniform float uNight, sk, pw, off, disc;
      vec3 photo(vec3 d){ float a = atan(d.z, d.x) / 6.2831853; vec2 uv = vec2(a + off, (90. - degrees(asin(clamp(d.y, -1., 1.)))) / 100.); vec2 gx = dFdx(uv), gy = dFdy(uv); gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5); vec3 v = pow(textureGrad(map, vec2(uv.x, min(uv.y, .96)), gx, gy).rgb, vec3(2.2)); v = min(v, vec3(.985)); v = v / (1. - v) / .35; return pow(v, vec3(pw)) * tint * sk; }`;
    this.bakeMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: `varying vec2 vUv; ${get} void main(){ float ph = (vUv.x - .5) * 6.2831853, th = (vUv.y - .5) * 3.14159265; vec3 d = vec3(cos(th) * cos(ph), sin(th), cos(th) * sin(ph)); vec3 c = min(photo(vec3(d.x, max(d.y, .0), d.z)), vec3(16.)); c = mix(c, gnd, smoothstep(.02, -.10, d.y)); gl_FragColor = vec4(c, 1.); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bakeMat); this.quadS = new THREE.Scene(); this.quadS.add(this.quad); this.quadC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.pmrem = new THREE.PMREMGenerator(this.R);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(3400, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }`, fragmentShader: `varying vec3 vD; ${get} void main(){ vec3 d = normalize(vD); vec3 c = photo(d); c = mix(c, uFogA, smoothstep(.05, -.04, d.y) * .8); float s = dot(d, uSunDir); if (disc > 0.) { if (uNight > .5) { c += uSunCol * smoothstep(.99965, .99975, s) * disc * 1.6 + uSunCol * pow(max(s, 0.), 900.) * .5; } else c += uSunCol * (smoothstep(.9990, .9997, s) * disc + pow(max(s, 0.), 1500.) * 3. + pow(max(s, 0.), 90.) * .18); } gl_FragColor = vec4(c, 1.); }` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 10; this.scene.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); const s = this.sun.shadow; s.mapSize.setScalar(LITE ? 1024 : 2048); s.camera.near = 1; s.camera.far = 420; s.bias = -.0006; s.normalBias = .06; s.radius = 2.2; this.setShadow(62); this.sun.castShadow = true; this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); this.scene.add(this.hemi);
    // telefonda ışık sayısı hiç değişmez: değişirse bütün gölgelendiriciler yeniden derlenir
    this.lampL = (LITE ? [0] : [0, 1, 2]).map(() => { const l = new THREE.PointLight(this.M.lampC ?? 0xffc27a, 0, 34, 1.7); l.visible = LITE; this.scene.add(l); return l; });
  }
  setShadow(r) { const c = this.sun.shadow.camera; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.updateProjectionMatrix(); this.shR = r; }
  async setTime(name, rain) {
    const id = this.envId = (this.envId || 0) + 1, P = { ...TIMES[name], ...this.M.times?.[name] }, snow = rain && this.M.snow, K = rain ? { ...WETSKY } : P; if (rain && P.night) { K.sk = .035; K.tint = [.75, .9, 1.3]; } if (rain && name === 'gunbatimi') K.tint = [1.08, 1, .98];
    const S = await loadSky(K.sky); if (id !== this.envId) return; this.P = P; G.uSunDir.value.set(...P.sun).normalize(); const d = G.uSunDir.value, U = this.skyU; U.map.value = S.t; U.sk.value = K.sk; U.pw.value = K.pw; U.tint.value.set(...K.tint); U.disc.value = K.disc; U.off.value = K.u0 - Math.atan2(d.z, d.x) / 6.2831853;
    // sis ve yer rengi, ufkun fotoğraftaki gerçek renginden
    const near = u => { const q = Math.abs(u - K.u0); return Math.min(q, 1 - q) < .07; }, f = (v, k, sat) => { v = v.map((x, i) => Math.pow(x, K.pw) * K.tint[i] * K.sk * k); const l = (v[0] + v[1] + v[2]) / 3; return v.map(x => Math.max(0, l + (x - l) * sat)); }, fs = P.fogS || 1;
    G.uFogA.value.setRGB(...f(S.avg(1, 9, u => !near(u)), rain ? .82 : .72, fs)); G.uFogB.value.setRGB(...f(S.avg(1, 9, near), rain ? .9 : .58, fs)); if (name === 'gunbatimi' && !rain) G.uFogB.value.g *= .90; U.gnd.value.copy(G.uFogA.value).multiplyScalar(.42).lerp(new THREE.Color(.16, .13, .08).multiplyScalar(P.night ? .05 : 1), .5);
    const R = this.R, old = R.getRenderTarget(); this.quad.material = this.bakeMat; R.setRenderTarget(this.skyRT); R.render(this.quadS, this.quadC); R.setRenderTarget(old);
    if (this.envRT) this.envRT.dispose(); this.envRT = this.pmrem.fromEquirectangular(this.skyRT.texture); this.top.environment = this.envRT.texture; this.envI = P.env * (rain ? .95 : 1); this.top.environmentIntensity = this.envI;
    const k = rain ? .14 : 1; this.sun.color.set(P.sunCol); this.sun.intensity = P.sunI * k; G.uSunCol.value.set(P.sunCol).multiplyScalar(P.sunI * k * .32); this.hemi.color.set(P.hemiS); this.hemi.groundColor.set(P.hemiG); this.hemi.intensity = this.hemI = P.hemi * (rain ? 1.15 : 1);
    G.uFogD.value = P.fog * (rain ? 3.2 : 1); G.uNight.value = P.night; G.uWet.value = rain && !snow ? 1 : 0; G.uGlow.value = P.night ? 1 : name === 'gunbatimi' || rain ? .5 : .08; this.exposure = P.exp * (rain ? 1.12 : 1); this.lampL.forEach(l => { l.visible = LITE || !!P.night; if (!P.night) l.intensity = 0; });
  }

  makeNoise() { const nf = this.noise, gc = canvas(256, 256, g => { const im = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = nf[i] * 255; const x = i & 255, y = i >> 8, g2 = this.M.set || this.M.mid ? nf[((y * 3 + 37) & 255) * 256 + ((x * 3 + 91) & 255)] : nf[(i * 7 + 991) % 65536]; im.data.set([v, g2 * 255, nf[(i + 128 * 256 + 60) % 65536] * 255, 255], i * 4); } g.putImageData(im, 0, 0); }); this.noiseT = tex(gc, { repeat: 1, linear: 1 }); }
  under(d, i) { return d > 0 && d < 11 ? this.T.wallH[i] * .9 : 0; }
  // ---------- arazi ağı
  terrain() {
    this.makeNoise(); const N = 330, S = 1160, st = S / N, [cx, cz] = this.M.mid || [20, 10], LAKE = this.lake;
    const P = new Float32Array((N + 1) * (N + 1) * 3), D = new Float32Array((N + 1) * (N + 1)); let hint = -1; const o = {};
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = cx - S / 2 + i * st, z = cz - S / 2 + j * st, k = j * (N + 1) + i; let h = this.ground(x, z); const d = this._o.d, ad = Math.abs(d); D[k] = d; h -= 2.6 * sstep(12.5, 10.5, ad) + this.under(d, this._o.i); P[k * 3] = x; P[k * 3 + 1] = h; P[k * 3 + 2] = z; }
    this.gridInfo = { N, S, st, cx, cz, P };
    const NN = new Float32Array(P.length); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const k = j * (N + 1) + i, a = P[(j * (N + 1) + Math.max(0, i - 1)) * 3 + 1], b = P[(j * (N + 1) + Math.min(N, i + 1)) * 3 + 1], c = P[(Math.max(0, j - 1) * (N + 1) + i) * 3 + 1], d = P[(Math.min(N, j + 1) * (N + 1) + i) * 3 + 1]; let nx = a - b, ny = 2 * st, nz = c - d; const l = Math.hypot(nx, ny, nz); NN[k * 3] = nx / l; NN[k * 3 + 1] = ny / l; NN[k * 3 + 2] = nz / l; }
    const pa = new THREE.BufferAttribute(P, 3), na = new THREE.BufferAttribute(NN, 3);
    this.groundMat = this.soil();
    const C = 11, B = N / C; for (let a = 0; a < C; a++) for (let b = 0; b < C; b++) { const I = []; let up = false; for (let j = a * B; j < (a + 1) * B; j++) for (let i = b * B; i < (b + 1) * B; i++) { const k = j * (N + 1) + i, m = N + 1; if (P[k * 3 + 1] > LAKE - 6 || P[(k + m + 1) * 3 + 1] > LAKE - 6) up = true; I.push(k, k + m, k + 1, k + 1, k + m, k + m + 1); } if (!up) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setIndex(I); const bs = new THREE.Box3(), v = new THREE.Vector3(); for (const k of I) bs.expandByPoint(v.fromArray(P, k * 3)); g.boundingSphere = bs.getBoundingSphere(new THREE.Sphere()); g.boundingBox = bs; const me = new THREE.Mesh(g, this.groundMat); me.receiveShadow = true; me.castShadow = true; this.scene.add(me); }
  }
  soil() {
    const T_ = A.t; return std({ roughness: 1, color: 0xffffff }, { uniforms: { nT: { value: this.noiseT }, tG: { value: T_.grass }, tL: { value: T_.leaves }, tC: { value: T_.cliff }, nG: { value: T_.grassN }, nL: { value: T_.leavesN }, nC: { value: T_.cliffN } }, pars: `uniform sampler2D nT, tG, tL, tC, nG, nL, nC; vec3 gN; float gM; ${this.PET}`, frag: `
      vec2 g = vWPos.xz; vec3 q1 = texture2D(nT, g * .013).rgb, q2 = texture2D(nT, g.yx * .11).rgb, q3 = texture2D(nT, g * .41).rgb; vec3 wn = normalize(vONor); float sl = 1.0 - wn.y, far = smoothstep(30., 130., length(vFogRay));
      vec2 r2 = mat2(.8, .6, -.6, .8) * g; vec3 a = mix(texture2D(tG, g * .38).rgb, texture2D(tG, r2 * .11).rgb, .35 + .4 * far) * vec3(.62, .92, .46) * 1.05, l = mix(texture2D(tL, r2 * .45).rgb, texture2D(tL, g * .12).rgb, .3 + .4 * far) * vec3(.80, .74, .66);
      vec2 cu = abs(wn.x) > abs(wn.z) ? vWPos.zy : vWPos.xy; vec3 c = mix(texture2D(tC, cu * .22).rgb, texture2D(tC, cu.yx * .07).rgb, .4) * vec3(.78, .80, .82);
      float mL = smoothstep(.40, .60, q1.r * .6 + q2.g * .4 + sl * .25), mC = smoothstep(.40, .56, sl + q2.r * .22 - .08); vec3 gr = mix(mix(a, l, mL), c, mC); gr *= .62 + .76 * q3.r; gr = mix(gr, gr * vec3(.80, 1.08, .62), smoothstep(.5, .7, q1.b) * .7);
      gN = mix(mix(texture2D(nG, g * .38).xyz, texture2D(nL, r2 * .45).xyz, mL), texture2D(nC, cu * .22).xyz, mC) * 2. - 1.; gM = 1. - .75 * far; vec4 pe = petals(g, smoothstep(.45, .78, q1.g + q2.b * .25) * .38 * (1. - mC)); gr = mix(gr, pe.rgb * .9, pe.a); diffuseColor.rgb = gr * (1. - .42 * uWet);`, rough: `roughnessFactor = mix(.96, .55, uWet);`, norm: `{ vec3 nw = normalize(normalize(vONor) + vec3(gN.x, 0., -gN.y) * .9 * gM); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); }` });
  }
  gridY(x, z) { const { N, S, st, cx, cz, P } = this.gridInfo, u = (x - cx + S / 2) / st, v = (z - cz + S / 2) / st, i = u | 0, j = v | 0; if (i < 0 || j < 0 || i >= N || j >= N) return -100; const fx = u - i, fz = v - j, m = N + 1, h = (a, b) => P[((j + b) * m + i + a) * 3 + 1]; return fx + fz < 1 ? h(0, 0) + (h(1, 0) - h(0, 0)) * fx + (h(0, 1) - h(0, 0)) * fz : h(1, 1) + (h(0, 1) - h(1, 1)) * (1 - fx) + (h(1, 0) - h(1, 1)) * (1 - fz); }

  // yol boyunca profil süpürme. prof(i) -> [[d, y(yola göre), v]]
  sweep(prof, mat, { step = 1, shadow = 1, from = 0, to = null, flip = false, abs = false } = {}) {
    const T = this.T, n = T.n, all = []; const CH = 86; to ??= n; const vs = [];
    for (let c = from; c < to; c += CH) { const e = Math.min(to, c + CH), P = [], U = [], I = []; let m = 0;
      for (let i = c, row = 0; i <= e; i += step, row++) { const k = i % n, pr = prof(k); m = pr.length; for (const [d, y, v] of pr) { const x = T.px[k] + T.tz[k] * d, z = T.pz[k] - T.tx[k] * d; P.push(x, abs ? y : T.py[k] - T.bank[k] * Math.max(-T.bw, Math.min(T.bw, d)) + y, z); U.push(i * T.ds, v ?? d); } if (row) for (let q = 0; q < m - 1; q++) { const a = (row - 1) * m + q, b = row * m + q; flip ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.castShadow = !!shadow; this.scene.add(me); all.push(me); }
    return all;
  }
  road() {
    const map = A.t.road, nm = A.t.roadN; map.repeat.set(1 / 3, 1 / 3); nm.repeat.copy(map.repeat);
    this.roadMat = std({ map, normalMap: nm, normalScale: new THREE.Vector2(1.1, 1.1), roughness: .93 }, { uniforms: { nT: { value: this.noiseT } }, pars: `uniform sampler2D nT; varying vec2 vRd; float gPud, gPet; ${this.PET}`, vpars: `varying vec2 vRd;`, vert: `vRd = uv;`, frag: `
      float s = vRd.x, d = vRd.y; vec3 a1 = texture2D(nT, vec2(s, d) * .031).rgb, a2 = texture2D(nT, vec2(s * .09, d * .6)).rgb, a3 = texture2D(nT, mat2(.79,.61,-.61,.79) * vec2(s, d) * .83).rgb, a4 = texture2D(nT, mat2(.34,-.94,.94,.34) * vec2(s, d) * .37).rgb;
      { vec3 m2 = texture2D(map, mat2(.6,.8,-.8,.6) * vRd * .121).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, m2, .25 + .45 * smoothstep(.42, .58, a1.b)); diffuseColor.rgb *= vec3(.80, .83, .90); }
      float lane = exp(-pow((abs(abs(d) - 2.7) - .85) * 1.7, 2.0)); diffuseColor.rgb *= (.80 + .5 * a1.r) * mix(1.0, .74, lane * (.4 + a2.g)); 
      float patchy = smoothstep(.60,.62,a1.g) ; diffuseColor.rgb *= 1. - .22 * patchy;
      float wear = smoothstep(.25,.52, a3.r * .55 + a2.r * .45); float aa = fwidth(d) + .008;
      float cen = 1. - smoothstep(.075, .075 + aa, abs(d)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.36,.045), cen * wear * .93);
      float edg = 1. - smoothstep(.065, .065 + aa, abs(abs(d) - 4.95)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66,.65,.62), edg * wear * .9);
      float dirt = smoothstep(5.2, 5.9, abs(d) + a1.b * .7 - .35); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16,.125,.085) * (.5 + a3.g), dirt * .8);
      float pe = smoothstep(3.6, 5.9, abs(d) + (a1.g - .5) * 4.4 + (a2.b - .5) * 2.2); float pp = smoothstep(.47, .60, a3.b * .40 + a4.r * .34 + a4.g * .16 + a1.b * .20 + pe * .11 - .06) * pe; vec4 pt = petals(vec2(s, d), pp * .42 + pe * .02 + .0012); gPet = pt.a; diffuseColor.rgb = mix(diffuseColor.rgb, pt.rgb * .92, pt.a * (1. - .25 * uWet));
      gPud = uWet * smoothstep(.40, .56, a1.r * .7 + a2.g * .3 + lane * .06) * (1. - gPet); diffuseColor.rgb *= mix(1., .52, uWet);`, rough: `roughnessFactor = mix(mix(.90, .74, lane), mix(.36, .05, gPud), uWet);`, norm: `normal = normalize(mix(normal, normalize(vNormal), max(gPud * .94, gPet * .8)));`, last: `gl_FragColor.a = 1. - uWet * mix(.30, 1., gPud) * (1. - gPet * .6);` });
    const D = [-7.7, -6.4, -5.2, -3.4, -1.7, 0, 1.7, 3.4, 5.2, 6.95]; this.sweep(() => D.map(d => [d, d < -7 ? -.25 : 0]), this.roadMat, { shadow: 0 });
  }
  // yeni haritaların asfaltı. lines: [|d| merkezi, yarı genişlik, renk, kesik mi]; frag/rough haritaya özel; gX serbest değişken
  asphalt({ lines = [], frag = '', rough = '', emis = '', lane = 2.7, dirt = 0, tint = '.80, .83, .90', pud = 1, norm = '' }) {
    const map = A.t.road, nm = A.t.roadN; map.repeat.set(1 / 3, 1 / 3); nm.repeat.copy(map.repeat);
    return std({ map, normalMap: nm, normalScale: new THREE.Vector2(1.1, 1.1), roughness: .93 }, { uniforms: { nT: { value: this.noiseT }, uCurv: { value: 0 } }, pars: `uniform sampler2D nT; varying vec2 vRd; float gPud, gX;`, vpars: `varying vec2 vRd;`, vert: `vRd = uv;`, frag: `
      float s = vRd.x, d = vRd.y; vec3 a1 = texture2D(nT, vec2(s, d) * .031).rgb, a2 = texture2D(nT, vec2(s * .09, d * .6)).rgb, a3 = texture2D(nT, mat2(.79,.61,-.61,.79) * vec2(s, d) * .83).rgb, a4 = texture2D(nT, mat2(.34,-.94,.94,.34) * vec2(s, d) * .37).rgb; gX = 0.;
      { vec3 m2 = texture2D(map, mat2(.6,.8,-.8,.6) * vRd * .121).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, m2, .25 + .45 * smoothstep(.42, .58, a1.b)); diffuseColor.rgb *= vec3(${tint}); }
      float lane = exp(-pow((abs(abs(d) - ${lane.toFixed(2)}) - .85) * 1.7, 2.0)); diffuseColor.rgb *= (.80 + .5 * a1.r) * mix(1.0, .76, lane * (.4 + a2.g)); float wear = smoothstep(.22, .50, a3.r * .55 + a2.r * .45), aa = fwidth(d) + .008;
      ${lines.map(([c, w, k, dash]) => `{ float l = 1. - smoothstep(${w}, ${w} + aa, abs(abs(d) - ${c})); ${dash ? 'l *= step(fract(s / 15.), .42);' : ''} diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${k}), l * wear * .92); }`).join('\n')}
      ${dirt ? `{ float q = smoothstep(${(dirt - .8).toFixed(2)}, ${dirt.toFixed(2)}, abs(d) + a1.b * .7 - .35); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .095, .09) * (.5 + a3.g), q * .7); }` : ''}
      ${frag}
      gPud = uWet * smoothstep(.40, .56, a1.r * .7 + a2.g * .3 + lane * .06) * ${pud.toFixed(2)}; diffuseColor.rgb *= mix(1., .52, uWet);`, rough: rough || `roughnessFactor = mix(mix(.88, .70, lane), mix(.34, .05, gPud), uWet);`, norm: `normal = normalize(mix(normal, normalize(vNormal), gPud * .94));${norm}`, emis, last: `gl_FragColor.a = 1. - uWet * mix(.30, 1., gPud);` });
  }
  mkWall() {
    const st = A.t.stone, cc = A.t.conc, nm = A.t.stoneN; st.repeat.set(1 / 3.1, 1 / 3.1); nm.repeat.copy(st.repeat);
    this.wallMat = std({ map: st, normalMap: nm, normalScale: new THREE.Vector2(1.5, 1.5), roughness: .95 }, { uniforms: { cc: { value: cc }, nT: { value: this.noiseT } }, pars: `uniform sampler2D cc, nT; varying vec2 vRd; float gCon;`, vpars: `varying vec2 vRd;`, vert: `vRd = uv;`, frag: `
      gCon = step(.5, fract(floor(vRd.x / 60.) * .5 + .0)); vec3 cx = texture2D(cc, vec2(vRd.x / 4.2, vRd.y / 4.2)).rgb; float cap = smoothstep(3.99, 4.0, vRd.y); gCon = max(gCon, cap); diffuseColor.rgb = mix(diffuseColor.rgb, cx * (1. - .0 * cap), gCon);
      vec3 w1 = texture2D(nT, vRd * vec2(.05,.16)).rgb, w2 = texture2D(nT, vRd * .6).rgb; float mo = smoothstep(.50,.68, w1.r + w2.g * .22 - vRd.y * .035); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.13,.035) * (.6 + w2.r) + .03, mo * .5); diffuseColor.rgb *= 1. - .3 * uWet; diffuseColor.rgb *= smoothstep(-.35, .5, vRd.y) * .55 + .45;`, rough: `roughnessFactor = mix(.95, .5, uWet);`, norm: `normal = normalize(mix(normal, normalize(vNormal), gCon * .85));` });
    return this.wallMat;
  }
  mkRail() {
    return this.railMat = std({ color: 0xb9bec2, metalness: .85, roughness: .42, side: THREE.DoubleSide }, { uniforms: { nT: { value: this.noiseT } }, pars: `uniform sampler2D nT;`, frag: `float rs = texture2D(nT, vWPos.xz * .3 + vWPos.y).r; diffuseColor.rgb *= .62 + .6 * rs; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.12,.06), smoothstep(.62,.75,rs) * .5);` });
  }
  walls() {
    this.mkWall();
    const W = this.T.wallH; this.sweep(i => { const h = W[i]; return [[6.86, -.2, -.2], [6.92, h * .5, h * .5], [7.0, h, h], [7.0, h, 4.02], [7.42, h + .01, 4.4]]; }, this.wallMat, { flip: false });
    const T = this.T, gm = this.groundMat; const gy = (i, d) => { const x = T.px[i] + T.tz[i] * d, z = T.pz[i] - T.tx[i] * d; return this.ground(x, z, i); };
    this.sweep(i => { const y0 = T.py[i] - T.bank[i] * 7; return [[7.36, y0 + W[i] - .02], [8.2, gy(i, 8.2)], [9.4, gy(i, 9.4)], [11, gy(i, 11)], [13, gy(i, 13) - .1], [14.6, gy(i, 14.6) - .9]]; }, gm, { abs: true });
    this.sweep(i => { const y0 = T.py[i] + T.bank[i] * 7; return [[-14.6, gy(i, -14.6) - .9], [-13, gy(i, -13) - .1], [-11, gy(i, -11)], [-9.4, gy(i, -9.4)], [-8.2, gy(i, -8.2)], [-7.3, y0 - .12]]; }, gm, { abs: true });
    // W kirişli bariyer
    const metal = this.mkRail();
    const rp = [[0, .44], [.05, .47], [.07, .53], [.015, .58], [.015, .62], [.07, .67], [.05, .73], [0, .76]]; this.sweep(() => rp.map(([o, y]) => [-WALL_OUT - .10 + o, y, y]), metal);
  }

  // ---------- yerleştirme
  inst(name, geo, mat, list, { shadow = true, far = 1e9, receive = true, cell = 120, lod = null } = {}) {
    const by = new Map(); for (const m of list) { const k = Math.floor(m.elements[12] / cell) + ',' + Math.floor(m.elements[14] / cell); (by.get(k) || by.set(k, []).get(k)).push(m); }
    for (const [, l] of by) { const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((m, i) => { im.setMatrixAt(i, m); if (m.c) im.setColorAt(i, m.c); }); im.castShadow = shadow; im.receiveShadow = receive; im.computeBoundingSphere(); im.matrixAutoUpdate = false; this.scene.add(im); this.cells.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius, far, shadow, geo, lod }); }
  }
  plants() {
    const F = this.F = makeFoliage(), T = this.T, r = this.r, L = {}, trees = {}, col = new THREE.Color(); const tree = (k, x, y, z, s, tilt = 0) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y - .25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .5) * tilt, r() * 6.28, (r() - .5) * tilt)), new THREE.Vector3(s, s * (.94 + r() * .14), s)); const q = r(), v = .86 + r() * .22; k[0] === 'c' && k[1] === 'h' ? col.setRGB(v * 1.03, v * (.86 + q * .16), v * (.90 + q * .12)) : k === 'ma0' ? col.setRGB(v * (.95 + q * .35), v * 1.05, v * .8) : col.setRGB(v * (.75 + q * .3), v * (.85 + q * .12), v * .85); (trees[k] || (trees[k] = [])).push({ m, s, c: col.clone() }); }, ch = () => 'ch' + [0, 1, 2, 3, 3][r() * 5 | 0]; const add = (k, x, y, z, s, sy = s, tilt = 0) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .5) * tilt, r() * 6.28, (r() - .5) * tilt)), new THREE.Vector3(s, sy, s)); (L[k] || (L[k] = [])).push(m); };
    const pt = (s, d) => { const p = T.at(s, d); const g = Math.abs(d) < 13 ? this.ground(p.x, p.z, p.i) : this.gridY(p.x, p.z); return [p.x, g, p.z]; };
    const free = (x, z, i, min) => { const o = {}; T.locate(x, z, -1, o); return Math.abs(o.d) > min; };
    const LN = T.length, grove = s => this.n2(s * 1.0, 40, .55);
    // yol kenarı kirazları: yukarı yamaçta sık sıra, uçurum tarafında öbekler
    for (let s = 4; s < LN; s += 5.2) { const g = grove(s); if (g > .43 && r() < .93) { const d = 9.8 + r() * 4.4, [x, y, z] = pt(s + r() * 3, d); tree(ch(), x, y, z, .82 + r() * .42, .12); } if (g > .47 && r() < .62) { const [x, y, z] = pt(s, 17 + r() * 16); tree(ch(), x, y, z, .85 + r() * .5, .12); } if (this.n2(s, 90, .5) > .53 && r() < .7) { const [x, y, z] = pt(s, -(9.8 + r() * 5)); tree(ch(), x, y, z, .72 + r() * .35, .15); } }
    // orman
    for (let q = 0; q < 2600; q++) { const s = r() * LN, up = r() < .66, d = up ? 14 + Math.pow(r(), 1.2) * 105 : -(15 + r() * 62), [x, y, z] = pt(s, d); if (y < this.lake + 3 || !free(x, z, 0, 12.5)) continue; const k = this.n2(x, z, .22); if (k > .52) tree('ce0', x, y, z, .7 + r() * .62, .04); else if (k > .45 && r() < .8) tree('ma0', x, y, z, .8 + r() * .6, .1); else if (r() < .55) tree(ch(), x, y, z, .8 + r() * .5, .1); }
    for (let s = 0; s < LN; s += 1.05) { const n1 = this.n2(s, 10, 1.7); for (let k = 0; k < 2; k++) if (r() < .72) { const up = r() < .62, d = up ? 7.75 + Math.pow(r(), 1.6) * 9 : -(8.1 + Math.pow(r(), 1.5) * 9), [x, y, z] = pt(s + r(), d); const z0 = .55 + r() * .95; add((n1 > .52 ? 'dry' : 'bush') + (r() * 3 | 0), x, y - .12, z, z0, z0 * (.7 + r() * .5), .2); } for (let k = 0; k < 8; k++) { const up = r() < .58, d = up ? 7.45 + Math.pow(r(), 1.4) * 9 : -(7.1 + Math.pow(r(), 1.3) * 7), [x, y, z] = pt(s + r(), d); add('grass' + (r() * 2 | 0), x, y - .05, z, .8 + r() * .7, .7 + r() * .9, .12); } if (r() < .5) { const [x, y, z] = pt(s + r(), r() < .7 ? 7.7 + r() * 7 : -(7.6 + r() * 5)); const q = .9 + r() * .9; add('fern' + (r() * 4 | 0), x, y - .04, z, q, q, .3); } }
    for (const k in L) { const t = k.slice(0, -1), v = +k.slice(-1); if (t === 'bush' || t === 'dry') this.inst(k, F[t][v], F.M.plant, L[k], { far: 170, cell: 90 }); else if (t === 'grass') this.inst(k, F.grass[v], F.M.grass, L[k], { shadow: false, far: 85, cell: 60 }); else if (t === 'fern') this.inst(k, F.ferns[v], F.M.fern, L[k], { shadow: false, far: 70, cell: 60 }); }
    this.forest = new Forest(this.scene, F.species, trees);
    // kayalar: taranmış altı kaya
    const rm = std({ map: A.t.rock, normalMap: A.t.rockN, normalScale: new THREE.Vector2(1.2, 1.2), vertexColors: true, roughness: .92 }, { frag: `diffuseColor.rgb *= vec3(.92, .95, 1.) * (1. - .35 * uWet);`, rough: `roughnessFactor = mix(.92, .45, uWet);` }), rl = [[], [], [], [], [], []]; for (let i = 0; i < 420; i++) { const [x, y, z] = pt(r() * LN, r() < .8 ? 8.6 + r() * 16 : -(9 + r() * 10)); const s = .3 + Math.pow(r(), 3) * 1.9; rl[i % 6].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + s * .12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .5) * .7, r() * 6.28, (r() - .5) * .7)), new THREE.Vector3(s, s, s))); } rl.forEach((l, i) => this.inst('rock' + i, F.rocks[i], rm, l, { far: 260, cell: 200 }));
  }

  at(s, d, y = 0, ry = 0, sc = 1) { const T = this.T, p = T.at(s, d); const yy = Math.abs(d) < 7.1 ? p.y : Math.min(this.ground(p.x, p.z, p.i), p.y + 6); return new THREE.Matrix4().compose(new THREE.Vector3(p.x, yy + y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw + ry), new THREE.Vector3(sc, sc, sc)); }
  put(g, m, mat) { const me = new THREE.Mesh(g, mat); me.applyMatrix4(m); me.castShadow = me.receiveShadow = true; this.scene.add(me); return me; }
  mats0() { // parlak köşe rengi > 1.2 = ışık
    this.vcm = vc(); this.red = vc({ roughness: .5 }); this.glowMat = vc({ roughness: .6 }, { emis: `totalEmissiveRadiance += diffuseColor.rgb * smoothstep(1.2, 1.5, vColor.r) * mix(.55, 3.2, uNight);` });
  }
  props() {
    this.mats0();
    this.posts();
    this.poles();
    this.streetLamps();
    this.chevrons();
    this.torii();
    this.lanterns();
    this.vending();
    this.mirrors();
  }

  // bariyer direkleri + reflektör
  posts() {
    const T = this.T, S = this.scene, LN = T.length, at = (...a) => this.at(...a), put = (...a) => this.put(...a), glow = this.glowMat, red = this.red;
    { const l = []; for (let s = 0; s < LN; s += 4) l.push(at(s, -WALL_OUT - .17)); this.inst('post', merge([paint(cyl(.055, .055, 1.0, 0, .3, 0, 8), .55, .56, .58), paint(box(.03, .09, .06, .11, .84, 0), 1.6, .75, .2), paint(box(.05, .06, .03, .04, .82, 0), .5, .5, .5)]), glow, l, { far: 200 }); }
  }
  // elektrik direkleri ve teller
  poles() {
    const T = this.T, S = this.scene, LN = T.length, at = (...a) => this.at(...a), put = (...a) => this.put(...a), glow = this.glowMat, red = this.red;
    { const l = [], wp = [], D = 9.2, tops = []; const N = Math.round(LN / 44); for (let i = 0; i < N; i++) { const s = i / N * LN, m = at(s, D); l.push(m); tops.push([m, T.at(s, D)]); }
      const g = merge([paint(cyl(.17, .11, 9.6, 0, 4.5, 0, 9), .40, .35, .30), paint(cyl(.176, .172, 1.5, 0, 1.2, 0, 9), .95, .52, .05), paint(box(1.9, .1, .1, 0, 8.6, 0), .3, .28, .26), paint(box(1.4, .09, .09, 0, 7.9, 0), .3, .28, .26), paint(cyl(.22, .22, .7, .32, 7.2, 0, 10), .5, .52, .54), ...[-.85, -.3, .3, .85].map(x => paint(cyl(.05, .03, .18, x, 8.74, 0, 6), .9, .9, .88))]); this.inst('pole', g, vc(), l, { far: 420 });
      const v = new THREE.Vector3(); for (let i = 0; i < N; i++) { const a = tops[i][0], b = tops[(i + 1) % N][0]; for (const [x, y] of [[-.85, 8.8], [-.3, 8.8], [.3, 8.8], [.85, 8.8], [-.6, 7.9], [.6, 7.9]]) { const p = new THREE.Vector3(x, y, 0).applyMatrix4(a), q = new THREE.Vector3(x, y, 0).applyMatrix4(b); let o = p; for (let k = 1; k <= 10; k++) { const t = k / 10; v.lerpVectors(p, q, t); v.y -= 4 * t * (1 - t) * (.9 + x * .2); wp.push(o.x, o.y, o.z, v.x, v.y, v.z); o = v.clone(); } } }
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); S.add(new THREE.LineSegments(g2, patch(new THREE.LineBasicMaterial({ color: 0x14100f })))); }
  }
  // sokak lambaları
  streetLamps() {
    const T = this.T, S = this.scene, LN = T.length, at = (...a) => this.at(...a), put = (...a) => this.put(...a), glow = this.glowMat, red = this.red;
    { const l = []; for (let s = 38; s < LN - 20; s += 78) { l.push(at(s, -7.35)); const p = T.at(s, -5.3); this.lamps.push(new THREE.Vector3(p.x, p.y + 6.2, p.z)); }
      const g = [paint(cyl(.08, .055, 6.4, 0, 3, 0, 8), .42, .43, .42)]; for (let i = 0; i < 6; i++) { const a = i / 6 * 1.5, b = (i + 1) / 6 * 1.5; g.push(paint(box(.42, .06, .06, .2 + i * .34, 6.2 + Math.sin((a + b) / 2) * .42, 0, 0, 0, Math.cos(a) * .5), .42, .43, .42)); } g.push(paint(box(.62, .1, .24, 2.1, 6.62, 0), .4, .4, .4), paint(box(.5, .04, .18, 2.1, 6.55, 0), 1.7, 1.25, .72)); this.inst('lamp', merge(g), glow, l, { far: 420 }); }
  }
  // viraj okları
  chevrons() {
    const T = this.T, S = this.scene, LN = T.length, at = (...a) => this.at(...a), put = (...a) => this.put(...a), glow = this.glowMat, red = this.red;
    { const c = canvas(256, 256, g => { g.fillStyle = '#f0a512'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#1a1208'; g.lineWidth = 9; g.strokeRect(9, 9, 238, 238); g.fillStyle = '#17120c'; g.beginPath(); g.moveTo(66, 44); g.lineTo(120, 44); g.lineTo(196, 128); g.lineTo(120, 212); g.lineTo(66, 212); g.lineTo(142, 128); g.fill(); });
      const t = tex(c), m = std({ map: t, roughness: .5, side: THREE.DoubleSide }, { emis: `totalEmissiveRadiance += diffuseColor.rgb * .35 * uNight;` }); const pl = new THREE.PlaneGeometry(.82, .82), left = [], right = [], posts = []; let last = -99;
      for (let i = 0; i < T.n; i++) { const c = T.curv[i], s = i * T.ds; if (Math.abs(c) > 1 / 62 && s - last > 9) { last = s; const L = c > 0, d = L ? -7.15 : 7.35, mm = at(s, d, L ? 1.45 : .75, Math.PI + (L ? .35 : -.35)); (L ? left : right).push(mm); posts.push(at(s, d, 0)); } }
      const flip = pl.clone(); { const u = flip.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } this.inst('chevL', flip, m, left, { far: 260 }); this.inst('chevR', pl, m, right, { far: 260 }); this.inst('chevP', cyl(.03, .03, 1.5, 0, .7, -.02, 6), this.railMat, posts, { far: 200 }); }
  }
  // torii
  torii() {
    const T = this.T, S = this.scene, LN = T.length, at = (...a) => this.at(...a), put = (...a) => this.put(...a), glow = this.glowMat, red = this.red;
    const tm = std({ map: A.t.torii, normalMap: A.t.toriiN, roughnessMap: A.t.toriiM, metalnessMap: A.t.toriiM, metalness: 1, roughness: .85 }, { frag: `diffuseColor.rgb *= 1.12;` });
    for (const s of [16, LN * .36, LN * .69]) { const p = T.at(s, 0), m = new THREE.Matrix4().makeRotationY(p.yaw).setPosition(p.x, p.y - .25, p.z); put(A.g.to0, m, tm);
      const L = []; for (const e of [-9, 9, 26, 44]) for (const d of [7.9]) L.push(at(s + e, d, -.05)); const st = [.42, .40, .36]; this.inst('toro', merge([paint(cyl(.42, .36, .25, 0, .12, 0, 6), ...st), paint(cyl(.16, .14, 1.0, 0, .7, 0, 10), ...st), paint(cyl(.22, .4, .2, 0, 1.28, 0, 6), ...st), paint(box(.36, .34, .36, 0, 1.55, 0), 1.6, .85, .32), paint(cyl(.62, .12, .34, 0, 1.9, 0, 6), ...st), paint(new THREE.SphereGeometry(.1, 8, 6).translate(0, 2.12, 0), ...st)]), glow, L, { far: 240 }); }
  }
  // fener dizileri
  lanterns() {
    const T = this.T, S = this.scene, LN = T.length, at = (...a) => this.at(...a), put = (...a) => this.put(...a), glow = this.glowMat, red = this.red;
    { const l = []; for (const s0 of [16, LN * .36, LN * .69]) for (let k = 0; k < 4; k++) { const s = s0 + 24 + k * 17, a = at(s, 7.6), b = at(s, -7.2), y = T.at(s, 0).y + 5.6; const pts = []; const A = new THREE.Vector3().setFromMatrixPosition(a), Bv = new THREE.Vector3().setFromMatrixPosition(b); put(paint(cyl(.05, .04, y - A.y + .1, 0, (y - A.y) / 2, 0, 6), .25, .2, .17), a, red); put(paint(cyl(.05, .04, y - Bv.y + .1, 0, (y - Bv.y) / 2, 0, 6), .25, .2, .17), b, red); let o = null; for (let i = 0; i <= 14; i++) { const t = i / 14, p = A.clone().lerp(Bv, t); p.y = y - 4 * t * (1 - t) * .7; if (o) pts.push(o.x, o.y, o.z, p.x, p.y, p.z); o = p; if (i && i < 14 && i % 2 === 0) l.push(new THREE.Matrix4().makeTranslation(p.x, p.y - .3, p.z)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); S.add(new THREE.LineSegments(g, patch(new THREE.LineBasicMaterial({ color: 0x14100f })))); }
      const s = new THREE.SphereGeometry(.23, 14, 12); s.scale(1, 1.18, 1); this.inst('lan', merge([paint(s, 1.6, .74, .56), paint(cyl(.1, .1, .05, 0, .28, 0, 10), .06, .05, .05), paint(cyl(.1, .1, .05, 0, -.28, 0, 10), .06, .05, .05)]), glow, l, { far: 300 }); }
  }
  // otomatlar: alçak bordürlü iki düzlükte
  vending() {
    const T = this.T, S = this.scene, LN = T.length, at = (...a) => this.at(...a), put = (...a) => this.put(...a), glow = this.glowMat, red = this.red;
    { const spots = []; for (let i = 0; i < T.n && spots.length < 3; i += 3) { if (T.wallH[i] < .8 && Math.abs(T.curv[i]) < .006 && (!spots.length || i - spots.at(-1) > 220)) spots.push(i); }
      const fm = blue => std({ map: A.t.vending, roughness: .3 }, { key: 'ven' + blue, frag: blue ? `diffuseColor.rgb = diffuseColor.bgr;` : '', emis: `totalEmissiveRadiance += diffuseColor.rgb * mix(.12, 1.5, uNight);` }), F = [fm(0), fm(1)], sd = ['#b01a14', '#14379c'].map(b => vc({ vertexColors: false, color: b, roughness: .4 }));
      for (const i of spots) [0, 1, 0].forEach((q, k) => { const m = at(i * T.ds + k * 1.3, 8.1, .0); put(box(.80, 1.94, 1.14, 0, .98, 0), m, sd[q]); const f = new THREE.PlaneGeometry(1.14, 1.98); f.rotateY(-Math.PI / 2); f.translate(-.41, .99, 0); put(f, m, F[q]); }); }
  }
  // viraj aynaları
  mirrors() {
    const T = this.T, S = this.scene, LN = T.length, at = (...a) => this.at(...a), put = (...a) => this.put(...a), glow = this.glowMat, red = this.red;
    { let last = -99; const mm = new THREE.MeshStandardMaterial({ metalness: 1, roughness: .16, color: 0xdfe6ea }); for (let i = 0; i < T.n; i++) if (Math.abs(T.curv[i]) > 1 / 36 && i - last > 60) { last = i; const L = T.curv[i] > 0; const m = at(i * T.ds, L ? -7.3 : 7.5, 0, Math.PI); put(merge([paint(cyl(.05, .05, 3.0, 0, 1.5, 0, 8), 1.0, .38, .04), paint(cyl(.52, .52, .1, 0, 2.95, -.03, 28, Math.PI / 2), 1.0, .38, .04)]), m, red); const sp = new THREE.SphereGeometry(1.4, 24, 12, 0, 6.3, 0, .34); sp.rotateX(Math.PI / 2); sp.translate(0, 2.95, -1.32 + .05); put(sp, m, mm); } }
  }

  // ---------- göl, uzak dağlar, karlı zirve
  far() { this.water(); this.ring(1050, 170, 1, [.055, .085, .035]); this.ring(1500, 300, 2, [.05, .075, .05]); this.ring(2050, 430, 3, [.06, .078, .075]); this.fuji(); }
  water() { const LAKE = this.lake; const wm = this.lakeMat = std({ color: 0x0d2230, roughness: .16, metalness: .0, envMapIntensity: 1.6 }, { uniforms: { nT: { value: this.noiseT } }, pars: 'uniform sampler2D nT;', norm: `{ vec2 p = vWPos.xz * .011; vec2 a = texture2D(nT, p + uTime * .004).rg - .5, b = texture2D(nT, p * 3.7 - uTime * .007).gb - .5; float at = 1. / (1. + length(vFogRay) * .006); vec3 wn = normalize(vec3((a.x + b.x * .8) * at, 5., (a.y + b.y * .8) * at)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }` });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(2600, 48).rotateX(-Math.PI / 2), wm); lake.position.y = LAKE; this.scene.add(lake);
  }
  ring(R, H, seed, c, base = .0) { const LAKE = this.lake, mt = this.mt ||= std({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }, {}); const n = 220, P = [], C = [], I = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, q = this.n2(Math.cos(a) * 40 + seed * 9, Math.sin(a) * 40 + seed * 5, 1.0), q2 = this.n2(Math.cos(a) * 160 + seed, Math.sin(a) * 160, 1.1); const q3 = this.n2(i * 9 + seed * 31, 7, 1.0), h = H * (base + Math.pow(q, 1.7) * 1.7 + (q2 - .4) * .5 + (q3 - .5) * .22 + .06); for (let k = 0; k < 5; k++) { const t = k / 4, rr = R + t * H * 1.7 + (this.n2(i * 3 + seed * 40, k * 30, 1) - .5) * 60 * t; P.push(Math.cos(a) * rr, LAKE - 3 + h * Math.pow(t, .85), Math.sin(a) * rr); const s = .8 + .4 * this.n2(i * 5, k * 50 + seed, 1); C.push(c[0] * s, c[1] * s, c[2] * s); } if (i) for (let k = 0; k < 4; k++) { const A = (i - 1) * 5 + k, B = i * 5 + k; I.push(A, A + 1, B, B, A + 1, B + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mt); m.frustumCulled = false; this.scene.add(m); }
  fuji(pos = [-900, 212, -3050]) {
    const g = new THREE.ConeGeometry(1500, 1050, 96, 40, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (y + 525) / 1050, rr = 40 + 1500 * Math.pow(1 - t, 1.38) + 0, a = Math.atan2(z, x), w = 1 + (this.n2(Math.cos(a) * 60 + 50, Math.sin(a) * 60 + 50, 1) - .5) * .22 * (1 - t); p.setXYZ(i, Math.cos(a) * rr * w, y + (t > .985 ? (this.n2(Math.cos(a) * 30 + 40, Math.sin(a) * 30 + 40, 1) - .8) * 46 : 0), Math.sin(a) * rr * w); } g.computeVertexNormals();
    const fuji = new THREE.Mesh(g, std({ color: 0x4a5066, roughness: 1 }, { uniforms: { nT: { value: this.noiseT } }, pars: 'uniform sampler2D nT;', frag: `{ float a = atan(vOPos.z, vOPos.x); float st = texture2D(nT, vec2(a * 1.9, .2)).r + .4 * texture2D(nT, vec2(a * 9., vOPos.y * .0006)).g; float sn = smoothstep(190., 330., vOPos.y + (st - .7) * 520.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93,.95,1.), sn); }`, end: `gl_FragColor.rgb = mix(uFogA * 1.15, gl_FragColor.rgb, .72); vec3 keep = gl_FragColor.rgb;`, last: `gl_FragColor.rgb = mix(gl_FragColor.rgb, keep, .55 * smoothstep(-260., 160., vOPos.y) * (1. - uWet));` })); fuji.position.set(...pos); fuji.scale.set(1.12, .62, 1.12); fuji.frustumCulled = false; this.scene.add(fuji);
  }

  update(dt, cam, focus) {
    G.uTime.value += dt; const d = G.uSunDir.value; // gölge kamerası aracın önünü izler, texel'e oturur
    const f = this._f || (this._f = new THREE.Vector3()), dir = this._d || (this._d = new THREE.Vector3()); cam.getWorldDirection(dir); dir.y = 0; dir.normalize(); f.copy(focus).addScaledVector(dir, this.shR * .55); const tx = this.shR * 2 / 2048 * 4; f.x = Math.round(f.x / tx) * tx; f.y = Math.round(f.y / tx) * tx; f.z = Math.round(f.z / tx) * tx; this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(d, 210); this.sun.target.updateMatrixWorld();
    this.forest?.update(cam); const c = cam.position; for (const o of this.cells) { const q = Math.hypot(o.c.x - c.x, o.c.z - c.z) - o.r; o.m.visible = q < (LITE && o.far < 200 ? o.far * .7 : o.far); o.m.castShadow = o.shadow && q < (LITE ? 80 : 125); if (o.lod) { o.m.geometry = q > 85 ? o.lod : o.geo; o.m.receiveShadow = q < 130; } }
    if (this.M.tunnel) { const [a, b] = this.M.tunnel, s = this.s ?? 0; this.tun += ((s > a - 6 && s < b + 2 ? 1 : 0) - this.tun) * Math.min(1, dt * 5); const k = 1 - .72 * this.tun; this.top.environmentIntensity = this.envI * k; this.hemi.intensity = this.hemI * k; }
    if (G.uNight.value && this.lamps.length) { const a = this.lamps.map(p => [p.distanceToSquared(focus), p]).sort((x, y) => x[0] - y[0]); this.lampL.forEach((l, i) => { if (!a[i]) return; l.position.copy(a[i][1]); l.intensity = 95 * Math.max(0, 1 - Math.sqrt(a[i][0]) / 130); }); }
  }
}
