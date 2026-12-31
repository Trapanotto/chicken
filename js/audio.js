// Vollständig synthetischer Ton
import { clamp } from './util.js';
export class Sound {
  constructor(light) { this.light = light; this.on = true; this.k = {}; }
  start() {
    if (this.x) { if (this.on) this.x.resume(); return; } let x; try { x = this.x = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const m = this.m = x.createGain(), c = x.createDynamicsCompressor(); m.gain.value = .7; m.connect(c).connect(x.destination); const R = x.sampleRate;
    if (!this.light) { const n = R * 1.8 | 0, ir = x.createBuffer(2, n, R); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let q = 0; for (let i = 0; i < n; i++) { q = q * .72 + (Math.random() * 2 - 1) * .28; d[i] = q * Math.exp(-i / n * 5); } } const v = x.createConvolver(); v.buffer = ir; this.hall = x.createGain(); this.hall.gain.value = 0; m.connect(this.hall).connect(v).connect(c); }
    const n = R * 2 | 0, b = this.nb = x.createBuffer(1, n, R), d = b.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; q = q * .97 + w * .03; d[i] = w * .5 + q * 3; }
    const loop = (type, f, g) => { const s = x.createBufferSource(), l = x.createBiquadFilter(), k = x.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; k.gain.value = g; s.connect(l).connect(k).connect(m); s.start(); return k.gain; }; this.rain = loop('highpass', 5200, .02); this.low = loop('lowpass', 260, .12); this.near = loop('bandpass', 700, 0);
  }
  toggle() { this.on = !this.on; this.on ? this.x?.resume() : this.x?.suspend(); }
  sleep(v) { v ? this.x?.suspend() : this.on && this.x?.resume(); }
  // Laufende Geräusche nur bei echter Änderung nachführen
  set(n, v, t = .15) { if (!this.x || Math.abs(v - (this.k[n] ?? -1)) < .004) return; this.k[n] = v; this[n]?.setTargetAtTime?.(v, this.x.currentTime, t); }
  ambience(near, rain, tun) { this.set('near', near * near * .16, .05); this.set('rain', .022 * rain * (1 - tun)); this.set('low', .12 + tun * .16); if (this.hall && this.x && Math.abs(tun - (this.tk || 0)) > .02) { this.tk = tun; this.hall.gain.setTargetAtTime(tun * .8, this.x.currentTime, .12); } }
  env(t, dur, vol, att, pan, node, hold) { const x = this.x, g = x.createGain(), p = x.createStereoPanner(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); if (hold) g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur); p.pan.value = pan; node.connect(g).connect(p).connect(this.m); }
  noise(f0, f1, dur, vol, pan = 0, att = .02, Q = .8, at = 0) { const x = this.x; if (!x || !this.on) return; const t = x.currentTime + at, s = x.createBufferSource(), f = x.createBiquadFilter(); s.buffer = this.nb; f.type = 'bandpass'; f.Q.value = Q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f); this.env(t, dur, vol, att, pan, f); s.start(t, Math.random()); s.stop(t + dur + .05); }
  tone(type, f0, f1, dur, vol, pan = 0, at = 0, fc = 1400) { const x = this.x; if (!x || !this.on) return; const t = x.currentTime + at, o = x.createOscillator(), f = x.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); f.type = 'bandpass'; f.frequency.value = fc; f.Q.value = 1.4; o.connect(f); this.env(t, dur, vol, .015, pan, f, true); o.start(t); o.stop(t + dur + .02); }
  pass(v, pan, gap) { const k = Math.max(.15, 1 - gap / 7); if (v.truck) { this.noise(900, 90, 1.5, 1.3 * k, pan, .12); this.noise(240, 60, 1.1, 1.4 * k, pan, .08); } else this.noise(1500, 180, .8, .95 * k, pan, .07); if (v.kind === 'moto') this.tone('sawtooth', 240, 120, .9, .28 * k, pan, 0, 500); }
  horn(v, dx) { const b = v.truck ? 155 : 370, pan = clamp(dx / 5, -.9, .9); for (const r of [1, 1.26]) this.tone('sawtooth', b * r * 1.06, b * r, .75, .5, pan, 0, 700); }
  flap() { for (let i = 0; i < 4; i++) this.noise(700, 260, .09, 1.1, 0, .01, .9, i * .1); this.cluck(1.2); }
  cluck(p = 1) { this.tone('sawtooth', 520 * p, 330 * p, .07, .6, 0, 0, 1100); this.tone('sawtooth', 480 * p, 700 * p, .12, .55, 0, .13, 1300); }
  step() { this.noise(2600, 1500, .035, .16, 0, .004, 2); }
  bonus() { this.tone('triangle', 880, 890, .09, .3, 0, 0, 1000); this.tone('triangle', 1320, 1330, .16, .3, 0, .08, 1400); }
  thunder(k) { const v = 1 - .6 * k; this.noise(160, 42, 3.4, 4.5 * v, .2, .05, .5); this.noise(420, 70, 1.3, 2.2 * v, -.2, .01, .6); this.noise(110, 34, 4.2, 3.2 * v, 0, .5, .5, .5); }
  bump() { this.noise(240, 90, .16, 1.6, 0, .003, .9); this.tone('triangle', 210, 120, .12, .5, 0, 0, 240); }
  goal() { [660, 880, 1320].forEach((f, i) => this.tone('triangle', f, f * 1.005, i === 2 ? .42 : .13, .34, 0, i * .12, f * 1.3)); this.cluck(1.15); }
  thud(k) { this.noise(170, 38, .32, 4.5 * k, 0, .003, .6); this.noise(1500, 300, .12, .8 * k, 0, .003); }
  crash(T) { this.noise(T ? 150 : 210, 30, 1.1, 6, 0, .002, .5); this.tone('triangle', T ? 105 : 140, 34, .55, 2.6, 0, 0, 90); this.noise(1100, 160, .28, 2.6, 0, .002, 1.2); this.noise(6200, 2600, .55, .9, 0, .003, 1.5, .05); this.noise(300, 40, .7, 4, 0, .004, .5); this.tone('sawtooth', 900, 380, .5, .9, 0, .03, 1500); this.tone('sawtooth', 700, 250, .35, .6, .2, .3, 1200); }
}
