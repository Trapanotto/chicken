import {wheelDetail,finishCar,finishSpecial} from './detail.js';
// Fahrzeuge: weich gerundete Körper aus Querschnitten, Details werden auf die Oberfläche projiziert. Front zeigt nach +z.
import {special,postDetails} from './fleet.js';
import { Builder, M, K } from './gl.js';
import { uv } from './atlas.js';
import { lerp } from './util.js';
const PAINT = M([1, 1, 1], .26, { k: K.PAINT }), GLASS = M([.012, .015, .02], .05, { k: K.GLASS }), DARK = M(0x16171a, .55), TRIM = M(0x0c0d0f, .35), CHROME = M(0xc9ced4, .22, { m: 1 }), RUBBER = M(0x1b1b1d, .9), WELL = M(0x040405, 1), GREY = M(0x6b6e72, .6), WHITE = M(0xe4e4e0, .4);
const BEAM = M([1, .93, .78], .3, { e: 8, k: K.LAMP }), DRL = M([.86, .93, 1], .3, { e: 4, k: K.LAMP }), TAIL = M([1, .05, .03], .3, { e: 3, k: K.TAIL }), AMBER = M([1, .42, .05], .3, { e: 4, k: K.LAMP }), LENS = M([.05, .055, .065], .08, { k: K.GLASS }), SIGN = M([1, 1, 1], .4, { k: K.SIGN }), LIT = M([1, 1, 1], .4, { k: K.SIGN, e: 1.6 });

// Zwischenpunkte entlang beider Richtungen (Catmull-Rom)
const cr = (a, b, c, d, t) => a.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
const refineRings = (R, n) => { const o = []; for (let i = 0; i < R.length - 1; i++) for (let s = 0; s < n; s++) { const t = s / n; o.push(t ? R[i].map((_, j) => cr(R[Math.max(0, i - 1)][j], R[i][j], R[i + 1][j], R[Math.min(R.length - 1, i + 2)][j], t)) : R[i]); } o.push(R.at(-1)); return o; };
const collapse = r => { const c = [0, 0, 0]; for (const p of r) for (let k = 0; k < 3; k++) c[k] += p[k] / r.length; return r.map(() => c); };

// Strahl entlang einer Achse auf ein Gitter: liefert Punkt und Normale der äussersten Fläche
// Nur Dreiecke, die in Blickrichtung zeigen; je Seite einmal gesammelt
function tris(o, axis, dir) {
  const key = axis + '|' + dir; if (o[key]) return o[key]; const { rings, N, S: n } = o, [A, B] = axis === 2 ? [0, 1] : [2, 1], L = o[key] = [];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
    const J = (j + 1) % n, q = [[i, j], [i, J], [i + 1, J], [i + 1, j]];
    for (const t of [[0, 1, 2], [0, 2, 3]]) {
      const [p, r, s] = t.map(k => rings[q[k][0]][q[k][1]]), d = (r[A] - p[A]) * (s[B] - p[B]) - (s[A] - p[A]) * (r[B] - p[B]); if (Math.abs(d) < 1e-9) continue; const e = q[t[1]]; if (N[(q[0][0] * n + q[0][1]) * 3 + axis] * dir < 0 && N[(e[0] * n + e[1]) * 3 + axis] * dir < 0) continue;
      L.push({ p, r, s, d, a0: Math.min(p[A], r[A], s[A]) - 1e-4, a1: Math.max(p[A], r[A], s[A]) + 1e-4, b0: Math.min(p[B], r[B], s[B]) - 1e-4, b1: Math.max(p[B], r[B], s[B]) + 1e-4, n: t.map(e => (q[e][0] * n + q[e][1]) * 3), N });
    }
  } return L;
}
function ray(S, axis, dir, a, b) {
  const [A, B] = axis === 2 ? [0, 1] : [2, 1]; let best = null, bv = -1e9, U, V, W;
  for (const o of S) for (const t of tris(o, axis, dir)) {
    if (a < t.a0 || a > t.a1 || b < t.b0 || b > t.b1) continue; const { p, r, s, d } = t;
    const v = ((a - p[A]) * (s[B] - p[B]) - (s[A] - p[A]) * (b - p[B])) / d, w = ((r[A] - p[A]) * (b - p[B]) - (a - p[A]) * (r[B] - p[B])) / d; if (v < -1e-4 || w < -1e-4 || v + w > 1.0001) continue;
    const u = 1 - v - w, h = (p[axis] * u + r[axis] * v + s[axis] * w) * dir; if (h > bv) { bv = h; best = t; U = u; V = v; W = w; }
  }
  if (!best) return null; const { N, n } = best, m = [0, 1, 2].map(k => N[n[0] + k] * U + N[n[1] + k] * V + N[n[2] + k] * W), l = Math.hypot(m[0], m[1], m[2]) || 1, p = [0, 0, 0]; p[axis] = bv * dir; p[A] = a; p[B] = b; return { p, n: m.map(x => x / l) };
}
// Fläche auf die Karosserie legen; f(s, t) liefert die Lage in der Ansicht
function patch(b, S, axis, dir, f, nu, nv, m, off = .006, t = null) {
  const id = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y] = f(i / nu, j / nv), h = ray(S, axis, dir, x, y); id.push(h ? b.v(...h.p.map((v, k) => v + h.n[k] * off), ...h.n, m, t ? lerp(t[0], t[2], i / nu) : 0, t ? lerp(t[1], t[3], j / nv) : 0) : -1); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, q = [id[a], id[a + nv + 1], id[a + nv + 2], id[a + 1]]; if (q.includes(-1)) continue; const s = (axis === 2 ? 1 : -1) * dir > 0; s ? b.i.push(q[0], q[1], q[2], q[0], q[2], q[3]) : b.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
}
const rect = (x0, x1, y0, y1) => (s, t) => [lerp(x0, x1, s), lerp(y0, y1, t)];
// Kiste mit runden Kanten entlang z
function rbox(b, x, y, z, sx, sy, sz, r, m, n = 3, front = r) {
  const ring = (zz, d) => { const o = [], hx = sx / 2 - d, hy = sy / 2 - d, q = Math.max(.002, r - d); for (const [cx, cy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * Math.PI / 2; o.push([x + cx * (hx - q) + Math.cos(a) * q, y + cy * (hy - q) + Math.sin(a) * q, zz]); } return o; };
  const R = [], h = sz / 2; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; R.push(ring(z + h - front * (1 - Math.cos(Math.PI / 2 - a)), Math.min(r * .98, r) * (1 - Math.sin(a)))); } for (let i = n; i >= 0; i--) { const a = i / n * Math.PI / 2; R.push(ring(z - h + r * (1 - Math.cos(Math.PI / 2 - a)), r * (1 - Math.sin(a)))); }
  return b.loft([collapse(R[0]), ...R, collapse(R.at(-1))], m, { closed: true });
}

const SPEC = {
  tesla: { electric:true,L:4.72,w:.93,belt:.89,hf:.71,hood:.86,roof:1.44,zc:1.1,rs:.16,re:-.63,rb:-2.02,ax:[1.43,-1.44],r:.34,deck:1 },
  kombi: { L: 4.6, w: .92, belt: .93, hf: .74, hood: .95, roof: 1.48, zc: 1.02, rs: .18, re: -1.75, rb: -2.2, ax: [1.42, -1.32], r: .34 },
  limo: { L: 4.8, w: .93, belt: .90, hf: .70, hood: .92, roof: 1.43, zc: .98, rs: .10, re: -1.02, rb: -1.85, ax: [1.5, -1.35], r: .34, deck: 1 },
  suv: { L: 4.7, w: .96, belt: 1.06, hf: .90, hood: 1.09, roof: 1.68, zc: 1.05, rs: .35, re: -1.85, rb: -2.25, ax: [1.43, -1.35], r: .39 },
  van: { L: 5.4, w: 1.0, belt: 1.20, hf: .92, hood: 1.20, roof: 2.34, zc: 1.95, rs: 1.05, re: -2.6, rb: -2.66, ax: [1.8, -1.55], r: .35, panel: 1 },
};
function carMesh(b, s, fine, plate) {
  const { L, w, belt, hf, hood, roof, zc, rs, re, rb, ax, r } = s, F = L / 2, dk = s.deck ? .03 : 0;
  const st = [[F, .70, .36, hf - .22, hf - .20], [F - .02, .80, .27, hf - .15, hf - .12], [F - .07, .88, .22, hf - .07, hf - .03], [F - .18, .945, .19, hf - .015, hf + .03], [F - .42, .985, .18, hf + .02, hf + .08], [lerp(F, zc, .6), 1, .18, lerp(hf, belt, .6), lerp(hf, hood, .72) + .03], [zc, 1, .18, belt - .02, hood + .01], [0, 1, .18, belt, belt + .01], [-F + .75, 1, .18, belt + .02 + dk, belt + .04 + dk], [-F + .3, .985, .19, belt + .02 + dk, belt + .04 + dk], [-F + .08, .94, .22, belt - .02 + dk, belt + .02 + dk], [-F + .02, .87, .27, belt - .10, belt - .06], [-F, .78, .36, belt - .22, belt - .18]];
  let rings = st.map(([z, k, yb, ys, yt]) => { const h = k * w, H = ys - yb, p = [[0, yb], [h * .82, yb], [h * .965, yb + .05], [h, yb + H * .34], [h * .985, yb + H * .52], [h, yb + H * .72], [h * .985, ys - .05], [h * .925, ys], [h * .6, lerp(ys, yt, .72)], [h * .3, lerp(ys, yt, .95)], [0, yt]]; return [...p.map(q => [q[0], q[1], z]), ...p.slice(1, -1).reverse().map(q => [-q[0], q[1], z])]; });
  if (fine) rings = refineRings(rings, 2);
  const body = [b.loft([collapse(rings[0]), ...rings, collapse(rings.at(-1))], PAINT, { closed: true })];
  // Kabine: Glas mit lackierten Holmen und Dach
  const hb = w * .90, ht = w * .74, G = [[zc, 0], [rs, 1], [lerp(rs,-.12,.5), 1.02], [-.12, 1.03], [-.20, 1.03], ...(s.re < -1.4 ? [[-1.02, 1.02], [-1.10, 1.02]] : []), [re, .98], [rb, 0]], roofH = roof - belt;
  const gr = G.map(([z, k]) => { const y = belt - .02 + roofH * k, e = k ? 0 : 1, bb = belt - .03, pt = [[hb, bb], [lerp(lerp(hb, ht, .45) + .02, hb * .985, e), lerp(bb, y, .5)], [lerp(ht + .035, hb * .95, e), y - .085 * (1 - e)], [lerp(ht - .05, hb * .87, e), y - .012 * (1 - e)], [lerp(ht * .5, hb * .45, e), y + .012], [0, y + .022]]; return [...pt.map(q => [q[0], q[1], z]), ...pt.slice(0, -1).reverse().map(q => [-q[0], q[1], z])]; });
  const last = G.length - 2; b.loft(gr, (i, j) => { const q = j < 5 ? j : 9 - j; if (i === 0 || i === last) return q >= 3 ? (i && s.panel ? PAINT : GLASS) : q === 2 ? PAINT : TRIM; if (q >= 2) return s.electric && q>=3 ? GLASS : PAINT; if (s.panel && i > 2) return PAINT; return i === 3 || (last > 6 && i === 5) ? TRIM : GLASS; });
  if (s.police) {
    const orange=M(0xff4712,.26,{e:.32}), yellow=M(0xddff3c,.2,{e:.55});
    b.box(0,1.515,-.17,1.34,.06,.28,TRIM);
    b.box(0,1.59,-.17,.58,.105,.255,WHITE);
    for(const side of [-1,1]){
      const blue=M([.018,.24,1],.15,{k:side<0?11:12});
      b.box(side*.474,1.595,-.17,.388,.117,.26,blue);
      b.box(side*.26,.564,2.316,.122,.046,.04,blue);
      const stripe=(a,c,y,h,m,d,t)=>patch(b,body,0,side,rect(a,c,y,y+h),6,2,m,d,t);
      stripe(-2.09,2,.54,.27,orange,.014);
      stripe(-2.09,2,.816,.047,yellow,.017);
      stripe(-.56,.56,.538,.286,LIT,.027,side>0?[uv.police[2],uv.police[1],uv.police[0],uv.police[3]]:uv.police);
      for(let i=0;i<3;i++)patch(b,body,0,side,(u,v)=>[-1.95+i*.38+u*.155+v*.154,.55+v*.25],2,2,yellow,.023);
      patch(b,body,2,side,rect(-.7,.7,.711,.882),10,5,orange,.012);
    }
    patch(b,body,2,1,rect(-.49,.49,.744,.889),10,5,LIT,.029,uv.police);
    patch(b,body,2,-1,rect(.48,-.48,.706,.889),8,3,LIT,.029,uv.police);
    b.quad([-.281,1.539,-.033],[.281,1.539,-.033],[.281,1.65,-.033],[-.281,1.65,-.033],LIT,uv.crest);
  }
  // Radkästen
  for (const z of ax) for (const x of [-1, 1]) { const c = b.v(x * (w + .003), r, z, x, 0, 0, WELL), n = 14; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; b.v(x * (w + .003), Math.max(.17, r + Math.sin(a) * (r + .06)), z + Math.cos(a) * (r + .06), x, 0, 0, WELL); if (i) b.i.push(c, c + i, c + i + 1); } }
  const Z = (d, f, nu, nv, m, off, t) => patch(b, body, 2, d, f, nu, nv, m, off, t), X = (d, f, nu, nv, m, off) => patch(b, body, 0, d, f, nu, nv, m, off);
  // Front
  const y1 = hf - .045, y0 = hf - .20;
  if (!s.electric) {   Z(1, (u, v) => [lerp(-.40, .40, u) * w * lerp(.86, 1, v), lerp(y0 - .02, y1 - .03, v)], 4, 2, TRIM); if (fine) {
    if (s.deck) {
      for(let i=-8;i<=8;i++) Z(1,rect(i*.038-.005,i*.038+.005,y0-.012,y1-.036),1,2,CHROME,.012);
    } else {
      const count = roof>1.6 ? 2 : 4;
      for(let i=0;i<count;i++) {
        const y=y0+i*.12/count;
        Z(1,rect(-.36*w,.36*w,y,y+.032/count),6,1,CHROME,.011);
      }
    }
  } } else { Z(1,rect(-.055,.055,.58,.597),2,1,CHROME,.01); Z(1,rect(-.009,.009,.526,.58),1,1,CHROME,.01); }
  Z(1, (u, v) => [lerp(-.66, .66, u) * w * lerp(1, .92, v), lerp(.25, .37, v)], 8, 4, TRIM,.009); Z(1, rect(-.26, .26, .405, .505), 2, 1, SIGN, .02, plate);
  for (const x of [-1, 1]) {
    const lamp = (a0, a1, b0, b1) => (u, v) => { const k = lerp(a0, a1, u); return [x * w * lerp(.42, .85, k), lerp(y0 + .02 + k * (s.electric?.092:.025), y1 - .02 + k * (s.electric?.07:.02), lerp(b0, b1, v))]; };
    Z(1, lamp(0, 1, 0, 1), 5, 2, LENS, .008); Z(1, lamp(.10, .34, .30, .84), 2, 2, BEAM, .016); Z(1, lamp(.44, .68, .30, .84), 2, 2, BEAM, .016); Z(1, lamp(.03, .97, .02, .14), 5, 1, DRL, .016); Z(1, rect(x * w * .55, x * w * .72, .27, .33), 2, 1, LENS, .012);
    // Heck
    Z(-1, (u, v) => [x * w * lerp(.40, .90, u), lerp(belt - .19, belt - .07, v)], 3, 1, TAIL, .01);
    // Seite: Schweller, Türfugen, Griffe, Spiegel
    if (fine) { X(x, rect(-F + .5, F - .5, .19, .25), 6, 1, TRIM, .004); for (const z of [zc - .12, -.16, ...(s.deck || !s.panel ? [-1.06] : [])]) X(x, rect(z - .006, z + .006, .27, belt - .05), 1, 4, WELL, .004); for (const z of [.02, -.92]) X(x, rect(z - .09, z + .09, belt - .15, belt - .125), 1, 1, CHROME, .012); }
    b.ball(x * (w + .09), belt + .12, zc - .42, .10, .065, .06, PAINT, 8, 5); b.box(x * (w + .01), belt + .06, zc - .42, .12, .03, .05, TRIM); b.quad([x * (w + .02), belt + .08, zc - .485], [x * (w + .16), belt + .08, zc - .485], [x * (w + .16), belt + .16, zc - .485], [x * (w + .02), belt + .16, zc - .485], GLASS);
  }
  if(fine) finishCar(b,s,Z,X,rect);
  Z(-1, rect(.26, -.26, belt - .42, belt - .32), 2, 1, SIGN, .014, plate); Z(-1, rect(-.7 * w, .7 * w, .25, .36), 4, 1, TRIM);
}

function lkwMesh(b, fine) {
  const F = 8.2, n = fine ? 3 : 2, cab = [rbox(b, 0, 2.05, F - 1.1, 2.48, 3.0, 2.2, .16, PAINT, n, .22)], Z = (f, nu, nv, m, off, t) => patch(b, cab, 2, 1, f, nu, nv, m, off, t);
  // Windabweiser und Fahrgestell
  const wd = [[F - .35, 3.52, 1.0], [F - .9, 3.72, 1.08], [F - 1.6, 3.93, 1.16], [F - 2.2, 3.98, 1.2]].map(([z, y, w]) => [[w, 3.4, z], [w, y - .06, z], [w - .1, y, z], [0, y + .02, z], [-w + .1, y, z], [-w, y - .06, z], [-w, 3.4, z]]); b.loft([wd[0].map(p => [p[0], 3.45, p[2]]), ...wd], PAINT);
  b.box(0, .72, F - 4.2, 1.1, .3, 6.6, DARK); b.box(0, .62, F - 1.3, 2.3, .5, 1.9, DARK); for (const x of [-1, 1]) { b.box(x * 1.0, .72, F - 3.3, .42, .62, 1.0, GREY); }
  Z((u, v) => [lerp(-1.13, 1.13, u), lerp(1.98, 3.0, v)], 8, 2, GLASS, .01); b.box(0, 3.08, F + .1, 2.3, .16, .3, TRIM); Z(rect(-.92, .92, .92, 1.86), 6, 2, TRIM, .01);
  for (let i = 0; i < (fine ? 6 : 3); i++) { const y = 1.02 + i * (fine ? .14 : .28); b.box(0, y, F + .02, 1.74, .035, .05, fine ? GREY : DARK); } b.ball(0, 1.74, F + .03, .11, .11, .03, CHROME, 10, 5);
  rbox(b, 0, .58, F - .12, 2.5, .52, .5, .08, PAINT, 2); b.box(0, .5, F + .135, 1.2, .22, .02, TRIM); b.quad([-.26, .62, F + .15], [.26, .62, F + .15], [.26, .73, F + .15], [-.26, .73, F + .15], SIGN, uv.plate_lkw);
  for (const x of [-1, 1]) {
    b.box(x * .97, .66, F + .13, .46, .22, .03, LENS); b.box(x * .88, .67, F + .15, .15, .13, .02, BEAM); b.box(x * 1.07, .67, F + .15, .13, .12, .02, BEAM); b.box(x * .97, .765, F + .15, .44, .025, .02, DRL); b.box(x * 1.12, 1.0, F + .01, .10, .05, .04, AMBER); b.box(x * .9, 3.62, F - .5, .16, .06, .1, AMBER);
    b.box(x * 1.42, 2.36, F - .22, .20, .72, .10, TRIM); b.box(x * 1.42, 1.80, F - .22, .20, .26, .10, TRIM); b.box(x * 1.32, 2.76, F - .22, .3, .04, .05, TRIM);
    b.quad(...(x > 0 ? [[1.245, 2.0, F - .35], [1.245, 2.0, F - 1.25], [1.245, 2.85, F - 1.25], [1.245, 2.85, F - .55]] : [[-1.245, 2.0, F - 1.25], [-1.245, 2.0, F - .35], [-1.245, 2.85, F - .55], [-1.245, 2.85, F - 1.25]]), GLASS); if (fine) for (const z of [F - .3, F - 1.32]) b.box(x * 1.242, 1.7, z, .006, 2.2, .014, WELL);
    for (const z of [6.75, 2.85, -4, -5.3, -6.6]) { b.box(x * 1.06, 1.06, z, .42, .05, 1.16, DARK); b.box(x * .9, .7, z, .3, .7, 1.1, WELL); } b.box(x * 1.18, .78, -.8, .05, .5, 5, GREY); b.box(x * .95, .7, 0, .1, .9, .12, DARK);
    b.box(x * .95, .78, -F - .02, .4, .14, .04, TAIL);
  }
  // Auflieger; die Beschriftung wechselt je Exemplar (Knochen 1)
  b.box(0, 2.55, -2.1, 2.54, 2.9, 12.2, WHITE, 'xXyYzZ'); b.bone = 1; const u = uv.trail; for (const x of [-1, 1]) { const p = [[x * 1.275, 1.2, x > 0 ? 3.95 : -8.15], [x * 1.275, 1.2, x > 0 ? -8.15 : 3.95], [x * 1.275, 3.94, x > 0 ? -8.15 : 3.95], [x * 1.275, 3.94, x > 0 ? 3.95 : -8.15]]; b.quad(...p, SIGN, u); }
  b.quad([-1.24, 3.0, 4.01], [1.24, 3.0, 4.01], [1.24, 3.96, 4.01], [-1.24, 3.96, 4.01], SIGN, [u[0], u[1], u[0] + (u[2] - u[0]) * .2, u[3]]); b.bone = 0;
  b.box(0, 1.1, -2.1, 2.5, .14, 12.2, DARK); b.quad([1.2, .85, -F - .01], [-1.2, .85, -F - .01], [-1.2, 1.05, -F - .01], [1.2, 1.05, -F - .01], SIGN, uv.rear);
}

function busMesh(b, fine) {
  const F = 6.1, n = fine ? 3 : 2, S = [rbox(b, 0, 1.78, 0, 2.5, 2.9, 12.2, .2, PAINT, n, .3)], Z = (d, f, nu, nv, m, off, t) => patch(b, S, 2, d, f, nu, nv, m, off, t), X = (d, f, nu, nv, m, off) => patch(b, S, 0, d, f, nu, nv, m, off);
  Z(1, rect(-1.14, 1.14, 1.22, 2.72), 8, 3, GLASS, .01);  Z(1, rect(-1.1, 1.1, .42, .62), 6, 1, TRIM, .008); Z(1, rect(-.26, .26, .66, .77), 1, 1, SIGN, .03, uv.plate_bus); b.ball(0, 1.02, F + .01, .1, .1, .03, CHROME, 8, 5);
  for (const x of [-1, 1]) {
    Z(1, (u, v) => [x * lerp(.68, 1.17, u), lerp(.75, .98, v)], 3, 1, LENS, .012); Z(1, rect(x * .76, x * .90, .80, .93), 1, 1, BEAM, .022); Z(1, rect(x * .97, x * 1.10, .80, .93), 1, 1, BEAM, .022); Z(1, rect(x * .68, x * 1.16, .985, 1.01), 3, 1, DRL, .02);
    X(x, rect(-F + .3, F - .4, 1.62, 2.72), 10, 1, GLASS, .008); if (fine) for (let i = 0; i < 6; i++) X(x, rect(-F + 1.8 + i * 1.65, -F + 1.86 + i * 1.65, 1.62, 2.72), 1, 1, TRIM, .014); X(x, rect(-F + .3, F - .3, .4, .5), 4, 1, TRIM, .008);
    for (const z of [3.6, -3]) { const c = b.v(x * 1.262, .5, z, x, 0, 0, WELL); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.2832; b.v(x * 1.262, Math.max(.32, .5 + Math.sin(a) * .57), z + Math.cos(a) * .57, x, 0, 0, WELL); if (i) b.i.push(c, c + i, c + i + 1); } }
    b.box(x * 1.36, 2.35, F + .22, .12, .46, .12, TRIM); b.box(x * 1.24, 2.62, F + .1, .3, .05, .3, TRIM); Z(-1, rect(x * 1.0, x * 1.16, 1.0, 1.5), 1, 2, TAIL, .01);
  }
  postDetails(b,fine); b.box(0, 3.3, -1, 1.7, .22, 3, WHITE); Z(-1, rect(-.95, .95, 1.7, 2.7), 3, 2, GLASS, .01);
}

function motoMesh(b, fine) {
  const n = fine ? 12 : 7, SUIT = M(0x14161b, .6), T = (pts, m) => { const R = pts.map(([x, y, z, rx, ry]) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry, z]; })); b.loft([collapse(R[0]), ...R, collapse(R.at(-1))], m, { closed: true }); };
  T([[0, .92, .86, .09, .10], [0, .93, .80, .17, .20], [0, .93, .60, .21, .26], [0, .86, .30, .19, .24], [0, .80, .05, .16, .18], [0, .82, -.3, .13, .10], [0, .92, -.85, .06, .05]], PAINT); T([[0, .50, .45, .10, .14], [0, .48, .30, .17, .22], [0, .46, -.2, .17, .20], [0, .46, -.4, .08, .1]], GREY);
  b.ball(0, .96, .84, .11, .085, .05, BEAM, 10, 6); b.quad([-.16, 1.08, .78], [.16, 1.08, .78], [.12, 1.32, .55], [-.12, 1.32, .55], GLASS); b.box(0, .92, -.92, .16, .05, .06, TAIL); b.box(0, .7, -.95, .18, .13, .02, SIGN);
  T([[0, 1.20, .30, .12, .10], [0, 1.24, .20, .23, .16], [0, 1.18, 0, .24, .19], [0, 1.02, -.25, .19, .17], [0, .92, -.42, .17, .13]], SUIT); b.ball(0, 1.47, .30, .135, .15, .16, PAINT, 12, 8); b.ball(0, 1.48, .345, .118, .07, .125, GLASS, 10, 6);
  for (const x of [-1, 1]) { b.cyl([x * .22, 1.28, .2], [x * .31, 1.08, .42], .065, .055, 7, SUIT, false); b.cyl([x * .31, 1.08, .42], [x * .28, 1.04, .66], .055, .045, 7, SUIT); b.cyl([x * .14, .92, -.3], [x * .26, .82, .12], .09, .075, 7, SUIT, false); b.cyl([x * .26, .82, .12], [x * .22, .42, -.2], .075, .055, 7, SUIT); b.box(x * .22, .38, -.12, .09, .09, .26, SUIT); b.cyl([x * .11, .95, .70], [x * .09, .31, .84], .03, .03, 6, CHROME); b.box(x * .34, 1.24, .62, .12, .08, .03, TRIM); b.cyl([x * .13, .42, -.1], [x * .15, .56, -.8], .035, .055, 7, CHROME); }
}
function wheelMesh(b) { // Radius 1, Breite 1, Aussenseite +x
  const n = 12, R = [[-.5, .9], [-.42, 1], [.36, 1], [.5, .93], [.5, .72]].map(([x, r]) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return [x, Math.cos(a) * r, Math.sin(a) * r]; })); b.loft(R, RUBBER, { closed: true });
  const RIM = M(0xa8adb3, .3, { m: .9 }), c = b.v(.28, 0, 0, 1, 0, 0, TRIM); for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; b.v(.28, Math.cos(a) * .72, Math.sin(a) * .72, 1, 0, 0, TRIM); if (i) b.i.push(c, c + i, c + i + 1); }
  const lip = [[.5, .72], [.44, .64]].map(([x, r]) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return [x, Math.cos(a) * r, Math.sin(a) * r]; })); b.loft(lip, RIM, { closed: true });
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832, d = [Math.cos(a), Math.sin(a)], q = [-d[1], d[0]], P = (r, w) => [.44, d[0] * r + q[0] * w, d[1] * r + q[1] * w]; b.quad(P(.05, -.13), P(.05, .13), P(.7, .08), P(.7, -.08), RIM); }
}
export const PAINTS = [[.62, .64, .67], [.03, .035, .042], [.78, .78, .76], [.30, .015, .018], [.02, .06, .20], [.16, .17, .18], [.015, .09, .075], [.42, .20, .03], [.10, .15, .22]];
export const TRUCK_PAINTS = [[.03, .11, .30], [.72, .72, .70], [.38, .02, .02], [.02, .16, .10], [.60, .25, .02]];

// Je Art zwei Netze: nah und fern
function ambulance(b,fine){
  const white=M(0xf8faf9,.32),red=M(0xf12716,.28,{e:.31}),neon=M(0xeeff29,.35,{e:.47});
  const n=fine?4:2;
  rbox(b,0,1.605,-.97,2.17,2.57,4.24,.13,white,n);
  rbox(b,0,.79,2.04,2,1.02,2.1,.14,white,n);
  rbox(b,0,1.73,1.56,1.97,1.26,1.14,.14,white,n);
  b.quad([-.91,1.29,2.77],[.91,1.29,2.77],[.89,2.29,2.06],[-.89,2.29,2.06],GLASS);
  b.box(0,1.22,2.84,1.91,.13,.39,red);
  b.box(0,.835,3.095,1.11,.44,.06,TRIM);
  b.box(0,.405,3.074,1.98,.182,.099,DARK);
  b.quad([-.255,.39,3.14],[.255,.39,3.14],[.255,.504,3.14],[-.255,.504,3.14],SIGN,uv.plate_ambulanz);
  for(let i=0;i<4;i++) b.box(0,.68+i*.097,3.133,1.04,.014,.01,CHROME);
  b.quad([-.71,2.508,1.19],[.71,2.508,1.19],[.71,2.769,1.19],[-.71,2.769,1.19],LIT,uv.ambulance);
  b.box(0,2.825,1.14,1.34,.092,.05,red);
  b.box(0,2.91,-.74,1.34,.11,1.47,WHITE);
  for(const d of [-1,1]){
    const beacon=M([.018,.24,1],.16,{k:d<0?11:12});
    const panel=(z,y,w,h,m,x=1.09)=>b.box(d*x,y,z,.018,h,w,m);
    const decal=(z,y,w,h,map)=>{
      const a=d*1.119, r=d*w/2;
      b.quad([a,y-h/2,z+r],[a,y-h/2,z-r],[a,y+h/2,z-r],[a,y+h/2,z+r],LIT,map);
    };
    panel(-.97,1.25,4.05,.45,red);
    panel(-.97,1.53,4.05,.081,neon);
    panel(-.97,.79,4.05,.065,neon);
    panel(-.97,2.65,4.05,.126,red);
    panel(-2.25,2.05,.98,.98,red);
    panel(-2.25,2.05,.68,.203,white,1.11);
    panel(-2.25,2.05,.203,.68,white,1.11);
    decal(-.34,2.07,2.46,.46,uv.ambulance);
    decal(-.31,1.25,.97,.43,uv.rescue);
    b.box(.83*d,2.787,1.105,.39,.232,.29,beacon);
    b.box(.83*d,2.787,-3.015,.39,.232,.23,beacon);
    b.box(.26*d,.87,3.153,.15,.055,.032,beacon);
    b.box(.755*d,.89,3.093,.32,.146,.061,BEAM);
    b.box(.78*d,1.02,3.091,.308,.04,.055,AMBER);
    b.box(1.102*d,1.746,2.22,.16,.32,.146,TRIM);
    b.box(1.023*d,1.76,2.18,.176,.055,.071,TRIM);
    panel(1.98,1.145,1.67,.204,red,1.006);
    const window=[[1.04,1.34],[2.71,1.34],[2.05,2.23],[1.04,2.23]].map(([z,y])=>[d*.994,y,z]);
    b.quad(...(d>0?window.reverse():window),GLASS);
    for(const z of [1.99,-1.94]) b.ball(d*(z>0?1:1.087),.402,z,.026,.473,.471,WELL,12,6);
    b.box(.93*d,1,-3.09,.115,.62,.04,TAIL);
    b.box(.48*d,1.92,-3.097,.81,.6,.02,GLASS);
    for(let i=0;i<4;i++)b.box(.49*d,.64+i*.198,-3.102,.875,.19,.02,i%2?red:neon);
  }
  b.quad([.51,1.29,-3.13],[-.51,1.29,-3.13],[-.51,1.7,-3.13],[.51,1.7,-3.13],LIT,uv.rescue);
}

SPEC.polizei={...SPEC.kombi,police:true};
export function makeCars(gl, tick) {
  const o = {}; for (const k of [...Object.keys(PARTS),'wheel','classic','dark','heavy']) o[k] = [1, 0].map(f => { const b = new Builder(); k==='ambulanz' ? ambulance(b,f) : special[k] ? special[k](b,f) : SPEC[k] ? carMesh(b, SPEC[k], f, uv["plate_"+k]) : k === 'lkw' ? lkwMesh(b, f) : k === 'bus' ? busMesh(b, f) : k === 'moto' ? motoMesh(b, f) : f ? wheelDetail(b,k) : wheelMesh(b);
    if (f && PARTS[k] && !SPEC[k]) finishSpecial(b,k);
    return b.mesh(gl).instanced(PARTS[k] ? 48 : (f ? 256 : 384)); });
  return o;
}
// Räder [x, Höhe, z, Breite] und Leuchten [x, y, z, Grösse] für Darstellung und Licht
const w4 = (x, r, a, w) => a.flatMap(z => [[-x, r, z, w], [x, r, z, w]]);
export const PARTS = {
  ambulanz: { wheels:w4(.987,.406,[1.99,-1.94],.276),lamp:[.755,.89,3.16,.86],tail:[.93,1,-3.16,.39] },
 tesla:{wheels:w4(.825,.34,[1.43,-1.44],.235),lamp:[.58,.62,2.38,.7],tail:[.6,.8,-2.38,.35]},
 microlino:{wheels:[...w4(.62,.256,[.79],.16),...w4(.39,.256,[-.76],.16)],lamp:[.71,.91,.79,.58],tail:[.38,.57,-1.27,.28]},
 charleston:{wheels:w4(.655,.32,[1.22,-1.18],.145),lamp:[.48,.84,1.63,.58],tail:[.59,.57,-1.86,.28]},
 t2:{wheels:w4(.78,.33,[1.31,-1.22],.2),lamp:[.6,.71,2.31,.7],tail:[.71,.71,-2.28,.33]},
 cybertruck:{wheels:w4(.91,.435,[1.85,-1.79],.3),lamp:[.82,1.09,2.88,.63],tail:[.76,1.25,-2.87,.32]},
  kombi: { wheels: w4(.815, .34, [1.42, -1.32], .235), lamp: [.55, .62, 2.34, .85], tail: [.6, .82, -2.33, .35] },
  limo: { wheels: w4(.825, .34, [1.5, -1.35], .235), lamp: [.56, .58, 2.44, .85], tail: [.6, .79, -2.43, .35] },
  suv: { wheels: w4(.85, .39, [1.43, -1.35], .25), lamp: [.58, .78, 2.39, .85], tail: [.62, .94, -2.38, .35] },
  van: { wheels: w4(.89, .35, [1.8, -1.55], .24), lamp: [.6, .80, 2.74, .85], tail: [.65, 1.08, -2.73, .35] },
  lkw: { wheels: w4(1.07, .51, [6.75, 2.85, -4, -5.3, -6.6], .36), lamp: [.97, .67, 8.38, 1.05], tail: [.95, .78, -8.26, .4] },
  bus: { wheels: w4(1.09, .5, [3.6, -3], .36), lamp: [.93, .87, 6.16, 1], tail: [1.08, 1.25, -6.15, .4] },
  moto: { wheels: [[0, .31, .84, .13], [0, .31, -.68, .19]], lamp: [0, .96, .92, 1.1], tail: [0, .92, -.96, .3] },
};

PARTS.polizei = PARTS.kombi;
