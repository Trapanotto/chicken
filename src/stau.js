// Stau: Kolonnen auf allen vier Spuren. Vorne fährt laufend jemand los, bis das Huhn da ist, dann steht alles.
import { rand, pick, R, damp, clamp } from './util.js';
import { LAP } from './route.js';
export const J0 = 440, J1 = 535, FORM = 262; // Kopf, Ende, Bildung (das Huhn ist dann im Tunnel)
const GAPS = [-5.45, -1.85, 1.85, 5.35], KINDS = ['kombi', 'limo', 'suv', 'van', 'kombi', 'limo', 'suv', 'lkw', 'bus', 'kombi', 'van', 'limo'];

export class Stau {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.lap = -1; this.on = false; this.rel = 0; this.shut = 0; this.shutT = 0; this.filt = 1.5; this.horn = 2; }
  // Position innerhalb des Staus der aktuellen Runde
  at(S) { return S.run - Math.floor(S.run / LAP) * LAP; }
  get base() { return -this.lap * LAP; }
  form() { const { vs, lanes, spawn, free } = this.g, z0 = this.base - J0, z1 = this.base - J1;
    for (let i = vs.length - 1; i >= 0; i--) if (vs[i].z - vs[i].L / 2 < z0 + 6) { free(vs[i]); vs.splice(i, 1); }
    for (const L of lanes) { let z = z0 - rand(0, 3); while (z > z1) z = this.add(L, z) - rand(2.3, 4.6); } this.on = true; this.nf = 0; }
  add(L, front) { const v = this.g.spawn({ x: L.x, v: 0, m: KINDS }, front, true); v.lane = L; v.x = L.x + rand(-.16, .16) * (v.truck ? .4 : 1); v.z = front - v.L / 2; v.v = 0; v.jam = true; v.gap0 = rand(2.3, 4.2); return v.z - v.L / 2; }
  // Darf normaler Verkehr aus der Ferne nachkommen?
  open(S) { const p = this.at(S); return !(this.on && p < J1 - 60); }
  step(dt, S) {
    const { vs, lanes, spawn, snd } = this.g, p = this.at(S), lap = Math.floor(S.run / LAP);
    if (!this.on && p > FORM && p < FORM + 30 && this.lap !== lap) { this.lap = lap; this.form(); }
    if (!this.on) return; if (lap > this.lap || p > J1 + 90) { this.on = false; return; }
    const z0 = this.base - J0, z1 = this.base - J1, D = J0 - p;
    // Kolonnenfahrt: jeder hält Abstand zum Vordermann
    for (const L of lanes) { const q = vs.filter(v => v.lane === L).sort((a, b) => b.z - a.z); let last = null, head = null;
      q.forEach((v, i) => { if (!v.jam) { const a = q[i - 1]; if (!v.go && a && a.jam && a.z - a.L / 2 - v.z - v.L / 2 < 55 && a.v < 6) v.jam = true, v.gap0 = 3; else return; }
        const a = q[i - 1], f = v.z + v.L / 2; if (!head) head = v; const room = Math.min(a && !a.go ? a.z - a.L / 2 - f - v.gap0 : a ? a.z - a.L / 2 - f - 7 : 99, i === 0 || a.go || a.z > z0 + 6 ? Math.max(z0 - f, a && a.jam && a.z > z0 ? 0 : -99) : 99), tv = clamp(room * .55, 0, v.v > 9 ? 25 : 5.5); v.v = damp(v.v, tv, v.v > tv ? 3.2 : 1.1, dt); last = v; });
      if (last && D > 46 && last.z - last.L / 2 > z1 + 4) this.add(L, last.z - last.L / 2 - rand(2.4, 4)); L.head = head; }
    // Kopf löst sich auf, eine Spur bleibt jeweils zu
    this.shutT -= dt; if (this.shutT <= 0) { this.shutT = rand(4.2, 6); this.shut = Math.floor(R() * 4); }
    this.rel -= dt; if (this.rel <= 0 && D > 46) { const c = lanes.filter((L, i) => i !== this.shut && L.head?.jam && Math.abs(L.head.z + L.head.L / 2 - z0) < 2.5), L = c.length && pick(c); if (L) { L.head.jam = false; L.head.go = true; L.head.vt = L.v; this.rel = rand(.65, 1.15); } else this.rel = .15; }
    for (const v of vs) if (v.go) { v.v = Math.min(v.vt, v.v + (v.truck ? 3.6 : 4.6) * dt); if (v.v >= v.vt) v.go = false; }
    // Töffs schlängeln sich zwischen den Kolonnen durch
    this.filt -= dt; if (this.filt <= 0 && D < 14 && p < J1 - 40) { this.filt = rand(2.5, 4.1); const near = GAPS.reduce((a, x) => Math.abs(x - S.x) < Math.abs(a - S.x) ? x : a), x = this.nf++ ? (R() < .68 ? near : pick(GAPS)) : pick(GAPS.filter(g => g !== near)), m = spawn({ x, v: 10.5, m: ['moto'] }, Math.max(z1 - 6, S.z - 95)); m.x = x; m.filt = true; }
    for (const v of vs) if (v.filt && !v.warn && S.z - v.z < 42) { v.warn = true; if (S.z > v.z) snd.horn(v, clamp((v.x - S.x) / 6, -.9, .9)); }
    this.horn -= dt; if (this.horn <= 0 && D < 60 && p < J1) { this.horn = rand(1.6, 5); const v = pick(vs); if (v?.jam) snd.horn(v, clamp((v.x - S.x) / 6, -.9, .9)); }
  }
}
// Stehende Fahrzeuge sind fest: man prallt ab, statt zu sterben, und kann über Dächer laufen
export const solid = v => (v.jam || v.park) && v.v < 6.5;
export function collide(vs, S, px, pz, le = -8.4) { let g = 0, roof = null, hit = false;
  for (const v of vs) { if (!solid(v) || Math.abs(v.z - S.z) > v.L / 2 + 1) continue;
    for (const b of v.boxes) { const x0 = v.x + b[0] - .12, x1 = v.x + b[1] + .12, z0 = v.z + b[4] - .2, z1 = v.z + b[5] + .24; if (S.x <= x0 || S.x >= x1 || S.z <= z0 || S.z >= z1) continue;
      if (S.y >= b[3] - .22) { if (b[3] > g) g = b[3], roof = v; continue; } if (S.y + .46 <= b[2]) continue;
      hit = true; const side = px <= x0 + .02 ? x0 : px >= x1 - .02 ? x1 : null; if (side !== null && side > le - .05 && side < 5.8) { S.x = side; S.vx = 0; } else if (pz >= z1 - .3 || S.z > v.z) { S.z = z1; S.vz = Math.max(0, v.v); } else { S.z = z0; S.vz = Math.min(0, S.vz); } } }
  return { g, roof, hit }; }
