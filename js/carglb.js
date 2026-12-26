// İndirilen araba modelleri: cars/*.json dosyasını okur, malzemeleri kurar, tekerlek/far/stop/boya canlandırır.
// Dosya biçimi: "KARG", başlık uzunluğu, JSON başlık, sonra nicelenmiş köşe verileri (bkz. meshes[].o).
import { t } from './lang.js';
import * as THREE from 'three';
import { LITE, shrink } from './device.js';
import { G, patch, canvas, tex } from './shared.js';
import { fetchBin } from './bin.js';

export function parseBin(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x5247414b) throw new Error(t('h_bozuk')); const hl = dv.getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), B = 8 + hl, geo = {};
  for (const k in J.meshes) {
    const m = J.meshes[k], g = new THREE.BufferGeometry(), at = (T, i, n, s) => new THREE.BufferAttribute(new T(buf, B + m.o[i], n * s), s, true);
    g.setAttribute('position', at(Uint16Array, 0, m.n, 4)); g.setAttribute('normal', at(Int8Array, 1, m.n, 4)); g.setAttribute('uv', at(Uint16Array, 2, m.n, 2)); g.setAttribute('aCol', at(Uint8Array, 3, m.n, 4)); g.setAttribute('aMR', at(Uint8Array, 4, m.n, 4));
    g.setIndex(new THREE.BufferAttribute(m.w === 2 ? new Uint16Array(buf, B + m.o[5], m.i) : new Uint32Array(buf, B + m.o[5], m.i), 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, .5, .5), .87); g.userData = m; geo[k] = g;
  }
  return { J, geo };
}
const VP = `attribute vec4 aCol, aMR; varying vec4 vC; varying vec2 vMR;`, VV = `vC = vec4(aCol.rgb * aCol.rgb, aCol.a); vMR = aMR.xy;`, FP = `varying vec4 vC; varying vec2 vMR; float gAO = 1.;`;
// AO yalnız çevre ışığını kısar; gövde altı ve kapı araları koyulaşır.
const AO = `{ float a = mix(1., vC.a, .92); a = a * a * (1.6 - .6 * a); reflectedLight.indirectDiffuse *= a; float sp = clamp(pow(saturate(dot(geometryNormal, geometryViewDir)) + a, exp2(-16. * material.roughness - 1.)) - 1. + a, 0., 1.); reflectedLight.indirectSpecular *= sp * mix(.35, 1., a);
#ifdef USE_CLEARCOAT
 clearcoatSpecularIndirect *= clamp(a * 1.35, 0., 1.);
#endif
}`;
const withAO = m => { const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o(s, r); s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', AO); }; return m; };

export function buildCar({ J, geo }, maps, spec) {
  const root = new THREE.Group(), body = new THREE.Group(), uP = { value: new THREE.Color(1, 1, 1) }, uOwn = { value: 1 }, uFl = { value: 0 }; root.add(body);
  const T = { map: maps.d || null, normalMap: maps.n || null }, base = { ...T, color: 0xffffff, side: THREE.DoubleSide };
  const mrTex = maps.m ? { uniforms: { tMR: { value: maps.m } }, u: 'uniform sampler2D tMR;', r: 'roughnessFactor = clamp(vMR.x * texture2D(tMR, vMapUv).g, .04, 1.);', m: 'metalnessFactor = vMR.y * texture2D(tMR, vMapUv).b;' } : { uniforms: {}, u: '', r: 'roughnessFactor = max(vMR.x, .04);', m: 'metalnessFactor = vMR.y;' };
  const key = maps.m ? 'm' : '';
  const opaque = withAO(patch(new THREE.MeshStandardMaterial(base), { key: 'cg-o' + key, uniforms: mrTex.uniforms, vpars: VP, vert: VV, pars: FP + mrTex.u, frag: 'diffuseColor.rgb *= vC.rgb;', rough: mrTex.r + ' roughnessFactor = mix(roughnessFactor, min(roughnessFactor, .25), uWet * .6);', metal: mrTex.m }));
  const paint = withAO(patch(new THREE.MeshPhysicalMaterial({ map: maps.p || null, color: 0xffffff, metalness: .42, roughness: .34, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.1, side: THREE.DoubleSide }), { key: 'cg-p' + (maps.p ? 't' : ''), uniforms: { uP, uOwn, uFl }, vpars: VP, vert: VV, pars: FP + `uniform vec3 uP; uniform float uOwn, uFl; float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`,
    // metalik pul: yakında tek tek parlayan zerreler
    frag: `diffuseColor.rgb = mix(uP, diffuseColor.rgb, uOwn);`, rough: 'roughnessFactor = mix(.34, .5, uFl);', metal: 'metalnessFactor = mix(metalnessFactor, .05, uFl);',
    norm: `{ float px = length(fwidth(vOPos)) * 900.; float k = (1. - smoothstep(.6, 2.2, px)) * (1. - uFl); vec3 c = floor(vOPos * 900.); normal = normalize(normal + (vec3(h31(c), h31(c + 7.), h31(c + 13.)) - .5) * .16 * k); }` }));
  const glass = patch(new THREE.MeshPhysicalMaterial({ color: spec.solidGlass ? 0x020304 : 0x06090b, roughness: .02, metalness: 0, ior: 1.6, transparent: true, opacity: spec.solidGlass ? .97 : .48, envMapIntensity: 1.35, side: spec.solidGlass ? THREE.FrontSide : THREE.DoubleSide, depthWrite: false }), { key: 'cg-g', end: 'gl_FragColor.a = clamp(max(gl_FragColor.a, dot(gl_FragColor.rgb, vec3(.33)) * .8), 0., 1.);' });
  const lens = patch(new THREE.MeshPhysicalMaterial({ ...T, color: 0xffffff, roughness: .03, ior: 1.5, transparent: true, opacity: .20, envMapIntensity: 1.3, depthWrite: false }), { key: 'cg-l', end: 'gl_FragColor.a = clamp(max(gl_FragColor.a, dot(gl_FragColor.rgb, vec3(.33)) * .7), 0., 1.);' });
  const uH = { value: 0 }, uT = { value: .4 };
  const head = withAO(patch(new THREE.MeshStandardMaterial(base), { key: 'cg-h' + key, uniforms: { ...mrTex.uniforms, uH }, vpars: VP, vert: VV, pars: FP + mrTex.u + 'uniform float uH;', frag: 'diffuseColor.rgb *= vC.rgb;', rough: 'roughnessFactor = clamp(vMR.x, .06, .3);', metal: 'metalnessFactor = max(vMR.y, .6);', emis: 'totalEmissiveRadiance += vec3(1., .93, .80) * uH * (.25 + .75 * dot(diffuseColor.rgb, vec3(.33)));' }));
  const tail = withAO(patch(new THREE.MeshStandardMaterial(base), { key: 'cg-t' + key, uniforms: { ...mrTex.uniforms, uT }, vpars: VP, vert: VV, pars: FP + mrTex.u + 'uniform float uT;', frag: 'diffuseColor.rgb *= vC.rgb;', rough: 'roughnessFactor = .14;', metal: 'metalnessFactor = 0.;', emis: '{ float rd = smoothstep(.05, .35, diffuseColor.r - max(diffuseColor.g, diffuseColor.b) * 1.6); totalEmissiveRadiance += vec3(1., .05, .02) * uT * rd + diffuseColor.rgb * uT * .06; }' }));
  const M = { o: opaque, p: paint, g: glass, l: lens, h: head, t: tail };
  const mesh = (k, mat, par) => { const g = geo[k], m = new THREE.Mesh(g, mat), u = g.userData; m.position.set(...u.lo); m.scale.setScalar(u.e); m.name = k; m.castShadow = k !== 'g' && k !== 'l'; m.receiveShadow = true; par.add(m); return m; };
  for (const k of 'optghl') if (geo[k]) { const m = mesh(k, M[k], body); if (k === 'g') { m.renderOrder = 3; m.castShadow = true; } if (k === 'l') m.renderOrder = 2; }
  // tekerlekler: sol örnek; sağdaki 180° döndürülmüş kopya
  const wheels = J.wheels.map((w, i) => { const f = i < 2, s = i & 1 ? -1 : 1, piv = new THREE.Group(), spin = new THREE.Group(); piv.add(spin); root.add(piv); piv.position.set(...w.p); const h = new THREE.Group(); if (s < 0) h.rotation.y = Math.PI; spin.add(h); mesh(f ? 'wf' : 'wr', opaque, h); const c = geo[f ? 'cf' : 'cr']; if (c) { const cg = new THREE.Group(); cg.scale.x = s; piv.add(cg); mesh(f ? 'cf' : 'cr', opaque, cg); } return { piv, spin, s, f, p: w.p, r: w.r }; });
  const [lo, hi] = J.box, L = hi[2] - lo[2], W = hi[0] - lo[0], cz = (hi[2] + lo[2]) / 2;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.1, L + 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(canvas(128, 256, (g, w, h) => { const im = g.createImageData(w, h), a = (W + 1.1) / 2, b = (L + 1.1) / 2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.abs(x / w * 2 - 1) * a, v = Math.abs(y / h * 2 - 1) * b, d = Math.hypot(Math.max(0, u - W / 2 + .30), Math.max(0, v - L / 2 + .45)); im.data.set([0, 0, 0, 225 * Math.pow(Math.max(0, 1 - d / .62), 2)], (y * w + x) * 4); } g.putImageData(im, 0, 0); })), transparent: true, depthWrite: false, opacity: .82 })); blob.position.set(0, .018, cz); blob.renderOrder = 1; root.add(blob);
  const spot = new THREE.SpotLight(0xffe9c8, 0, 95, .62, .7, 1.25); spot.position.set(0, .72, hi[2] - .1); spot.target.position.set(0, -.55, hi[2] + 14); body.add(spot, spot.target); spot.visible = LITE;
  const tailL = new THREE.PointLight(0xff2010, 0, 9, 1.8); tailL.position.set(0, .7, lo[2] - .45); body.add(tailL); tailL.visible = LITE;
  const api = { root, body, wheels, J, spec, box: J.box, lights: false, exhaust: new THREE.Vector3(...(spec.ex || [-.45, .27, lo[2]])),
    setPaint(hex, flat) { if (hex) { uP.value.set(hex); uOwn.value = 0; uFl.value = flat ? 1 : 0; } else { uOwn.value = maps.p ? 1 : 0; if (!maps.p) uP.value.set(spec.paint); uFl.value = spec.flat ? 1 : 0; } }, setLights(on) { api.lights = on; spot.visible = tailL.visible = on || LITE; },
    dispose() { root.removeFromParent(); for (const k in geo) geo[k].dispose(); for (const k in M) M[k].dispose(); for (const k in maps) maps[k]?.dispose(); blob.geometry.dispose(); blob.material.map.dispose(); blob.material.dispose(); } };
  api.setPaint(null);
  api.pose = (st) => {
    root.position.set(st.x, st.y, st.z); root.rotation.order = 'YXZ'; root.rotation.set(st.pitchR, st.yaw, st.rollR);
    body.rotation.order = 'YXZ'; body.rotation.x = st.pitch; body.rotation.z = st.roll; body.position.y = (spec.drop ?? -.03) + (st.bump || 0);
    const cf = spec.camber?.[0] ?? .055, cr = spec.camber?.[1] ?? .03; for (const w of wheels) { w.piv.rotation.order = 'YZX'; w.piv.rotation.y = w.f ? st.steer : 0; w.piv.rotation.z = w.s * (w.f ? cf : cr); w.spin.rotation.x = (w.f ? st.rotF : st.rotR) * .325 / w.r; }
    const br = Math.max(st.brk, 0), nt = G.uNight.value, on = api.lights; uH.value = on ? 7 : .12; uT.value = br > .05 ? 6.5 : on ? 1.7 : .25; spot.intensity = on ? (nt ? 520 : 120) : 0; tailL.intensity = on ? (br > .05 ? 7 : 2.2) * (nt ? 1 : .18) : 0;
  };
  return api;
}
const TL = new THREE.TextureLoader();
export async function loadCar(spec, dir, on) {
  const P = parseBin(await fetchBin(`${dir}${spec.id}.json`, on)), maps = {};
  await Promise.all([...P.J.maps, ...(spec.livery ? ['p'] : [])].map(async k => { const t = await TL.loadAsync(`${dir}${spec.id}_${k}.jpg`); t.flipY = false; t.anisotropy = 8; t.colorSpace = k === 'd' || k === 'p' ? THREE.SRGBColorSpace : THREE.NoColorSpace; maps[k] = shrink(t, 1024); }));
  return buildCar(P, maps, spec);
}
