import { cowMesh } from './cow.js';
// Kulisse einer ganzen Runde als ein Netz, in Blöcke zu 60 m unterteilt. Position p in Metern, z = -p.
import { Builder, M, K } from './gl.js';
import { uv } from './atlas.js';
import { LAP, TUNNEL as T, REST as R, GALLERY as GA } from './route.js';
import { lerp, smooth, rng } from './util.js';
export const BLOCK = 60, BLOCKS = LAP / BLOCK;
const r = rng(8), rr = (a, b) => a + (b - a) * r();
const CONC = M(0xb4b0a7, .85, { k: K.GRAIN }), CONC2 = M(0x8d8a83, .9, { k: K.GRAIN }), ZINC = M(0xa9aeb2, .38, { m: .8 }), STEEL = M(0x5b6165, .5, { m: .5 }), DARK = M(0x141518, .6), GRASS = M(0x3d5a24, 1, { k: K.GRASS }), WOOD = M(0x5a3a22, .85, { k: K.GRAIN }), ROOF = M(0x4a2c24, .8, { k: K.GRAIN }), PLASTER = M(0xd9d0bd, .9, { k: K.GRAIN }), WARM = M([1, .60, .24], .5, { e: 2.2 }), LAMP = M([1, .82, .56], .5, { e: 14 }), COOL = M([.86, .93, 1], .5, { e: 6 }), RED = M(0xc4121a, .4), SIGN = M([1, 1, 1], .5, { k: K.SIGN }), LIT = M([1, 1, 1], .5, { k: K.SIGN, e: 1.1 }), LED = M([1, 1, 1], .5, { k: K.SIGN, e: 5 }), TILES = M(0xcfc8b6, .5, { k: K.TILES }), LEAF = M(0x16301c, 1, { k: K.LEAF }), LEAF2 = M(0x35491a, 1, { k: K.LEAF }), BARK = M(0x2a2018, 1), FACE = M(0xe8dfcb, .9, { k: K.GRAIN });

// Periodisches Rauschen, damit die Runde nahtlos schliesst
const W = Math.PI * 2 / LAP, n1 = (p, x) => (Math.sin(p * W * 9 + x * .11) + Math.sin(p * W * 17 - x * .07 + 2) * .6 + Math.sin(p * W * 5 + x * .031 + 4)) / 2.6, inside = (p, a, b = 0) => p > a[0] - b && p < a[1] + b;
const hill = p => smooth(204, 244, p) * (1 - smooth(382, 424, p)), rest = p => smooth(R[0] - 14, R[0] + 24, p) * (1 - smooth(R[1] - 24, R[1] + 14, p));
function heightL(d, p) { const pasture=smooth(0,2.5,d)*smooth(8,20,p)*(1-smooth(60,78,p)); const f = rest(p) * (1 - smooth(42, 70, d)), h = -.12 + 3.0*pasture + ((1-pasture)*smooth(1, 12, d) * n1(p, d) * .9 + smooth(16, 240, d) * (17 + 13 * n1(p * .5 + 80, d * .3))) * (1 - f) + hill(p) * smooth(3, 26, d) * 15; return inside(p, T) ? Math.max(h, 9.6 + d * .10 + n1(p, d) * .5) : h + smooth(GA[0] - 34, GA[0] + 4, p) * (1 - smooth(GA[1] - 4, GA[1] + 34, p)) * (smooth(2.5, 20, d) * 9.5 + smooth(18, 90, d) * 10) + (inside(p, GA) ? 6.6 * (1 - smooth(6, 30, d)) : 0); }
function heightR(d, p) { const h = -.12 + smooth(2, 14, d) * (1.1 + n1(p, d)) + smooth(20, 240, d) * (13 + 11 * n1(p * .5 + 200, d * .3)) + hill(p) * smooth(3, 26, d) * 13; return inside(p, T) ? Math.max(h, 9.6 + d * .08 + n1(p, d) * .5) : h; }
export const ARCH = [[-1.15, 8.75, 7], [15.45, 7.55, 6.6]], archY = (x, [cx, hw, h]) => 2.4 + (h - 2.4) * Math.sqrt(Math.max(0, 1 - ((x - cx) / hw) ** 2));
const archPts = ([cx, hw, h], n) => { const o = [[cx - hw, 0], [cx - hw, 1.2], [cx - hw, 2.4]]; for (let i = 1; i < n; i++) { const a = Math.PI * (1 - i / n); o.push([cx + Math.cos(a) * hw, 2.4 + Math.sin(a) * (h - 2.4)]); } o.push([cx + hw, 2.4], [cx + hw, 1.2], [cx + hw, 0]); return o; };

export function makeWorld(gl, dens = 1) {
  const b = new Builder(), glows = [], start = [0], glow = (x, y, p, s, c) => G.push(x, y, -p, s, ...c); let G;
  const AMB = [3.2, 2.5, 1.6], COLD = [2.3, 2.6, 3.0], DIM = [2.0, 1.15, .45];
  // Profil entlang der Strasse ziehen
  const sweep = (pts, a, c, m) => b.loft([a, c].map(p => pts.map(([x, y]) => [x, y, -p])), m);
  // Tafel mit Blick zum Huhn (+z)
  const board = (x, y, p, w, h, t, m = SIGN) => b.quad([x - w / 2, y - h / 2, -p], [x + w / 2, y - h / 2, -p], [x + w / 2, y + h / 2, -p], [x - w / 2, y + h / 2, -p], m, t);
  const conifer = (x, y, p, h) => { const n = 9, t = dens < 1 ? 4 : 6, w = h * rr(.17, .23), a0 = r() * 6; b.cyl([x, y - .4, -p], [x, y + h * .2, -p], h * .018, h * .015, 5, BARK, false); for (let i = 0; i < t; i++) { const f = i / t, y0 = y + h * (.10 + f * .78), H = h * (.34 - f * .14), R0 = w * (1 - f * .84), g = rr(.8, 1.2), top = b.v(x, y0 + H, -p, 0, .8, 0, LEAF, 0, 0, .55 * g); for (let j = 0; j <= n * 2; j++) { const a = a0 + i + j / n * Math.PI, q = R0 * (j % 2 ? .62 : 1) * (j === 0 || j === n * 2 ? 1 : .9 + .2 * Math.sin(j * 7 + i * 3 + a0)), dx = Math.cos(a), dz = Math.sin(a); b.v(x + dx * q, y0 - (j % 2 ? -.02 : .06) * h, -p + dz * q, dx * .8, .5, dz * .8, LEAF, 0, 0, (j % 2 ? .6 : 1.35) * g); if (j) b.i.push(top, top + j + 1, top + j); } } };
  const oak = (x, y, p, h) => { b.cyl([x, y - .3, -p], [x + .2, y + h * .5, -p], h * .035, h * .02, 6, BARK, false); for (let i = 0; i < (dens < 1 ? 5 : 11); i++) { const a = i * 2.4 + x, q = i ? h * rr(.12, .27) : 0, s = h * rr(.13, .21), cx = x + Math.cos(a) * q, cy = y + h * rr(.5, .8), cz = -p + Math.sin(a) * q, g = rr(.75, 1.25), n = 9, k = 6, rows = []; for (let u = 0; u <= k; u++) { const e = u / k * Math.PI; rows.push(Array.from({ length: n }, (_, j) => { const f = j / n * 6.283, v = 1 + .09 * Math.sin(f * 3 + u * 2 + i) + .07 * Math.sin(f * 4 - u * 3); return [cx + Math.sin(e) * Math.cos(f) * s * v, cy + Math.cos(e) * s * .82 * v, cz + Math.sin(e) * Math.sin(f) * s * v]; })); } b.loft(rows, LEAF2, { closed: true, shade: u => g * lerp(1.35, .45, u / k) }); } };
  const house = (x, y, p, w, d, h, ry, wood) => { // Chalet mit Satteldach und beleuchteten Fenstern
    const C = Math.cos(ry), S = Math.sin(ry), P = (a, c, e) => [x + a * C + e * S, y + c, -p - a * S + e * C], Q = (a, c, e, f, m) => b.quad(P(...a), P(...c), P(...e), P(...f), m), W2 = w / 2, D = d / 2, rh = w * .36, m = wood ? WOOD : PLASTER, ov = .9;
    b.box(x, y + h / 2 - .5, -p, w, h + 1, d, m, 'xXzZ', ry); if (wood) b.box(x, y + .7, -p, w + .1, 2.4, d + .1, PLASTER, 'xXzZ', ry);
    for (const e of [D, -D]) { const s = e > 0 ? 1 : -1, o = b.v(...P(-W2, h, e), S * s, 0, C * s, m); b.v(...P(W2, h, e), S * s, 0, C * s, m); b.v(...P(0, h + rh, e), S * s, 0, C * s, m); b.i.push(o, o + 1, o + 2); }
    const k = rh / W2; for (const s of [-1, 1]) { const a = s * (W2 + ov), ya = h - ov * k; s > 0 ? Q([a, ya, D + ov], [a, ya, -D - ov], [0, h + rh + .15, -D - ov], [0, h + rh + .15, D + ov], ROOF) : Q([a, ya, -D - ov], [a, ya, D + ov], [0, h + rh + .15, D + ov], [0, h + rh + .15, -D - ov], ROOF); Q([Math.min(a, 0), Math.min(ya, h + rh + .15) - (s < 0 ? 0 : -rh - ov * k - .15) * 1, D + ov + .01], [Math.max(a, 0), s > 0 ? ya : h + rh + .15, D + ov + .01], [Math.max(a, 0), (s > 0 ? ya : h + rh + .15) - .25, D + ov + .01], [Math.min(a, 0), (s < 0 ? ya : h + rh + .15) - .25, D + ov + .01], WOOD); }
    for (let f = 0; f < Math.floor(h / 2.6); f++) for (const [fx, n, ax] of [[1, Math.floor(w / 2.2), 0], [1, Math.floor(d / 2.4), 1]]) for (let i = 0; i < n; i++) { if (r() < .35) continue; const u = (i + .5) / n - .5, yy = 1.3 + f * 2.7; for (const s of ax ? [-1, 1] : [1]) { const a = ax ? s * (W2 + .07) : u * w * .9, e = ax ? u * d * .9 : D + .07, h1 = r() < .7 ? WARM : GL; const t = .5; ax ? (s > 0 ? Q([a, yy - .6, e + t], [a, yy - .6, e - t], [a, yy + .6, e - t], [a, yy + .6, e + t], h1) : Q([a, yy - .6, e - t], [a, yy - .6, e + t], [a, yy + .6, e + t], [a, yy + .6, e - t], h1)) : Q([a - t, yy - .6, e], [a + t, yy - .6, e], [a + t, yy + .6, e], [a - t, yy + .6, e], h1); } } };
  const GL = M([.02, .025, .035], .08, { k: K.GLASS });
  const cow = (x,y,p,angle) => cowMesh(b,x,y,p,angle,r());
  const gantry = (p, items) => { for (const x of [-10.5, 7.6, 24.3]) b.box(x, 3.7, -p, .28, 7.6, .28, STEEL); for (const y of [6.4, 7.4]) for (const z of [-.35, .35]) b.box(6.9, y, -p + z, 35, .11, .11, STEEL, 'yYzZ'); for (let i = 0; i < 18; i++) { const x = -10.5 + i * 1.93; b.cyl([x, 6.4, -p + .35], [x + 1.93, i % 2 ? 6.4 : 7.4, -p + .35], .035, .035, 4, STEEL, false); } for (const [x, w, h, t, m] of items) { if (t) { board(x, 6.9, p - .5, w, h, t, m); for (const o of [-.28, .28]) { b.box(x + o * w, 6.9 - h / 2 - .1, -p + .85, .5, .07, .16, COOL); glow(x + o * w, 6.8 - h / 2, p - .9, .55, COLD); } } b.box(x, 6.9, -p + .38, w + .06, h + .06, .2, DARK); } };

  for (let k = 0; k < BLOCKS; k++) {
    const p0 = k * BLOCK, p1 = p0 + BLOCK, has = p => p >= p0 && p < p1, over = ([a, c]) => p0 < c && p1 > a; G = []; glows.push(G);
    // ---- Gelände
    const rows = []; for (let p = p0; p <= p1; p += 10) rows.push(p); for (const e of [...T, ...GA]) if (e > p0 && e < p1) rows.push(e - .05, e + .05); rows.sort((a, c) => a - c); const L = [0, 1.5, 2.5, 4, 8, 14, 24, 38, 44, 60, 95, 150, 260];
    const tone = (p, d) => .8 + .35 * Math.sin(p * W * 13 + Math.floor(d / 26) * 2) * smooth(20, 40, d);
    for (const [s, f, x0] of [[-1, heightL, -9.5], [1, heightR, 23.2]]) b.loft(rows.map(p => L.map(d => [x0 + s * d, f(d, p), -p])), GRASS, { up: true, shade: (i, j) => tone(rows[i], L[j]) });
    if (over(T)) { const q = rows.filter(p => inside(p, T)), X = [-9.5, -4, 2, 8, 15, 23.2]; if (q.length > 1) b.loft(q.map(p => X.map(x => [x, 9.6 + n1(p, x) * .5 + 1.4 * Math.sin((x + 9.5) / 32.7 * Math.PI), -p])), GRASS, { up: true }); }
    // ---- Leitplanken, Mittelwand, Pfosten
    const RAIL = [[.02, .46], [.07, .50], [.07, .56], [.01, .60], [.01, .66], [.07, .70], [.07, .76], [.02, .80]], segs = !over(R) ? [[p0, p1]] : [[p0, Math.min(p1, R[0])], [Math.max(p0, R[1]), p1]].filter(([a, c]) => c > a);
    for (const [a, c] of segs) { sweep([[-9.42, 0], [-9.42, .42], [-9.36, .48], [-9.05, .48], [-8.99, .42], [-8.93, .06], [-8.8, 0]], a, c, CONC); sweep(RAIL.map(([x, y]) => [-9.1 + x, y + .22]), a, c, ZINC); for (let p = Math.ceil(a / 4) * 4; p < c; p += 4) b.box(-9.17, .62, -p - 1, .09, .66, .12, ZINC, 'XZY'); }
    sweep([[7.28, 0], [7.28, .08], [7.43, .33], [7.50, .92], [7.54, .97], [7.66, .97], [7.70, .92], [7.77, .33], [7.92, .08], [7.92, 0]], p0, p1, CONC); sweep(RAIL.map(([x, y]) => [22.5 - x, y]), p0, p1, ZINC); for (let p = p0; p < p1; p += 6) b.box(22.58, .4, -p - 1, .1, .84, .12, ZINC, 'xZY');
    if (!over(T) && !over(GA)) { // Kandelaber
      const p = p0 + 30; if (!(p > R[0] - 5 && p < R[1] + 5)) { b.cyl([-10.3, -.2, -p], [-10.3, 8.4, -p], .10, .06, 7, STEEL, false); let a = [-10.3, 8.4]; for (let i = 1; i <= 5; i++) { const t = i / 5, c = [-10.3 + 3.2 * t, 8.4 + 1.1 * Math.sin(t * 1.5)]; b.cyl([a[0], a[1], -p], [c[0], c[1], -p], .055, .05, 6, STEEL, false); a = c; } b.box(-6.8, 9.46, -p, 1.0, .10, .34, STEEL); b.box(-6.75, 9.40, -p, .8, .03, .26, LAMP); glow(-6.75, 9.35, p, 1.5, AMB); }
      for (const p of [p0 + 10, p0 + 50]) if (!(p > R[0] - 5 && p < R[1] + 5)) { b.box(-9.75, .5, -p, .12, 1.15, .07, M(0xe8e8e4, .5)); b.box(-9.75, .86, -p + .04, .07, .16, .02, M([1, .45, .08], .3, { e: 1.5 })); }
    }
    // ---- Bäume
    const forest = p => .5 + .5 * Math.sin(p * W * 7 + 1), N = Math.round(26 * dens); for (let i = 0; i < N; i++) { const p = p0 + rr(1, 59), s = r() < .5 ? -1 : 1, F = forest(p + (s > 0 ? 160 : 0)); if (r() > .35 + F * .65) continue; const d = s < 0 ? 7 + 85 * r() * r() : 7 + 75 * r() * r(); if (s < 0 && p < 58 && d < 13) continue; if (s < 0 && d < 66 && p > R[0] - 14 && p < R[1] + 14) continue; if (s < 0 && d > 14 && d < 60 && p > 70 && p < 205) continue; const y = (s < 0 ? heightL : heightR)(d, p), x = s < 0 ? -9.5 - d : 23.2 + d; if (inside(p, T, 10) && d < 14) continue; if (Math.abs(p - 150) < 9 || Math.abs(p - 415) < 9) continue; r() < .74 ? conifer(x, y, p, rr(8, 19)) : oak(x, y, p, rr(6, 11)); }
    // ---- Gackerswil
    for (const [x, p, w, d, h, a, wd] of [[-34, 84, 10, 9, 5.6, .5, 1], [-52, 104, 11, 10, 8, -.2, 0], [-30, 122, 9, 9, 5.4, .8, 1], [-60, 140, 12, 9, 5.6, .3, 1], [-38, 168, 10, 10, 8, .15, 0], [-56, 186, 11, 9, 5.5, .6, 1], [46, 64, 11, 10, 5.6, -.5, 1], [58, 112, 11, 9, 8, -.3, 0], [44, 182, 10, 9, 5.5, -.7, 1], [-44, 905, 11, 10, 5.6, .4, 1], [-62, 938, 12, 9, 5.6, .1, 1], [50, 890, 10, 9, 5.6, -.4, 1], [56, 1150, 12, 10, 5.6, -.4, 1], [-40, 1180, 11, 9, 5.6, .4, 1]]) if (has(p)) { const y = x < 0 ? heightL(-9.5 - x, p) : heightR(x - 23.2, p); house(x, y, p, w, d, h, a, wd); glow(x + Math.sin(a) * d * .5, y + 2, p - d * .5, 3, DIM); }
    if (has(145)) { const x = -46, y = heightL(36.5, 145); b.box(x, y + 7, -145, 4.4, 15, 4.4, PLASTER, 'xXzZ'); b.box(x, y + 12.4, -145 + 2.25, 2.2, 2.2, .1, M(0xf2ead2, .5, { e: .9 })); b.cyl([x, y + 14.4, -145], [x, y + 25, -145], 3.3, .05, 4, ROOF); b.ball(x, y + 25.3, -145, .3, .3, .3, M(0xd8a520, .3, { m: 1 }), 8, 6); house(x - 1, y, 156, 10, 16, 7, 0, 0); glow(x, y + 12.4, 142, 4, DIM); }
    for (const [x, p, a] of [[-13.5, 30, -1.13], [-17.5, 40, -1.9], [-13.5, 50, -1.12], [-28, 52, -.4], [36, 500, .3], [32, 512, 2.4], [40, 520, 1], [-21, 1134, .2], [-26, 1146, 2.2], [-19, 1158, -.7]]) if (has(p)) cow(x, x < 0 ? heightL(-9.5 - x, p) : heightR(x - 23.2, p), p, a);
    // ---- Signalbrücken und Plakate
    const DK = [[-7.2, 1.5, 1.5], [-3.7, 1.5, 1.5], [0, 1.5, 1.5], [3.7, 1.5, 1.5]]; if (has(62)) gantry(62, [...DK.map(q => q.slice(0, 3)), [12.2, 5.2, 1.95, uv.zurich, LIT], [18.6, 5.2, 1.95, uv.other, LIT]]);
    if (has(426)) gantry(426, [[-5.4, 2.3, 1.72, uv.stau, LED], [1.9, 2.3, 1.72, uv.stau, LED], [-1.75, 1.6, 1.6, uv.eighty, LED], [14, 5.2, 1.95, uv.zurich, LIT]]); if (has(590)) gantry(590, [...DK.map(q => q.slice(0, 3)), [14, 6.2, 1.0, uv.rest, LIT]]); if (has(960)) gantry(960, [...DK.map(q => q.slice(0, 3)), [14, 5.6, 1.17, uv.gotthard, LIT]]);
    for (const [x, y, p, t] of [[29.5, 5.4, 112, uv.hike], [30, 5.4, 555, uv.poulet], [-16, 4.6, 578, uv.poulet], [29.5, 5.4, 868, uv.hike], [-16.5, 4.8, 1222, uv.hike]]) if (has(p)) { board(x, y, p - .2, 7.6, 3.8, t, LIT); b.box(x, y, -p, 7.9, 4.1, .3, DARK); for (const o of [-2.6, 2.6]) { b.box(x + o, y / 2 - .5, -p - .1, .25, y + .6, .25, STEEL); b.box(x + o * .7, y + 2.5, -p + .8, .6, .08, .2, COOL); glow(x + o * .7, y + 2.4, p - .9, .8, COLD); } }
    // ---- Brücken: Bahn bei 150 m, Eierbrugg bei 415 m
    for (const [p, w, t] of [[150, 6.4, 0], [408, 8, 1]]) if (has(p)) { b.box(7, 7.1, -p, 150, 1.0, w, CONC); b.box(7, 6.45, -p, 150, .5, w * .6, CONC2, 'yzZ'); for (const x of [-13.2, 7.6, 26.5]) b.box(x, 3.1, -p, x === 7.6 ? .9 : 1.3, 7, w * .72, CONC); for (const z of [-w / 2 + .12, w / 2 - .12]) { for (const y of [7.95, 8.5]) b.box(7, y, -p + z, 150, .06, .06, ZINC, 'yYzZ'); for (let x = -60; x < 80; x += 2.5) b.box(x, 8.05, -p + z, .06, .95, .06, ZINC, 'xXzZ'); } if (t) board(-1, 7.1, p - w / 2 - .03, 2.8, 1.0, uv.bridge); else { for (const x of [-40, -8, 24, 56]) { b.box(x, 11, -p - 2.6, .2, 7, .2, STEEL); b.box(x, 13.8, -p - 1.2, .1, .1, 3, STEEL); } b.box(7, 13.2, -p, 150, .03, .03, DARK); } }
    // ---- Güggelitunnel
    if (over(T)) {
      const a = Math.max(p0, T[0]), c = Math.min(p1, T[1]), n = Math.max(1, Math.round((c - a) / 15)); for (const A of ARCH) { const pts = archPts(A, A === ARCH[0] ? 14 : 9); b.loft(Array.from({ length: n + 1 }, (_, i) => pts.map(q => [q[0], q[1], -lerp(a, c, i / n)])), TILES, { inside: true }); }
      for (let p = Math.ceil((a - 6) / 12) * 12 + 6; p < c; p += 12) { for (const x of [-5.2, 2.9]) { const y = archY(x, ARCH[0]) - .22; b.box(x, y + .06, -p, .42, .12, 1.9, STEEL); b.box(x, y - .015, -p, .32, .03, 1.7, LAMP); glow(x, y - .1, p, .85, [2.4, 1.75, 1.0]); } b.box(11, archY(11, ARCH[1]) - .25, -p, .3, .05, 1.7, LAMP); }
      for (let p = Math.ceil(a / 24) * 24; p < c; p += 24) { board(-9.55, 2.2, p, .5, .5, uv.sos, LED); b.box(-9.6, 2.2, -p - .1, .55, .55, .12, DARK); b.box(-9.7, 1.1, -p - .1, .5, 1.6, .7, M(0xc85a14, .5)); }
      for (const p of [280, 340]) if (p >= a && p < c) for (const x of [-2.4, .1]) { b.cyl([x, 6.05, -p - 1.6], [x, 6.05, -p + 1.6], .5, .5, 14, ZINC, false); b.cyl([x, 6.05, -p - 1.5], [x, 6.05, -p + 1.5], .4, .4, 14, DARK); }
    }
    for (const [p, f] of [[T[0], 1], [T[1], -1]]) if (has(p)) { const z = -p + f * .02, top = 11.2, q = (x0, y0, x1, y1, y2 = top, y3 = top) => f > 0 ? b.quad([x0, y0, z], [x1, y1, z], [x1, y2, z], [x0, y3, z], CONC) : b.quad([x1, y1, z], [x0, y0, z], [x0, y3, z], [x1, y2, z], CONC); for (const A of ARCH) { const P = archPts(A, A === ARCH[0] ? 14 : 9).slice(2, -2); for (let i = 0; i < P.length - 1; i++) q(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); const pts = archPts(A, 14); b.loft([0, f * .9].map(o => pts.map(e => [e[0], e[1], z + o])), CONC2, { inside: true }); b.loft([0, .55].map(o => pts.map(([x, y]) => { const dx = x - A[0], dy = Math.max(0, y - 2.4), l = Math.hypot(dx, dy) || 1; return [x + dx / l * o, y + dy / l * o, z + f * .9]; })), CONC2); } q(-24, -1, -9.9, -1); q(7.6, 0, 7.9, 0); q(23, -1, 38, -1); b.box(7, top + .15, z, 62, .5, 1.4, CONC2); if (f > 0) { board(-1.1, 9.2, p - 1.1, 7.6, .95, uv.tunnel, LIT); for (const x of [-5.4, -1.8, 1.8]) { b.box(x, 7.95, z + .7, .8, .8, .1, DARK); b.box(x, 7.95, z + .76, .5, .12, .02, M([.1, 1, .35], .5, { e: 8 })); b.box(x, 7.95, z + .76, .12, .5, .02, M([.1, 1, .35], .5, { e: 8 })); glow(x, 7.95, p - 1, .8, [.4, 2.4, .9]); } } }
    // ---- Lawinengalerie am Gotthard
    if (over(GA)) { const a = Math.max(p0, GA[0]), c = Math.min(p1, GA[1]), m = -(a + c) / 2, d = c - a; b.box(-1.4, 6.35, m, 18.4, .7, d, CONC); b.box(-9.95, 3, m, .6, 6.4, d, CONC2, 'XzZ'); b.box(7.62, 6.0, m, .8, .9, d, CONC2); for (let p = Math.ceil(a / 6) * 6; p < c; p += 6) { b.box(7.62, 3.2, -p, .75, 5, .75, CONC); b.box(-1.2, 5.85, -p, 17, .35, .5, CONC2, 'yzZ'); if (p % 12 === 0) { b.box(-6, 5.62, -p - 3, .3, .05, 1.5, LAMP); b.box(2.6, 5.62, -p - 3, .3, .05, 1.5, LAMP); glow(-6, 5.5, p + 3, .8, AMB); glow(2.6, 5.5, p + 3, .8, AMB); } } if (has(GA[0])) board(-1.4, 6.35, GA[0] - .1, 4.6, .62, uv.gotthard, LIT); }
    // ---- Raststätte Chörbli
    if (over(R)) {
      const at = R[0]; for (const o of [52, 66, 118, 132]) if (has(at + o)) { const p = at + o; b.box(-14.6, .08, -p, 1.7, .16, 12.5, CONC); b.cyl([-14.6, 0, -p], [-14.6, 8, -p], .09, .06, 7, STEEL, false); b.box(-14.6, 8, -p, 2.6, .08, .12, STEEL); for (const s of [-1, 1]) { b.box(-14.6 + s * 1.2, 7.94, -p, .7, .05, .22, LAMP); glow(-14.6 + s * 1.2, 7.88, p, 1.4, AMB); } }
      if (has(R[1] - 1)) { board(-9.7, 1.25, R[1] - 2.6, 1.5, 1.5, uv.chevron, LIT); b.box(-9.7, .4, -R[1] + 1.6, 1.3, .8, 1.6, DARK); }
      if (has(at + 84)) { const x = -24, z = -(at + 84); b.box(x, 5.5, z, 13, .95, 19, RED); b.box(x, 5.0, z, 12.7, .08, 18.7, M(0xf0eee6, .5, { e: .25 })); for (const a of [-4, 0, 4]) for (const c of [-7, -3.5, 0, 3.5, 7]) { b.box(x + a, 4.94, z + c, 1.5, .05, .7, COOL); glow(x + a, 4.8, -z - c, .9, [1.5, 1.7, 1.9]); } for (const a of [-3.2, 3.2]) for (const c of [-5, 5]) { b.box(x + a, 2.5, z + c, .4, 5, .4, STEEL); b.box(x + a, .09, z + c, 1.3, .18, 5, CONC); for (const o of [-1.4, 1.4]) { b.box(x + a, 1.05, z + c + o, .75, 1.8, .55, M(0xd9d9d6, .4)); b.box(x + a, 1.5, z + c + o, .5, .34, .58, M([.4, .75, 1], .3, { e: 1.2 })); b.box(x + a, .5, z + c + o, .78, .3, .58, RED); } } board(x, 5.5, at + 84 - 9.55, 7.2, .9, uv.tank, LIT); b.quad([x + 6.53, 5.05, z + 3.6], [x + 6.53, 5.05, z - 3.6], [x + 6.53, 5.95, z - 3.6], [x + 6.53, 5.95, z + 3.6], LIT, uv.tank); }
      if (has(at + 118)) { const x = -41, z = -(at + 118); b.box(x, 2.3, z, 9, 4.6, 46, FACE, 'XZz'); b.box(x + .6, 4.75, z, 11, .3, 48, ROOF); for (let i = 0; i < 11; i++) { const q = z + 20 - i * 4; b.box(x + 4.52, 1.75, q, .06, 2.5, 3.2, WARM, 'X'); b.box(x + 4.56, 1.75, q + 1.7, .1, 2.6, .12, WOOD, 'XzZ'); } b.box(x, 1.7, z + 23.03, 5.4, 2.3, .06, WARM, 'Z'); board(x, 5.9, at + 118 - 24.3, 8.4, 1.3, uv.rest, LIT); b.quad([x + 5, 4.95, z + 16], [x + 5, 4.95, z + 2], [x + 5, 7.1, z + 2], [x + 5, 7.1, z + 16], LIT, uv.rest); glow(x + 5, 2, at + 104, 4, DIM); glow(x + 5, 2, at + 122, 4, DIM); }
      if (has(at + 40)) { // Preistafel mit Güggel
        const x = -16.6, p = at + 40, y = 10.7, RU = M(0x9c4c18, .5), WH = M(0xf2ead8, .45), A = (q, s, m) => b.ball(x + q[0], y + q[1], -p + (q[2] || 0), ...s, m, 14, 9); for (const o of [-1.2, 1.2]) b.box(x + o, 4.7, -p, .28, 9.4, .28, STEEL); board(x, 6.4, p - .16, 3.9, 5.85, uv.prices, LIT); b.box(x, 6.4, -p, 4.05, 6, .24, RED); A([0, 0], [1.05, .8, .62], WH); A([-1, .55], [.55, .75, .2], RU); A([-1.25, .25], [.5, .6, .18], RU); A([.8, .85], [.4, .62, .38], WH); A([1.02, 1.42], [.34, .34, .32], WH); for (let i = 0; i < 3; i++) A([.82 + i * .17, 1.82 - i * .05], [.12, .2, .09], RED); A([1.22, 1.16], [.1, .2, .09], RED); b.cyl([x + 1.3, y + 1.42, -p], [x + 1.72, y + 1.38, -p], .13, .01, 9, M(0xf0a21c, .4)); A([1.2, 1.5, .27], [.06, .06, .05], DARK); for (const o of [-.25, .3]) b.cyl([x + o, y - 1.3, -p], [x + o, y - .5, -p], .06, .06, 6, M(0xf0a21c, .4)); glow(x, y - .9, p - 1, 1, AMB); }
    }
    start.push(b.i.length);
  }
  return { mesh: b.mesh(gl), start, glows: glows.map(g => new Float32Array(g)) };
}

// Alpen als Höhenfeld im Halbkreis; hellt nach hinten auf
export function makeAlps(gl, nx = 190, nz = 34) {
  const b = new Builder(), R0 = rng(5), P = Array.from({ length: 512 }, () => R0()), h = (x, y) => P[(x * 57 + y * 131 & 0x7fffffff) % 512], N = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), c = v * v * (3 - 2 * v); return lerp(lerp(h(i, j), h(i + 1, j), a), lerp(h(i, j + 1), h(i + 1, j + 1), a), c); };
  const ridge = (x, y) => { let s = 0, a = .55, p = 1; for (let i = 0; i < 5; i++) { const q = (1 - Math.abs(2 * N(x + 40, y + 40) - 1)) ** 2; s += a * q * p; p = Math.min(1, q * 1.4); a *= .5; x = x * 2.07 + 7; y = y * 2.07 + 13; } return s; };
  const rows = []; for (let j = 0; j <= nz; j++) { const d = lerp(430, 3300, Math.pow(j / nz, 1.35)), row = []; for (let i = 0; i <= nx; i++) { const a = lerp(-1.75, 1.75, i / nx), X = Math.sin(a) * d, Z = -Math.cos(a) * d, valley = 1 - .72 * Math.exp(-(((a + .05) / .22) ** 2)) * (1 - smooth(2300, 3100, d)); row.push([X, -14 + (smooth(430, 900, d) * 60 * N(X / 260 + 20, Z / 260 + 20) + smooth(800, 2700, d) * 1080 * ridge(X / 1150, Z / 1150)) * valley, Z]); } rows.push(row); }
  b.loft(rows, M([.1, .1, .11], 1, { k: K.ROCK }), { up: true }); return b.mesh(gl);
}

export function makeTrain(gl) {
  const b=new Builder(), red=M(0xeb0818,.31,{e:.28}), white=M(0xf6f7f5,.38),
    glass=M(0x172437,.19,{m:.33}), stripe=M(0x292c31,.48);
  const label=(x,y,w,h,t)=>b.quad([x-w/2,y-h/2,1.47],[x+w/2,y-h/2,1.47],[x+w/2,y+h/2,1.47],[x-w/2,y+h/2,1.47],LIT,t);
  for(let i=0;i<7;i++){
    const x=i*21, loco=i===0;
    b.box(x,9.77,0,20.35,3.08,2.84,loco?red:white);
    b.box(x,11.44,0,19.6,.26,2.47,stripe);
    b.box(x,8.05,0,19,.44,2.48,DARK);
    b.box(x,8.56,1.43,20.3,.34,.04,stripe);
    if(i)b.box(x-10.5,9.7,0,.7,2.6,2.3,DARK);
    for(const side of [-1,1]){
      const a=x+side*8.47;
      b.box(a,9.8,1.44,1.62,2.92,.04,red);
      b.box(a,10.31,1.48,1.25,1.05,.04,glass);
      if(!loco)b.box(a,9.8,1.51,.045,2.85,.02,DARK);
      b.box(x+side*6.55,7.96,0,3.2,.59,2.62,DARK);
    }
    if(loco){
      label(x-3.5,9.95,4.5,2.48,uv.rail);
      label(x+1.36,9.95,5.2,2.48,uv.sbb);
      b.box(x-10.2,10.35,0,.05,1,2.55,glass);
      for(const z of [-1,1]) b.box(x-10.23,9.23,z,.06,.25,.41,COOL);
      b.cyl([x-4,11.55,0],[x-1,12.35,0],.08,.08,5,DARK,false);
      b.cyl([x-1,12.35,0],[x-3.8,13.13,0],.06,.06,5,DARK,false);
      b.box(x-3.8,13.16,0,.23,.07,2,DARK);
    }else{
      b.box(x,10.26,1.435,15.3,1.38,.025,stripe);
      for(let j=-4;j<=4;j++)b.box(x+j*1.68,10.31,1.451,1.46,1.03,.02,j%3?glass:WARM);
      label(x-1.63,9.14,1.56,.83,uv.rail);
      label(x+.81,9.14,3.2,.83,uv.sbb);
      b.box(x,11.21,1.43,20.3,.17,.035,red);
    }
  }
  return b.mesh(gl).instanced(1);
}
export function makeGrain(gl) { // Körnerhaufen
  const b = new Builder(), Y = M(0xf2a81e, .35, { e: .12 }), q = rng(3); for (let i = 0; i < 80; i++) { const d = .40 * Math.sqrt(q()), a = q() * 6.283; b.ball(Math.cos(a) * d, .025 + Math.max(0, .24 * (1 - d / .4)) * Math.pow(q(), .5), Math.sin(a) * d, .046, .034, .056, Y, 6, 4); } return b.mesh(gl).instanced(12);
}
