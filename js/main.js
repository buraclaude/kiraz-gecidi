// Oyun döngüsü, girdi, kamera, puanlama, arayüz, sinematik tekrar.
import * as THREE from 'three';
import { buildTrack, WALL_IN, WALL_OUT } from './track.js';
import { Car, ASSIST, CAR, setCar } from './physics.js';
import { botInput } from './bot.js';
import { MAPS } from './maps.js';
import { loadAssets } from './assets.js';
import { makeCar } from './carmodel.js';
import { loadCar } from './carglb.js';
import { CARS, PAINTS, CREDITS, SOUNDS, bg } from './cars.js';
import { FX } from './fx.js';
import { Post } from './post.js';
import { Sound } from './audio.js';
import { G } from './shared.js';
import { LITE } from './device.js';
import { makeTouch } from './touch.js';
import { MiniMap } from './map.js';
import { t, num, lang, LANGS, setLang, carName, carSpec } from './lang.js';

const $ = i => document.getElementById(i), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const Q = new URLSearchParams(location.search), TEST = Q.has('test');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('kiraz:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kiraz:' + k, JSON.stringify(v)); } catch { } } };
const cfg = Object.assign({ car: 'ae86', paint: 'orijinal', time: 'gunbatimi', rain: 'acik', assist: 'rahat', mode: 'serbest', tgas: 'oto', cam: 0, map: 0, harita: 'kiraz', saat: {} }, store.get('cfg', {})); { const old = store.get('cfg', {}); if (!old.car) cfg.paint = 'orijinal'; } if (!CARS[cfg.car]) cfg.car = 'ae86'; if (!PAINTS[cfg.paint]) cfg.paint = 'orijinal'; { const h = Q.get('harita'); if (MAPS[h] && h !== cfg.harita) { cfg.harita = h; cfg.time = cfg.saat[h] || MAPS[h].time; } } if (!MAPS[cfg.harita]) cfg.harita = 'kiraz';
const OPT = {
  time: ['gunduz', 'gunbatimi', 'gece'], rain: ['acik', 'yagmur'], assist: ['rahat', 'dengeli', 'gercek'], mode: ['serbest', 'sure', 'izle'], tgas: ['oto', 'elle'],
};

const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = LITE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.debug.checkShaderErrors = TEST; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .12, 5200); scene.add(cam);
let M = MAPS[cfg.harita], T = buildTrack(M.id), world, mini; const car = new Car(T), post = new Post(renderer), snd = new Sound(), raining = () => cfg.rain === 'yagmur', wetNow = () => raining() && !M.snow, bestKey = () => (cfg.mode === 'sure' ? 'best2' : 'best') + (M.id === 'kiraz' ? '' : ':' + M.id); let fx, cock, ext, inCock = false;
// dışarıdan ext (indirilen model), içeriden cock (kokpit) görünür; oyunun geri kalanı ikisini tek araç sanır
const model = {
  lights: false, get root() { return inCock ? cock.root : ext.root; }, get body() { return inCock ? cock.body : ext.body; }, get DX() { return cock.DX; }, get mirT() { return cock.mirT; },
  setLights(on) { this.lights = on; cock.setLights(on); ext?.setLights(on); }, setPaint() { const p = PAINTS[cfg.paint], c = CARS[cfg.car]; ext.setPaint(p.a || null, p.flat); cock.setPaint(p.a || c.paint || '#77797d'); },
  pose(st, dt, ck) { inCock = ck; cock.root.visible = ck; ext.root.visible = !ck; (ck ? cock : ext).pose(st, dt, ck); },
};
let state = 'load', prevState = 'menu', time = 0, fade = 1, fadeT = 0, cut = true, clock = 0, demo = { pace: .97 }, hold = {};

// ---------- girdi
const keys = {}; const KM = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand', ShiftLeft: 'kick', ShiftRight: 'kick' };
addEventListener('keydown', e => { const k = KM[e.code]; if (k) tch.on = false; if (k && state !== 'menu' && state !== 'end') { keys[k] = 1; e.preventDefault(); } if (e.repeat) return; if (state === 'menu') { if (e.code === 'Enter' && !e.target.closest?.('button,a')) start(); else if (e.code === 'ArrowLeft') stepCar(-1); else if (e.code === 'ArrowRight') stepCar(1); return; } if (e.code === 'KeyC') act('cam'); else if (e.code === 'KeyR') reset(); else if (e.code === 'KeyT') act('replay'); else if (e.code === 'KeyM') act('mute'); else if (e.code === 'KeyN' && state === 'drive') setMap((cfg.map + 1) % 3, 1); else if (e.code === 'KeyL') setLights(!model.lights); else if (e.code === 'Escape') state === 'replay' ? endReplay() : act('menu'); });
addEventListener('keyup', e => { const k = KM[e.code]; if (k) keys[k] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
const tch = makeTouch(keys, () => { tch.on = true; }), touchUI = () => { document.body.classList.add('touch'); tch.on = true; }; if (LITE || matchMedia('(pointer:coarse)').matches) touchUI(); else addEventListener('touchstart', touchUI, { once: true, passive: true });
const padPrev = {}; function input() {
  const i = { steer: (keys.left ? 1 : 0) - (keys.right ? 1 : 0), gas: keys.gas ? 1 : 0, brake: keys.brake ? 1 : 0, hand: keys.hand ? 1 : 0, kick: keys.kick ? 1 : 0, analog: false };
  if (tch.active) { i.steer = tch.steer; i.analog = true; }
  let p; try { p = [...(navigator.getGamepads?.() || [])].find(Boolean); } catch { } if (p) { const x = p.axes[0] || 0, b = n => p.buttons[n]?.value || 0; if (Math.abs(x) > .08) { const m = (Math.abs(x) - .08) / .92; i.steer = -Math.sign(x) * Math.pow(m, 1.35); i.analog = true; } i.gas = Math.max(i.gas, b(7)); i.brake = Math.max(i.brake, b(6)); if (b(0) || b(5)) i.hand = 1; if (b(2) || b(4)) i.kick = 1; for (const [n, f] of [[3, () => act('cam')], [8, reset], [9, () => act('menu')]]) { const d = b(n) > .5; if (d && !padPrev[n]) f(); padPrev[n] = d; } } else if (tch.on && cfg.tgas === 'oto') i.gas = i.brake ? 0 : autoGas();
  return i;
}

// ---------- durum kaydı (tekrar için)
const REC = 60 * 45, rec = []; let recT = 0; const snap = {};
function capture(o = {}) { const L = car.loc, sy = Math.sin(car.yaw), cy = Math.cos(car.yaw), ft = sy * L.tx + cy * L.tz, fn = sy * L.tz - cy * L.tx, sl = L.slope * ft - L.bank * fn, sr = L.slope * (cy * L.tx - sy * L.tz) - L.bank * (cy * L.tz + sy * L.tx); return Object.assign(o, { x: car.x, y: car.y, z: car.z, yaw: car.yaw, vx: car.vx, vz: car.vz, pitchR: -Math.atan(sl), rollR: Math.atan(sr), roll: car.roll, pitch: car.pitch, steer: car.steer, rotF: car.rotF, rotR: car.rotR, rotVR: car.wr, brk: car.brk, rpm: car.rpm, speed: car.speed, gear: car.gear, thr: car.thr, slipR: car.slipR, i: L.i, s: L.s, d: L.d, beta: car.beta, boost: car.boost, bump: 0, hit: car.hit, flame: car.flame, scrape: car.scrape, sh: car.shiftT }); }
const ANG = ['yaw', 'pitchR', 'rollR'], NUM = ['x', 'y', 'z', 'vx', 'vz', 'roll', 'pitch', 'steer', 'rotF', 'rotR', 'rotVR', 'brk', 'rpm', 'speed', 'thr', 'slipR', 'd', 'beta', 'boost', 'flame'];

// ---------- puan
const S = { total: 0, pts: 0, mul: 1, chain: 0, dir: 0, best: 0, bestChain: 0, maxAng: 0, maxMul: 1, kiss: 0, lastPts: 0 };
let toastT = 0; function toast(t, ms = 1300) { const e = $('toast'); e.textContent = t; e.classList.add('on'); toastT = ms / 1000; }
const fmt = n => num(Math.round(n));
function scoring(dt) {
  const b = Math.abs(car.beta) * 57.2958, kmh = car.speed * 3.6, on = kmh > 28 && b > 11 && b < 100 && car.u > -1;
  if (car.hit > 3.2 || (car.hit > 1.9 && S.pts > 0)) { if (S.pts > 50) { toast(t('koptu')); $('h-score').classList.add('lost'); setTimeout(() => { $('h-score').classList.remove('lost'); }, 600); } S.pts = 0; S.mul = 1; S.chain = 0; S.dir = 0; }
  if (on) {
    const d = Math.sign(car.beta); if (S.dir && d !== S.dir && S.pts > 100) { S.pts += 250; S.mul = Math.min(10, S.mul + .5); toast(t('gecis') + ' +250'); snd.tone(660, .12); snd.tone(990, .16, .1, .07); } S.dir = d;
    S.pts += b * kmh * .133 * dt; S.chain = 1.7; S.maxAng = Math.max(S.maxAng, Math.min(b, 90)); const step = Math.floor(S.pts / 2400); if (step > S.lastPts) { S.mul = Math.min(10, S.mul + .5); snd.tone(520 + S.mul * 60, .1, .07); } S.lastPts = step;
    const w = Math.max(car.loc.d + .9 + Math.abs(Math.sin(car.beta)) * 1.1 - WALL_IN, -WALL_OUT - car.loc.d + .9 + Math.abs(Math.sin(car.beta)) * 1.1); S.kiss -= dt; if (w > -.45 && w < 0 && b > 16 && S.kiss < 0 && !car.scrape) { S.pts += 300; S.kiss = 2.2; toast(t('duvar') + ' +300'); snd.tone(880, .18, .1); }
  } else if (S.pts > 0) { S.chain -= dt; if (S.chain <= 0) bank(); }
  S.maxMul = Math.max(S.maxMul, S.mul);
}
function bank() { if (S.pts < 1) return; const v = S.pts * S.mul; S.total += v; S.bestChain = Math.max(S.bestChain, v); if (v > 400) { toast('+' + fmt(v)); snd.tone(523, .14); snd.tone(659, .14, .12, .08); snd.tone(784, .3, .12, .16); const c = $('h-score').classList; c.add('bank'); setTimeout(() => c.remove('bank'), 160); } S.pts = 0; S.mul = 1; S.dir = 0; S.lastPts = 0; if (cfg.mode === 'serbest' && S.total > S.best) { S.best = S.total; store.set(bestKey(), S.best); } }

// ---------- kamera
const C = { yaw: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), h: 0, fov: 60, shake: 0, lx: 0 }, CAMS = 4, tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), mt = new THREE.Matrix4(), LO = {};
function chase(st, dt, snapIt) {
  const m = cfg.cam, vy = st.speed > 2 ? Math.atan2(st.vx, st.vz) : st.yaw, dr = Math.min(1, Math.max(0, (st.speed - 3) / 6)); const rev = Math.cos(vy - st.yaw) < 0;
  if (m >= 2) {
    const M = model.body.matrixWorld; model.root.updateMatrixWorld(true); const ck = m === 2; tmp.set(ck ? model.DX : 0, ck ? 1.065 : 1.12, ck ? -.40 : .62).applyMatrix4(M); cam.position.copy(tmp);
    const la = rev ? 0 : clamp(wrap(vy - st.yaw) * dr * .55, -.62, .62); C.lx += (la - C.lx) * (1 - Math.exp(-6 * dt)); tmp2.set(Math.sin(C.lx) * 10 + (ck ? model.DX : 0), ck ? .02 : .1, Math.cos(C.lx) * 10).applyMatrix4(M); cam.up.set(0, 1, 0).applyQuaternion(model.body.getWorldQuaternion(new THREE.Quaternion())).lerp(new THREE.Vector3(0, 1, 0), .5).normalize(); cam.lookAt(tmp2); C.fov = lerp(C.fov, (ck ? 72 : 68) + Math.min(10, st.speed * .22), .1); return;
  }
  cam.up.set(0, 1, 0); const up = clamp((1.1 - cam.aspect) / .5, 0, 1), dist = (m ? 7.4 : 5.35) * (1 + .22 * up), ht = (m ? 2.45 : 1.72) + .35 * up; const want = rev ? st.yaw : st.yaw + wrap(vy - st.yaw) * .66 * dr; C.yaw = snapIt ? want : C.yaw + wrap(want - C.yaw) * (1 - Math.exp(-7.5 * dt));
  let px = st.x - Math.sin(C.yaw) * dist, pz = st.z - Math.cos(C.yaw) * dist; const L = T.locate(px, pz, st.i, LO), lim = clamp(L.d, -(WALL_OUT - .35), WALL_IN - .35); if (lim !== L.d) { px += L.tz * (lim - L.d); pz -= L.tx * (lim - L.d); } const y = L.y + ht; C.h = snapIt ? y : C.h + (Math.max(y, L.y + .8) - C.h) * (1 - Math.exp(-9 * dt));
  C.shake = Math.max(0, C.shake - dt * 2.2); const sh = C.shake * .1 + Math.max(0, st.speed - 22) * .0005; cam.position.set(px + Math.sin(time * 61) * sh, C.h + Math.sin(time * 73) * sh, pz + Math.cos(time * 57) * sh);
  tmp.set(st.x + Math.sin(C.yaw) * 2.2, st.y + (m ? 1.05 : .98) - .55 * up, st.z + Math.cos(C.yaw) * 2.2); cam.lookAt(tmp); C.fov += ((m ? 56 : 60) + Math.min(16, st.speed * .42) + 9 * up - C.fov) * (1 - Math.exp(-4 * dt));
}
const TV = { t: 99, k: 0, p: new THREE.Vector3(), fov: 40 };
function tvCam(st, dt) {
  TV.t += dt; const far = TV.k < 2 ? TV.p.distanceTo(tmp.set(st.x, st.y, st.z)) : 0; if (TV.t > (TV.k < 2 ? 7 : 4.2) || far > 75 && TV.t > 1.2 || TV.k < 2 && TV.t > .8 && far > 13 && far > TV.l) { TV.t = 0; TV.n = (TV.n || 0) + 1; TV.k = [0, 2, 1, 3, 0, 4][TV.n % 6]; cut = true; const L = T.at(st.s + 26 + st.speed * 1.1, (TV.n % 3 ? -1 : 1) * 5.9); TV.p.set(L.x, L.y + (TV.k === 1 ? 4.6 : .75), L.z); TV.l = 1e9; } else TV.l = far;
  const c = tmp.set(st.x, st.y + .65, st.z); cam.up.set(0, 1, 0); const sy = Math.sin(st.yaw), cy = Math.cos(st.yaw), vy = st.speed > 2 ? Math.atan2(st.vx, st.vz) : st.yaw;
  if (TV.k < 2) { cam.position.copy(TV.p); const d = cam.position.distanceTo(c); C.fov = clamp(2 * Math.atan(3.3 / d) * 57.3, 12, 64); cam.lookAt(c); }
  else if (TV.k === 2) { const s = TV.n % 2 ? 1 : -1; cam.position.set(st.x - sy * .2 + cy * 1.75 * s, st.y + .48, st.z - cy * .2 - sy * 1.75 * s); tmp2.set(st.x - sy * 4 + cy * 1.0 * s, st.y + .5, st.z - cy * 4 - sy * 1.0 * s); if (Math.abs(st.d) > 4.7) cam.position.y += .6; cam.lookAt(tmp2); C.fov = 62; }
  else if (TV.k === 3) { const a = vy + TV.t * .28 + 2.6; const L = T.locate(st.x + Math.sin(a) * 6.2, st.z + Math.cos(a) * 6.2, st.i, LO), l = clamp(L.d, -6, 6.2); cam.position.set(st.x + Math.sin(a) * 6.2 + L.tz * (l - L.d), L.y + 1.15, st.z + Math.cos(a) * 6.2 - L.tx * (l - L.d)); cam.lookAt(c); C.fov = 50; }
  else { const a = vy + Math.PI + Math.sin(TV.t * .4) * .5; cam.position.set(st.x + Math.sin(a) * 11, st.y + 7.5, st.z + Math.cos(a) * 11); cam.lookAt(tmp.set(st.x + Math.sin(vy) * 5, st.y, st.z + Math.cos(vy) * 5)); C.fov = 54; }
}
const mLoc = {}, mGap = { t: -9, y: .5 };
function menuCam(st) { const r = innerWidth < 821 ? Math.max(7.6, 6.7 / cam.aspect) : 7.1, lim = T.bw - 1.1, as = v => Math.asin(Math.max(-1, Math.min(1, v / r))), a = st.yaw + Math.max(as(-lim - car.loc.d), Math.min(as(lim - car.loc.d), .62 + Math.sin(time * .09) * .95)); cam.up.set(0, 1, 0); let x = st.x + Math.sin(a) * r, z = st.z + Math.cos(a) * r; T.locate(x, z, -1, mLoc); const e = mLoc.d - Math.max(-lim, Math.min(lim, mLoc.d)); x -= mLoc.tz * e; z += mLoc.tx * e; // duvarın, bariyerin dışına çıkma
  cam.position.set(x, Math.max(st.y, T.py[mLoc.i]) + .95 + Math.sin(time * .13) * .2, z); tmp.set(st.x, st.y + .62, st.z); if (time - mGap.t > .4 || time < mGap.t) { mGap.t = time; const q = $('menu').scrollTop; mGap.y = ($('maps').getBoundingClientRect().bottom + $('pick').getBoundingClientRect().top + 2 * q) / 2 / innerHeight; } const dy = (mGap.y - .5) * .808 * Math.hypot(x - st.x, z - st.z); if (innerWidth > 820) { tmp2.subVectors(tmp, cam.position).normalize(); tmp.addScaledVector(tmp2.cross(cam.up), 1.32); } tmp.y += dy; // araba, harita kartlarıyla isminin arasındaki boşluğa oturur
  cam.lookAt(tmp); C.fov = 44; }

// ---------- akış
function setLights(on) { model.setLights(on); }
async function applyEnv() { try { await world.setTime(cfg.time, raining()); } catch (e) { console.error(e); toast?.(t('h_gok')); return; } car.grip = M.grip * (raining() ? M.snow ? .88 : .74 : 1); fx.rain.visible = wetNow(); fx.petU.dens.value = M.snow ? raining() ? 1 : .22 : raining() ? .35 : 1; if (M.snow) { fx.petU.sz.value = raining() ? 1.5 : .8; if (raining()) G.uFogD.value *= 1.5; } const P = world.P; fx.smokeU.amb.value.set(P.hemiS).multiplyScalar(P.hemi * (P.night ? .10 : .30)).add(tmpC.setRGB(...P.fa).multiplyScalar(P.night ? .4 : .18)); if (M.snow && !P.night) fx.smokeU.amb.value.multiplyScalar(2.1); setLights(cfg.time === 'gece' || raining() || cfg.time === 'gunbatimi'); }
const tmpC = new THREE.Color();
const showMap = () => { const l = $('maps'), b = l.querySelector('[aria-pressed=true]'); if (b) l.scrollLeft = b.offsetLeft - l.offsetLeft - (l.clientWidth - b.offsetWidth) / 2; }; // seçili harita kartı görünür kalsın
function show() { tch.clear();  $('menu').hidden = state !== 'menu'; if (state === 'menu') showMap(); $('hud').hidden = state !== 'drive'; $('rep').hidden = state !== 'replay' && !(state === 'watch'); $('end').hidden = state !== 'end'; if (state === 'watch') $('r-name').textContent = t('gosteri'); if (state === 'replay') $('r-name').textContent = t('tekrar'); $('r-exit').textContent = t(state === 'watch' ? 'menu' : replayFrom === 'end' ? 'sonuca' : 'suruse'); document.body.style.cursor = state === 'drive' ? 'none' : ''; $('h-clock').hidden = cfg.mode !== 'sure'; }
let cursT = 0; addEventListener('pointermove', () => { if (state === 'drive') { document.body.style.cursor = ''; clearTimeout(cursT); cursT = setTimeout(() => { if (state === 'drive') document.body.style.cursor = 'none'; }, 1500); } });
function goMenu() { bank(); state = 'menu'; car.place(12.5, -.9); car.yaw += .0; fx.clear(); cut = true; show(); }
function start() { if (state === 'load' || $('go').disabled || !$('credits').hidden) return; snd.start(); Object.assign(S, { total: 0, pts: 0, mul: 1, chain: 0, dir: 0, bestChain: 0, maxAng: 0, maxMul: 1, lastPts: 0 }); S.best = store.get(bestKey(), 0); car.assist = ASSIST[cfg.mode === 'izle' ? 'rahat' : cfg.assist]; car.place(2, -2.2); fx.clear(); rec.length = 0; clock = 120; cut = true; C.snap = 1; TV.t = 99; state = cfg.mode === 'izle' ? 'watch' : 'drive'; if (state === 'watch') { demo = { pace: .97 }; } else toast(t(cfg.assist === 'gercek' ? 'dikkat' : 'bastut'), 2600); fadeT = 0; fade = .9; document.activeElement?.blur?.(); show(); if (tch.on) { keepAwake(); if (state === 'drive' && !dokundu) { dokundu = 1; toast(t('dokun'), 4200); } } }
let dokundu = 0;
function reset() { if (state !== 'drive' && state !== 'watch') return; S.pts = 0; S.mul = 1; const s = car.loc.s; car.place(s, -1.5); fx.reset(); cut = true; C.snap = 1; fade = .8; }
let replayFrom = 'drive', repT = 0; function replay(from) { if (rec.length < 60) { toast(t('oncekay')); return; } replayFrom = from; state = 'replay'; repT = 0; TV.t = 99; fx.clear(); cut = true; fade = 1; show(); }
function endReplay() { state = replayFrom; fx.clear(); cut = true; C.snap = 1; fade = .8; show(); }
function finish() { bank(); state = 'end'; const nb = S.total > S.best; if (nb) { S.best = S.total; store.set(bestKey(), S.best); } $('e-score').textContent = fmt(S.total); $('e-best').textContent = nb ? t('yenirekor') : t('rekorun') + ' ' + fmt(S.best); $('e-chain').textContent = fmt(S.bestChain); $('e-ang').textContent = Math.round(S.maxAng) + '°'; $('e-mul').textContent = '×' + num(S.maxMul); show(); $('e-replay').focus(); }
function act(a) { if (a === 'cam') { if (state !== 'drive') return; cfg.cam = (cfg.cam + 1) % CAMS; toast(t('cam' + cfg.cam), 900); cut = true; C.snap = 1; store.set('cfg', cfg); } else if (a === 'replay') { state === 'replay' ? endReplay() : state === 'drive' && replay('drive'); } else if (a === 'mute') { snd.setOn(!snd.on); toast(t(snd.on ? 'ses1' : 'ses0'), 900); } else if (a === 'menu') goMenu(); }
document.querySelectorAll('.tr button').forEach(b => b.addEventListener('click', () => { act(b.dataset.a); b.blur(); })); $('go').onclick = () => { fullscreen(); start(); }; $('r-exit').onclick = () => state === 'watch' ? goMenu() : endReplay(); $('e-replay').onclick = () => replay('end'); $('e-again').onclick = start; $('e-menu').onclick = goMenu;

// ---------- araç seçimi: son üç araba bellekte kalır
const pool = new Map(); let picking = 0;
async function getCar(k, on) { if (pool.has(k)) { const m = pool.get(k); pool.delete(k); pool.set(k, m); return m; } const m = await loadCar(CARS[k], 'cars/', on); const d = CARS[k].drv; if (d) { const g = cock.driver.clone(); g.visible = true; g.position.set(...d); m.body.add(g); } pool.set(k, m); return m; }
function useCar(m) {
  if (ext && ext !== m) ext.root.removeFromParent(); ext = m; scene.add(m.root); const J = m.J, W = J.wheels, [lo, hi] = J.box; for (const [k, v] of pool) if (pool.size > (LITE ? 1 : 3) && v !== m) { pool.delete(k); v.dispose(); }
  setCar({ ...m.spec.phys, a: W[0].p[2], b: -W[2].p[2], tw: W[0].p[0] + W[2].p[0], hw: Math.min(.98, hi[0] - .06), hf: hi[2] - .1, hr: lo[2] + .12 });
  fx.flame.position.copy(m.exhaust); m.body.add(fx.flame); m.setLights(model.lights); model.setPaint(); snd.setEngine(m.spec.snd);
}
function carInfo() { const c = CARS[cfg.car]; $('c-name').textContent = carName(c); $('c-say').textContent = t('say.' + c.id); $('c-spec').textContent = carSpec(c, bg(c)); document.querySelectorAll('#cars button').forEach(b => { const on = b.dataset.v === cfg.car; b.setAttribute('aria-pressed', on); if (on && state === 'menu') b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); }); }
async function pickCar(k) {
  if (k === cfg.car && ext?.spec.id === k) return; const id = ++picking; cfg.car = k; store.set('cfg', cfg); carInfo(); const bar = $('c-load'); $('pick').classList.add('busy'); $('go').disabled = true;
  try { const m = await getCar(k, n => { if (id === picking) bar.style.width = Math.min(96, n / 54000) + '%'; }); if (id !== picking) return; bar.style.width = '100%'; await renderer.compileAsync(m.root, cam, scene).catch(() => { }); if (id !== picking) return; useCar(m); fade = .55; car.place(12.5, -.9); }
  catch (e) { console.error(e); if (id === picking && ext) { cfg.car = ext.spec.id; store.set('cfg', cfg); carInfo(); $('c-say').textContent = t('h_araba'); } }
  finally { if (id === picking) { $('pick').classList.remove('busy'); $('go').disabled = false; bar.style.width = 0; } }
}
const stepCar = d => { const K = Object.keys(CARS); pickCar(K[(K.indexOf(cfg.car) + d + K.length) % K.length]); };

// ---------- harita: önce dosyalar iner, sonra eski dünya bırakılıp yenisi kurulur
let words = () => { }, mapping = false; const Z = ms => new Promise(r => setTimeout(r, ms));
const steps = 8; let stepN = 0; const step = async k => { $('ltext').textContent = t(M.y?.[k] || k); $('lbar').style.width = Math.min(100, 6 + 92 * stepN++ / steps) + '%'; await new Promise(r => { if (!TEST) requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, TEST ? 0 : 70); }); };
async function loadMap(id) {
  const old = world; old?.free(); M = MAPS[id]; T = buildTrack(id); car.T = T; demo.P = M.bot; world = new M.W(renderer, scene, T, M); await world.build(step); mini = new MiniMap($('map').firstElementChild, T, M.gates(T.length)); mini.mode = cfg.map < 2 ? cfg.map : 0; fx?.setStyle(M); return old;
}
async function pickMap(id) {
  if (id === M.id || mapping || state !== 'menu') return; mapping = true; const L = $('loading'), bt = document.querySelector(`#maps [data-v=${id}]`); bt?.classList.add('busy');
  try { await loadAssets(MAPS[id].set); } catch (e) { console.error(e); $('slogan').textContent = t('h_harita'); mapping = false; bt?.classList.remove('busy'); return; } finally { bt?.classList.remove('busy'); }
  stepN = 1; cfg.harita = id; cfg.time = cfg.saat[id] || MAPS[id].time; store.set('cfg', cfg); $('lname').textContent = t('h.' + id); $('lbar').style.width = '6%'; $('ltext').textContent = ''; L.classList.remove('out'); await Z(TEST ? 0 : 380); state = 'load'; wait++;
  try { const old = await loadMap(id); resize(); await applyEnv(); if (!world.P) throw Error(t('h_gok')); rec.length = 0; goMenu(); words(); await step('y_son'); await warm(); old?.done(); }
  catch (e) { console.error(e); $('ltext').textContent = t('acilamadi') + e.message; window.KGERR = String(e.stack || e); return; } finally { wait--; mapping = false; }
  cut = true; draw(sim(.016), .016); L.classList.add('out');
}

function buildMenu() {
  const sw = document.querySelector('#f-paint .sw'), nm = document.querySelector('#f-paint b'); for (const k in PAINTS) { const b = document.createElement('button'); b.style.background = PAINTS[k].a || 'conic-gradient(#e9e7e0,#c22412,#5a2a96,#1b3c9e,#e2600f,#e9e7e0)'; b.style.backgroundClip = 'padding-box'; b.onclick = () => { cfg.paint = k; upd(); }; b.dataset.v = k; sw.append(b); }
  const cl = $('cars'); for (const k in CARS) { const b = document.createElement('button'); b.dataset.v = k; b.onclick = () => pickCar(k); cl.append(b); } $('c-prev').onclick = () => stepCar(-1); $('c-next').onclick = () => stepCar(1);
  for (const [id, list] of [['cr-list', CREDITS], ['cr-snd', SOUNDS]]) for (const [n, a, u, lic] of list) { const li = document.createElement('li'), l = document.createElement('a'); l.href = u; l.target = '_blank'; l.rel = 'noopener'; l.textContent = n; li.append(l, ' · ' + a + (lic ? ' · ' + lic : '')); $(id).append(li); } $('cr-open').onclick = () => { $('credits').hidden = false; $('cr-close').focus(); }; $('cr-close').onclick = () => { $('credits').hidden = true; $('cr-open').focus(); };
  for (const f of ['time', 'rain', 'assist', 'mode', 'tgas']) { const el = document.querySelector(`#f-${f} .seg`); for (const k of OPT[f]) { const b = document.createElement('button'); b.dataset.v = k; b.onclick = () => { const env = f === 'time' || f === 'rain'; if (cfg[f] === k) return; cfg[f] = k; if (f === 'time') cfg.saat[M.id] = k; upd(); if (env) { fade = .7; applyEnv().then(warm); } }; el.append(b); } }
  const upd = () => { store.set('cfg', cfg); model.setPaint(); nm.textContent = t('paint.' + cfg.paint); document.body.classList.toggle('oto', cfg.tgas === 'oto'); for (const f of ['paint', 'time', 'rain', 'assist', 'mode', 'tgas']) { document.querySelectorAll(`#f-${f} button`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === cfg[f])); const h = document.querySelector(`#f-${f} .hint`); if (h) h.textContent = t(f + '.' + cfg[f] + '.i'); } };
  // dil: seçilince menüdeki bütün yazılar yerinde değişir
  const lg = $('lang'), ml = $('maps'); for (const k in MAPS) { const b = document.createElement('button'), im = new Image(), s = document.createElement('span'); im.src = `maps/${k}.jpg`; im.alt = ''; im.width = 240; im.height = 135; b.append(im, s); b.dataset.v = k; b.onclick = () => pickMap(k); ml.append(b); }
  words = () => { ml.querySelectorAll('button').forEach(b => { const on = b.dataset.v === M.id; b.lastChild.textContent = t('h.' + b.dataset.v); b.setAttribute('aria-pressed', on); }); showMap(); $('slogan').textContent = t('h.' + M.id + '.i'); sw.querySelectorAll('button').forEach(b => { b.title = b.ariaLabel = t('paint.' + b.dataset.v); }); cl.querySelectorAll('button').forEach(b => { b.textContent = carName(CARS[b.dataset.v], true); }); for (const f in OPT) document.querySelectorAll(`#f-${f} .seg button`).forEach(b => { b.textContent = t(f === 'rain' && b.dataset.v === 'yagmur' && M.snow ? 'rain.kar' : f + '.' + b.dataset.v); }); lg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.lang === lang)); shown = {}; carInfo(); upd(); };
  for (const k in LANGS) { const b = document.createElement('button'); b.lang = k; b.textContent = LANGS[k]; b.onclick = () => { if (k !== lang) { setLang(k); words(); } }; lg.append(b); } words();
}

// ---------- göstergeler
const tg = $('tach').getContext('2d'), arcP = a => { const x = Math.sin(a) * 260, y = Math.cos(a) * 260 - Math.sqrt(260 * 260 - 1e4); return [x, y]; }; let hudN = 0, shown = {}; const set = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
// harita: 0 yakın, 1 bütün yol, 2 kapalı
function setMap(m, say) { cfg.map = m; $('map').hidden = m === 2; if (m < 2 && mini) mini.mode = m; if (say) { toast(t('map' + m), 900); store.set('cfg', cfg); } }
setMap([0, 1, 2].includes(cfg.map) ? cfg.map : 0); $('map').onclick = () => { setMap(1 - cfg.map, 1); $('map').blur(); };
function hud(st, dt) {
  set('h-total', fmt(S.total)); set('h-best', t('eniyi') + ' ' + fmt(S.best)); $('h-score').classList.toggle('on', S.pts > 0); if (S.pts > 0) { set('h-pts', fmt(S.pts)); set('h-mul', '×' + num(S.mul)); } const b = clamp(st.beta, -1.05, 1.05), a = b * -.36 * -1; set('h-ang', Math.round(Math.abs(st.beta) * 57.3) + '°'); const [x, y] = arcP(-a); $('h-nd').setAttribute('transform', `translate(${x.toFixed(1)} ${(y - 0).toFixed(1)})`); $('h-arc').setAttribute('d', `M0 ${arcP(0)[1].toFixed(1)}A260 260 0 0 ${a > 0 ? 1 : 0} ${x.toFixed(1)} ${y.toFixed(1)}`); $('h-chain').style.width = clamp(S.chain / 1.7, 0, 1) * 100 + '%';
  if (cfg.mode === 'sure') { const c = Math.max(0, Math.ceil(clock)); set('h-clock', `${c / 60 | 0}:${String(c % 60).padStart(2, '0')}`); }
  if (++hudN % 2) { if (cfg.map < 2) mini.draw(st, dt * 2); return; } const g = tg, R = 200, A0 = 2.36, A1 = 6.6, A = r => A0 + (A1 - A0) * clamp(r / 9000, 0, 1); g.setTransform(1, 0, 0, 1, 220, 220); g.clearRect(-220, -220, 440, 440); g.fillStyle = 'rgba(26,14,24,.62)'; g.beginPath(); g.arc(0, 0, 212, 0, 7); g.fill(); g.lineCap = 'butt'; g.lineWidth = 16; g.strokeStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(0, 0, R - 14, A0, A1); g.stroke(); g.strokeStyle = 'rgba(216,52,28,.75)'; g.beginPath(); g.arc(0, 0, R - 14, A(7600), A1); g.stroke(); const hot = st.rpm > 7500; g.strokeStyle = hot ? '#ff4a2e' : '#ffb9ca'; g.beginPath(); g.arc(0, 0, R - 14, A0, A(st.rpm)); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 25px Saira,sans-serif'; for (let i = 0; i <= 9; i++) { const q = A(i * 1000); g.fillStyle = i >= 8 ? '#ff8d78' : '#fff'; g.fillText(i, Math.cos(q) * 152, Math.sin(q) * 152); } const q = A(st.rpm); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(q) * 96, Math.sin(q) * 96); g.lineTo(Math.cos(q) * 200, Math.sin(q) * 200); g.stroke(); g.fillStyle = '#fff'; g.font = 'italic 900 100px Saira,sans-serif'; g.fillText(Math.round(st.speed * 3.6), -6, -8); g.font = '600 23px Saira,sans-serif'; g.fillText('km/h', 0, 50); g.fillStyle = hot ? '#ff4a2e' : '#ffb9ca'; g.beginPath(); g.roundRect(-36, 96, 72, 82, 12); g.fill(); g.fillStyle = '#2a0f1a'; g.font = '900 66px Saira,sans-serif'; g.fillText(st.gear < 0 ? 'R' : st.gear, 0, 140);
}

// ---------- kalite: kare süresine göre çözünürlük
const q = { s: 1, max: 1, up: 0, acc: 0, n: 0, cool: 1.5 }; function resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; const base = Math.min(devicePixelRatio || 1, 2), cap = Math.sqrt((LITE ? 1.15e6 : 2.1e6) / (w * h)); const pr = Math.min(base, cap) * q.s; renderer.setPixelRatio(1); const W = Math.max(320, Math.round(w * pr)), H = Math.max(180, Math.round(h * pr)); renderer.setSize(W, H, false); post.size(W, H); cam.aspect = w / h; cam.updateProjectionMatrix(); if (world?.forest) world.forest.k = (LITE ? .65 : 1) * (q.s < .72 ? .6 : q.s < .9 ? .8 : 1); }
addEventListener('resize', resize);
function quality(ms, dt) { if (document.hidden || ms > 150) return; q.acc += ms; q.n++; q.cool -= dt; if (q.n < 45) return; const a = q.acc / q.n; q.acc = q.n = 0; if (q.cool > 0) return; if (q.lock) { if (a < 45) return; q.lock = 0; }
  // pil tasarrufunda tarayıcı 30 karede kilitlenir: çözünürlüğü düşürmek işe yaramıyorsa geri al
  if (q.was && a > 29 && a > q.was * .95 && a < 36) { q.was = 0; q.lock = 1; q.s = q.from; resize(); return; }
  if (a > 20.5 && q.s > .5) { q.was = a; q.from = q.s; if (time - q.up < 6) q.max = q.s * .92; q.s = Math.max(.5, q.s * (a > 30 ? .78 : .88)); q.cool = 1.2; resize(); } else if (a < 17.6 && q.s < q.max - .01) { q.s = Math.min(q.max, q.s * 1.12); q.cool = 5; q.up = time; resize(); } }

// Bütün gölgelendiriciler arka planda derlenir. Tek seferde beklemek telefonda sayfayı kilitleyip grafik bağlantısını koparıyordu.
let wait = 0, lost = false; async function warm() { if (TEST) { renderer.compile(scene, cam); return; } wait++; const v = [cock.root, fx.rain].map(o => [o, o.visible]); try { v[0][0].visible = true; await renderer.compileAsync(scene, cam); await post.warm(wetNow()); } catch (e) { console.warn(e); } finally { v[0][0].visible = v[0][1]; wait--; cut = true; } }
$('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; tch.clear(); let n = 0; try { n = +sessionStorage.getItem('kiraz:kopma') || 0; sessionStorage.setItem('kiraz:kopma', n + 1); } catch { n = 9; } if (n < 2) setTimeout(() => location.reload(), 600); else if (!$('loading').classList.contains('out')) $('ltext').textContent = t('koptu_g'); else { $('toast').textContent = t('koptu_g'); $('toast').classList.add('on'); } });
let awake; async function keepAwake() { try { if (state === 'drive' && !document.hidden) awake ??= await navigator.wakeLock?.request('screen'); awake?.addEventListener('release', () => { awake = null; }); } catch { } } document.addEventListener('visibilitychange', () => { tch.clear(); keepAwake(); });
function fullscreen() { if (!LITE || document.fullscreenElement || !document.fullscreenEnabled) return; document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); }
const autoGas = () => Math.max(.3, botInput(car, T, demo).gas);

const cur = {}, hitV = { l: 0 }; let last = 0, flameShown = 0, stuck = 0;
function sim(dt) {
  let st = cur; time += dt;
  if (state === 'drive' || state === 'watch' || state === 'end' || state === 'menu') {
    const inp = state === 'drive' ? (hold.bot ? botInput(car, T, demo) : { ...input(), ...hold }) : state === 'watch' ? botInput(car, T, demo) : { steer: 0, gas: 0, brake: 1, hand: 1, kick: 0 };
    if (state === 'menu') { car.brk = 0; car.thr = 0; car.sin = 0; car.speed = 0; car.we = 100 + Math.sin(time * 9) * 1.5; car.slipR = 0; car.hit = car.scrape = 0; car.vx = car.vz = car.r = car.wr = 0; } else { const g0 = car.gear, k0 = car.kick; car.update(dt, inp); if (car.gear > g0 && car.thr > .5) snd.blow(); if (car.flame > .75 && !flameShown) { snd.pop(); flameShown = 1; } if (car.flame < .1) flameShown = 0; if (k0 > 0 && car.kick <= 0) { car.flame = 1; } }
    capture(cur); if (car.speed > 6) cur.bump = Math.sin(car.x * 1.9 + car.z * 1.3) * .003 + Math.sin(car.x * 5.1 - car.z * 4.3) * .0015;
    // dokunmatikte R tuşu yok: duvarda takılan araba kendiliğinden yola döner
    if (state === 'drive' && tch.on) { stuck = car.thr > .4 && car.speed < 2 ? stuck + dt : 0; if (stuck > 2) { stuck = 0; reset(); toast(t('t_don')); } }
    if (state === 'drive') { scoring(dt); if (cfg.mode === 'sure') { const o = clock; clock -= dt; if (clock < 5 && Math.ceil(clock) !== Math.ceil(o) && clock > 0) snd.tone(880, .12); if (clock <= 0) finish(); } }
    if (car.hit > 1.2) { hitV.t = .3; if (time - hitV.l > .18) { snd.hit(car.hit); hitV.l = time; if (tch.on && car.hit > 2) navigator.vibrate?.(Math.min(60, car.hit * 8)); } C.shake = Math.min(1, car.hit * .16); } if (car.scrape > 4) { for (let i = 0; i < 5; i++) fx.sparkAt(car.hx, car.y + .3 + Math.random() * .4, car.hz, car.vx * .5 + (Math.random() - .5) * 5, 1 + Math.random() * 3, car.vz * .5 + (Math.random() - .5) * 5); }
    if (state === 'drive' || state === 'watch') { recT += dt; if (recT >= 1 / 62) { recT = 0; rec.push({ ...cur }); if (rec.length > REC) rec.shift(); } }
  } else if (state === 'replay') {
    repT += dt * 60; const i = Math.floor(repT); if (i >= rec.length - 2) { if (TEST) repT = 0; else endReplay(); return cur; } const a = rec[i], b = rec[i + 1], f = repT - i; Object.assign(st, a); for (const k of NUM) st[k] = lerp(a[k], b[k], f); for (const k of ANG) st[k] = a[k] + wrap(b[k] - a[k]) * f;
  }
  return st;
}
const mirCam = new THREE.PerspectiveCamera(17, 4.4, .3, 900), mirRT = new THREE.WebGLRenderTarget(440, 100, { type: THREE.HalfFloatType }); let mirN = 0;
function mirror(st) { if (mirN++ % 2) return; const M = model.body.matrixWorld; mirCam.position.set(0, 1.12, -2.4).applyMatrix4(M); mirCam.up.set(0, 1, 0); mirCam.lookAt(tmp.set(0, .85, -20).applyMatrix4(M)); model.root.visible = false; renderer.shadowMap.autoUpdate = false; const w = fx.rain.visible; fx.rain.visible = false; renderer.setRenderTarget(mirRT); renderer.render(scene, mirCam); fx.rain.visible = w; renderer.shadowMap.autoUpdate = true; model.root.visible = true; model.mirT.value = mirRT.texture; }
function camera(st, dt) { if (state === 'menu') menuCam(st); else if (state === 'replay' || state === 'watch' || state === 'end') tvCam(st, dt); else { chase(st, dt, C.snap); C.snap = 0; } }
function draw(st, dt) {
  const cockpit = state === 'drive' && cfg.cam === 2; model.pose(st, dt, cockpit); fx.flame.visible = st.flame > .3; if (fx.flame.visible) fx.flame.scale.set(1, 1, .5 + st.flame * (.7 + Math.random() * .5)); model.root.updateMatrixWorld(true);
  camera(st, dt);
  if (Math.abs(cam.fov - C.fov) > .02) { cam.fov = C.fov; cam.updateProjectionMatrix(); } cam.near = cockpit ? .08 : .15; cam.updateMatrixWorld();
  fx.update(dt, st, T); fx.rainU.vel.value.set(st.vx * (state === 'drive' ? 1 : 0), 0, st.vz * (state === 'drive' ? 1 : 0)); world.s = st.s; world.update(dt, cam, tmp2.set(st.x, st.y, st.z)); snd.update(st, state !== 'menu' && state !== 'end', cockpit, wetNow(), world.tun, M.snow);
  if (cockpit) mirror(st); fade = Math.max(0, fade - dt * 1.8); renderer.info.reset(); post.render(scene, cam, { sun: G.uSunDir.value, rays: raining() ? 0 : G.uNight.value ? .12 : cfg.time === 'gunduz' ? .14 : .20, ex: world.exposure, mb: dt > 0 ? .62 * clamp((1 / 60) / dt, .2, 1.6) : 0, carM: model.root.matrixWorld, cut, fade, time, night: G.uNight.value, wet: wetNow() }); cut = false;
  if (state === 'drive') hud(st, dt); if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
}
function frame(t) { requestAnimationFrame(frame); const ms = t - last; last = t; if (ms <= 0 || wait || lost) return; const dt = clamp(ms / 1000, .001, .05); draw(sim(dt), dt); quality(ms, dt); }

(async () => {
  $('lname').textContent = t(M.id === 'kiraz' ? 'ad' : 'h.' + M.id);
  try { await Promise.race([Promise.all(['italic 900 100px Saira', '800 60px Saira', '700 25px Saira'].map(f => document.fonts.load(f, 'KİRAZĞÇ07'))), new Promise(r => setTimeout(r, 2500))]); } catch { }
  await loadMap(M.id); await step('y_motor'); cock = makeCar(); cock.root.visible = false; scene.add(cock.root); fx = new FX(scene); fx.setStyle(M); await step('y_araba'); useCar(await getCar(cfg.car));
  buildMenu(); resize(); await applyEnv(); if (!world.P) throw Error(t('h_gok')); goMenu(); await step('y_son'); await warm(); $('ltext').textContent = t('hazir'); draw(sim(.016), .016); $('loading').classList.add('out'); document.body.classList.remove('load');
  window.KG = { pickCar, CARS, CAR, pickMap, MAPS, sun: G.uSunDir.value, car, get T() { return T; }, get M() { return M; }, get world() { return world; }, cfg, S, model, fx, post, cam, C, renderer, scene, rec, q, start, goMenu, replay, applyEnv, hold, get state() { return state; }, adv(sec, dt = 1 / 60) { let st; const n = Math.max(3, Math.round(sec / dt)); for (let i = 0; i < n; i++) { st = sim(dt); fade = 0; if (i < n - 2) { model.pose(st, dt, false); camera(st, dt); fx.update(dt, st, T); } else draw(st, dt); } }, step(dt) { draw(sim(dt), dt); }, info: () => renderer.info.render, set(k, v) { cfg[k] = v; } };
  if (!TEST) requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
})().catch(e => { console.error(e); $('ltext').textContent = t('acilamadi') + e.message; window.KGERR = String(e.stack || e); });
