// Ortak uniform'lar, malzeme yaması (atmosfer sisi, rüzgâr, ıslak zemin) ve prosedürel dokular.
import * as THREE from 'three';
import { rng } from './track.js';

export const G = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uFogA: { value: new THREE.Color() }, uFogB: { value: new THREE.Color() }, uFogD: { value: 0.0016 }, uWet: { value: 0 }, uNight: { value: 0 }, uGlow: { value: 0 },
  uCar: { value: new THREE.Vector4() }, uWind: { value: 1 },
};

const FOG_V = `vec3 fogWorldRay = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz; vFogRay = fogWorldRay;`;
const FOG_F = `{ float fd = length(vFogRay); vec3 fr = vFogRay / fd; float fh = clamp(1.0 - (cameraPosition.y + vFogRay.y + 45.0) / 150.0, 0.0, 1.0);
  float f = 1.0 - exp(-pow(fd * uFogD * (1.0 + fh * 1.3), 1.25)); float sg = pow(max(dot(fr, uSunDir), 0.0), 6.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uFogA, uFogB, sg), f); }`;

// opt: {wind, leaf, vert, vpars, frag, pars, rough, end, key}
export function patch(mat, opt = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, G, opt.uniforms || {});
    const head = `uniform float uTime, uWet, uNight, uGlow, uWind, uFogD; uniform vec3 uSunDir, uSunCol, uFogA, uFogB; uniform vec4 uCar; varying vec3 vFogRay; varying vec3 vWPos; varying vec3 vOPos; varying vec3 vONor;\n`;
    sh.vertexShader = head + (opt.vpars || '') + '\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nvONor = objectNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvOPos = position;\n${opt.vert || ''}`)
      .replace('#include <fog_vertex>', `${FOG_V}
        vec4 wpP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        wpP = instanceMatrix * wpP;
        #endif
        vWPos = (modelMatrix * wpP).xyz;`);
    let fs = (opt.cheap ? '#undef SHADOWMAP_TYPE_PCF_SOFT\n#undef SHADOWMAP_TYPE_PCF\n' : '') + head + (opt.pars || '') + '\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${opt.clip || ''}`)
      .replace('#include <fog_fragment>', `${opt.end || ''}\n${FOG_F}\n${opt.last || ''}`);
    if (opt.frag) fs = fs.replace('#include <color_fragment>', `#include <color_fragment>\n${opt.frag}`);
    if (opt.rough) fs = fs.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${opt.rough}`);
    if (opt.metal) fs = fs.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${opt.metal}`);
    if (opt.emis) fs = fs.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${opt.emis}`);
    if (opt.norm) fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${opt.norm}`);
    sh.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => opt.key || JSON.stringify([opt.vert, opt.vpars, opt.frag, opt.pars, opt.rough, opt.metal, opt.emis, opt.norm, opt.end, opt.last, opt.clip]);
  return mat;
}
export const std = (p, o) => patch(new THREE.MeshStandardMaterial(p), o);

export const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<4;i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
`;

export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export const made = []; // haritanın ürettiği dokular; harita değişince bırakılır
export function tex(c, o = {}) {
  const t = new THREE.CanvasTexture(c); made.push(t); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = o.aniso ?? 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.generateMipmaps = true; return t;
}
// döşenebilir değer gürültüsü alanı
export function noiseField(n, seed, octs = 5, base = 4) {
  const out = new Float32Array(n * n); let amp = 0.5, f = base, tot = 0;
  for (let o = 0; o < octs; o++) {
    const r = rng(seed + o * 77), g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < n; y++) { const v = y / n * f, y0 = v | 0, y1 = (y0 + 1) % f; let fy = v - y0; fy = fy * fy * (3 - 2 * fy); for (let x = 0; x < n; x++) { const u = x / n * f, x0 = u | 0, x1 = (x0 + 1) % f; let fx = u - x0; fx = fx * fx * (3 - 2 * fx); out[y * n + x] += amp * ((g[y0 * f + x0] * (1 - fx) + g[y0 * f + x1] * fx) * (1 - fy) + (g[y1 * f + x0] * (1 - fx) + g[y1 * f + x1] * fx) * fy); } }
    tot += amp; amp *= 0.55; f *= 2; if (f > n) break;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
export function normalFrom(field, n, k) {
  return canvas(n, n, (g) => { const im = g.createImageData(n, n), d = im.data; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, a = field[y * n + (x + 1) % n] - field[y * n + (x + n - 1) % n], b = field[((y + 1) % n) * n + x] - field[((y + n - 1) % n) * n + x]; let nx = -a * k, ny = b * k, nz = 1; const l = Math.hypot(nx, ny, nz); d[i * 4] = (nx / l * .5 + .5) * 255; d[i * 4 + 1] = (ny / l * .5 + .5) * 255; d[i * 4 + 2] = (nz / l * .5 + .5) * 255; d[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); });
}
// basit geometri birleştirici (position, normal, uv, color)
export function merge(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3).fill(1), I = new Uint32Array(ni); let v = 0, k = 0;
  for (const g of list) { const a = g.attributes, c = a.position.count; P.set(a.position.array.subarray(0, c * 3), v * 3); if (a.normal) N.set(a.normal.array.subarray(0, c * 3), v * 3); if (a.uv) U.set(a.uv.array.subarray(0, c * 2), v * 2); if (a.color) C.set(a.color.array.subarray(0, c * 3), v * 3); if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v; else for (let i = 0; i < c; i++) I[k++] = i + v; v += c; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setIndex(new THREE.BufferAttribute(I, 1)); return o;
}
export function paint(g, r, gg, b) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
export const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
export const cyl = (r0, r1, h, x = 0, y = 0, z = 0, seg = 10, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
