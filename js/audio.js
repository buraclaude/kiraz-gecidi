// Ses: gerçek araba kayıtları. Her motor rölanti, gaz kesik ve gaz açık katmanlarından; lastik, egzoz patlaması,
// turbo tahliyesi, çarpma, yol ve yağmur da kayıttan gelir. Yalnız turbo ıslığı ve puan tınıları sentezdir.
import { RATE, BANK, FX } from './samples.js';
// g: motor yüksekliği, tu: turbo, pop: gaz kesince egzoz patlaması, lo: egzoz bası (dB)
const ENG = { ae86: { g: 1.2, tu: 0, pop: .5, lo: 2 }, na: { g: 1.1, tu: 0, pop: .25, lo: 2 }, sr20: { g: 1, tu: 1, pop: 1, lo: 3 }, rb26: { g: .95, tu: .9, pop: .8, lo: 4 }, vq35: { g: 1, tu: 0, pop: .5, lo: 4 }, '13b': { g: 1.05, tu: .8, pop: 1.3, lo: 3 } };
const files = {};
function pcm(name) { // WAV başlığını okur, 16 bit örnekleri döndürür
  return files[name] || (files[name] = fetch('sound/' + name + '.wav').then(r => { if (!r.ok) throw new Error('Ses açılamadı: ' + name); return r.arrayBuffer(); }).then(b => {
    const v = new DataView(b); let p = 12; while (p < b.byteLength - 8 && v.getUint32(p) !== 0x64617461) p += 8 + v.getUint32(p + 4, true);
    return new Int16Array(b.slice(p + 8, p + 8 + (v.getUint32(p + 4, true) & ~1)));
  }).catch(e => { delete files[name]; throw e; }));
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export class Sound {
  constructor() { this.on = true; this.ok = false; this.kind = 'ae86'; this.E = ENG.ae86; this.A = []; this.fxb = {}; this.L = {}; this.load = 0; this.off = 0; }
  // Kayıtlar menüde inmeye başlar; ses ilk tıklamada açılır.
  setEngine(k) { this.kind = ENG[k] ? k : 'ae86'; this.E = ENG[this.kind]; const w = this.kind; pcm(w).then(d => { if (this.ok && w === this.kind) this.engine(d); }).catch(e => console.warn(e.message)); if (!this.fxp) this.fxp = pcm('fx').then(d => { if (this.ok) this.effects(d); }).catch(e => { this.fxp = 0; console.warn(e.message); }); }
  start(test) {
    if (this.ok) { this.ac.resume(); return Promise.resolve(); } const AC = window.AudioContext || window.webkitAudioContext; if (!test && !AC) return Promise.resolve();
    const ac = this.ac = test || new AC(), G = v => { const g = ac.createGain(); g.gain.value = v; return g; }, B = (type, f, q = .7, g = 0) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.gain.value = g; return x; };
    const m = this.master = G(this.on ? .9 : 0), cp = ac.createDynamicsCompressor(); cp.threshold.value = -9; cp.knee.value = 8; cp.ratio.value = 6; cp.attack.value = .004; cp.release.value = .16; m.connect(cp).connect(ac.destination);
    // motor yolu: katmanlar → egzoz bası → parlaklık → kabin
    this.bus = G(1); this.low = B('lowshelf', 130); this.lp = B('lowpass', 6000, .5); this.cab = B('highshelf', 1500, .7, 0); this.eg = G(0); this.bus.connect(this.low).connect(this.lp).connect(this.cab).connect(this.eg).connect(m);
    // dağ yamacından dönen yankı
    const d = ac.createDelay(.5), d2 = ac.createDelay(.5), ef = B('lowpass', 1700, .4), eg = this.echo = G(.16), fb = G(.32); d.delayTime.value = .13; d2.delayTime.value = .21; this.send = G(1); this.send.connect(ef); ef.connect(d).connect(eg).connect(m); d.connect(d2).connect(fb).connect(d); this.eg.connect(this.send);
    this.tyre = B('highpass', 200); this.tyre.connect(m); this.tyre.connect(this.send);
    const t = this.tu = ac.createOscillator(); t.frequency.value = 5000; this.tuG = G(0); t.connect(this.tuG).connect(m); t.start();
    this.windF = B('bandpass', 500, .5); this.windF.connect(m); this.sprayF = B('highpass', 2400, .5); this.sprayF.connect(m);
    this.G = G; this.ok = true; const w = this.kind; if (!test) document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume()); return Promise.all([pcm(w).then(x => { if (w === this.kind) this.engine(x); }), pcm('fx').then(x => this.effects(x))]).catch(e => console.warn(e.message));
  }
  buf(d, o, n) { const b = this.ac.createBuffer(1, n, RATE), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = d[o + i] / 32768; return b; }
  loop(b, dest) { const s = this.ac.createBufferSource(), g = this.G(0); s.buffer = b; s.loop = true; s.connect(g).connect(dest); s.start(0, Math.random() * b.duration); return { s, g }; }
  engine(d) {
    const t = this.ac.currentTime; for (const l of this.A) { l.g.gain.setTargetAtTime(0, t, .04); l.s.stop(t + .3); }
    const all = BANK[this.kind].map(([k, r, o, n]) => ({ k, r, ...this.loop(this.buf(d, o, n), this.bus) })); this.A = all; const id = all.filter(l => l.k === 'idle');
    this.bOn = [...id, ...all.filter(l => l.k === 'on')]; this.bOff = [...id, ...all.filter(l => l.k === 'off')]; this.low.gain.value = this.E.lo;
  }
  effects(d) {
    if (this.L.ciyak) return; for (const k in FX) this.fxb[k] = this.buf(d, ...FX[k]); const to = { ciyak: this.tyre, ciyak2: this.tyre, duman: this.tyre, yol: this.master, yagmur: this.master, surtme: this.master };
    for (const k in to) this.L[k] = this.loop(this.fxb[k], to[k]); this.L.ruzgar = this.loop(this.fxb.yagmur, this.windF); this.L.su = this.loop(this.fxb.yagmur, this.sprayF);
  }
  setOn(v) { this.on = v; if (this.ok) this.master.gain.setTargetAtTime(v ? .9 : 0, this.ac.currentTime, .05); }
  play(k, g, rate = 1, delay = 0, echo = 1) { const b = this.fxb[k]; if (!this.ok || !b) return; const s = this.ac.createBufferSource(), a = this.G(g); s.buffer = b; s.playbackRate.value = rate; s.connect(a); a.connect(this.master); if (echo) a.connect(this.send); s.start(this.ac.currentTime + delay); }
  hit(v) { const q = clamp(v / 9, .12, 1), r = .92 + Math.random() * .16; this.play('carp2', q * 1.3, r); if (v > 2.4) this.play('carp3', q * .8, r * .9); if (v > 5) this.play('carp1', q * 1.1, r); }
  blow() { if (this.E.tu) this.play('tahliye' + (1 + (Math.random() * 2 | 0)), .34 * this.E.tu, .95 + Math.random() * .15); }
  pop(g = 1, delay = 0) { this.play('pat' + (1 + (Math.random() * 6 | 0)), g * (.5 + Math.random() * .25), .8 + Math.random() * .3, delay); }
  tone(f, d = .12, g = .12, dl = 0) { if (!this.ok) return; const ac = this.ac, t = ac.currentTime + dl, o = ac.createOscillator(), a = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .01); a.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(a).connect(this.master); o.start(t); o.stop(t + d + .02); }
  // komşu iki devir katmanı arasında eşit güçte geçiş
  mix(bank, r, amp) { let i = 0; while (i < bank.length - 1 && r > bank[i + 1].r) i++; const a = bank[i], b = bank[i + 1]; if (!b || r <= a.r) { a.w += amp * amp; return; } let x = Math.log(r / a.r) / Math.log(b.r / a.r); x = clamp((x - .15) / .7, 0, 1); a.w += amp * amp * (1 - x); b.w += amp * amp * x; }
  update(st, on, cockpit, wet, tun = 0, snow = 0) {
    if (!this.ok) return; const t = this.ac.currentTime, S = (p, v, k = .04) => p.setTargetAtTime(v, t, k), L = this.L, E = this.E, r = clamp(st.rpm, 700, 8600), v = Math.abs(st.speed), dt = clamp(t - (this.t0 ?? t), 0, .1); this.t0 = t;
    const gas = clamp(st.thr, 0, 1) * (st.sh > .02 ? .1 : 1); this.load += (gas - this.load) * (1 - Math.exp(-dt / (gas > this.load ? .045 : .07))); const ld = this.load;
    for (const l of this.A) l.w = 0;
    if (this.A.length) { this.mix(this.bOn, r, Math.sqrt(ld)); this.mix(this.bOff, r, .72 * Math.sqrt(1 - ld)); for (const l of this.A) { S(l.g.gain, Math.sqrt(l.w), .022); l.s.playbackRate.setTargetAtTime(clamp(r / l.r, .35, 2.4), t, .014); } }
    S(this.eg.gain, on ? E.g * (.36 + .55 * ld + .42 * clamp((r - 1500) / 6000, 0, 1)) * (cockpit ? .85 : 1) : 0, on ? .05 : .12); S(this.lp.frequency, cockpit ? 2600 + ld * 2600 : 4200 + ld * 8500 + r * .3, .05); S(this.cab.gain, cockpit ? -5 : 0, .1); S(this.echo.gain, (cockpit ? .05 : .16) + tun * (cockpit ? .22 : .62), .1);
    S(this.tuG.gain, on ? (st.boost || 0) * .011 * E.tu * (cockpit ? 1.5 : 1) : 0); S(this.tu.frequency, 3400 + (st.boost || 0) * 5400, .1);
    // yüksek devirde gaz bırakılınca turbo tahliyesi ve egzoz çatırtısı
    if (on && st.thr > .6) this.hot = r; else if (on && st.thr < .2 && this.hot) { if (this.hot > 4600) { if ((this.bo || 0) > .5) this.blow(); const n = Math.random() < E.pop * .8 ? 1 + (Math.random() * 3.5 * E.pop | 0) : 0; let q = .07; for (let i = 0; i < n; i++) { this.pop(.45, q); q += .06 + Math.random() * .14; } } this.hot = 0; } if (st.thr > .5) this.bo = st.boost || 0;
    if (!L.ciyak) return; const go = on ? 1 : 0, sl = clamp((st.slipR - 2.5) / 8, 0, 1) * clamp(v / 6 + .3, 0, 1) * go, big = clamp((st.slipR - 7) / 14, 0, 1) * go, w = wet ? .22 : snow ? .16 : 1, k = cockpit ? .7 : 1, pr = clamp(.84 + v * .009 + st.slipR * .006, .8, 1.25);
    S(L.ciyak.g.gain, sl * (1 - big * .5) * 1.15 * w * k, .06); S(L.ciyak2.g.gain, sl * big * .9 * w * k, .08); S(L.duman.g.gain, big * .85 * w * k, .09); S(L.ciyak.s.playbackRate, pr, .1); S(L.ciyak2.s.playbackRate, pr * 1.04, .1); S(L.duman.s.playbackRate, .85 + big * .3, .1);
    S(L.yol.g.gain, go * clamp(v * (snow ? .013 : .0075), 0, snow ? .42 : .24) * (cockpit ? 1.5 : 1), .1); S(L.yol.s.playbackRate, clamp(.6 + v * .016, .6, 1.3), .2); S(L.ruzgar.g.gain, go * Math.min(.5, v * v * .0004), .1); S(this.windF.frequency, 260 + v * 18, .1);
    S(L.yagmur.g.gain, wet ? (cockpit ? .5 : .34) : 0, .2); S(L.su.g.gain, wet ? go * clamp(v * .03 + sl * .35, 0, .8) : 0, .1); S(L.surtme.g.gain, go * clamp(((st.scrape || 0) - .5) / 9, 0, .8), .03);
  }
}
