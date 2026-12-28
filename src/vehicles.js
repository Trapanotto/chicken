// Prozedurale Fahrzeuge. Lokal: Front zeigt nach +Z, y=0 ist die Strasse.
import * as THREE from 'three';
import { Builder, mats, canvasTex, dataTex, makeNoise, lerp, clamp, smooth, rand, pick, FONT, R, grime } from './util.js';

const LAMP = 0xfff1dc, TAIL = 0xff1408, AMBER = 0xff8a14;

// ---------- Räder (instanziert)
function wheelGeoms() {
  const tire = new Builder(), rim = new Builder();
  const prof = [[.66, -.40], [.80, -.47], [.93, -.46], [.985, -.38], [1, -.30], [1, -.17], [.975, -.165], [.975, -.135], [1, -.13], [1, .13], [.975, .135], [.975, .165], [1, .17], [1, .30], [.985, .38], [.93, .46], [.80, .47], [.66, .40]].map(p => new THREE.Vector2(p[0], p[1] * .62));
  tire.add(new THREE.LatheGeometry(prof, 36), 'dark', { r: [0, 0, Math.PI / 2], c: 0x0d0d0e });
  tire.cyl('dark', .67, .67, .3, [0, 0, 0], 0x070707, { r: [0, 0, Math.PI / 2], seg: 24 });
  for (const s of [-1, 1]) {
    rim.add(new THREE.TorusGeometry(.655, .028, 8, 36), 'chrome', { p: [s * .245, 0, 0], r: [0, Math.PI / 2, 0], c: 0xf2f5f8 });
    rim.cyl('chrome', .14, .16, .06, [s * .2, 0, 0], 0x9a9da2, { r: [0, 0, Math.PI / 2], seg: 16 });
    rim.cyl('dark', .44, .44, .02, [s * .155, 0, 0], 0x3a3a3c, { r: [0, 0, Math.PI / 2], seg: 24 });
    for (let i = 0; i < 5; i++) for (const o of [-.13, .13]) { const a = i / 5 * Math.PI * 2 + o;
      rim.box('chrome', .05, .56, .075, [s * .205, Math.cos(a) * .38, Math.sin(a) * .38], 0xe6eaee, { r: [a + o * .35, 0, s * -.06] }); }
  }
  const steel = new Builder(); // Stahlfelge mit Lochkranz und Nabe
  for (const s of [-1, 1]) { const x = v => s * v; steel.add(new THREE.TorusGeometry(.655, .03, 8, 32), 'dark', { p: [x(.25), 0, 0], r: [0, Math.PI / 2, 0], c: 0x8b8f92 }); steel.cyl('zinc', .63, .63, .02, [x(.15), 0, 0], 0x74787b, { r: [0, 0, Math.PI / 2], seg: 32 }); steel.add(new THREE.CylinderGeometry(.33, .52, .1, 28), 'zinc', { p: [x(.19), 0, 0], r: [0, 0, s * -Math.PI / 2], c: 0x868a8d }); steel.cyl('dark', .16, .19, .14, [x(.25), 0, 0], 0x3c3f41, { r: [0, 0, s * -Math.PI / 2], seg: 20 });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; steel.cyl('dark', .058, .058, .02, [x(.168), Math.cos(a) * .565, Math.sin(a) * .565], 0x050505, { r: [0, 0, Math.PI / 2], seg: 12 }); steel.cyl('chrome', .022, .022, .05, [x(.25), Math.cos(a + .3) * .26, Math.sin(a + .3) * .26], 0x9a9d9f, { r: [0, 0, Math.PI / 2], seg: 6 }); } }
  return [tire.geoms().dark, rim.geoms(), steel.geoms()];
}
// Reifen: Profilblöcke auf der Lauffläche, Rippen und Schrift auf der Flanke
const tireMat = () => { const t = canvasTex(2048, 512, (g, W, H) => { g.fillStyle = '#888'; g.fillRect(0, 0, W, H); const a = H * .25, b = H * .75; g.fillStyle = '#d8d8d8'; g.fillRect(0, a, W, b - a); g.fillStyle = '#000';
    for (let i = 0; i < 72; i++) { const x = i * W / 72; for (let k = 0; k < 4; k++) { const y = a + (b - a) * k / 4, o = k % 2 ? 9 : 0; g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + o + 6, y); g.lineTo(x + o + 14, y + (b - a) / 4); g.lineTo(x + o + 8, y + (b - a) / 4); g.fill(); } } for (const y of [.375, .5, .625]) g.fillRect(0, H * y - 7, W, 14);
    for (const [y0, y1] of [[.17, .245], [.755, .83]]) for (let i = 0; i < 144; i++) { g.fillStyle = i % 2 ? '#aaa' : '#555'; g.fillRect(i * W / 144, H * y0, W / 144, H * (y1 - y0)); }
    g.fillStyle = '#b0b0b0'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 4; i++) for (const [y, f] of [[.115, 1], [.885, -1]]) { g.save(); g.translate((i + .5) * W / 4, H * y); g.scale(1, f); g.fillText('PNEU EGGER · 315/70 R22', 0, 0); g.restore(); } }, { srgb: false, repeat: true });
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .68, bumpMap: t, bumpScale: 5, color: 0x44474d }); };
export class Wheels {
  constructor(scene, max = 260) {
    const [t, r, st] = wheelGeoms(); for (const k in r) r[k].scale(1.2, 1.15, 1.15); this.max = max; const mk = g => Object.keys(g).map(k => new THREE.InstancedMesh(g[k], mats[k], max));
    this.sets = [[new THREE.InstancedMesh(t, tireMat(), max)], mk(r), mk(st)]; this.im = this.sets.flat();
    for (const m of this.im) { m.frustumCulled = false; m.castShadow = true; scene.add(m); }
    this.o = new THREE.Object3D();
  }
  update(vs, z = 0) {
    let n = 0; const o = this.o, c = [0, 0, 0];
    for (const v of vs) if (v.g.visible && Math.abs(v.z - z) < 190) for (const w of v.wheels) { if (n >= this.max) break;
      o.position.set(w[0], w[1], w[2]); o.rotation.set(v.spin / w[1], 0, 0); o.scale.set(w[3] || w[1], w[1], w[1]); o.updateMatrix(); o.matrix.premultiply(v.g.matrixWorld);
      n++; for (const k of Math.abs(v.z - z) < 55 ? [0, v.truck ? 2 : 1] : [0]) { for (const m of this.sets[k]) m.setMatrixAt(c[k], o.matrix); c[k]++; } }
    this.sets.forEach((q, k) => q.forEach(m => { m.count = c[k]; m.instanceMatrix.needsUpdate = true; }));
  }
}

// ---------- PKW als Loft mit aufgemalter UV-Haut
const curve = pts => z => { let i = 0; while (i < pts.length - 2 && z > pts[i + 1][0]) i++; const [a, y0] = pts[i], [b, y1] = pts[i + 1];
  const m = j => (j <= 0 || j >= pts.length - 1) ? 0 : (pts[j + 1][1] - pts[j - 1][1]) / (pts[j + 1][0] - pts[j - 1][0]);
  const h = b - a, t = clamp((z - a) / h), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m(i + 1); };

const TYPES = {
  kombi: { L: 4.6, w: .92, wr: .66, r: .335, ax: [.88, 3.62], top: [[0, .74], [.25, .84], [1.25, .985], [2.05, 1.40], [2.6, 1.475], [3.7, 1.44], [4.25, 1.32], [4.6, .98]], belt: [[0, .70], [1.2, .93], [3.4, .98], [4.6, .95]], ws: [1.27, 2.1], rear: [4.2, 4.56], side: [1.75, 4.05], pill: [2.62, 3.5] },
  suv: { L: 4.7, w: .96, wr: .72, r: .385, ax: [.92, 3.7], top: [[0, .90], [.2, 1.02], [1.2, 1.12], [1.9, 1.56], [2.4, 1.68], [3.8, 1.67], [4.35, 1.5], [4.7, 1.12]], belt: [[0, .84], [1.2, 1.07], [3.4, 1.12], [4.7, 1.08]], ws: [1.22, 1.95], rear: [4.3, 4.64], side: [1.65, 4.2], pill: [2.6, 3.55] },
  limo: { L: 4.8, w: .93, wr: .63, r: .345, ax: [.9, 3.75], top: [[0, .70], [.25, .80], [1.4, .96], [2.25, 1.36], [2.75, 1.425], [3.4, 1.38], [4.15, 1.06], [4.7, 1.02], [4.8, .94]], belt: [[0, .67], [1.3, .90], [3.6, .95], [4.8, .92]], ws: [1.42, 2.28], rear: [3.45, 4.1], side: [1.95, 3.95], pill: [2.75, 3.6] },
  van: { L: 5.4, w: 1.0, wr: .88, r: .35, ax: [.9, 4.25], top: [[0, .92], [.18, 1.05], [.85, 1.22], [1.55, 1.98], [1.95, 2.28], [3, 2.34], [5.2, 2.32], [5.4, 2.2]], belt: [[0, .86], [.85, 1.14], [2, 1.22], [5.4, 1.22]], ws: [.88, 1.66], rear: null, side: [1.35, 2.35], pill: [] },
};
const NV = 7;
function carGeom(T) {
  const { L, w, r } = T, ty = curve(T.top), by = curve(T.belt), zs = new Set(); const arch = r + .055;
  for (let i = 0; i <= 54; i++) zs.add(+(i / 54 * L).toFixed(4));
  for (let i = 0; i <= 5; i++) { zs.add(+(.4 * (i / 5) ** 2).toFixed(4)); zs.add(+(L - .4 * (i / 5) ** 2).toFixed(4)); }
  for (const a of T.ax) for (let i = 0; i <= 16; i++) zs.add(+(a - Math.cos(i / 16 * Math.PI) * arch).toFixed(4)), zs.add(+(a - arch - .004).toFixed(4)), zs.add(+(a + arch + .004).toFixed(4));
  const Z = [...zs].sort((a, b) => a - b);
  const section = z => {
    const e = Math.min(z, L - z), wf = .80 + .20 * Math.sqrt(1 - (1 - clamp(e / .5)) ** 2), W = w * wf;
    let y0 = .2 + .10 * (1 - smooth(0, .3, e)); for (const a of T.ax) { const d = z - a; if (Math.abs(d) < arch) y0 = Math.max(y0, r + Math.sqrt(arch * arch - d * d)); }
    const yt = ty(z), yb = Math.min(by(z), yt - .015), g = clamp((yt - yb) / .42), wr = lerp(W * .90, T.wr * (.9 + .1 * wf), g);
    return [[W * .93, y0], [W * .985, y0 + .06], [W * .978, lerp(y0, yb, .46)], [W * 1.004, lerp(y0, yb, .80)], [W * .955, yb], [wr, lerp(yb, yt, .87)], [wr * .84, lerp(yb, yt, .985)], [0, yt + .02 * (1 - g * .3)]];
  };
  const sub = 4, rows = NV * sub, pos = [], uv = [], idx = [];
  const samp = (P, t) => { const i = Math.min(NV - 1, Math.floor(t)), f = t - i, p = k => P[clamp(k, 0, NV)], cr = c => { const a = i ? p(i - 1)[c] : 2 * p(0)[c] - p(1)[c], b = p(i)[c], d = p(i + 1)[c], e = i < NV - 1 ? p(i + 2)[c] : (c ? p(NV - 1)[1] : -p(NV - 1)[0]); const tn = .30; const m0 = (d - a) * tn, m1 = (e - b) * tn, f2 = f * f, f3 = f2 * f; return (2 * f3 - 3 * f2 + 1) * b + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * d + (f3 - f2) * m1; }; return [Math.max(0, cr(0)), cr(1)]; };
  const cols = 2 * rows + 1;
  for (const z of Z) { const P = section(z); for (let c = 0; c < cols; c++) { const t = c <= rows ? c / sub : (2 * rows - c) / sub, s = c <= rows ? -1 : 1, q = samp(P, t); pos.push(s * q[0], q[1], L / 2 - z); uv.push(z / L, t / NV); } }
  for (let i = 0; i < Z.length - 1; i++) for (let c = 0; c < cols - 1; c++) { const a = i * cols + c, b = a + 1, d = a + cols, e = d + 1; idx.push(a, b, d, b, e, d); }
  // Normalen an den Enden offen lassen
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const cap = (z, dir, bulge) => { const P = section(z), ps = [], us = [], ix = [], NX = 16, zz = L / 2 - z, top = P[NV][1], bot = P[0][1];
    for (let j = 0; j <= rows; j++) { const q = samp(P, j / sub); for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1, x = u * q[0], h = (q[1] - bot) / (top - bot); ps.push(x, q[1], zz + dir * bulge * (1 - u * u) * (.35 + .65 * Math.sin(clamp(h) * Math.PI) ** .5 + .25 * smooth(.45, .3, h))); us.push(x * dir / (2 * w) + .5, h); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; dir > 0 ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(us, 2)); h.setIndex(ix); h.computeVertexNormals(); return h; };
  const front = cap(0, 1, .13), rear = cap(L, -1, .09), nb = g.attributes.normal; // Naht zwischen Haut und Stirnflächen glätten
  for (const [cp, row] of [[front, 0], [rear, Z.length - 1]]) { const nc = cp.attributes.normal; for (let j = 0; j <= rows; j++) for (const [ci, bi] of [[0, j], [16, 2 * rows - j]]) { const a = j * 17 + ci, b = row * cols + bi, v = new THREE.Vector3(nc.getX(a) + nb.getX(b), nc.getY(a) + nb.getY(b), nc.getZ(a) + nb.getZ(b)).normalize(); nc.setXYZ(a, v.x, v.y, v.z); nb.setXYZ(b, v.x, v.y, v.z); } }
  return { body: g, front, rear, section };
}
function plate(g, x, y, w, h, txt, front) { g.fillStyle = '#e9e9e4'; g.beginPath(); g.roundRect(x, y, w, h, h * .12); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#c8141b'; g.fillRect(x + h * .12, y + h * .2, h * .5, h * .6); g.fillStyle = '#fff'; g.fillRect(x + h * .32, y + h * .3, h * .1, h * .4); g.fillRect(x + h * .2, y + h * .45, h * .34, h * .1);
  g.fillStyle = '#111'; g.font = `600 ${h * .82}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x + w * .55, y + h * .56, w * .8); }
const CANTON = ['ZH', 'BE', 'AG', 'LU', 'SG', 'VD', 'SO', 'BL', 'TG', 'ZG'];
const nr = () => `${pick(CANTON)}·${100 + R() * 899 | 0} ${100 + R() * 899 | 0}`;

function skins(T) {
  const mk = (W, H, draw) => ['c', 'm'].map(k => canvasTex(W, H, g => draw(g, k === 'c', W, H), { srgb: k === 'c' }));
  // Materialkarte: G = Rauheit, B = Metall
  const body = mk(2048, 512, (g, C, W, H) => {
    const X = z => z / T.L * W, Y = v => H - v / NV * H, mr = (r, m) => `rgb(0,${r * 255 | 0},${m * 255 | 0})`;
    g.fillStyle = C ? '#fff' : mr(.30, .38); g.fillRect(0, 0, W, H);
    const glass = C ? '#0a0c0e' : mr(.05, .2), trim = C ? '#111213' : mr(.6, 0);
    g.fillStyle = trim; g.fillRect(0, Y(.75), W, Y(0) - Y(.75));
    const poly = (p, f) => { g.fillStyle = f; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); g.closePath(); g.fill(); };
    if (T.ws) poly([[T.ws[0], 5.0], [T.ws[1] - .12, 5.35], [T.ws[1], 7], [T.ws[0] + .02, 7]], trim), poly([[T.ws[0] + .05, 5.12], [T.ws[1] - .15, 5.42], [T.ws[1] - .03, 7], [T.ws[0] + .06, 7]], glass);
    if (T.rear) poly([[T.rear[0], 7], [T.rear[0] + .04, 5.4], [T.rear[1], 5.1], [T.rear[1], 7]], glass);
    if (C && T.ws) { const q = g.createLinearGradient(X(T.ws[0]), 0, X(T.ws[1]), 0); q.addColorStop(0, '#05070a'); q.addColorStop(1, '#26303f'); poly([[T.ws[0] + .05, 5.12], [T.ws[1] - .15, 5.42], [T.ws[1] - .03, 7], [T.ws[0] + .06, 7]], q); g.fillStyle = '#040506'; const m = (T.ws[0] + T.ws[1]) / 2; g.beginPath(); g.ellipse(X(m + .16), Y(6.12), 58, 26, 0, 0, 7); g.fill(); g.fillRect(X(T.ws[0] + .05), Y(6.45), X(m + .05) - X(T.ws[0] + .05), Y(5.75) - Y(6.45)); }
    const [a, b] = T.side; poly([[a - .1, 4.02], [a + .45, 4.96], [b - .25, 4.98], [b + .12, 4.04]], trim); poly([[a, 4.1], [a + .48, 4.9], [b - .3, 4.92], [b, 4.12]], glass);
    g.fillStyle = trim; for (const p of T.pill) g.fillRect(X(p) - 9, Y(4.95), 18, Y(4.05) - Y(4.95));
    if (C) { g.strokeStyle = 'rgba(0,0,0,.92)'; g.lineWidth = 5; const dr = [a + .02, ...(T.pill.length ? [T.pill[0], T.pill[1]] : [b + .05, 3.6])];
      for (const d of [.62, T.L - .55]) { for (const [o, c, w] of [[0, 'rgba(0,0,0,.9)', 5], [5, 'rgba(255,255,255,.3)', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(X(d) + o, Y(3.7)); g.quadraticCurveTo(X(d + (d < 1 ? .05 : -.05)) + o, Y(2.6), X(d) + o, Y(.8)); g.stroke(); } } g.strokeStyle = 'rgba(0,0,0,.92)'; g.lineWidth = 5;
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(X(a), Y(1.28), X(b) - X(a), 5); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(X(a), Y(1.28) + 5, X(b) - X(a), 3); g.lineWidth = 3; g.strokeRect(X(T.L - 1.05), Y(3.6), X(.17), Y(2.9) - Y(3.6)); g.lineWidth = 5;
      for (const d of dr) { g.beginPath(); g.moveTo(X(d), Y(4.05)); g.quadraticCurveTo(X(d - .03), Y(2), X(d + .02), Y(.8)); g.stroke(); }
      g.beginPath(); g.moveTo(X(.32), Y(7)); g.lineTo(X(.38), Y(4.6)); g.lineTo(X(T.ws[0] - .05), Y(4.5)); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.55)'; for (const d of dr.slice(1)) g.fillRect(X(d - .3), Y(3.3), X(.2), 9);
      const gr = g.createLinearGradient(0, Y(2.6), 0, Y(.4)); gr.addColorStop(0, 'rgba(40,34,26,0)'); gr.addColorStop(1, 'rgba(38,33,27,.75)'); g.fillStyle = gr; g.fillRect(0, Y(2.6), W, H);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(30,26,20,${R() * .25})`; g.fillRect(R() * W, Y(R() * R() * 3), 2 + R() * 6, 2 + R() * 3); } }
  });
  const front = mk(1024, 512, (g, C, W, H) => {
    const mr = (r, m) => `rgb(0,${r * 255 | 0},${m * 255 | 0})`; g.fillStyle = C ? '#fff' : mr(.30, .38); g.fillRect(0, 0, W, H);
    const dk = C ? '#070808' : mr(.5, .2), rr = (x, y, w, h, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x * W, y * H, w * W, h * H, r * H); g.fill(); };
    rr(.16, .66, .68, .22, .06, dk); rr(.05, .64, .10, .2, .05, dk); rr(.85, .64, .10, .2, .05, dk); g.fillStyle = dk; g.fillRect(0, H * .93, W, H * .07);
    
    if (C) { const fuge = f => { g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.9)'; g.beginPath(); f(0); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); f(5); g.stroke(); };
      for (const [y, h, a] of [[.07, .10, .55], [.44, .09, .50], [.60, .07, .42]]) { const q = g.createLinearGradient(0, H * y, 0, H * (y + h)); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, H * y, W, H * h); } // Schatten unter Haube, Stossfänger und Lufteinlass
      for (const x of [.27, .73]) fuge(o => { g.moveTo(W * x + o, H * .42); g.quadraticCurveTo(W * (x + (x < .5 ? -.02 : .02)) + o, H * .54, W * (x + (x < .5 ? .02 : -.02)) + o, H * .66); });
      fuge(o => { g.moveTo(W * .02, H * .45 + o); g.quadraticCurveTo(W * .2, H * .44 + o, W * .27, H * .42 + o); }); fuge(o => { g.moveTo(W * .98, H * .45 + o); g.quadraticCurveTo(W * .8, H * .44 + o, W * .73, H * .42 + o); }); fuge(o => { g.moveTo(W * .04, H * .13 + o); g.quadraticCurveTo(W * .5, H * .07 + o, W * .96, H * .13 + o); });
      const q = g.createLinearGradient(0, H * .5, 0, H); q.addColorStop(0, 'rgba(44,37,28,0)'); q.addColorStop(1, 'rgba(44,37,28,.6)'); g.fillStyle = q; g.fillRect(0, H * .5, W, H * .5); }
  });
  const rear = mk(1024, 512, (g, C, W, H) => {
    const mr = (r, m) => `rgb(0,${r * 255 | 0},${m * 255 | 0})`; g.fillStyle = C ? '#fff' : mr(.30, .38); g.fillRect(0, 0, W, H);
    g.fillStyle = C ? '#0b0b0c' : mr(.6, 0); g.fillRect(0, H * .8, W, H * .2); g.fillStyle = C ? '#3a0504' : mr(.1, .1); g.beginPath(); g.roundRect(W * .03, H * .2, W * .22, H * .17, 20); g.roundRect(W * .75, H * .2, W * .22, H * .17, 20); g.fill();
    if (C) plate(g, W * .36, H * .45, W * .28, H * .12, nr());
  });
  return { body, front, rear };
}
const skinMat = ([c, m], color) => grime(new THREE.MeshPhysicalMaterial({ color, map: c, roughnessMap: m, metalnessMap: m, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .025, envMapIntensity: 1.15 }), .74, 1.10);

const SPH = new THREE.SphereGeometry(1, 14, 10);

const cache = {};
function carProto(type) {
  if (cache[type]) return cache[type];
  const T = TYPES[type], G = carGeom(T), sk = skins(T), { L, w, r } = T, hy = curve(T.top)(0);
  const b = new Builder(), ly = lerp(.3, hy, .73), lx = w * .60;
  b.box('dark', w * 1.3, .3, L - .9, [0, .37, 0], 0x050505);
  for (const a of T.ax) for (const s of [-1, 1]) b.cyl('dark', r + .05, r + .05, .5, [s * (w - .3), r, L / 2 - a], 0x040404, { r: [0, 0, Math.PI / 2], seg: 22 });
  for (const s of [-1, 1]) { const mz = L / 2 - T.ws[0] - .52, my = curve(T.belt)(T.ws[0] + .5) + .1; b.add(SPH, 'dark', { p: [s * (w + .10), my, mz], s: [.12, .075, .09], c: 0x101113 }); b.box('dark', .14, .03, .05, [s * (w + .01), my - .06, mz], 0x0a0a0a);
    for (const d of (T.pill.length ? [T.pill[0], T.pill[1]] : [T.side[1]])) { const hz = L / 2 - d + .17, hy_ = curve(T.belt)(d) - .13; b.rbox('dark', .03, .05, .2, .014, [s * w * .985, hy_, hz], 0x08090a); b.rbox('chrome', .03, .026, .19, .012, [s * (w + .012), hy_ + .006, hz], 0x8d9399); }
    b.box('chrome', .012, .02, T.side[1] - T.side[0] - .2, [s * w * .962, curve(T.belt)(2.6) + .012, L / 2 - (T.side[0] + T.side[1]) / 2], 0x90959a); }
  if (type !== 'limo') for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const f = curve(T.top), a = T.ws[1] + .25 + i * (T.L - T.ws[1] - .95) / 10, d = (T.L - T.ws[1] - .95) / 10, y0 = f(a), y1 = f(a + d); b.box('dark', .03, .03, d * 1.04, [s * T.wr * .84, (y0 + y1) / 2 + .008, L / 2 - a - d / 2], 0x15161a, { r: [Math.atan2(y1 - y0, d), 0, 0] }); }
  const LS = { kombi: [.40, .125, 1], limo: [.46, .085, 1], suv: [.34, .10, 1], van: [.30, .20, .9] }[type], lz = L / 2;
  for (const s of [-1, 1]) { b.rbox('dark', LS[0] + .035, LS[1] + .035, .10, .05, [s * lx * 1.10, ly, lz - .012], 0x040405, { r: [0, s * .34, s * .05] }); b.rbox('glass', LS[0], LS[1], .12, Math.min(.05, LS[1] * .4), [s * lx * 1.10, ly, lz - .005], 0x14181c, { r: [0, s * .34, s * .05] });
    const e = LS[1] * .42; b.add(SPH, 'chrome', { p: [s * lx * .97, ly, lz + .035], s: [e * 1.3, e, .04], c: 0xaab0b6 }); b.add(SPH, 'glow', { p: [s * lx * .97, ly, lz + .06], s: [e * .85, e * .75, .03], c: LAMP, k: 13 }); b.add(SPH, 'glow', { p: [s * lx * 1.22, ly, lz + .012], s: [e * .7, e * .6, .03], c: LAMP, k: 7 });
    if (type === 'kombi') b.box('glow', .33, .012, .02, [s * lx * 1.09, ly + .048, lz + .052], 0xdfeaff, { k: 3.4, r: [0, s * .34, s * .05] });
    if (type === 'limo') { b.box('glow', .40, .010, .02, [s * lx * 1.09, ly - .032, lz + .05], 0xdfeaff, { k: 3.6, r: [0, s * .34, s * .05] }); b.box('glow', .012, .13, .02, [s * lx * 1.42, ly - .09, lz - .03], 0xdfeaff, { k: 2.4, r: [0, s * .5, 0] }); }
    if (type === 'suv') { for (let i = 0; i < 4; i++) b.box('glow', .058, .02, .02, [s * (lx * .86 + i * .078), ly + .115, lz + .07 - i * .024], 0xdfeaff, { k: 3.4, r: [0, s * .34, 0] }); b.rbox('dark', .17, .11, .06, .025, [s * lx * 1.06, .50, lz + .03], 0x060607, { r: [0, s * .3, 0] }); b.add(SPH, 'chrome', { p: [s * lx * 1.06, .50, lz + .065], s: [.035, .035, .02], c: 0x5a6066 }); }
    if (type === 'van') b.box('glow', .02, .16, .02, [s * lx * 1.36, ly, lz + .0], 0xdfeaff, { k: 2.8, r: [0, s * .5, 0] });
    b.rbox('dark', .2, .13, .1, .03, [s * w * .66, .36, lz + .02], 0x070708, { r: [0, s * .25, 0] });
    b.box('glow', .30, .06, .03, [s * w * .62, lerp(.3, curve(T.top)(L), .72), -L / 2 - .05], TAIL, { k: 3.2, r: [0, s * -.18, 0] }); }
  const gy = ly - .015, gw = w * .92, gz = L / 2; // Kühlergrill je Marke, Lufteinlass, Spoilerlippe
  const ring = (cx, cy, a, c, d, col = 0xb0b5ba, mt = 'chrome') => { for (const k of [-1, 1]) { b.box(mt, a, d, .05, [cx, cy + k * c / 2, gz + .125], col); b.box(mt, d, c, .05, [cx + k * a / 2, cy, gz + .125], col); } };
  if (type === 'kombi') { b.rbox('dark', gw, .17, .1, .04, [0, gy, gz + .105], 0x050506); for (let i = 0; i < 4; i++) b.box('chrome', gw * .92, .008, .02, [0, gy - .05 + i * .033, gz + .152], 0x70757b); b.rbox('chrome', gw + .03, .016, .06, .008, [0, gy + .09, gz + .125], 0xb0b5ba); b.add(new THREE.TorusGeometry(.045, .008, 8, 24), 'chrome', { p: [0, gy, gz + .16], c: 0xc4c8cc }); b.box('chrome', .07, .009, .01, [0, gy, gz + .16], 0xc4c8cc); }
  if (type === 'limo') { for (const s of [-1, 1]) { b.rbox('dark', .30, .20, .09, .05, [s * .175, gy - .03, gz + .11], 0x040405); ring(s * .175, gy - .03, .30, .20, .012); for (let i = 0; i < 8; i++) b.box('chrome', .007, .18, .02, [s * .175 - .125 + i * .036, gy - .03, gz + .155], 0x585d62); } b.cyl('chrome', .032, .032, .02, [0, gy + .1, gz + .10], 0xb9bec3, { r: [1.2, 0, 0], seg: 20 }); }
  if (type === 'suv') { b.rbox('dark', .74, .36, .1, .07, [0, gy - .10, gz + .10], 0x050506); ring(0, gy - .10, .74, .36, .016, 0x4a5056); for (let r_ = 0; r_ < 6; r_++) for (let i = 0; i < 12; i++) b.box('dark', .036, .010, .02, [-.31 + i * .056 + (r_ % 2) * .02, gy - .24 + r_ * .056, gz + .153], 0x2c3034, { r: [0, 0, r_ % 2 ? .5 : -.5] }); b.box('chrome', .66, .02, .02, [0, gy - .08, gz + .158], 0xaab0b5); b.cyl('chrome', .058, .058, .014, [0, gy - .08, gz + .168], 0xc4c8cc, { r: [Math.PI / 2, 0, 0], seg: 28 }); b.box('zinc', .7, .05, .05, [0, .27, gz + .10], 0x8c9094); }
  if (type === 'van') { b.rbox('dark', .95, .10, .1, .03, [0, gy + .03, gz + .10], 0x08090a); b.box('chrome', .9, .012, .02, [0, gy + .03, gz + .155], 0x8f959b); b.rbox('dark', 1.05, .16, .1, .05, [0, .40, gz + .09], 0x070708); for (let i = 0; i < 3; i++) b.box('dark', 1, .012, .02, [0, .355 + i * .045, gz + .145], 0x2b2d30); b.cyl('chrome', .05, .05, .014, [0, gy + .03, gz + .165], 0xc4c8cc, { r: [Math.PI / 2, 0, 0], seg: 28 }); }
  // Radlaufleisten und Schweller
  const lip = type === 'suv' ? .034 : .014, ar = r + .055 + lip * .4; for (const a of T.ax) for (const s of [-1, 1]) { const t = new THREE.TorusGeometry(ar, lip, 6, 26, Math.PI); b.add(t, 'dark', { p: [s * w * .985, r, L / 2 - a], r: [0, Math.PI / 2, 0], s: [1, 1, type === 'suv' ? .9 : 1.1], c: 0x0b0c0d }); }
  for (const s of [-1, 1]) b.rbox('dark', .05, type === 'suv' ? .14 : .07, T.ax[1] - T.ax[0] - 2 * ar, .02, [s * w * .96, .25, L / 2 - (T.ax[0] + T.ax[1]) / 2], 0x0b0c0d);
  b.rbox('dark', w * 1.12, .13, .1, .04, [0, .34, L / 2 + .085], 0x060607); b.rbox('dark', w * 1.22, .03, .16, .012, [0, .235, L / 2 + .02], 0x0a0a0b);
  for (const s of [-1, 1]) b.box('dark', .5, .012, .014, [s * .28, curve(T.top)(T.ws[0] + .1) + .03, L / 2 - T.ws[0] - .08], 0x050505, { r: [0, s * .06, .05] });
  if (type !== 'van') b.box('glow', w * .9, .018, .02, [0, T.top[T.top.length - 2][1] + .02, -L / 2 + .28], TAIL, { k: 1.6 });
  const zc = (T.ws[0] + .35);
  return cache[type] = { T, G, sk, b: b.geoms(), H: Math.max(...T.top.map(p => p[1])), lamps: [[-lx, ly, L / 2 + .14, .85], [lx, ly, L / 2 + .14, .85]], tails: [[-w * .62, .85, -L / 2 - .12, .35], [w * .62, .85, -L / 2 - .12, .35]],
    wheels: T.ax.flatMap(a => [[-(w - .12), r, L / 2 - a, .40], [w - .12, r, L / 2 - a, .40]]),
    boxes: [[-w, w, .12, T.top[2][1], L / 2 - zc, L / 2], [-w, w, .12, Math.max(...T.top.map(p => p[1])), -L / 2, L / 2 - zc]], L, w, speedy: 1 };
}
const PAINT = [0x8d959c, 0x14171b, 0xd4d8da, 0x123a78, 0x8c0d14, 0x3f464d, 0x0d2238, 0x17402e, 0x767d84, 0x1b1d20, 0x5a1420];
function makeCar(type) {
  const P = carProto(type), g = new THREE.Group(), col = type === 'van' ? pick([0xe4e5e3, 0xe4e5e3, 0xd8b21c]) : pick(PAINT);
  for (const k of ['body', 'front', 'rear']) { const m = new THREE.Mesh(P.G[k], skinMat(P.sk[k], col)); m.castShadow = true; g.add(m); }
  for (const k in P.b) { const m = new THREE.Mesh(P.b[k], mats[k]); g.add(m); }
  addPlate(g, { kombi: .43, limo: .40, suv: .40, van: .41 }[type], P.L / 2 + { kombi: .165, limo: .165, suv: .178, van: .168 }[type], .34);
  return { g, ...P, kind: type };
}

// ---------- LKW
const BRANDS = [
  ['#e9e6dc', '#b3141b', 'CHÄS-EXPRESS', 'Emmental – Zürich – Gotthard'], ['#1f4f8f', '#ffffff', 'GOTTHARD CARGO', 'Altdorf · Airolo · Chiasso'],
  ['#c9541a', '#fff4e0', 'RÜEBLI & CO.', 'Frisch vom Seeland'], ['#d9d9d6', '#25432f', 'BERGHEU LOGISTIK', 'Appenzell'], ['#7d1420', '#f4e6d0', 'EIER-ZENTRALE', '40 Tonnen pure Freude'],
];
const NZ = makeNoise(9);
const tarpBump = dataTex(256, (x, y) => { const u = x / 256, v = y / 256; const f = .5 + .28 * Math.sin(u * Math.PI * 2 * 5 + NZ.n(u * 4, v * 4, 4) * 3) + (NZ.fbm(u, v, 6, 4) - .5) * .5; return [f, f, f, 1]; });
const tarpTex = B => canvasTex(2048, 420, (g, W, H) => { g.fillStyle = B[0]; g.fillRect(0, 0, W, H); g.fillStyle = B[1]; g.font = `italic 700 200px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(B[2], W / 2, H * .42, W * .86); g.font = `500 66px ${FONT}`; g.fillText(B[3], W / 2, H * .75);
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; for (let i = 0; i <= 24; i++) { g.beginPath(); g.moveTo(i * W / 24, 0); g.lineTo(i * W / 24, H); g.stroke(); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(i * W / 24 - 4, H * .93, 9, H * .07); }
  const q = g.createLinearGradient(0, H * .45, 0, H); q.addColorStop(0, 'rgba(45,38,30,0)'); q.addColorStop(1, 'rgba(45,38,30,.6)'); g.fillStyle = q; g.fillRect(0, 0, W, H); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(40,34,26,${R() * .13})`; g.fillRect(R() * W, R() * H, 2 + R() * 4, 20 + R() * 120); } });
const screenTex = bus => canvasTex(1024, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3a4a63'); q.addColorStop(.38, '#141b26'); q.addColorStop(1, '#07090c'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  if (bus) for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(255,190,110,${.20 - i * .03})`; g.fillRect(w * (.2 + i * .05), h * (.10 + i * .035), w * (.6 - i * .1), 10 - i); }
  const x = w * (bus ? .74 : .72); g.fillStyle = '#04050688'; g.fillRect(0, h * .84, w, h * .16); g.fillStyle = '#050607'; g.beginPath(); g.ellipse(x, h * .50, 46, 58, 0, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - 105, h * .62, 210, 260, 60); g.fill(); g.strokeStyle = '#1b1e22'; g.lineWidth = 13; g.beginPath(); g.ellipse(x, h * .90, 98, 46, 0, Math.PI, 0); g.stroke();
  g.fillStyle = 'rgba(255,170,80,.16)'; g.beginPath(); g.ellipse(x, h * .98, 120, 40, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(150,175,215,.10)'; g.beginPath(); g.moveTo(w * .08, 0); g.lineTo(w * .32, 0); g.lineTo(w * .14, h); g.lineTo(0, h); g.lineTo(0, h * .3); g.fill();
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(190,205,230,${R() * .22})`; g.beginPath(); g.arc(R() * w, R() * h, .6 + R() * 1.9, 0, 7); g.fill(); } g.strokeStyle = 'rgba(160,180,215,.10)'; g.lineWidth = 3; for (const c of [.3, .74]) { g.beginPath(); g.arc(w * c, h * 1.05, h * .78, -2.5, -.75); g.stroke(); } });
const busSide = () => canvasTex(2048, 256, (g, w, h) => { g.fillStyle = '#07090c'; g.fillRect(0, 0, w, h); const n = 7, cw = w / n;
  for (let i = 0; i < n; i++) { const x = i * cw + 9, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffe3b0'); q.addColorStop(.12, '#d99f58'); q.addColorStop(.6, '#7a4d24'); q.addColorStop(1, '#25160b'); g.fillStyle = q; g.fillRect(x, 18, cw - 18, h - 36); g.fillStyle = '#fff2d2'; g.fillRect(x, 24, cw - 18, 9);
    for (const o0 of [.28, .78]) { g.fillStyle = '#2a1a22'; g.beginPath(); g.roundRect(x + cw * o0 - 42, 128, 74, 120, 16); g.fill(); if (R() < .55) { const o = o0 + (R() - .5) * .12, dy = (R() - .5) * 34, sc = .82 + R() * .3; g.save(); g.translate(x + cw * o, 150 + dy); g.scale(sc * (R() < .5 ? -1 : 1), sc); g.translate(-(x + cw * o), -150); const c = pick(['#1b120c', '#2b2230', '#16202b']); g.fillStyle = c; g.beginPath(); g.roundRect(x + cw * o - 62, 142, 88, 110, 34); g.fill(); g.fillStyle = pick(['#6b4630', '#8a6248', '#3a241a']); g.beginPath(); g.ellipse(x + cw * o - 18, 108, 25, 32, 0, 0, 7); g.fill(); g.fillStyle = '#160e09'; g.beginPath(); g.ellipse(x + cw * o - 14, 95, 28 + R() * 8, 22 + R() * 14, 0, 0, 7); g.fill(); g.restore(); } }
    g.fillStyle = 'rgba(120,150,200,.12)'; g.beginPath(); g.moveTo(x + 40, 18); g.lineTo(x + 110, 18); g.lineTo(x + 40, h - 18); g.lineTo(x, h - 18); g.fill(); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(200,210,230,${R() * .2})`; g.fillRect(R() * w, R() * h, 2, 2 + R() * 7); } });
const label = (txt, bg, fg) => canvasTex(512, 64, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `700 50px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h * .56, w * .94); });
const lit = (map, k, rough = .1) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: k, roughness: rough });
let busSideM, busSignM; const plateM = () => new THREE.MeshStandardMaterial({ map: canvasTex(512, 128, (g, w, h) => plate(g, 2, 2, w - 4, h - 4, nr())), roughness: .5, color: 0xa8a8a4 });
const addPlate = (g, y, z, w = .34) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .25), plateM()); m.position.set(0, y, z); g.add(m); };
const screenMats = {}; const screen = bus => screenMats[bus] ||= (t => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .32, roughness: .06, metalness: .1 }))(screenTex(bus));
const TL = 16.4; let truckGeo, scrGeo; const cabBend = x => .05 * x * x + .20 * clamp((Math.abs(x) - .86) / .37) ** 2.4, bendG = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - cabBend(p.getX(i))); g.computeVertexNormals(); return g; };
function cabSide(b, s, F) { // Türfugen, Griff, Radlauf, Trittstufen, Wischer
  b.box('dark', .012, 1.75, .014, [s * 1.232, 1.95, F - .42], 0x030303); b.box('dark', .012, 1.75, .014, [s * 1.232, 1.95, F - 1.72], 0x030303); b.box('dark', .012, .014, 1.3, [s * 1.232, 1.09, F - 1.07], 0x030303);
  b.add(new THREE.TorusGeometry(.655, .032, 8, 40, Math.PI), 'dark', { p: [s * 1.262, .52, F - 1.45], r: [0, Math.PI / 2, 0], c: 0x101112 }); b.rbox('dark', .42, .5, .025, .01, [s * 1.02, .42, F - 2.2], 0x08090a);
  for (let i = 0; i < 36; i++) { const a = i / 35 * Math.PI; b.box('dark', .3, .04, .064, [s * 1.12, .52 + Math.sin(a) * .63, F - 1.45 + Math.cos(a) * .63], 0x0b0c0d, { r: [Math.PI / 2 - a, 0, 0] }); }
  b.cyl('dark', .56, .56, .3, [s * .62, .53, F - 1.45], 0x030303, { r: [0, 0, Math.PI / 2], seg: 24 });
  b.box('dark', .5, .02, .025, [s * .5, 2.2, F - .08], 0x050505, { r: [0, 0, s * .12] }); b.cyl('dark', .012, .012, .5, [s * .35, 2.28, F - .09], 0x050505, { r: [0, 0, s * 1.1] });
  b.box('dark', .014, .5, .014, [s * .82, 1.52, F - .055], 0x030303); b.rbox('dark', .25, .36, .03, .02, [s * 1.03, 1.35, F - .07], 0x101113); b.box('chrome', .22, .02, .02, [s * 1.03, 1.35, F - .05], 0x777c82);
  b.box('dark', 1.18, .012, .012, [s * .6, 2.09, F - .066], 0x030303); b.box('dark', 1.18, .014, .012, [s * .6, .86, F - .03], 0x030303);
  b.box('dark', .5, .12, .03, [s * .5, 1.0, F - .045], 0x0a0a0b);
}
function truckParts() {
  if (truckGeo) return truckGeo;
  const cab = new Builder(), b = new Builder(), F = TL / 2, bend = bendG; // cab = eingefärbte Teile
  { const g = new THREE.BoxGeometry(2.46, 1.5, 2.1, 28, 6, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) - cabBend(p.getX(i)) - .05 * (1 - Math.min(1, (.75 - Math.abs(p.getY(i))) / .12))); g.computeVertexNormals(); cab.add(g, 'paint', { p: [0, 1.75, F - 1.12], c: 0xffffff }); }
  cab.add(new THREE.BoxGeometry(2.4, 1.35, 2.0, 28, 8, 1), 'paint', { p: [0, 2.95, F - 1.22], c: 0xffffff });
  { const p = cab.parts.paint[1].attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = smooth(2.3, 3.7, y); if (p.getZ(i) > F - 1) p.setZ(i, p.getZ(i) - t * .38 - cabBend(p.getX(i))); p.setX(i, p.getX(i) * (1 - t * .09)); } cab.parts.paint[1].computeVertexNormals(); }
  cab.rbox('paint', 2.1, .5, 1.5, .2, [0, 3.75, F - 1.65], 0xffffff);
  cab.rbox('paint', 2.5, .42, .5, .1, [0, .62, F - .2], 0xffffff);
  b.add(bend(new THREE.BoxGeometry(2.26, .94, .1, 28, 1, 1)), 'dark', { p: [0, 2.56, F - .172], r: [-.09, 0, 0], c: 0x050607 });
  b.add(bend(new THREE.BoxGeometry(2.3, .15, .30, 28, 1, 1)), 'dark', { p: [0, 3.13, F - .17], r: [.35, 0, 0], c: 0x0a0b0c });
  { const o = .81; for (const y of [-.49, .49]) b.rbox('chrome', 1.66, .03, .05, .012, [0, 1.52 + y, F - .015], 0x9a9fa5); for (const s of [-1, 1]) { b.rbox('chrome', .03, 1.0, .05, .012, [s * o, 1.52, F - .015], 0x9a9fa5); b.add(new THREE.CapsuleGeometry(.05, .5, 4, 10), 'dark', { p: [s * 1.16, 1.75, F - .16], c: 0x15171a }); b.rbox('dark', .34, .06, .1, .02, [s * .92, .42, F + .02], 0x17191b); } b.cyl('dark', .1, .1, .02, [0, 1.92, F + .03], 0x3c4046, { r: [Math.PI / 2, 0, 0], seg: 28 }); b.add(new THREE.TorusGeometry(.095, .009, 8, 32), 'chrome', { p: [0, 1.92, F + .042], c: 0x9a9fa5 }); b.rbox('dark', .12, .022, .012, .005, [0, 1.92, F + .044], 0x9a9da2); b.rbox('dark', 1.3, .12, .06, .03, [0, .36, F + .0], 0x0c0d0e); for (let i = 0; i < 9; i++) b.box('dark', .09, .06, .03, [-.52 + i * .13, .36, F + .025], 0x030303); }
  b.rbox('dark', 1.62, .98, .08, .04, [0, 1.52, F - .06], 0x0a0a0b);
  for (let i = 0; i < 6; i++) b.rbox('chrome', 1.5, .055, .06, .02, [0, 1.14 + i * .15, F - .01], 0x8f949a);
  b.box('dark', 2.3, .2, .3, [0, .36, F - .2], 0x060606);
  b.box('dark', .95, .16, .02, [0, .62, F + .06], 0x111111);
  for (const s of [-1, 1]) {
    b.rbox('dark', .52, .27, .12, .05, [s * .92, .66, F + .02], 0x0b0c0d); b.add(SPH, 'glow', { p: [s * .99, .67, F + .08], s: [.10, .085, .04], c: 0x8a8f95, k: .3 }); b.add(SPH, 'glow', { p: [s * .99, .67, F + .105], s: [.062, .055, .03], c: LAMP, k: 14 }); b.add(SPH, 'glow', { p: [s * .77, .67, F + .09], s: [.05, .046, .03], c: LAMP, k: 7 }); b.box('glow', .46, .014, .02, [s * .91, .80, F + .085], 0xdfeaff, { k: 3 }); b.cyl('glow', .055, .055, .02, [s * .82, .43, F - .03], LAMP, { k: 3, r: [Math.PI / 2, 0, 0] });
    b.add(SPH, 'glow', { p: [s * .75, 3.32, F - .42], s: [.05, .03, .05], c: AMBER, k: 9 }); b.box('glow', .05, .06, .02, [s * 1.18, .9, F - .03], AMBER, { k: 4 });
    b.rbox('dark', .12, .62, .26, .04, [s * 1.45, 2.5, F - .32], 0x0b0b0c); b.box('dark', .3, .04, .05, [s * 1.33, 2.78, F - .35], 0x0b0b0c);
    b.box('glass', .02, .62, .9, [s * 1.19, 2.56, F - .95], 0x07090b); b.box('chrome', .03, .04, .2, [s * 1.24, 1.95, F - 1.55], 0x999999);
    for (let i = 0; i < 3; i++) b.box('dark', .1, .05, .5, [s * 1.2, .5 + i * .33, F - .72 - i * .04], 0x18191a);
    b.rbox('chrome', .56, .56, 1.3, .16, [s * .90, .74, F - 3.35], 0x7d8287); for (const z of [-.42, 0, .42]) b.rbox('dark', .585, .585, .06, .17, [s * .90, .74, F - 3.35 + z], 0x1a1b1d); b.cyl('dark', .07, .07, .05, [s * 1.0, 1.04, F - 3.0], 0x101010, { seg: 20 });
    cabSide(b, s, F); b.cyl('dark', .13, .13, .8, [s * .75, .7, F - 4.35], 0x24272a, { r: [Math.PI / 2, 0, 0], seg: 20 });
    b.box('dark', .12, .24, TL - 2.5, [s * .42, .93, -1.1], 0x101010);
    for (const y of [.55, .82]) b.box('zinc', .04, .11, 5.0, [s * 1.2, y, -.75], 0x9ba0a3);
    for (const z of [1.4, -.8, -2.9]) b.box('dark', .05, .6, .06, [s * 1.16, .82, z], 0x181818);
    b.box('dark', .09, .75, .09, [s * .8, .65, 2.35], 0x222222);
    b.box('zinc', .05, .14, 13.6, [s * 1.27, 1.17, -1.4], 0xa3a7a9);
    for (let i = 0; i < 9; i++) { b.box('glow', .02, .045, .11, [s * 1.3, 1.17, 5 - i * 1.55], AMBER, { k: 1.3 }); }
    for (const z of [F - 5.35, -4.0, -5.3, -6.6]) { b.box('dark', .30, .03, 1.02, [s * 1.06, 1.09, z], 0x0a0a0a); b.box('dark', .04, .10, .9, [s * .93, 1.14, z], 0x0a0a0a); b.box('dark', .32, .45, .02, [s * 1.06, .55, z - .56], 0x0b0b0b); }
    b.box('glow', .38, .11, .03, [s * .95, .78, -TL / 2 + .02], TAIL, { k: 3.5 }); b.cyl('dark', .07, .07, 2.1, [s * .3, .52, -5.3], 0x0c0c0c, { r: [0, 0, Math.PI / 2] });
  }
  for (const z of [F - 1.45, F - 5.35, -4.0, -5.3, -6.6]) b.cyl('dark', .09, .09, 2.1, [0, .52, z], 0x0c0c0c, { r: [0, 0, Math.PI / 2] });
  b.box('dark', 2.4, .16, .12, [0, .6, -TL / 2 + .15], 0x151515); b.box('zinc', 2.56, 2.75, .06, [0, 2.6, F - 2.72], 0xb7bab9); b.box('zinc', 2.56, 2.75, .06, [0, 2.6, -TL / 2 + .05], 0xb7bab9); b.box('zinc', 2.58, .08, 13.6, [0, 3.97, -1.4], 0xb0b3b4); b.box('dark', 2.5, .09, 13.6, [0, 1.20, -1.4], 0x141516);
  const side = new THREE.PlaneGeometry(13.55, 2.72, 1, 1);
  return truckGeo = { cab: cab.geoms(), b: b.geoms(), side };
}
const tarps = BRANDS.map(() => null);
function makeTruck() {
  const P = truckParts(), g = new THREE.Group(), i = Math.floor(R() * BRANDS.length), F = TL / 2;
  tarps[i] ||= new THREE.MeshStandardMaterial({ map: tarpTex(BRANDS[i]), bumpMap: tarpBump, bumpScale: 6, roughness: .5 });
  const col = pick([0xd8d9d8, 0x8d1219, 0x21446f, 0xb4531a, 0x24282c, 0x3d6b4c]), pm = grime(mats.paint.clone(), .9); pm.color.set(col);
  for (const k in P.cab) { const m = new THREE.Mesh(P.cab[k], pm); m.castShadow = true; g.add(m); }
  for (const k in P.b) { const m = new THREE.Mesh(P.b[k], mats[k]); m.castShadow = k !== 'glow'; g.add(m); }
  for (const s of [-1, 1]) { const m = new THREE.Mesh(P.side, tarps[i]); m.position.set(s * 1.275, 2.58, -1.4); m.rotation.y = s * Math.PI / 2; m.castShadow = true; g.add(m); }
  { const m = new THREE.Mesh(scrGeo ||= bendG(new THREE.PlaneGeometry(2.16, .84, 28, 1)), screen(false)); m.position.set(0, 2.56, F - .114); m.rotation.x = -.09; g.add(m); addPlate(g, .62, F + .074); }
  const w = 1.27, r = .51, tr = z => [[-1.05, r, z, .5], [1.05, r, z, .5]];
  return { g, kind: 'lkw', L: TL, w, H: 4, truck: true, lamps: [[-.99, .67, F + .2, 1.05], [.99, .67, F + .2, 1.05]], tails: [[-.95, .78, -F - .1, .4], [.95, .78, -F - .1, .4]],
    wheels: [F - 1.45, F - 5.35, -4.0, -5.3, -6.6].flatMap(tr),
    // Lücke unter dem Auflieger bleibt offen: dort kann das Huhn durchschlüpfen
    boxes: [[-w, w, .2, 4, F - 4.2, F], [-1.2, -.95, 0, 1.2, F - 5.75, F - 4.7], [.95, 1.2, 0, 1.2, F - 5.75, F - 4.7], [-w, w, 1.05, 4, -F, F - 4.2], [-1.25, -1.1, .5, 1.05, -3.3, 1.8], [1.1, 1.25, .5, 1.05, -3.3, 1.8], [-1.2, -.95, 0, 1.2, -7.2, -3.7], [.95, 1.2, 0, 1.2, -7.2, -3.7]] };
}

// ---------- Gelber Reisebus
let busGeo, busMat;
function makeBus() {
  const L = 12.2, F = L / 2, w = 1.26;
  if (!busGeo) {
    const b = new Builder(), y = new Builder();
    y.rbox('paint', 2.52, 2.85, L, .16, [0, 1.8, 0], 0xf2b705);
    b.rbox('glass', 2.3, 1.45, .12, .05, [0, 2.2, F - .01], 0x080a0c); b.rbox('dark', 2.3, .35, .12, .04, [0, .5, F], 0x0b0b0b);
    for (let i = 0; i < 4; i++) b.box('dark', 1.3, .018, .02, [0, .98 + i * .06, F + .005], 0x120e04); b.box('dark', 2.42, .014, .012, [0, 1.42, F + .003], 0x1a1404); b.box('dark', .014, .6, .012, [0, 2.2, F + .055], 0x15181b); for (const s of [-1, 1]) { b.box('dark', .8, .02, .025, [s * .45, 1.56, F + .06], 0x050505, { r: [0, 0, s * .05] }); b.rbox('dark', .5, .24, .05, .05, [s * .93, .86, F], 0x0a0b0c); }
    b.box('glass', .02, 2.1, 1.1, [-1.268, 1.5, F - 1.0], 0x0b0e11); for (const x of [-1.27]) for (const z of [-.44, -1.0, -1.56]) b.box('dark', .02, 2.15, .04, [x, 1.5, F + z], 0x111111);
    b.box('dark', 1.5, .22, .02, [0, 3.03, F + .01], 0x050505);
    for (const s of [-1, 1]) { b.box('glass', .03, .95, L - 1.0, [s * 1.255, 2.35, -.1], 0x07090b);
      b.box('dark', .02, .14, L - .4, [s * 1.262, 1.2, 0], 0xb3141b); b.add(SPH, 'glow', { p: [s * .98, .86, F + .03], s: [.06, .055, .04], c: LAMP, k: 13 }); b.rbox('dark', .16, .5, .2, .05, [s * 1.40, 2.35, F + .2], 0x0a0a0a); b.box('dark', .34, .05, .05, [s * 1.26, 2.66, F + .16], 0x0a0a0a, { r: [0, 0, s * -.25] }); b.box('dark', .05, .05, .24, [s * 1.12, 2.7, F + .06], 0x0a0a0a);
      b.box('glow', .14, .5, .03, [s * 1.1, 1.2, -F - .01], TAIL, { k: 3 });
      for (const z of [F - 2.5, -F + 3.1]) { const wg = new THREE.CylinderGeometry(.60, .60, .5, 40).rotateZ(Math.PI / 2), wp = wg.attributes.position; for (let i = 0; i < wp.count; i++) wp.setY(i, Math.max(-.11, wp.getY(i))); b.add(wg, 'dark', { p: [s * 1.015, .5, z], c: 0x050505 }); b.add(new THREE.TorusGeometry(.61, .022, 8, 40, Math.PI), 'dark', { p: [s * 1.268, .5, z], r: [0, Math.PI / 2, 0], c: 0x17181a }); }
      for (let i = 0; i < 5; i++) b.box('dark', .008, .62, .012, [s * 1.262, .74, -2.6 + i * 1.15], 0x3a2c06); b.box('dark', .008, .012, 5.4, [s * 1.262, 1.06, -.2], 0x3a2c06); }
    busGeo = { y: y.geoms(), b: b.geoms() };
  }
  const g = new THREE.Group(); for (const o of [busGeo.y, busGeo.b]) for (const k in o) { const m = new THREE.Mesh(o[k], mats[k]); m.castShadow = k !== 'glow'; g.add(m); }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 1.38), screen(true)); m.position.set(0, 2.2, F + .054); g.add(m);
    busSideM ||= lit(busSide(), .75); busSignM ||= lit(label('Hühnerstall  80', '#0a0703', '#ffa326'), 1.5, .4); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(L - 1.9, .84), busSideM); q.position.set(s * 1.276, 2.36, -.45); q.rotation.y = s * Math.PI / 2; g.add(q); }
    const z = new THREE.Mesh(new THREE.PlaneGeometry(1.42, .178), busSignM); z.position.set(0, 3.03, F + .024); g.add(z); addPlate(g, .73, F + .062); }
  return { g, kind: 'bus', L, w, H: 3.25, truck: true, lamps: [[-.98, .86, F + .16, 1], [.98, .86, F + .16, 1]], tails: [[-1.1, 1.2, -F - .1, .4], [1.1, 1.2, -F - .1, .4]],
    wheels: [F - 2.5, -F + 3.1].flatMap(z => [[-1.21, .5, z, .46], [1.21, .5, z, .46]]), boxes: [[-w, w, .2, 3.25, -F, F]] };
}

// ---------- Töff
let moto;
function makeMoto() {
  if (!moto) { const b = new Builder(), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 12);
    b.add(cap(.17, .55), 'paint', { p: [0, .82, .12], r: [1.35, 0, 0], c: 0x9c1218 }); b.add(cap(.13, .5), 'dark', { p: [0, .86, -.5], r: [1.75, 0, 0], c: 0x0c0c0c }); b.rbox('dark', .3, .36, .5, .08, [0, .5, .05], 0x1b1c1e);
    b.add(SPH, 'paint', { p: [0, 1.0, .62], s: [.2, .24, .22], c: 0x9c1218 }); b.box('dark', .7, .04, .04, [0, 1.08, .5], 0x111111);
    for (const s of [-1, 1]) { b.cyl('chrome', .03, .03, .78, [s * .1, .66, .72], 0x999999, { r: [-.42, 0, 0] }); b.add(cap(.085, .36), 'dark', { p: [s * .22, .74, -.1], r: [1.2, 0, 0], c: 0x15171b }); b.add(cap(.07, .4), 'dark', { p: [s * .24, .45, -.12], r: [-.5, 0, 0], c: 0x121316 }); b.add(cap(.06, .42), 'dark', { p: [s * .27, 1.15, .22], r: [1.05, 0, s * .15], c: 0x16181c }); b.cyl('chrome', .06, .07, .6, [s * .2, .42, -.6], 0x8a8a8a, { r: [1.45, 0, 0] }); b.box('dark', .08, .06, .03, [s * .42, 1.2, .5], 0x101010); }
    b.add(cap(.19, .4), 'dark', { p: [0, 1.17, -.18], r: [.55, 0, 0], c: 0x17191d }); b.add(SPH, 'paint', { p: [0, 1.56, .1], s: [.145, .165, .17], c: 0xd8d8d8 }); b.add(SPH, 'glass', { p: [0, 1.56, .15], s: [.128, .085, .14], c: 0x050505 });
    b.add(SPH, 'glow', { p: [0, .98, .84], s: [.075, .065, .04], c: LAMP, k: 15 }); b.box('glow', .16, .05, .02, [0, .92, -.92], TAIL, { k: 4 }); moto = b.geoms(); }
  const g = new THREE.Group(); for (const k in moto) { const m = new THREE.Mesh(moto[k], mats[k]); m.castShadow = k !== 'glow'; g.add(m); }
  return { g, kind: 'moto', L: 2.1, w: .36, H: 1.7, lamps: [[0, .98, .95, 1.1]], tails: [[0, .92, -1, .3]], wheels: [[0, .31, .84, .22], [0, .31, -.68, .3]], boxes: [[-.36, .36, .05, 1.6, -1.02, 1.02]] };
}
export function makeVehicle(kind) {
  const v = kind === 'lkw' ? makeTruck() : kind === 'bus' ? makeBus() : kind === 'moto' ? makeMoto() : makeCar(kind);
  // weicher Kontaktschatten unter dem Fahrzeug
  const s = new THREE.Mesh(shadowGeo, shadowMat); s.scale.set(v.w * 2.7, 1, v.L * 1.12); s.position.y = .012; s.renderOrder = 1; v.g.add(s); v.shadow = s; s.layers.set(1);
  v.spin = 0; return v;
}
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(128, 128, g => { const im = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const u = Math.abs(x / 63.5 - 1), v = Math.abs(y / 63.5 - 1); im.data[(y * 128 + x) * 4 + 3] = 215 * smooth(1, .55, u) * smooth(1, .82, v); } g.putImageData(im, 0, 0); }) });
