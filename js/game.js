// Spiellogik ohne Darstellung. Das Huhn läuft Richtung -z, der Verkehr kommt mit +z entgegen.
// Ereignisse gehen über on(name, daten) nach aussen; damit läuft alles auch in Node (test/).
import { clamp, lerp, smooth, damp, rand, pick } from './util.js';
import { LAP, JAM, REST, stage, leftEdge, RIGHT } from './route.js';

const side = (x, y0, y1, z0, z1) => [[-x[1], -x[0], y0, y1, z0, z1], [x[0], x[1], y0, y1, z0, z1]];
const car = (L, w, hood, roof, zc) => ({ L, w, boxes: [[-w, w, .12, hood, zc, L / 2], [-w, w, .12, roof, -L / 2, zc]] });
// Länge, halbe Breite und Trefferkörper [x0, x1, y0, y1, z0, z1]
export const KINDS = {
  microlino: car(2.52,.74,.91,1.5,.86),
  charleston: car(3.86,.79,.94,1.62,.68),
  t2: car(4.54,.89,1.26,1.99,1.91),
  cybertruck: car(5.7,1.04,1.14,1.8,1.56),
  tesla: car(4.72,.93,.86,1.44,1.05),
  ambulanz: car(6.18,1.09,1.29,2.94,2.06),
  polizei: car(4.6,.92,.98,1.62,.68),
  kombi: car(4.6, .92, .98, 1.48, .68),
  limo: car(4.8, .93, .96, 1.43, .63),
  suv: car(4.7, .96, 1.12, 1.68, .78),
  van: car(5.4, 1, 1.22, 2.34, 1.47),
  lkw: { L: 16.4, w: 1.27, truck: true, boxes: [[-1.27, 1.27, .2, 4, 4, 8.2], [-1.27, 1.27, 1.05, 4, -8.2, 4], ...side([.95, 1.2], 0, 1.2, 2.45, 3.5), ...side([1.1, 1.25], .5, 1.05, -3.3, 1.8), ...side([.95, 1.2], 0, 1.2, -7.2, -3.7)] },
  bus: { L: 12.2, w: 1.26, truck: true, boxes: [[-1.26, 1.26, .2, 3.25, -6.1, 6.1]] },
  moto: { L: 2.1, w: .36, boxes: [[-.36, .36, .05, 1.6, -1.02, 1.02]] },
};
const LANES = [
  { x: -5.56, v: 22.5, kinds: ['lkw', 'lkw', 'lkw', 'kombi', 'suv', 'bus', 'limo', 'van','t2','charleston','microlino'] },
  { x: -1.32, v: 26.5, kinds: ['lkw', 'kombi', 'suv', 'limo', 'van', 'kombi', 'moto', 'lkw','cybertruck','tesla','t2'] },
  { x: 2.92, v: 31.5, kinds: ['limo', 'suv', 'kombi', 'limo', 'moto', 'van','tesla','cybertruck'] },
];
const JAM_KINDS = ['microlino','charleston','tesla','t2','cybertruck','kombi', 'limo', 'suv', 'van', 'kombi', 'limo', 'suv', 'lkw', 'bus', 'kombi', 'van', 'limo'];
const GAPS = [-3.44, .8];
const FORM = 262; // Stau bildet sich, solange das Huhn im Tunnel ist
const EXIT_X = -11.2, PARK_X = -17.4;
export const STRIDE = 5.15; // Schrittphase in Radiant pro Meter
const WALK = 4.8, RUN = 7.2, SLOW = 2.6;
export const HEAPS = [34, 56, 78, 100, 122, 142].map((d, i) => ({ x: i % 2 ? -11.9 : -10.4, at: REST[0] + d }));

export const solid = v => (v.jam || v.park) && v.v < 6.5;

export class Game {
  constructor(on = () => {}) {
    this.on = on; this.cars = []; this.far = []; this.pool = [];
    this.lanes = LANES.map(l => ({ ...l, v0: l.v, next: 0, head: null }));
    this.keys = { up: false, down: false, left: false, right: false, flap: false };
    this.plateId = Math.floor(Math.random()*64); this.t = 0; this.best = 0; this.mode = 'intro'; this.heaps = HEAPS.map(() => true); this.heapLap = 0;
    for (let i = 0; i < 9; i++) this.far.push({ plate:this.plateId++ % 64, kind: pick(i % 3 ? ['microlino','charleston','tesla','t2','cybertruck','kombi', 'suv', 'limo', 'van'] : ['lkw', 'bus']), x: [17.4, 13.7, 10.2][i % 3], v: [23, 29, 34][i % 3], z: -i * 48 + rand(-10, 10), spin: 0, tint: Math.random() });
    for (const f of this.far) f.L = KINDS[f.kind].L;
    this.reset(); this.mode = 'intro';
  }

  reset() {
    for (const f of this.far) f.z -= this.z || 0;
    this.pool.push(...this.cars); this.cars.length = 0;
    Object.assign(this, {
      x: LANES[1].x, y: 0, z: 0, vx: 0, vy: 0, vz: -WALK, air: false, ground: 0, phase: 0, cool: 0, want: 0,
      run: 0, bonus: 0, combo: 1, comboT: 0, comboX: 99, stage: 0, time: 0, bump: 0, aim: null, aimT: 0,
      campT: 0, campX: LANES[1].x, edgeT: 0, huntT: 0, dead: 0, spin: null, rx: 0, ry: 0, rz: 0, hits: 0, killer: null,
      shake: 0, wind: 0, push: 0, pushV: 0,
      jam: { lap: -1, on: false, rel: 0, shut: 0, shutT: 0, filt: 1.5, horn: 2, n: 0 }, rest: { lap: 0, t: 0, n: 0, exits: 0 },
    });
    this.nextPolice = this.t + 8; this.nextAmbulance = this.t + 17; this.heaps.fill(true); this.heapLap = 0;
    this.lanes.forEach((l, i) => {
      l.v = l.v0; l.next = 0; l.head = null;
      let count = 0;
      for (let d = 85 + ((i + 2) % this.lanes.length) * 32; d < 400; d += rand(55, 105)) {
        if (this.busy(l, this.z - d) >= 2) continue;
        const models = i === 0 && count === 1 ? ['ambulanz'] :
                       i === 2 && count === 0 ? ['polizei'] : l.kinds;
        this.spawn(l, this.z - d, models);
        count++;
      }
    });
  }
  start() { this.reset(); for (const v of this.cars) v.v *= .92; this.mode = 'run'; this.on('start'); }
  get difficulty() { return 1 - Math.exp(-this.run / 1050); }
  get score() { return Math.floor(this.run + this.bonus); }
  get lapPos() { return this.run % LAP; }

  spawn(lane, z, kinds = lane.kinds) {
    // Bestehenden Verkehrsplatz nutzen, damit die freie Spur erhalten bleibt.
    if (kinds === lane.kinds && lane === this.lanes[2] && this.t >= this.nextPolice) {
      kinds = ['polizei'];
      this.nextPolice = this.t + rand(17, 25); this.nextAmbulance=Math.max(this.nextAmbulance,this.t+5);
    }
    if (kinds === lane.kinds && lane === this.lanes[1] && this.t >= this.nextAmbulance) {
      kinds = ['ambulanz'];
      this.nextAmbulance = this.t + rand(19,29);
      this.nextPolice = Math.max(this.nextPolice, this.t+7);
    }
    const kind = pick(kinds), k = KINDS[kind], v = this.pool.pop() || {};
    return this.cars[this.cars.push(Object.assign(v, {
      kind, plate: this.plateId++ % 64, L: k.L, w: k.w, truck: !!k.truck, boxes: k.boxes, lane, z, v: lane.v, tint: Math.random(), skin: Math.floor(Math.random() * 3), spin: rand(0, 6),
      x: lane.x + (kind === 'moto' ? rand(-1, 1) : rand(-.22, .22) * (k.truck ? .5 : 1)), tx: null, dodge: null, steer: 0, brake: 0, acc: 0,
      passed: false, rear: false, honk: false, warn: false, over: null, jam: false, go: false, park: false, filt: false, roofed: false, exit: 0, enter: 0, tried: false, gap0: 3, vt: 0,
    })) - 1];
  }
  // Wie viele andere Spuren sind im selben Zeitfenster beim Huhn belegt?
  busy(lane, z, len = 12) {
    const vz = this.vz || -WALK, vr = lane.v - vz, a = (this.z - z - len / 2) / vr - .42, b = (this.z - z + len / 2) / vr + .42; let n = 0;
    for (const l of this.lanes) if (l !== lane && this.cars.some(v => { if (v.lane !== l || v.z > this.z - 4) return false; const r = v.v - vz, t = (this.z - v.z) / r, h = v.L / 2 / r; return t + h > a && t - h < b; })) n++;
    return n;
  }
  flap() {
    if (this.mode !== 'run') return;
    if (this.air || this.cool > 0) { this.want = .34; return; }
    this.want = 0; this.vy = 5; this.air = true; this.on('flap');
  }
  near(v, text, pts) {
    const moved = Math.abs(this.x - this.comboX) > .7 || text !== 'Knapp';
    if (this.comboT > 0) this.combo = moved ? Math.min(5, this.combo + 1) : Math.max(1, this.combo - 1);
    this.comboX = this.x; this.comboT = 4.5; const p = pts * this.combo; this.bonus += p; this.on('bonus', { text, p, left: v.x < this.x });
  }

  step(dt) {
    this.t += dt;
    if (this.mode === 'run') this.stepRun(dt); else if (this.mode === 'over') this.stepDead(dt); else this.stepIntro(dt);
    this.stepCars(dt);
    this.shake = damp(this.shake, 0, 3.2, dt); this.wind = damp(this.wind, 0, 2.4, dt);
    this.pushV += (-90 * this.push - 9 * this.pushV) * dt; this.push += this.pushV * dt;
  }
  stepIntro(dt) {
    this.vz = -3.6;
    this.z += this.vz * dt;

    if (this.z <= -LAP) {
      this.z += LAP;
      for (const v of this.cars) v.z += LAP;
      for (const v of this.far) v.z += LAP;
    }
    for (const l of this.lanes) {
      l.next -= (l.v - this.vz) * dt;
      if (l.next <= 0) {
        this.spawn(l, this.z - 440);
        l.next = rand(60, 105);
      }
    }

    // Vor der Fahrzeugfront ausweichen, erst hinter dem Heck zurückkehren.
    const middle = this.lanes[1];
    let danger = false, left = 0, right = 0;
    for (const v of this.cars) {
      const distance = this.z - v.z;
      if (distance < -v.L / 2 - 2) continue;
      const eta = (distance - v.L / 2) / (v.v - this.vz);
      if (eta > (v.lane === middle ? .85 : 1.25)) continue;
      if (v.lane === middle) danger = true;
      else if (v.x < middle.x) left++;
      else right++;
    }
    if (!danger) this.aim = null;
    else if (this.aim === null) {
      const goLeft = left === right ? this.x < middle.x || (this.x === middle.x && Math.random() < .5) : left < right;
      this.aim = GAPS[goLeft ? 0 : 1];
    }
    const delta = (this.aim ?? middle.x) - this.x;
    this.vx = damp(this.vx, clamp(delta * 6, -4.8, 4.8), 20, dt);
    this.phase += Math.hypot(this.vz,this.vx) * dt * STRIDE;
    this.x += this.vx * dt;
    if (Math.abs(delta) < .002 && Math.abs(this.vx) < .02) {
      this.x = this.aim ?? middle.x;
      this.vx = 0;
    }
  }

  stepRun(dt) {
    const k = this.keys, px = this.x, pz = this.z, tv = k.up ? RUN : k.down ? SLOW : WALK;
    let ax = 0; if (k.left || k.right) { this.aim = null; ax = (k.right ? 1 : 0) - (k.left ? 1 : 0); } else if (this.aim !== null) ax = clamp((this.aim - this.x) * 1.75, -1, 1);
    this.vz = damp(this.vz, -tv, 4, dt); this.vx = damp(this.vx, ax * (this.air ? 6.2 : 5.2), this.aim !== null ? 18 : this.air ? 5 : 9, dt);
    if (this.aim !== null && (this.aimT -= dt) <= 0) this.aim = null;
    this.x += this.vx * dt; this.z += this.vz * dt;
    const le = leftEdge(this.run); if (this.x < le) { this.x = le; this.vx = 0; } if (this.x > RIGHT) { this.x = RIGHT; this.vx = 0; }
    this.collide(px, pz, le);
    this.run = Math.max(this.run, -this.z, 0);
    const g = stage(this.stage); if (this.run >= g.at) { this.stage++; const p = 25 * (g.lap + 1); this.bonus += p; this.on('stage', { name: g.name, p, n: this.stage }); }
    // Flattern und Schritte
    if (this.air) {
      this.vy -= (k.flap && this.vy > -2 ? 5 : 11) * dt; this.y += this.vy * dt;
      if (this.y <= this.ground && this.vy <= 0) { this.y = this.ground; this.air = false; this.cool = .28; this.on('land', { roof: this.y > 0 }); }
    }
    this.cool -= dt; if (this.want > 0) { this.want -= dt; if (!this.air && this.cool <= 0) this.flap(); }
    const p0 = Math.floor(this.phase / Math.PI); this.phase += Math.hypot(this.vz,this.vx) * dt * STRIDE; if (!this.air && Math.floor(this.phase / Math.PI) !== p0) this.on('step');
    this.comboT -= dt; if (this.comboT <= 0) this.combo = 1;
    // Körner aufpicken
    const lap = Math.floor((this.run + 300) / LAP); if (lap !== this.heapLap) { this.heapLap = lap; this.heaps.fill(true); }
    HEAPS.forEach((h, i) => { if (this.heaps[i] && Math.abs(h.x - this.x) < .62 && Math.abs(-lap * LAP - h.at - this.z) < .5 && this.y < .4) { this.heaps[i] = false; this.near(h, 'Körner', 5); } });
    this.traffic(dt);
  }

  // Verkehr nachschieben, eine Lücke bleibt immer
  traffic(dt) {
    this.time += dt; const dif = this.difficulty, up = .92 + .36 * dif;
    for (const l of this.lanes) l.v = l.v0 * up;
    this.stepJam(dt); this.stepRest(dt);
    const open = !(this.jam.on && this.lapPos < JAM[1] - 60);
    for (const l of this.lanes) {
      if (!open) { l.next = Math.min(l.next, rand(0, 40)); continue; }
      l.next -= (l.v - this.vz) * dt;
      if (l.next <= 0) { const z = this.z - 420; if (this.busy(l, z) < 2) { const v = this.spawn(l, z); l.next = v.L + lerp(rand(65, 119), rand(25, 52), dif); } else l.next = 12; }
    }
    // Wer auf einer Linie stehen bleibt, bekommt Besuch
    if (Math.abs(this.x - this.campX) < 1.4) this.campT += dt; else { this.campT = 0; this.campX = this.x; }
    const rim = this.x > 5 || (this.x < -7.67 && this.x > -8.6); this.edgeT = rim ? this.edgeT + dt : Math.max(0, this.edgeT - dt * .35);
    this.huntT -= dt; if (this.huntT <= 0 && (this.campT > 3.6 - 1.6 * dif || (rim && this.edgeT > 3.2))) this.huntT = !(this.jam.on && this.lapPos > JAM[0] - 25) && this.hunt() ? 3.2 : .5;
  }
  hunt() {
    const x = clamp(this.x, -7.76, 5.1), mx = x;
    const clear = v => this.cars.every(u => { if (u === v || Math.abs(u.x - x) > u.w + v.w + .25) return true; const d0 = u.z - v.z, d1 = d0 + (u.v - v.v) * (this.z - v.z) / (v.v - this.vz), m = (u.L + v.L) / 2 + 3; return d0 * d1 > 0 && Math.min(Math.abs(d0), Math.abs(d1)) > m; });
    const z = this.jam.on ? Math.max(this.z - 260, this.jamBase - JAM[0] + 4) : this.z - 260, lane = { x: mx, v: 27 };
    if (this.z - z < 90 || this.busy(lane, z, 2) > 1) return false;
    const m = this.spawn(lane, z, ['moto']); m.x = mx; if (clear(m)) return true; this.pool.push(this.cars.pop()); return false;
  }

  // ---- Stau: Kolonnen auf allen Spuren, vorne fährt laufend jemand los
  get jamBase() { return -this.jam.lap * LAP; }
  jamAdd(l, front) { const v = this.spawn(l, front, JAM_KINDS); v.x = l.x + rand(-.16, .16) * (v.truck ? .4 : 1); v.z = front - v.L / 2; v.v = 0; v.jam = true; v.gap0 = rand(2.3, 4.2); return v.z - v.L / 2; }
  stepJam(dt) {
    const J = this.jam, p = this.lapPos, lap = Math.floor(this.run / LAP), cars = this.cars;
    if (!J.on && p > FORM && p < FORM + 30 && J.lap !== lap) {
      J.lap = lap; const z0 = this.jamBase - JAM[0], z1 = this.jamBase - JAM[1];
      for (let i = cars.length - 1; i >= 0; i--) if (cars[i].z - cars[i].L / 2 < z0 + 6) this.pool.push(cars.splice(i, 1)[0]);
      for (const l of this.lanes) for (let z = z0 - rand(0, 3); z > z1;) z = this.jamAdd(l, z) - rand(2.3, 4.6);
      J.on = true; J.n = 0;
    }
    if (!J.on) return; if (lap > J.lap || p > JAM[1] + 90) { J.on = false; return; }
    const z0 = this.jamBase - JAM[0], z1 = this.jamBase - JAM[1], D = JAM[0] - p;
    for (const l of this.lanes) {
      const q = cars.filter(v => v.lane === l).sort((a, b) => b.z - a.z); let last = null, head = null;
      q.forEach((v, i) => {
        const a = q[i - 1], f = v.z + v.L / 2;
        if (!v.jam) { if (!v.go && a && a.jam && a.z - a.L / 2 - f < 55 && a.v < 6) { v.jam = true; v.gap0 = 3; } else return; }
        head ||= v; let room = 99; if (a) room = a.z - a.L / 2 - f - (a.go ? 7 : v.gap0);
        if (i === 0 || a.go || a.z > z0 + 6) room = Math.min(room, Math.max(z0 - f, a && a.jam && a.z > z0 ? 0 : -99));
        const tv = clamp(room * .55, 0, v.v > 9 ? 25 : 5.5); v.v = damp(v.v, tv, v.v > tv ? 3.2 : 1.1, dt); last = v;
      });
      if (last && D > 46 && last.z - last.L / 2 > z1 + 4) this.jamAdd(l, last.z - last.L / 2 - rand(2.4, 4));
      l.head = head;
    }
    if ((J.shutT -= dt) <= 0) { J.shutT = rand(4.2, 6); J.shut = Math.floor(Math.random() * this.lanes.length); }
    if ((J.rel -= dt) <= 0 && D > 46) { const c = this.lanes.filter((l, i) => i !== J.shut && l.head?.jam && Math.abs(l.head.z + l.head.L / 2 - z0) < 2.5), h = c.length && pick(c).head; if (h) { h.jam = false; h.go = true; h.vt = h.lane.v; J.rel = rand(.65, 1.15); } else J.rel = .15; }
    for (const v of cars) if (v.go) { v.v = Math.min(v.vt, v.v + (v.truck ? 3.6 : 4.6) * dt); if (v.v >= v.vt) v.go = false; }
    // Töffs schlängeln sich zwischen den Kolonnen durch, der erste nie dort, wo das Huhn steht
    if ((J.filt -= dt) <= 0 && D < 14 && p < JAM[1] - 40) {
      J.filt = rand(3.1, 4.8) - this.difficulty * 1.1; const near = GAPS.reduce((a, x) => Math.abs(x - this.x) < Math.abs(a - this.x) ? x : a), x = J.n++ ? (Math.random() < .68 ? near : pick(GAPS)) : pick(GAPS.filter(g => g !== near));
      const m = this.spawn({ x, v: 10.5 }, Math.max(z1 - 6, this.z - 95), ['moto']); m.x = x; m.filt = true;
    }
    for (const v of cars) if (v.filt && !v.warn && this.z - v.z < 42) { v.warn = true; if (this.z > v.z) this.on('horn', v); }
    if ((J.horn -= dt) <= 0 && D < 60 && p < JAM[1]) { J.horn = rand(1.6, 5); const v = pick(cars); if (v?.jam) this.on('horn', v); }
  }

  // ---- Raststätte: Autos fahren aus und ein
  stepRest(dt) {
    const E = this.rest, lap = Math.floor((this.run + 300) / LAP), base = -lap * LAP; if (E.lap !== lap) Object.assign(E, { lap, t: 0, n: 0, exits: 0 });
    const p = -(this.z - base); if (p < REST[0] - 340 || p > REST[1] + 60) return;
    for (const v of this.cars) {
      const q = -(v.z - base);
      if (v.kind !== 'ambulanz' && v.lane === this.lanes[0] && !v.exit && !v.dodge && !v.jam && !v.tried && !v.truck && q < REST[1] - 6 && q > REST[1] - 40) { v.tried = true; if (Math.random() < (this.x < -9 ? .95 : .5)) { v.exit = 1; v.tx = EXIT_X; } }
      if (v.exit === 1) { v.v = damp(v.v, 12.5, .9, dt); if (q < REST[0] + 112) { v.exit = 2; v.tx = PARK_X; v.dec = 3.4 + 1.1 * E.exits++; } }
      if (v.exit === 2 && (v.v = Math.max(0, v.v - v.dec * dt)) < .1) { v.v = 0; v.park = true; v.exit = 3; v.tx = null; }
      if (v.enter === 1) { v.v = Math.min(v.v + 3.2 * dt, 13); v.park = false; if (v.v > 3) v.tx = EXIT_X; if (v.v > 9 && Math.abs(v.x - EXIT_X) < .3) { if (this.mergeClear(v)) { v.enter = 2; v.tx = this.lanes[0].x; } else if (q < REST[0] + 62) v.enter = 3; } }
      if (v.enter === 2) { v.v = Math.min(v.v + 3 * dt, 20); if (Math.abs(v.x - this.lanes[0].x) < .05) { v.lane = this.lanes[0]; v.tried = true; v.enter = 0; } }
      if (v.enter === 3 && (v.v = Math.max(0, v.v - 5 * dt)) < .1) { v.v = 0; v.park = true; }
    }
    if ((E.t -= dt) <= 0 && p > REST[0] - 60 && p < REST[0] + 70 && E.n < 4) { E.t = rand(4, 7); E.n++; const v = this.spawn({ x: -18, v: 1 }, base - (REST[0] + 112), ['microlino','t2','charleston','kombi', 'van', 'suv', 'limo', 'lkw']); v.x = -18; v.enter = 1; v.tried = true; }
  }
  mergeClear(v) { return this.cars.every(u => { if (u === v || u.x < -9.6 || u.x > this.lanes[0].x + 2.3) return true; const a = u.z - v.z, b = a + (u.v - v.v - 2) * 2.6, m = (u.L + v.L) / 2 + 5; return a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) > m; }); }

  // Stehende Fahrzeuge sind fest: man prallt ab und kann über Dächer laufen
  collide(px, pz, le) {
    let g = 0, roof = null, hit = false;
    for (const v of this.cars) {
      if (!solid(v) || Math.abs(v.z - this.z) > v.L / 2 + 1) continue;
      for (const b of v.boxes) {
        const x0 = v.x + b[0] - .12, x1 = v.x + b[1] + .12, z0 = v.z + b[4] - .2, z1 = v.z + b[5] + .24;
        if (this.x <= x0 || this.x >= x1 || this.z <= z0 || this.z >= z1) continue;
        if (this.y >= b[3] - .22) { if (b[3] > g) { g = b[3]; roof = v; } continue; } if (this.y + .46 <= b[2]) continue;
        hit = true; const s = px <= x0 + .02 ? x0 : px >= x1 - .02 ? x1 : null;
        if (s !== null && s > le - .05 && s < RIGHT) { this.x = s; this.vx = 0; }
        else if (pz >= z1 - .3 || this.z > v.z) { this.z = z1; this.vz = Math.max(0, v.v); } else { this.z = z0; this.vz = Math.min(0, this.vz); }
      }
    }
    if (hit && this.bump <= 0) { this.bump = .5; this.shake = Math.max(this.shake, .35); this.on('bump'); } if (this.bump > 0) this.bump -= dt60;
    if (!this.air && this.y > g + .06) { this.air = true; this.vy = 0; } this.ground = g;
    if (roof && !roof.roofed && this.y < g + .1) { roof.roofed = true; this.near(roof, 'Übers Dach', 8); }
  }
  hitBy(v) { const { x, y, z } = this; for (const b of v.boxes) if (x + .11 > v.x + b[0] && x - .11 < v.x + b[1] && y + .46 > b[2] && y < b[3] && z + .2 > v.z + b[4] && z - .24 < v.z + b[5]) return true; return false; }

  // Einmal lenken und die gewählte Spur halten, auch wenn das Huhn umkehrt.
  avoidChicken(v) {
    if (v.tx !== null || v.truck || v.kind === 'moto' || v.v < 12 ||
        v.jam || v.park || v.enter || v.exit || v.passed || this.y > 1.8) return;
    const d = this.z - v.z - v.L / 2;
    const eta = d / (v.v - this.vz);
    if (d > 56 || eta < .84 || eta > 1.52 || Math.abs(this.x - v.x) > v.w + .28) return;
    const lane = this.lanes.indexOf(v.lane);
    if (lane < 0) return;
    // Ein vorausfahrendes Fahrzeug verdeckt das Huhn.
    if (this.cars.some(u => u !== v && u.z > v.z && u.z < this.z &&
        Math.abs(u.x - v.x) < u.w + .15)) return;
    const away = this.x + this.vx * .25 > v.x ? -1 : 1;
    for (const dir of [away, -away]) {
      const target = this.lanes[lane + dir];
      if (!target || (this.vx * dir > 1.5)) continue;
      const duration = Math.min(1.48, eta * 1.12);
      const safe = this.cars.every(u => {
        if (u === v) return true;
        const gap = (u.L + v.L) / 2 + 5;
        const dz = u.z - v.z, end = dz + (u.v - v.v) * (eta + .85);
        if (Math.min(dz,end) > gap || Math.max(dz,end) < -gap) return true;
        const ux = u.tx ?? u.x, margin = u.w + v.w + .42;
        return Math.max(u.x,ux) < Math.min(v.x,target.x) - margin ||
               Math.min(u.x,ux) > Math.max(v.x,target.x) + margin;
      });
      if (!safe) continue;
      v.dodge = { from:v.x, elapsed:0, duration };
      v.tx = target.x;
      break;
    }
  }

  stepCars(dt) {
    const cars = this.cars; let run = this.mode === 'run', near = 0;
    for (let i = cars.length - 1; i >= 0; i--) {
      const v = cars[i]; if (v.brake) v.v = Math.max(3, v.v - v.brake * dt);
      if (run) this.avoidChicken(v);
      if (v.dodge) {
        const a = v.dodge, t = Math.min(1, (a.elapsed += dt) / a.duration);
        v.x = lerp(a.from, v.tx, smooth(0, 1, t));
        v.steer = Math.atan2((v.tx - a.from) * 6 * t * (1 - t), a.duration * v.v);
      } else if (v.tx !== null) v.x += clamp(v.tx - v.x, -2.1 * dt, 2.1 * dt);
      v.z += v.v * dt; v.spin += v.v * dt;
      const front = v.z + v.L / 2, back = v.z - v.L / 2, dx = Math.abs(v.x - this.x), gap = dx - v.w - .11, stuck = solid(v);
      if (run && !stuck && this.hitBy(v)) { this.kill(v); run = false; }
      if (v.kind !== 'polizei' && v.kind !== 'ambulanz' && !v.honk && run && this.z - front < 48 && this.z - front > 20 && gap < .2) { v.honk = true; if (Math.random() < .55) this.on('horn', v); }
      if (!v.passed && front > this.z) {
        v.passed = true; if (stuck) v.rear = true; else {
          const big = v.truck ? 1 : .55, dir = Math.sign(this.x - v.x) || 1; this.wind = Math.max(this.wind, big * clamp(1 - gap / 5)); this.shake = Math.max(this.shake, (v.truck ? .7 : .36) * clamp(1 - gap / 3)); this.pushV += dir * big * clamp(1 - gap / 2.5) * 3.2;
          this.on('pass', { v, gap: Math.max(0, gap) }); if (run && gap > 0 && gap < 1) this.near(v, 'Knapp', 3);
        }
      }
      if (run && !stuck && gap <= (v.truck ? -.22 : 0) && !v.over && front > this.z && back < this.z) v.over = this.y > .6 && !v.truck ? 'Überflogen' : 'Untendurch';
      if (v.over && back > this.z) { if (run) this.near(v, v.over, v.over === 'Untendurch' ? 12 : 8); v.over = null; }
      if (v.passed && !v.rear && back > this.z) { v.rear = true; const q = clamp(1 - gap / 2.5); this.pushV -= (Math.sign(this.x - v.x) || 1) * (v.truck ? 1 : .5) * q * 1.9; this.shake = Math.max(this.shake, (v.truck ? .45 : .2) * q); }
      near = Math.max(near, clamp(1 - Math.hypot(dx, Math.max(0, Math.abs(v.z - this.z) - v.L / 2)) / 26) * Math.min(1, v.v / 12));
      if (back > this.z + 14) this.pool.push(cars.splice(i, 1)[0]);
    }
    this.noise = near;
    for (const v of this.far) { v.z -= v.v * dt; v.spin += v.v * dt; if (v.z < this.z - 430) { v.z = this.z + rand(15, 60); v.tint = Math.random(); } if (v.z > this.z + 80) v.z -= 420; }
  }

  kill(v) {
    const T = v.truck, front = v.z + v.L / 2; if (this.z > front - 1.3 && this.y < .9) this.z = Math.max(this.z, front + .55);
    this.mode = 'over'; this.dead = 0; this.killer = v; v.over = null; this.push = this.pushV = 0; this.hits = 0; this.rx = this.ry = this.rz = 0;
    this.spin = { rx: rand(-11, -7), ry: rand(-4, 4), rz: rand(6, 11) * (Math.random() < .5 ? -1 : 1) };
    this.vx = (this.x - v.x) * 2.6 + rand(-1.5, 1.5); this.vy = T ? 4.9 : 6; this.vz = v.v * 1.07; v.brake = 8; this.shake = T ? 2.6 : 2;
    for (const u of this.cars) if (u !== v && u.z < v.z && Math.abs(u.x - v.x) < u.w + v.w + .2) u.brake = 16;
    const m = this.score, record = m > this.best; if (record) this.best = m; this.on('crash', { v, m, record });
  }
  stepDead(dt) {
    const s = this.spin; this.dead += dt; this.vz *= Math.exp(-.35 * dt); this.vy -= 9.8 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
    if (this.y < 0) {
      if (this.vy < -1.5 && this.hits < 3) { const q = clamp(-this.vy / 6); this.hits++; this.shake = Math.max(this.shake, 1.9 * q); this.on('thud', q); }
      this.y = 0; this.vy *= -.46; this.vz *= .6; this.vx *= .6; s.rx *= .5; s.ry *= .5; s.rz *= .5;
    }
    if (this.y < .02 && this.dead > .5) { const P = Math.PI; this.rx = damp(this.rx, Math.round(this.rx / P / 2) * P * 2, 9, dt); this.rz = damp(this.rz, (Math.floor(this.rz / P) + .5) * P, 9, dt); } // bleibt auf der Seite liegen
    this.rx += s.rx * dt; this.ry += s.ry * dt; this.rz += s.rz * dt;
  }
}
const dt60 = 1 / 60;
