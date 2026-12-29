// Bitkiler: indirilen ağaç modelleri (üç ayrıntı kademesi), taranmış ot/çalı kartları ve eğreltiler.
import * as THREE from 'three';
import { rng } from './track.js';
import { patch, merge } from './shared.js';
import { A } from './assets.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// yıldız biçiminde dizilmiş dikey kartlar; uv: [u0,v0,u1,v1] (v aşağı doğru)
function star(n, w, h, uvs, seed, lean = .12, spread = .12) {
  const r = rng(seed), P = [], N = [], U = [], C = [], I = [], e = new THREE.Euler(), q = new THREE.Quaternion(), v = V();
  for (let i = 0; i < n; i++) { const [u0, v0, u1, v1] = uvs[i % uvs.length], fl = r() < .5, s = .85 + r() * .3; q.setFromEuler(e.set((r() - .5) * lean * 2, i / n * Math.PI + (r() - .5) * .4, 0)); const o = V((r() - .5) * spread * w, 0, (r() - .5) * spread * w);
    [[-w / 2, 0, 0, 1], [w / 2, 0, 1, 1], [w / 2, h, 1, 0], [-w / 2, h, 0, 0]].forEach(([x, y, a, b]) => { v.set(x * s, y * s, 0).applyQuaternion(q).add(o); P.push(v.x, v.y, v.z); const nn = V(v.x * .9, .55 + y * .5, v.z * .9).normalize(); N.push(nn.x, nn.y, nn.z); const uu = fl ? 1 - a : a; U.push(u0 + (u1 - u0) * uu, v0 + (v1 - v0) * b); const t = y ? 1 : .42; C.push(t, t, t); }); const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const FROST = `{ float sl = dot(diffuseColor.rgb, vec3(.3, .6, .1)); float sn = smoothstep(-.1, .75, vONor.y + .22 * sin(vWPos.x * 1.7 + vWPos.y * 2.3) * sin(vWPos.z * 1.9 + vWPos.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .87, .97) * (.55 + .6 * vColor.r), sn * SNK); }`;
const RIME = `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .87, .97) * (.50 + .55 * vColor.r) * (.9 + .25 * sl0(diffuseColor.rgb)), .9);`;
export function makeFoliage(style) {
  const leafMat = (map, o = {}) => {
    const sway = `{ vec4 iw = vec4(0.0);\n#ifdef USE_INSTANCING\n iw = instanceMatrix[3];\n#endif\n float ph = iw.x * 0.21 + iw.z * 0.17; float am = ${(o.sway ?? .035).toFixed(3)} * uWind * max(position.y, 0.0) * 0.35;
      transformed.x += (sin(uTime * 1.3 + ph + position.y * .5) + .5 * sin(uTime * 3.1 + ph * 2.0 + position.x * 2.0)) * am; transformed.z += cos(uTime * 1.1 + ph + position.x) * am * .7;
      ${o.push ? `vec3 wp = iw.xyz; vec2 dv = wp.xz - uCar.xz; float dl = length(dv); float pf = smoothstep(5.0, 1.5, dl) * min(uCar.w * .05, 1.0); transformed.x += dv.x / max(dl, .1) * pf * position.y * .8; transformed.z += dv.y / max(dl, .1) * pf * position.y * .8;` : ''} }`;
    const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: o.at ?? .42, alphaToCoverage: true, vertexColors: true, color: o.color ?? 0xffffff }), W = map.image.width.toFixed(1);
    return patch(m, { cheap: 1, key: 'leaf' + W + (o.sway ?? '') + (o.push ? 'p' : '') + (o.back ?? '') + (o.mul ?? '') + (o.pink ?? '') + (o.snow ?? '') + (o.rime ?? ''), vert: sway, norm: 'normal = normalize(vNormal);',
      // uzakta küçülen dokuda yaprak kaplaması korunur
      frag: `{ vec2 tc = vMapUv * ${W}; vec2 dx = dFdx(tc), dy = dFdy(tc); float ml = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))); diffuseColor.a = min(1., diffuseColor.a * (1. + ml * .34)); diffuseColor.rgb *= ${(o.mul ?? 1).toFixed(2)}${o.pink ? ' * vec3(1., .95, 1.16)' : ''}; }${o.rime ? RIME.replace('sl0(diffuseColor.rgb)', 'dot(diffuseColor.rgb, vec3(.33))') : ''}${o.snow ? FROST.replace('SNK', o.snow.toFixed(2)) : ''}`,
      end: `{ vec3 fr0 = normalize(vFogRay); float bl = pow(max(dot(fr0, uSunDir), 0.0), 3.0); float ao = vColor.r; gl_FragColor.rgb += diffuseColor.rgb * uSunCol * (bl * ${(o.back ?? .55).toFixed(2)} * ao + .06 * ao); }` });
  };
  const wood = (map, c) => patch(new THREE.MeshLambertMaterial({ map, color: c, vertexColors: true }), { key: 'wood', cheap: 1 });
  const kar = style === 'kar', t = A.t, g = A.g, M = { sakura: leafMat(t.blossom, kar ? { sway: .012, back: .30, mul: 1.1, at: .4, rime: 1 } : style === 'sonbahar' ? { sway: .03, back: 1.1, mul: 1.3, at: .4 } : { sway: .03, back: .75, mul: 1.25, at: .4, pink: 1 }), leaf: leafMat(t.leaf, { sway: .018, back: kar ? .2 : .45, mul: 1.15, snow: kar ? .8 : 0 }), plant: leafMat(t.plants, { sway: .07, back: .5, mul: 1.35, snow: kar ? .75 : 0 }), grass: leafMat(t.plants, { sway: .22, back: .55, push: 1, at: .36, mul: 1.75 }), fern: leafMat(t.fern, { sway: .1, back: .5, at: 0, push: 1 }) }; M.fern.alphaTest = 0; M.fern.alphaToCoverage = false;
  const bark = wood(t.bark, 0x9c8a80), pine = wood(t.pine, 0x9a8f84);
  const sp = (n, leaf, wd, near) => ({ leaf: [0, 1, 2].map(i => g[n + 'l' + i]), wood: [0, 1, 2].map(i => g[n + 'w' + i]), lm: leaf, wm: wd, near });
  const e = .004, bu = [[e, .25 + e, .5 - e, .75 - e], [.5 + e, .25 + e, 1 - e, .75 - e]], sh = [[e, .75 + e, .5 - e, 1 - e]], fl = [[.5 + e, .75 + e, 1 - e, 1 - e]], ga = [[e, e, .5 - e, .25 - e], [.5 + e, e, 1 - e, .25 - e]];
  return {
    M, ferns: [0, 1, 2, 3].map(i => g['fe' + i]), rocks: [0, 1, 2, 3, 4, 5].map(i => g['ro' + i]),
    species: { ch0: sp('ch0', M.sakura, bark, 42), ch1: sp('ch1', M.sakura, bark, 42), ch2: sp('ch2', M.sakura, bark, 42), ch3: sp('ch3', M.sakura, bark, 46), ce0: sp('ce0', M.leaf, pine, 60), ma0: sp('ma0', M.leaf, pine, 50) },
    bush: [star(4, 2.0, 1.75, bu, 3), star(4, 2.1, 1.7, [bu[1], bu[0]], 5), star(4, 2.2, 1.15, sh, 7)], dry: [star(4, 1.9, .95, fl, 9), star(4, 2.3, 1.2, sh, 11), star(4, 1.6, .85, fl, 13)],
    grass: [star(3, 1.25, .62, ga, 15, .2, .3), star(3, 1.35, .60, [ga[1], ga[0]], 17, .2, .3)],
  };
}
// Ağaç başına ayrıntı seçimi: yakındakiler tam model, uzaktakiler daha az dal kartı.
export class Forest {
  constructor(scene, species, lists) { // lists: {ch0:[{m:Matrix4,c:Color,s}]}
    this.S = []; this.k = 1; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere();
    for (const k in lists) { const D = species[k], L = lists[k], n = L.length, src = new Float32Array(n * 16), col = new Float32Array(n * 3), pos = new Float32Array(n * 4); const b = D.leaf[0].boundingSphere; L.forEach((o, i) => { o.m.toArray(src, i * 16); o.c.toArray(col, i * 3); pos[i * 4] = o.m.elements[12]; pos[i * 4 + 1] = o.m.elements[13] + b.center.y * o.s; pos[i * 4 + 2] = o.m.elements[14]; pos[i * 4 + 3] = (b.radius + 1) * o.s; });
      const lod = [0, 1, 2].map(i => { const im = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16).setUsage(THREE.DynamicDrawUsage), ic = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); const mk = (g, m, c) => { const o = new THREE.InstancedMesh(g, m, 1); o.instanceMatrix = im; if (c) o.instanceColor = ic; o.frustumCulled = false; o.castShadow = i < 2; o.receiveShadow = i < 2; o.matrixAutoUpdate = false; scene.add(o); return o; }; return { im, ic, l: mk(D.leaf[i], D.lm, 1), w: mk(D.wood[i], D.wm, 0) }; });
      this.S.push({ n, src, col, pos, lod, near: D.near }); }
  }
  update(cam) {
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const c = cam.position, sp = this.sp;
    for (const S of this.S) { const k = [0, 0, 0]; for (let i = 0; i < S.n; i++) { const p = S.pos, x = p[i * 4], y = p[i * 4 + 1], z = p[i * 4 + 2], d = Math.hypot(x - c.x, z - c.z); if (d > 95) { sp.center.set(x, y, z); sp.radius = p[i * 4 + 3]; if (!this.fr.intersectsSphere(sp)) continue; } const q = d < S.near * this.k ? 0 : d < 125 * this.k ? 1 : 2, L = S.lod[q], n = k[q]++, a = L.im.array, s = S.src; for (let e = 0; e < 16; e++) a[n * 16 + e] = s[i * 16 + e]; L.ic.array[n * 3] = S.col[i * 3]; L.ic.array[n * 3 + 1] = S.col[i * 3 + 1]; L.ic.array[n * 3 + 2] = S.col[i * 3 + 2]; }
      S.lod.forEach((L, q) => { const n = k[q]; L.l.count = L.w.count = n; L.l.visible = L.w.visible = n > 0; if (!n) return; for (const [a, z] of [[L.im, 16], [L.ic, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * z); a.needsUpdate = true; } }); }
  }
}
