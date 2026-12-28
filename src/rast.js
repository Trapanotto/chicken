// Raststätte Chörbli: Ausfahrt, Tankstelle, Parkplatz, Preistafel mit Güggel
import * as THREE from 'three';
import { Builder, canvasTex, clamp, rand, pick, R, damp, smooth, FONT } from './util.js';
import { LAP } from './route.js';
export const R0 = 212, R1 = 388, OFF = 420; // Meter im zweiten Abschnitt
export const inRast = z => z > R0 && z < R1;
// Linker Rand der begehbaren Fahrbahn: in der Ausfahrt weiter links
export const leftEdge = run => { const p = run % LAP - OFF; return -8.4 - 4.5 * smooth(R0 + 3, R0 + 24, p) * smooth(R1 - 6, R1 - 30, p); };

export function rastPave(mat) { const s = new THREE.Shape([[-8.55, R0 - 1], [-9.4, R0 - 1], [-13.4, R0 + 26], [-14, R0 + 44], [-47, R0 + 44], [-47, R1 - 34], [-14, R1 - 34], [-13.4, R1 - 26], [-9.4, R1 + 1], [-8.55, R1 + 1]].map(p => new THREE.Vector2(...p)));
  const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, mat); m.position.y = .001; m.receiveShadow = true; return m; }

export function addRast(G, glows, grassMat, litPlane) {
  const b = new Builder(), W = 0xe9e9e4, line = (x, z, w, d) => b.box('matte', w, .012, d, [x, .004, -z], 0xa5a298);
  // Markierung der Ausfahrt und Parkfelder
  for (let z = R0 + 6; z < R1 - 4; z += 6) line(-9.05, z, .26, 3); for (let z = R0 + 88; z < R1 - 44; z += 3.4) line(-31, z, 5, .1); for (const x of [-20.2, -23.9, -27.6]) line(x, R0 + 118, .12, 18);
  // Inseln mit Randstein, Rasen und Lampen
  for (const [z0, z1] of [[R0 + 46, R0 + 72], [R1 - 64, R1 - 40]]) { const d = z1 - z0, z = -(z0 + z1) / 2; b.box('concrete', 1.7, .16, d, [-14.6, .08, z], 0xb9b4a8, { uv: 2 }); const g = new THREE.Mesh(new THREE.PlaneGeometry(1.4, d - .4).rotateX(-Math.PI / 2), grassMat); g.position.set(-14.6, .17, z); G.add(g);
    for (const q of [z0 + 6, z1 - 6]) { b.cyl('zinc', .06, .09, 8, [-14.6, 4, -q], 0x9da2a5); for (const s of [-1, 1]) { b.box('zinc', 1.3, .08, .12, [-14.6 + s * .65, 8, -q], 0x9da2a5); b.box('glow', .7, .05, .2, [-14.6 + s * 1.2, 7.95, -q], 0xffe0b4, { k: 14 }); glows.push([-14.6 + s * 1.2, 7.9, -q, 1.3, [3.2, 2.7, 1.9]]); } } }
  // Pfeiltafel am Ende der Ausfahrt
  const ct = canvasTex(256, 256, c => { c.fillStyle = '#f7d417'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#111'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(30 + i * 74, 20); c.lineTo(86 + i * 74, 128); c.lineTo(30 + i * 74, 236); c.lineTo(66 + i * 74, 236); c.lineTo(122 + i * 74, 128); c.lineTo(66 + i * 74, 20); c.fill(); } });
  for (const z of [R1 - 2.5]) { const m = litPlane(1.5, 1.5, ct, .5); m.position.set(-9.7, 1.25, -z + .1); G.add(m); b.rbox('dark', 1.3, .8, 1.6, .1, [-9.7, .4, -z - .8], 0x1a1a1a); glows.push([-9.7, 2.2, -z + .2, .7, [3.2, 1.6, .25], 2]); }
  // Tankstelle
  const cz = -(R0 + 84), cx = -24; b.box('paint', 13, .95, 19, [cx, 5.5, cz], 0xc4121a); b.box('matte', 12.8, .1, 18.8, [cx, 5.0, cz], 0xf0eee6); for (const x of [-4, 0, 4]) for (const z of [-7, -3.5, 0, 3.5, 7]) { b.box('glow', 1.5, .05, .7, [cx + x, 4.93, cz + z], 0xf2f5ff, { k: 4.2 }); glows.push([cx + x, 4.8, cz + z + .3, 1.0, [2.0, 2.1, 2.3]]); }
  for (const x of [-3.2, 3.2]) for (const z of [-5, 5]) { b.box('zinc', .4, 5, .4, [cx + x, 2.5, cz + z], 0xc9cccd); b.box('concrete', 1.3, .18, 5, [cx + x, .09, cz + z], 0xb9b4a8, { uv: 2 }); for (const o of [-1.4, 1.4]) { b.rbox('paint', .75, 1.8, .55, .06, [cx + x, 1.05, cz + z + o], 0xd9d9d6); b.box('glow', .5, .34, .57, [cx + x, 1.5, cz + z + o], 0x8fd0ff, { k: .8 }); b.box('paint', .77, .3, .57, [cx + x, .5, cz + z + o], 0xc4121a); } }
  const ft = canvasTex(1024, 96, c => { c.fillStyle = '#c4121a'; c.fillRect(0, 0, 1024, 96); c.fillStyle = '#fff'; c.font = `700 80px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CHÖRBLI TANK', 512, 54); }), f = litPlane(9.4, .88, ft, .9); f.position.set(cx, 5.5, cz + 9.53); G.add(f); const f2 = litPlane(9.4, .88, ft, .9); f2.position.set(cx + 6.53, 5.5, cz); f2.rotation.y = Math.PI / 2; G.add(f2);
  // Restaurant
  const hz = -(R0 + 118), hx = -41; b.box('concrete', 9, 4.6, 46, [hx, 2.3, hz], 0xe8dfcb, { uv: 2.4 }); b.box('zinc', 11, .3, 48, [hx + .6, 4.75, hz], 0x4a3a34); b.box('matte', 11, .5, .2, [hx + .6, 4.55, hz + 24], 0x6a4326);
  for (let i = 0; i < 11; i++) { const z = hz + 20 - i * 4; b.box('glow', .06, 2.5, 3.2, [hx + 4.52, 1.75, z], 0xffb964, { k: 1.25 + .5 * Math.sin(i * 7) }); b.box('matte', .1, 2.6, .12, [hx + 4.55, 1.75, z + 1.7], 0x3a2a1e); b.box('matte', .1, .08, 3.3, [hx + 4.56, 1.3, z], 0x3a2a1e); if (i % 2) glows.push([hx + 5, 2, z, 1.6, [2.2, 1.35, .6]]); } b.box('glow', 5.4, 2.3, .06, [hx, 1.7, hz + 23.03], 0xffb964, { k: 1.3 });
  const rt = canvasTex(1024, 160, c => { c.clearRect(0, 0, 1024, 160); c.fillStyle = '#7a0d12'; c.fillRect(0, 0, 1024, 160); c.fillStyle = '#ffe9c0'; c.font = `700 118px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Raststätte Chörbli', 512, 90); }); for (const [x, z, ry, w] of [[hx + 4.9, hz + 6, Math.PI / 2, 17], [hx, hz + 24.3, 0, 8.6]]) { const m = litPlane(w, w * .156, rt, 1.0); m.position.set(x, 5.9, z); m.rotation.y = ry; G.add(m); }
  // Preistafel mit Güggel
  const px = -16.6, pz = -(R0 + 40); for (const o of [-1.2, 1.2]) b.box('zinc', .28, 9.4, .28, [px + o, 4.7, pz], 0xb9bcbd); const pt = canvasTex(512, 768, c => { c.fillStyle = '#c4121a'; c.fillRect(0, 0, 512, 768); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 92px ${FONT}`; c.fillText('Chörbli', 256, 118); c.fillStyle = '#0a0a0c'; c.fillRect(26, 160, 460, 582); [['Mais', '1.95'], ['Weizen', '2.10'], ['Würmli', '3.40'], ['Poulet', '-.--']].forEach(([a, p], i) => { c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = `600 70px ${FONT}`; c.fillText(a, 46, 262 + i * 142); c.textAlign = 'right'; c.fillStyle = '#ffb21a'; c.font = `700 88px ${FONT}`; c.fillText(p, 468, 266 + i * 142); }); }); const pm = litPlane(3.9, 5.85, pt, .85); pm.position.set(px, 6.4, pz + .2); G.add(pm); b.box('dark', 4.05, 6, .24, [px, 6.4, pz + .05], 0x5a0c10);
  { const s = new THREE.SphereGeometry(1, 20, 14), y = 10.7, A = (p, q, c, k = 'paint') => b.add(s, k, { p: [px + p[0], y + p[1], pz + (p[2] || 0)], s: q, c }); A([0, 0], [1.05, .8, .62], 0xf2ead8); A([-1.0, .55], [.55, .75, .2], 0x7a3a12); A([-1.25, .25], [.5, .6, .18], 0x9c4c18); A([.8, .85], [.40, .62, .38], 0xf2ead8); A([1.02, 1.42], [.34, .34, .32], 0xf2ead8); for (let i = 0; i < 3; i++) A([.82 + i * .17, 1.82 - i * .05], [.12, .2, .09], 0xd3121b); A([1.22, 1.16], [.1, .2, .09], 0xd3121b); b.add(new THREE.ConeGeometry(.13, .4, 10), 'paint', { p: [px + 1.5, y + 1.42, pz], r: [0, 0, -Math.PI / 2], c: 0xf0a21c }); A([1.2, 1.5, .27], [.06, .06, .05], 0x0a0a0a, 'dark'); for (const o of [-.25, .3]) b.cyl('paint', .06, .06, .7, [px + o, y - .95, pz], 0xf0a21c); glows.push([px, y - .9, pz + 1, 1.0, [2.2, 1.9, 1.4]]); }
  G.add(b.group({ cast: false }));
}
// Körnerhaufen in der Ausfahrt
const GR = [R0 + 34, R0 + 56, R0 + 78, R0 + 100, R0 + 122, R0 + 142];
export class Rast {
  constructor(g) { this.g = g; const G = this.grp = new THREE.Group(), n = 90, geo = new THREE.SphereGeometry(.046, 7, 5), mat = new THREE.MeshStandardMaterial({ color: 0xf2b01e, roughness: .32, emissive: 0x6a3c00, emissiveIntensity: .7 }), o = new THREE.Object3D();
    this.heaps = GR.map((z, i) => { const m = new THREE.InstancedMesh(geo, mat, n); for (let k = 0; k < n; k++) { const r = .42 * Math.sqrt(R()), a = R() * 6.283; o.position.set(Math.cos(a) * r, .02 + Math.max(0, .26 * (1 - r / .42)) * R() ** .4, Math.sin(a) * r); o.rotation.set(R() * 6, R() * 6, 0); o.scale.set(1, .75, 1.35); o.updateMatrix(); m.setMatrixAt(k, o.matrix); } m.position.set(i % 2 ? -11.9 : -10.4, 0, -OFF - z); m.castShadow = true; m.frustumCulled = false; G.add(m); return m; });
    g.scene.add(G); this.parked = [['lkw', -22, R0 + 121], ['lkw', -25.8, R0 + 124], ['bus', -29.4, R0 + 122], ['kombi', -31, R0 + 93], ['limo', -31, R0 + 99.8], ['suv', -31, R0 + 106.6], ['van', -24.8, R0 + 79]].map(([k, x, z], i) => { const v = g.makeVehicle(k); v.x = x; v.lz = -OFF - z; v.v = 0; if (i > 2 && i < 6) v.g.rotation.y = Math.PI / 2; g.scene.add(v.g); return v; }); this.reset(); }
  reset() { this.lap = -1; this.ent = 0; this.t = 0; this.set(0); }
  set(lap) { if (lap === this.lap) return; this.lap = lap; this.ent = 0; this.t = 1; this.exN = 0; const o = -lap * LAP; this.grp.position.z = o; for (const h of this.heaps) h.visible = true; for (const v of this.parked) { v.z = v.lz + o; v.g.position.set(v.x, 0, v.z); v.g.updateMatrixWorld(); } }
  step(dt, S, close) { const { vs, lanes, spawn } = this.g, lap = Math.floor((S.run + 300) / LAP); this.set(lap); const base = -lap * LAP - OFF, p = -(S.z - base); if (p < -130 || p > R1 + 60) return;
    // Körner aufpicken
    for (const h of this.heaps) if (h.visible && Math.abs(h.position.x - S.x) < .62 && Math.abs(h.position.z + this.grp.position.z - S.z) < .5 && S.y < .4) { h.visible = false; close({ x: h.position.x }, 0, 'Körner', 5); }
    for (const v of vs) { const q = -(v.z - base);
      // Ausfahren: von der linken Spur in die Ausfahrt, dann auf den Parkplatz
      if (v.lane === lanes[3] && !v.ex && !v.jam && !v.exTry && !v.truck && q < R1 - 6 && q > R1 - 40) { v.exTry = true; if (R() < (S.x < -9 ? .95 : .5)) { v.ex = 1; v.tx = S.x < -9 ? clamp(S.x, -12, -10.4) : -11.2; } }
      if (v.ex === 1) { v.v = damp(v.v, 12.5, .9, dt); if (q < R0 + 112) { v.ex = 2; v.tx = -17.4; v.dec = 3.4 + 1.1 * this.exN++; } }
      if (v.ex === 2) { v.v = Math.max(0, v.v - v.dec * dt); if (v.v < .1) { v.v = 0; v.park = true; v.ex = 3; v.tx = null; } }
      // Einfahren: vom Parkplatz auf die Ausfahrtsspur, dann mit Blinker auf die linke Spur
      if (v.en === 1) { v.v = Math.min(v.v + 3.2 * dt, 13); v.park = false; if (v.v > 3) v.tx = -11.2; if (v.v > 9 && Math.abs(v.x + 11.2) < .3) { if (this.clear(v)) v.en = 2, v.tx = -7.2; else if (q < R0 + 62) v.en = 3; } }
      if (v.en === 2) { v.v = Math.min(v.v + 3 * dt, 20); if (Math.abs(v.x + 7.2) < .05) v.lane = lanes[3], v.exTry = true, v.en = 0; }
      if (v.en === 3) { v.v = Math.max(0, v.v - 5 * dt); if (v.v < .1) v.v = 0, v.park = true; } }
    this.t -= dt; if (this.t <= 0 && p > R0 - 60 && p < R0 + 70 && this.ent < 4) { this.t = rand(4, 7); this.ent++; const v = spawn({ x: -18, v: 0, m: ['kombi', 'van', 'suv', 'limo', 'lkw'] }, base - (R0 + 112)); v.x = -18; v.v = 1; v.en = 1; v.exTry = true; } }
  clear(v) { const T = 2.6; return this.g.vs.every(u => { if (u === v || u.x < -9.6 || u.x > -4.9) return true; const a = u.z - v.z, b = a + (u.v - (v.v + 2)) * T, m = (u.L + v.L) / 2 + 5; return a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) > m; }); }
}
