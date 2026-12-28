// Vollständig synthetischer Ton
export class Sound {
  start() { if (this.x) { this.x.resume(); return; } let x; try { x = this.x = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const m = this.m = x.createGain(); m.gain.value = .7; const c = x.createDynamicsCompressor(); m.connect(c).connect(x.destination);
    const n = x.sampleRate * 3, b = this.nb = x.createBuffer(1, n, x.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; q = q * .97 + w * .03; d[i] = w * .5 + q * 3; }
    const loop = (type, f, g) => { const s = x.createBufferSource(); s.buffer = b; s.loop = true; const l = x.createBiquadFilter(); l.type = type; l.frequency.value = f; const k = x.createGain(); k.gain.value = g; s.connect(l).connect(k).connect(m); s.start(); return k; };
    loop('highpass', 5200, .022); this.low = loop('lowpass', 260, .12); this.near = loop('bandpass', 700, 0); }
  noise(f0, f1, dur, vol, pan = 0, att = .02, Q = .8, at = 0) { const x = this.x; if (!x) return; const t = x.currentTime + at, s = x.createBufferSource(); s.buffer = this.nb; const f = x.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = Q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = x.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur); const p = x.createStereoPanner(); p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(this.m); s.start(t, Math.random() * 2); s.stop(t + dur + .05); }
  tone(type, f0, f1, dur, vol, pan = 0, at = 0, fc = 1400) { const x = this.x; if (!x) return; const t = x.currentTime + at, o = x.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); const f = x.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fc; f.Q.value = 1.4; const g = x.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur); const p = x.createStereoPanner(); p.pan.value = pan; o.connect(f).connect(g).connect(p).connect(this.m); o.start(t); o.stop(t + dur + .02); }
  whoosh(v, pan, gap) { const k = Math.max(.15, 1 - gap / 7); v.truck ? (this.noise(900, 90, 1.5, 1.3 * k, pan, .12), this.noise(240, 60, 1.1, 1.4 * k, pan, .08)) : this.noise(1500, 180, .8, .95 * k, pan, .07); if (v.kind === 'moto') this.tone('sawtooth', 240, 120, .9, .28 * k, pan, 0, 500); }
  horn(v, pan) { const b = v.truck ? 155 : 370; for (const r of [1, 1.26]) { this.tone('sawtooth', b * r * 1.06, b * r, .75, .5, pan, 0, 700); } }
  flap() { for (let i = 0; i < 4; i++) this.noise(700, 260, .09, 1.1, 0, .01, .9, i * .1); }
  cluck(p = 1) { this.tone('sawtooth', 520 * p, 330 * p, .07, .6, 0, 0, 1100); this.tone('sawtooth', 480 * p, 700 * p, .12, .55, 0, .13, 1300); }
  step() { this.noise(2600, 1500, .035, .16, 0, .004, 2); }
  bonus() { this.tone('triangle', 880, 890, .09, .3, 0, 0, 1000); this.tone('triangle', 1320, 1330, .16, .3, 0, .08, 1400); }
  crash() { this.noise(300, 40, .7, 4, 0, .004, .5); this.noise(3000, 400, .4, .8, 0, .004); this.tone('sawtooth', 900, 380, .5, .9, 0, .03, 1500); this.tone('sawtooth', 700, 250, .35, .6, .2, .3, 1200); }
}
