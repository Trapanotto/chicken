import { STRIDE } from './game.js';
// Das Huhn: weicher Körper mit aufgelegten Federn als echte kleine Flächen. Schnabel zeigt nach -z.
import { Builder, M, mat4 } from './gl.js';
import { clamp, lerp, smooth, damp, rng } from './util.js';
const BONES = 11, r = rng(41), v3 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hex = h => M(h).c, pick = a => a[Math.floor(r() * a.length)], mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
const CREAM = [0xf6ead0, 0xeedbb4, 0xe9cf9f, 0xe2c894].map(hex), GOLD = [0xd9a662, 0xc98f4a, 0xe0b577].map(hex), RUST = [0xb0581c, 0x94420f, 0xc9772c, 0xa14a14].map(hex), BROWN = [0x7a5230, 0x5f3f24, 0x8f6740].map(hex);
const SKIN = M(0xc01410, .45), BEAK = M(0xe0922c, .32), LEG = M(0xd08a2a, .5), EYE = M(0x070707, .06), IRIS = M(0xd8761a, .3);

// Eine Feder: Wurzel, zwei Flankenpaare, Spitze; an der Wurzel dunkler, damit das Kleid Tiefe bekommt
function feather(b, p, tip, n, w, l, c, lift = .12) {
  tip = norm(tip); let x = norm(cross(tip, n)); tip = norm(v3(v3(tip, n, lift), x, (r() - .5) * .16)); x = norm(cross(tip, n)); const N = norm(cross(x, tip)); if (dot(N, n) < 0) for (let k = 0; k < 3; k++) N[k] *= -1;
  w *= .9 + r() * .2; l *= .9 + r() * .2; const g = .88 + r() * .24, m = { ...M(c, .72), c: c.map(q => q * g) }, P = (s, t, z) => v3(v3(v3(p, tip, t * l), x, s * w), N, z * l), V = (q, s, k) => { const nn = norm(v3(v3(n, N, .7), x, s * .45)); return b.v(...q, ...nn, m, 0, 0, k); };
  const a = V(P(0, 0, 0), 0, .42), e = V(P(-.36, .28, .02), -1, .70), f = V(P(.36, .28, .02), 1, .70), h = V(P(-.47, .62, .02), -1, .94), i = V(P(.47, .62, .02), 1, .94), g1 = V(P(-.32, .89, 0), -.6, 1.08), g2 = V(P(.32, .89, 0), .6, 1.08), j = V(P(0, .55, .07), 0, .90), t = V(P(0, 1, -.03), 0, 1.16);
  b.i.push(a, j, e, a, f, j, e, j, h, f, i, j, h, j, g1, j, i, g2, g1, j, t, j, g2, t);
}
// Röhre entlang Stützpunkten [y, z, rx, ry]
const spline = (P, t) => { const n = P.length - 1, u = clamp(t) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
function tubeAt(P, t, a) {
  const s = spline(P, t), e = spline(P, Math.min(1, t + .02)), q = spline(P, Math.max(0, t - .02)), T = norm([0, e[0] - q[0], e[1] - q[1]]), Y = [0, T[2], -T[1]]; if (Y[1] < 0 && Math.abs(T[2]) > .3) { Y[1] *= -1; Y[2] *= -1; } const c = Math.cos(a), d = Math.sin(a), rx = Math.max(.001, s[2]), ry = Math.max(.001, s[3]);
  return { p: [c * rx, s[0] + Y[1] * d * ry, s[1] + Y[2] * d * ry], n: norm([c / rx, Y[1] * d / ry, Y[2] * d / ry]), T, s };
}
const tube = (b, P, seg, n, m) => b.loft(Array.from({ length: seg + 1 }, (_, i) => Array.from({ length: n }, (_, j) => tubeAt(P, i / seg, j / n * 6.28318).p)), m, { closed: true });

export function makeChicken(gl, dense) {
  const b = new Builder(), k = [.62, 1, 1.35][dense], big = [1.3, 1, .82][dense];
  // Rumpf
  const T = [[.30, -.165, .03, .03], [.285, -.13, .078, .085], [.268, -.05, .112, .118], [.275, .05, .115, .118], [.305, .13, .088, .088], [.345, .195, .045, .045], [.37, .23, .012, .012]]; tube(b, T, 14, 16, M(0x8a6a40, .9));
  const rows = Math.round(26 * k); for (let i = 0; i < rows; i++) { const t = .05 + i / rows * .9, R = tubeAt(T, t, 0).s, n = Math.round((8 + 190 * Math.max(R[2], R[3])) * k); for (let j = 0; j < n; j++) { const s = tubeAt(T, clamp(t + (r() - .5) * .03), (j + (i % 2) * .5 + (r() - .5) * .4) / n * 6.28318), down = v3(v3(s.T, [0, -.35, 0], 1), s.n, .35 * s.n[1]); const y = s.p[1], z = s.p[2]; let c = pick(CREAM); if (z < -.03) c = mix(c, pick(GOLD), smooth(-.02, -.12, z)); c = mix(c, pick(GOLD), smooth(.27, .38, y) * .75); feather(b, v3(s.p, s.n, .002), down, s.n, .040 * big, .062 * big, c, .10 + r() * .08); } }
  for (let i = 0; i < 230 * k; i++) { const a = r() * 6.283, e = Math.acos(r()), n = [Math.sin(e) * Math.cos(a), Math.sin(e) * Math.sin(a), Math.cos(e)]; feather(b, [n[0] * .082, .272 + n[1] * .074, .135 + n[2] * .068], [n[0] * .35, -.75, .55], n, .026 * big, .055 * big, mix(pick(CREAM), pick(GOLD), smooth(-.2, .8, n[1]) * .7), .08); }
  // Schwanzfächer und Sattel
  for (let q = 0; q < 3; q++) for (let i = 0; i < 13; i++) { const f = i / 12 * 2 - 1, A = Math.abs(f); feather(b, [f * .050, .345 - A * .024 + q * .004, .165 + q * .018], [f * (.42 + q * .05), .84 - A * .34 - q * .15, .68 + q * .14], [f * .35, -.25, 1], .050, [.215, .170, .120][q] - A * .060, q === 2 ? pick(GOLD) : pick(BROWN), .03); }
  for (let i = 0; i < 90 * k; i++) { const f = r() * 2 - 1, u = r(); feather(b, [f * .074, .354 - f * f * .05 - u * .035, .055 + u * .115], [f * .55, -.55, .75], norm([f * .7, .7, .35]), .020, .075, pick(GOLD), .05); }
  // Hals
  b.bone = 1; const H = [[-.045, .03, .076, .08], [.01, -.005, .066, .070], [.07, -.035, .044, .047], [.125, -.048, .032, .034], [.158, -.055, .033, .036], [.185, -.062, .021, .022], [.195, -.065, .004, .004]]; tube(b, H, 12, 12, M(0x7c3a10, .9));
  const hr = Math.round(18 * k); for (let i = 0; i < hr; i++) { const t0 = .95 - i / hr * .95, n = Math.round((12 + (1 - t0) * 15) * k); for (let j = 0; j < n; j++) { const t = clamp(t0 + (r() - .5) * .07, 0, .96), s = tubeAt(H, t, (j + (i % 2) * .5 + r() * .3) / n * 6.28318); if (t > .7 && s.n[2] < -.35) continue; feather(b, s.p, v3(s.T.map(x => -x), s.n, .05), s.n, (.019 + (1 - t) * .018) * big, .042 + (1 - t) * .055, t > .5 ? pick(RUST) : mix(pick(RUST), pick(GOLD), .45), .05); } }
  // Kopf
  b.bone = 2; b.ball(0, -.002, -.016, .026, .025, .023, SKIN, 14, 10); for (let i = 0; i < 26; i++) { const a = r() * 6.283, z = r() * .5; feather(b, [Math.cos(a) * .024, Math.sin(a) * .024 + .002, .002 + z * .02], [Math.cos(a) * .2, Math.sin(a) * .2, 1], [Math.cos(a), Math.sin(a), .1], .016, .030, pick(RUST), .1); }
  for (let i = 0; i < 5; i++) b.ball(0, .030 + [.004, .013, .016, .011, .003][i], -.030 + i * .013, .0045, [.013, .019, .021, .017, .012][i], .0085, SKIN, 8, 6); b.ball(0, .026, -.008, .006, .012, .032, SKIN, 8, 6);
  for (const x of [-1, 1]) { b.ball(x * .009, -.036, -.030, .0065, .017, .009, SKIN, 8, 6); b.ball(x * .0215, .004, -.021, .0055, .0072, .0072, IRIS, 10, 7); b.ball(x * .0245, .0045, -.0225, .0036, .0042, .0042, EYE, 8, 6); }
  const bk = (y, h, l, w) => b.loft([0, .3, .6, .85, 1].map(t => Array.from({ length: 9 }, (_, j) => { const a = j / 9 * 6.283, q = Math.pow(1 - t, .7) + .02; return [Math.cos(a) * w * q, y + Math.sin(a) * h * q - t * t * .006, -.034 - t * l]; })), BEAK, { closed: true }); bk(.001, .0085, .033, .0095); bk(-.007, .0045, .025, .0078);
  // Flügel
  for (const [bone, x] of [[3, -1], [4, 1]]) {
    b.bone = bone; const n = [x, .12, 0]; b.ball(x * .012, -.035, .06, .016, .058, .095, M(0xb98a50, .9), 10, 8);
    for (let q = 0; q < 4; q++) for (let i = 0; i < 8 - q; i++) { const u = i / 7; feather(b, [x * (.022 + q * .004), -.075 + q * .030 + u * .012, .005 + u * .085 - q * .012], [x * .03, -.10 - u * .05, 1], n, .032, [.100, .078, .060, .050][q], q === 0 ? pick(BROWN) : q === 1 ? mix(pick(BROWN), pick(GOLD), .5) : pick(GOLD), .04); }
    for (let i = 0; i < 46 * k; i++) { const u = r(), w = r(); feather(b, [x * .024, .012 - w * .055, -.035 + u * .11], [x * .05, -.3, 1], n, .024 * big, .042 * big, mix(pick(GOLD), pick(CREAM), r() * .5), .08); }
  }
  // Beine: Schenkel, Lauf, Fuss
  for (const i of [5, 6]) {
    b.bone = i; tube(b, [[.02, 0, .034, .04], [-.03, .002, .040, .044], [-.075, .006, .024, .026], [-.10, .01, .010, .010]], 6, 10, M(0xcfae78, .9)); for (let q = 0; q < 34 * k; q++) { const a = r() * 6.283, t = r(), w = .042 * (1 - t * .45); feather(b, [Math.cos(a) * w, .0 - t * .072, Math.sin(a) * w + .003], [Math.cos(a) * .1, -1, .15], [Math.cos(a), .1, Math.sin(a)], .026 * big, .040, pick(CREAM), .06); }
    b.bone = i + 2; b.cyl([0, 0, 0], [0, -.105, -.012], .0078, .0066, 7, LEG); b.ball(0, 0, 0, .010, .010, .010, LEG, 7, 5);
    b.bone = i + 4; for (const [a, l] of [[-.45, .052], [0, .062], [.45, .052], [3.14, .024]]) { const e = [Math.sin(a) * l, .004, -Math.cos(a) * l]; b.cyl([0, .009, 0], [e[0] * .6, .011, e[2] * .6], .0062, .0056, 6, LEG); b.cyl([e[0] * .6, .011, e[2] * .6], e, .0056, .002, 6, LEG); } b.ball(0, .009, 0, .009, .008, .009, LEG, 7, 5);
  }
  return b.mesh(gl);
}
// Schnabel und Gesicht aus der Sicht des Huhns
export function makeBeak(gl) {
  const b = new Builder(), n = 28, R = []; for (let i = 0; i <= 26; i++) { const t = i / 26, k = Math.pow(1 - t, .60) * (1 - .1 * t) + .004; R.push(Array.from({ length: n + 1 }, (_, j) => { const f = j / n * 2 - 1, a = f * Math.PI * .56; let y = (Math.cos(a) * .78 + .22 * Math.exp(-f * f * 10)) * .034 * k; const d = Math.exp(-(((t - .36) / .055) ** 2 + ((Math.abs(f) - .34) / .07) ** 2)); y -= d * .006; return [Math.sin(a) * .040 * k, y - t * t * t * .024, -t * .175]; })); }
  b.loft(R, M(0xc98228, .38), { shade: (i, j) => { const t = i / 26, f = Math.abs(j / n * 2 - 1), d = Math.exp(-(((t - .36) / .045) ** 2 + ((f - .34) / .05) ** 2)); return (1 - .8 * d) * (.80 + .35 * t) * (1 - .25 * smooth(.55, 1, f)); } });
  const F = []; for (let i = 0; i <= 12; i++) { const t = i / 12; F.push(Array.from({ length: 25 }, (_, j) => { const f = j / 24 * 2 - 1, a = f * Math.PI * .56, q = .036 + .030 * Math.sqrt(t) + .002 * Math.sin(j * 5 + i * 3) + .0015 * Math.sin(j * 11 - i * 7); return [Math.sin(a) * q * 1.12, Math.cos(a) * q * .92 - .004 - t * .006, .008 - .022 * Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - t) + t * .09]; })); }
  b.loft(F, M(0xc4201a, .5), { shade: (i, j) => .78 + .22 * Math.sin(j * 7.3 + i * 5.1) * Math.sin(j * 2.1 - i * 3.7) }); return b.mesh(gl);
}

// Skelett: berechnet die Knochenmatrizen
export class Rig {
  constructor() { this.m = new Float32Array(16 * BONES); this.b = Array.from({ length: BONES }, (_, i) => this.m.subarray(i * 16, i * 16 + 16)); this.t = new Float32Array(16); this.root = new Float32Array(16); this.heading = 0; this.air = 0; }
  // o: Ort, Drehung rx ry rz und Massstab des ganzen Huhns; ph: Schrittphase
  update(o, ph, speed, air, time, dt, turn, dead) {
    const B = this.b, t = this.t, set = (i, p, ...a) => mat4.mul(B[i], B[p], mat4.trs(t, ...a)); this.air = damp(this.air, air || dead ? 1 : 0, 14, dt); const A = this.air, w = 1 - A, st = clamp(speed / 5, 0, 1.3), s = Math.sin(ph), bob = (.009 - .009 * Math.cos(2 * (ph - .41))) * w;
    this.heading = damp(this.heading, dead ? 0 : -turn, 15, dt);
    mat4.trs(this.root, o.x, o.y, o.z, o.rx, o.ry + this.heading, o.rz, o.s);
    mat4.mul(B[0], this.root, mat4.trs(t, 0, bob - .019*w, 0, -.075*st*w + .12*A, turn*.18, s*.038*w - turn*.095));
    // Der Kopf bleibt beim Schritt kurz stehen und ruckt dann nach
    const jerk = (Math.sin(ph * 2) + .3 * Math.sin(ph * 4)) * .5 * w; set(1, 0, 0, .31, -.11 - jerk * .018, -.10 * jerk + .22 * st * w + .3 * A, -turn * .3, 0); set(2, 1, 0, .158, -.06, .12 * jerk - .14 * st * w - .25 * A, Math.sin(time * .9) * .12 * w, 0);
    const f = A > .02 ? Math.sin(time * 38) * .75 + .75 : 0, idle = .05 + Math.sin(ph * 2) * .03; set(3, 0, -.092, .345, -.062, 0, -.15 * A, -(idle + f * A)); set(4, 0, .092, .345, -.062, 0, .15 * A, idle + f * A);
    // Fussbahn im Laufkoordinatensystem. Während des Kontakts kompensiert
    // die Rückwärtsbewegung genau den Vortrieb. Danach über die Zehen abrollen.
    const cycle = Math.PI*2, contact = .15 * o.s * STRIDE;
    const upper = Math.hypot(.1,.01), lower = Math.hypot(.105,.012);
    for (let i=5; i<=6; i++) {
      const side = i===5 ? -1 : 1;
      const q = (ph + (i-5)*Math.PI) % cycle;
      const swing = clamp((q-contact)/(cycle-contact));
      const arc = Math.sin(Math.PI*swing);
      const roll = -.85*Math.sin(2*Math.PI*swing)*arc - .42*Math.sin(Math.PI*clamp(swing*4));
      const pitch = roll*w - .84*A;
      const reach = q<contact ? q/contact : 1-smooth(.09,.86,swing);
      const z = lerp((reach-.5)*.15, .073, A);
      const lift = (.048+.014*st)*arc*arc + .062*Math.max(0,-Math.sin(roll)) + .024*Math.max(0,Math.sin(roll));
      const y = .009 + lerp(lift,.066,A);
      const hipY = .185 + bob + side*.004*s*w;
      // Zweigliedrige inverse Kinematik mit nach hinten gerichtetem Sprunggelenk.
      const dy = hipY-y, dist = Math.hypot(dy,z);
      const tilt = Math.atan2(-z,dy);
      const thigh = tilt - Math.acos(clamp((upper*upper+dist*dist-lower*lower)/(2*upper*dist),-1,1)) + Math.atan2(.01,.1);
      const shin = tilt + Math.acos(clamp((lower*lower+dist*dist-upper*upper)/(2*lower*dist),-1,1)) - Math.atan2(.012,.105);
      mat4.mul(B[i],this.root,mat4.trs(t,side*.047,hipY,0,thigh,0,0));
      set(i+2,i,0,-.10,.01,shin-thigh,0,0);
      // Pivot durch den Zehenansatz statt durch die Strassenoberfläche.
      const foot = B[i+4];
      mat4.mul(foot,this.root,mat4.trs(t,side*.047,y,z,pitch,-side*.095,0));
      for (let j=0;j<3;j++) foot[12+j] -= .009*foot[4+j];
    }
    return this.m;
  }
}
