// İndirilen doğa paketi: taranmış ağaç, kaya, eğrelti, torii geometrisi ile fotoğraf dokuları ve gökyüzleri.
import * as THREE from 'three';
import { shrink } from './device.js';
import { fetchBin } from './bin.js';
export const A = { g: {}, t: {} };
const TL = new THREE.TextureLoader();
async function tex(k, url, o = {}) { const t = await TL.loadAsync(url); t.colorSpace = o.lin ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.flipY = !!o.flip; t.anisotropy = o.an ?? 8; if (!o.clamp) t.wrapS = t.wrapT = THREE.RepeatWrapping; return A.t[k] = shrink(t, 1024); }
// seyreltilmiş kiraz dallarında kalan dev, kopuk üçgenleri ayıklar (dal üçgenlerinin bir kenarı hep kısadır)
function prune(P, I) { const K = [], e = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2]; if (Math.min(e(a, b), e(b, c), e(c, a)) < (Math.min(P[a * 3 + 1], P[b * 3 + 1], P[c * 3 + 1]) < .8 ? .45 : .30)) K.push(a, b, c); } return new I.constructor(K); }
function parse(buf) {
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
  for (const m of H) {
    const v = m.v, q = new Uint16Array(buf, o, v * 4), nn = new Int8Array(buf, o + v * 8, v * 4), u = new Uint16Array(buf, o + v * 12, v * 2); o += v * 16; const I = m.w === 32 ? new Uint32Array(buf, o, m.i) : new Uint16Array(buf, o, m.i); o += Math.ceil(m.i * m.w / 8 / 4) * 4;
    const P = new Float32Array(v * 3), N = new Float32Array(v * 3), U = new Float32Array(v * 2), C = new Float32Array(v * 3); for (let i = 0; i < v; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = m.lo[k] + q[i * 4 + k] / 65535 * (m.hi[k] - m.lo[k]); N[i * 3 + k] = nn[i * 4 + k] / 127; C[i * 3 + k] = q[i * 4 + 3] / 65535; } U[i * 2] = m.ul[0] + u[i * 2] / 65535 * (m.uh[0] - m.ul[0]); U[i * 2 + 1] = m.ul[1] + u[i * 2 + 1] / 65535 * (m.uh[1] - m.ul[1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(/^(ch\d|ma0)w[01]$/.test(m.n) ? prune(P, I) : I, 1)); g.computeBoundingSphere(); A.g[m.n] = g;
  }
}
const got = {}; const once = (k, f) => got[k] || (got[k] = f().catch(e => { delete got[k]; throw e; }));
// set 'sehir': yalnız asfalt ve beton; aksi halde bütün doğa paketi
export function loadAssets(set) { return Promise.all([once('yol', roads), set !== 'sehir' && once('doga', nature)]); }
const surf = k => [tex(k, 'tex/' + k + '_d.jpg', { flip: 1, an: k === 'road' ? 16 : 6 }), tex(k + 'N', 'tex/' + k + '_n.jpg', { lin: 1, flip: 1, an: k === 'road' ? 16 : 4 })];
const roads = () => Promise.all([...surf('road'), tex('conc', 'tex/conc_d.jpg', { flip: 1 })]);
function nature() {
  const n = 'nature/';
  return Promise.all([fetchBin(n + 'nature.json').then(parse),
    tex('blossom', n + 'blossom.webp', { clamp: 1 }), tex('leaf', n + 'leaf.webp', { clamp: 1 }), tex('plants', n + 'plants.webp', { clamp: 1 }), tex('bark', n + 'bark_d.jpg'), tex('pine', n + 'pine_d.jpg'), tex('rock', n + 'rock_d.jpg'), tex('rockN', n + 'rock_n.jpg', { lin: 1 }), tex('fern', n + 'fern_d.jpg'),
    tex('torii', n + 'torii_d.jpg'), tex('toriiN', n + 'torii_n.jpg', { lin: 1 }), tex('toriiM', n + 'torii_m.jpg', { lin: 1 }), tex('vending', n + 'vending.jpg', { flip: 1, clamp: 1 }),
    ...['grass', 'leaves', 'cliff', 'stone'].flatMap(surf)]);
}
const skies = {};
// gökyüzü: 4096 piksellik fotoğraf; +90° ile -10° arası, parlaklık x/(1+x) eğrisiyle sıkıştırılmış
export function loadSky(k) {
  return skies[k] || (skies[k] = TL.loadAsync('sky/' + k + '.jpg').then(t => {
    t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; const c = document.createElement('canvas'); c.width = 256; c.height = 100; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, 256, 100); const d = g.getImageData(0, 0, 256, 100).data;
    const avg = (e0, e1, f) => { const s = [0, 0, 0]; let n = 0; for (let y = 90 - e1; y < 90 - e0; y++) for (let x = 0; x < 256; x++) { if (f && !f(x / 256)) continue; for (let k = 0; k < 3; k++) { const v = Math.pow(d[(y * 256 + x) * 4 + k] / 255, 2.2); s[k] += Math.min(v / (1 - Math.min(v, .97)) / .35, 14); } n++; } return s.map(v => v / n); };
    return { t, avg };
  }).catch(e => { delete skies[k]; throw e; }));
}
