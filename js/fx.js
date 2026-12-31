// Teilchen: Gischt, Tropfen, Federn. Feste Puffer, keine Speicherarbeit im Lauf.
import { clamp, rand } from './util.js';
const K = 21, MAX = 900; // x y z vx vy vz Schwere Bremse Grösse Wachstum Leben Alter r g b a Drehung Art Same Breite Drall
export class Parts {
  constructor() { this.s = new Float64Array(MAX * K); this.a = new Float32Array(MAX * 12); this.n = 0; this.max = MAX; }
  add(x, y, z, vx, vy, vz, g, drag, size, grow, life, r, gg, b, a, rot, kind, wide = 1, spin = 0) { if (this.n >= this.max) return; const s = this.s, o = this.n++ * K; s[o] = x; s[o + 1] = y; s[o + 2] = z; s[o + 3] = vx; s[o + 4] = vy; s[o + 5] = vz; s[o + 6] = g; s[o + 7] = drag; s[o + 8] = size; s[o + 9] = grow; s[o + 10] = life; s[o + 11] = 0; s[o + 12] = r; s[o + 13] = gg; s[o + 14] = b; s[o + 15] = a; s[o + 16] = rot; s[o + 17] = kind; s[o + 18] = Math.random(); s[o + 19] = wide; s[o + 20] = spin; }
  step(dt) {
    const s = this.s, a = this.a; for (let i = 0; i < this.n; i++) {
      let o = i * K; if ((s[o + 11] += dt) >= s[o + 10]) { const l = --this.n * K; if (l !== o) s.copyWithin(o, l, l + K); i--; continue; }
      const k = Math.exp(-s[o + 7] * dt), t = s[o + 11] / s[o + 10]; s[o + 3] *= k; s[o + 5] *= k; s[o + 4] = s[o + 4] * k - s[o + 6] * dt; s[o] += s[o + 3] * dt; s[o + 1] += s[o + 4] * dt; s[o + 2] += s[o + 5] * dt; s[o + 8] += s[o + 9] * dt; s[o + 16] += s[o + 20] * dt;
      if (s[o + 1] < .012) { s[o + 1] = .012; s[o + 4] = 0; s[o + 3] *= .8; s[o + 5] *= .8; s[o + 20] = 0; if (s[o + 17] === 1) s[o + 11] = s[o + 10]; }
      const q = i * 12; a[q] = s[o]; a[q + 1] = s[o + 1]; a[q + 2] = s[o + 2]; a[q + 3] = s[o + 8]; a[q + 4] = s[o + 12]; a[q + 5] = s[o + 13]; a[q + 6] = s[o + 14]; a[q + 7] = s[o + 15] * (s[o + 17] === 2 ? 1 - clamp((t - .85) / .15) : Math.min(1, t * 9) * (1 - t)); a[q + 8] = s[o + 16]; a[q + 9] = s[o + 17]; a[q + 10] = s[o + 18]; a[q + 11] = s[o + 19];
    }
  }
  // Gischt hinter den Rädern
  spray(v, wheels, g, wx, dt, amb, q) {
    const dz = g.z - v.z; if (dz > 110 || dz < -14 || v.v < 2 || wx.wet < .3) return; const hot = dz < 12 && dz > -9, big = v.truck; v.acc += Math.min(1, v.v / 14) * wx.wet * (big ? 62 : v.kind === 'moto' ? 12 : 36) * q * (dz > 45 ? .45 : hot ? 1.8 : 1) * dt;
    while (v.acc > 1) {
      v.acc--; const w = wheels[Math.floor(Math.random() * wheels.length)], s = Math.sign(w[0]) || (Math.random() < .5 ? -1 : 1), L = .9 + .5 * wx.dark, b = amb;
      this.add(v.x + w[0] + s * .3, .2, v.z + w[2] - .4, s * rand(.1, hot ? 2.2 : 1.2), big ? rand(.9, 3) : rand(.5, 1.7), v.v * rand(.42, .62), 0, 1.5, .28, rand(.9, 1.9) * (big ? 1.4 : .95), big ? rand(.5, 1.1) : rand(.4, .9), b[0] * L + .05, b[1] * L + .045, b[2] * L + .035, hot ? .34 : .20, rand(0, 6), 0);
      if (dz < 26 && dz > -3) for (let i = 0; i < (hot ? 3 : 1); i++) this.drop(v.x + w[0] + s * .2, rand(.03, .3), v.z + w[2], s * rand(.4, 4), rand(.5, 4), v.v * rand(.3, .7), b);
    }
  }
  drop(x, y, z, vx, vy, vz, b) { this.add(x, y, z, vx, vy, vz, 9.8, .4, .003 + .006 * Math.random() ** 3, 0, rand(.25, .8), b[0] * 1.6 + .12, b[1] * 1.6 + .11, b[2] * 1.6 + .10, .75, 0, 1); }
  burst(v, x, z, k, amb) { const s = Math.sign(x - v.x) || 1, e = v.x + s * v.w; for (let i = 0; i < 10 * k; i++) this.add(e + s * rand(.35, .7), rand(.15, .6), z - rand(1.2, 7), s * rand(.4, 2.2), rand(.2, 1.3), rand(3, 9), 0, 1.7, rand(.22, .4), rand(1, 1.8), rand(.5, 1.1), amb[0] + .06, amb[1] + .055, amb[2] + .05, .2, rand(0, 6), 0); for (let i = 0; i < 30 * k; i++) this.drop(e + s * rand(.05, .4), rand(.05, .5), z - rand(.8, 5), s * rand(.6, 4.5), rand(.6, 4), rand(2, 11), amb); }
  feathers(n, g, vz, up, amb) { const C = [[.9, .78, .55], [.85, .68, .42], [.45, .16, .04], [.95, .86, .7], [.3, .17, .08]]; for (let i = 0; i < n; i++) { const c = C[i % 5], l = .5 + amb[1] * 2; this.add(g.x + rand(-.25, .25), g.y + .35 + rand(-.15, .35), g.z - rand(.1, .9), rand(-2.6, 2.6), rand(.8, up), vz * rand(.5, 1.05), 1.6, .9, rand(.035, .075), 0, rand(1.6, 3.4), c[0] * l, c[1] * l, c[2] * l, 1, rand(0, 6), 2, .42, rand(-7, 7)); } }
  blood(n, g, vz) { for (let i = 0; i < n; i++) this.add(g.x + rand(-.15, .15), g.y + .3 + rand(-.1, .2), g.z - rand(0, .4), rand(-3.5, 3.5), rand(.5, 4.5), vz * rand(.5, 1.1), 9.8, .3, .006 + .02 * Math.random() ** 2, 0, rand(.4, 1), .16, .004, .004, 1, 0, 1); }
}
// Spritzer auf der Kamera: einmal gezeichnet, danach kostenlos
export function lensBlood(c) {
  const W = c.width = Math.min(innerWidth, 1400), H = c.height = Math.round(W * innerHeight / innerWidth), g = c.getContext('2d'), u = Math.sqrt(W * H) / 900; g.clearRect(0, 0, W, H);
  const blob = (x, y, r) => { const q = g.createRadialGradient(x - r * .25, y - r * .3, r * .05, x, y, r); q.addColorStop(0, '#8e0f12'); q.addColorStop(.6, '#5c0508'); q.addColorStop(.92, '#350204'); q.addColorStop(1, '#350204cc'); g.fillStyle = q; g.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * 6.2832, k = r * (1 + .10 * Math.sin(a * 3 + x) + .06 * Math.sin(a * 5 + y)); g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.fill(); g.fillStyle = '#ffffff38'; g.beginPath(); g.ellipse(x - r * .32, y - r * .4, r * .16, r * .08, -.6, 0, 7); g.fill(); };
  for (let i = 0; i < 9; i++) { const a = rand(0, 6.28), d = rand(.28, .58), x = W * (.5 + Math.cos(a) * d), y = H * (.45 + Math.sin(a) * d * .9), r = rand(12, 46) * u; g.fillStyle = '#4a0406'; const l = rand(1, 4) * r, w = r * .16; g.beginPath(); g.roundRect(x - w, y, w * 2, l, w); g.fill(); blob(x, y + l, w * 1.5); blob(x, y, r); for (let k = 0; k < 14; k++) { const e = a + rand(-.7, .7), D = r * rand(1.2, 5); blob(x + Math.cos(e) * D, y + Math.sin(e) * D, rand(1, 6) * u); } }
}
