// Himmel, Alpen und wiederkehrende Autobahnabschnitte (A1)
import * as THREE from 'three';
import { Builder, mats, canvasTex, sweepZ, makeNoise, lerp, clamp, smooth, rng, FONT, concreteMap } from './util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noiseTex } from './road.js';
import { addTunnel, hillY, T0, T1 } from './tunnel.js';
const N = makeNoise(31), r = rng(8), rr = (a, b) => a + (b - a) * r();
export const FOG = new THREE.Color(.105, .135, .185);

const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tN: { value: noiseTex }, uT: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position*900.,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 d; uniform sampler2D tN; uniform float uT;
  void main(){ vec3 n=normalize(d); float y=max(n.y,0.);
   vec3 c=mix(vec3(.37,.45,.56),vec3(.150,.295,.490),smoothstep(0.,.50,y)); c=mix(c,vec3(.085,.16,.31),smoothstep(.4,1.,y));
   float az=atan(n.x,-n.z); float g=exp(-pow((az+.55)/.7,2.)); c+=g*exp(-y*11.)*vec3(.62,.30,.12)+g*exp(-y*3.)*vec3(.10,.05,.03);
   vec2 p=n.xz/(y+.13); p=mat2(.985,.17,-.17,.985)*p; vec2 p0=p*.12; p.y*=.24; vec2 q=p*.12+uT*.0009;
   float w=texture2D(tN,q*.6).g; float f=texture2D(tN,q+w*.13).r*.50+texture2D(tN,q*2.3-w*.1).g*.28+texture2D(tN,q*5.7).b*.10+texture2D(tN,p0*4.1+w*.05).r*.12;
   float m=smoothstep(.480,.560,f); float th=smoothstep(.5,.78,f);
   vec3 cl=mix(vec3(.170,.208,.270),vec3(.030,.043,.074),th); cl+=g*exp(-y*4.)*vec3(.17,.10,.075)*(1.-th);
   c=mix(c,cl,m*(.62+.34*texture2D(tN,vec2(p.x*.9,p.y*.10)).b)*smoothstep(.0,.10,y)); c=mix(c,vec3(.27,.33,.42)+g*vec3(.30,.13,.04),exp(-y*26.)*.8);
   if(n.y<0.) c=mix(c,vec3(.03,.035,.04),smoothstep(0.,-.12,n.y));
   c=mix(vec3(dot(c,vec3(.25,.6,.15))),c,.76); c*=mix(1.08,.80,smoothstep(.1,.8,y)); gl_FragColor=vec4(c*vec3(.93,.95,.97),1.); }` });
export function makeSky(scene, renderer) {
  const g = new THREE.SphereGeometry(1, 48, 32), sky = new THREE.Mesh(g, skyMat); sky.frustumCulled = false; sky.renderOrder = -10;
  const s2 = new THREE.Scene(); s2.add(sky);
  { const M = (g, c, k = 1) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide, fog: false })); s2.add(m); return m; }, on = (m, az, el, d) => { m.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, -Math.cos(az) * Math.cos(el) * d); m.lookAt(0, 0, 0); };
    const tl = new THREE.CylinderGeometry(60, 60, 9, 96, 1, true), p = tl.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0 ? 3 + 5 * r() : -5); M(tl, [.012, .015, .017]); M(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), [.022, .022, .024]).position.y = -2.2;
    for (let i = 0; i < 10; i++) on(M(new THREE.PlaneGeometry(1.7, 1.1), [1, .84, .62], 13), i / 10 * 6.283 + .2, rr(.12, .42), 40); for (const a of [-1.1, 1.3]) on(M(new THREE.PlaneGeometry(46, 2.6), [.55, .63, .78], 1.5), a, .62, 40); }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s2, .01, .1, 2000).texture; scene.environmentIntensity = .54; scene.add(sky); return skyMat;
}

// ---------- Alpen: Höhenfeld-Ketten in der Ferne
export function makeAlps() { // Panorama: Höhenfeld spaltenweise von nah nach fern abgetastet
  const W = 3072, H = 384, A = 1.75, EL = .33, px = new Uint8Array(W * H * 4), ST = 420;
  const ridge = (x, y, o) => { let s = 0, a = .55, p = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(2 * N.n(x + i * 7, y + i * 13, 65536) - 1), q = n * n; s += a * q * p; p = Math.min(1, q * 1.4); a *= .5; x *= 2.07; y *= 2.07; } return s; };
  const ds = Array.from({ length: ST }, (_, i) => i < 150 ? 1100 * Math.pow(6, i / 150) : 6600 + (i - 150) / 270 * 8600);
  const hgt = (a, d) => { const X = Math.sin(a) * d / 3100 + 90, Z = Math.cos(a) * d / 3100 + 40, wx = N.n(X * 1.3, Z * 1.3, 65536) * .5, far = smooth(6800, 12500, d) * 2350, near = smooth(1100, 2600, d) * 210 + smooth(3000, 6000, d) * 330; const valley = 1 - .42 * Math.exp(-(((a + .03) / .15) ** 2)); return near * (.35 + N.n(X * 2.2, Z * 2.2, 65536) * .9 + (N.n(a * 260, d * .004, 65536) - .5) * .012) + far * (ridge(X + wx, Z, 8) * .95 + .10) * valley * (.7 + .5 * N.n(a * 2.4 + 9, 3, 65536)); };
  let prev = null; const put = (x, y, c, al) => { const i = (y * W + x) * 4; for (let k = 0; k < 3; k++) px[i + k] = 255 * Math.pow(clamp(c[k]), 1 / 2.2); px[i + 3] = al * 255; };
  for (let x = 0; x < W; x++) { const a = lerp(-A, A, x / W), hs = new Float32Array(ST); let top = -1, lc = null; for (let i = 0; i < ST; i++) hs[i] = hgt(a, ds[i]);
    for (let i = 1; i < ST; i++) { const d = ds[i], y = Math.min(H - 1, Math.floor(hs[i] / d / EL * H)); if (y <= top) continue;
      const da = (hs[i] - (prev ? prev[i] : hs[i])) / (d * 2 * A / W), dd = (hs[i] - hs[i - 1]) / (d - ds[i - 1]), L = Math.hypot(da, dd, 1), nl = clamp((-da * -.80 + -dd * .22 + .42) / L), ny = 1 / L, g = N.fbm(Math.sin(a) * d / 60000 + .5, Math.cos(a) * d / 60000 + .3, 110, 3) - .5;
      const snow = smooth(480, 950, hs[i] + g * 260) * smooth(.40, .62, ny + g * .30), alt = hs[i] / 2600;
      const rock = [.034, .040, .058], forest = [.011, .017, .019], base = hs[i] > 560 ? rock : forest; const c = [0, 1, 2].map(k => { const amb = [.60, .70, .92][k], sun = [1.02, .76, .64][k]; return lerp(base[k] * 2, .31, snow) * (amb * .30 + sun * nl * .56); });
      const hz = clamp(1 - Math.exp(-d / 21000) + (1 - smooth(0, .30, alt)) * smooth(3000, 9000, d) * .68 + .10), hc = [.125, .152, .200]; for (let k = 0; k < 3; k++) c[k] = lerp(c[k], hc[k], hz);
      for (let yy = Math.max(0, top + 1); yy <= y; yy++) { const e = yy / H, band = smooth(.46, .70, N.fbm(x / W * 2 + e * .1, e * 1.1, 7, 4)) * smooth(.12, .30, e) * smooth(.80, .5, e) * (d > 6500 ? .75 : 0); const t = lc ? (yy - top) / (y - top + 1) : 1; put(x, yy, c.map((v, k) => lerp(lc ? lerp(lc[k], v, t) : v, hc[k] * 1.12, band)), 1); } top = y; lc = d < ds[i - 1] * 1.03 ? c : c; }
    if (top >= 0) px[(top * W + x) * 4 + 3] = 120; prev = hs; }
  const t = new THREE.DataTexture(px, W, H); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const R0 = 2400, n = 96, ps = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const a = lerp(-A, A, i / n); for (const v of [0, 1]) { ps.push(Math.sin(a) * R0, v * EL * R0 - 2, -Math.cos(a) * R0); uv.push(i / n, v); } if (i < n) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = -5; const G = new THREE.Group(); G.add(m); return G;
}
const alpsLights = []; { for (let i = 0; i < 90; i++) { const a = rr(-1.1, 1.1), c = Math.round(a * 5) / 5 + rr(-.06, .06), R0 = rr(700, 780); alpsLights.push([Math.sin(c) * R0, rr(1, 13), -Math.cos(c) * R0, rr(1.6, 3.2), pickC()]); } }
function pickC() { return r() < .75 ? [1.6, .95, .42] : [1.3, 1.3, 1.25]; }
export { alpsLights };

// ---------- Schilder
const arrow = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * .55, y - s * .3); g.lineTo(x + s * .18, y - s * .4); g.lineTo(x + s * .18, y + s); g.lineTo(x - s * .18, y + s); g.lineTo(x - s * .18, y - s * .4); g.lineTo(x - s * .55, y - s * .3); g.closePath(); g.fill(); };
const shield = (g, x, y, h, t) => { g.fillStyle = '#d3121b'; g.beginPath(); g.roundRect(x, y, h * 1.25, h, h * .16); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = h * .06; g.stroke(); g.fillStyle = '#fff'; g.font = `700 ${h * .82}px ${FONT}`; g.textAlign = 'center'; g.fillText(t, x + h * .625, y + h * .56); };
const sign = (lines, { km = '', bg = '#00703c', no = '1', arrows = 2 } = {}) => canvasTex(1024, 512, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.roundRect(16, 16, w - 32, h - 32, 34); g.stroke(); g.textBaseline = 'middle'; if (no) shield(g, 60, 60, 92, no); g.fillStyle = '#fff'; g.textAlign = 'left'; lines.forEach((t, i) => { g.font = `600 ${i ? 96 : 116}px ${FONT}`; g.fillText(t, no && !i ? 210 : 62, 118 + i * 124, w - 300); }); g.textAlign = 'right'; g.font = `600 84px ${FONT}`; if (km) g.fillText(km, w - 60, h - 82); for (let i = 0; i < arrows; i++) arrow(g, w - 90 - i * 90, 150, 64); });
const bill1 = () => canvasTex(1024, 640, (g, w, h) => { const q = g.createRadialGradient(w * .3, h * .5, 20, w * .3, h * .5, w * .8); q.addColorStop(0, '#f0351c'); q.addColorStop(1, '#a00c10'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.save(); g.translate(255, 330); g.fillStyle = 'rgba(255,190,60,.16)'; for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(900, -70); g.lineTo(900, 70); g.fill(); } g.restore();
  // Körbli mit Poulet
  const gg = g.createRadialGradient(220, 270, 10, 250, 330, 190); gg.addColorStop(0, '#ffd27a'); gg.addColorStop(.5, '#d9771a'); gg.addColorStop(1, '#6e2b08'); g.fillStyle = gg; g.beginPath(); g.ellipse(250, 325, 165, 112, -.15, 0, 7); g.fill(); g.beginPath(); g.ellipse(375, 265, 80, 44, -.7, 0, 7); g.fill(); g.fillStyle = '#f4ead2'; g.beginPath(); g.roundRect(415, 170, 60, 22, 11); g.arc(478, 168, 17, 0, 7); g.arc(484, 192, 17, 0, 7); g.fill();
  g.fillStyle = '#7c4a1c'; g.beginPath(); g.moveTo(70, 370); g.lineTo(435, 370); g.lineTo(395, 510); g.lineTo(110, 510); g.fill(); g.strokeStyle = '#c78a45'; g.lineWidth = 9; for (let y = 0; y < 5; y++) for (let x = 0; x < 11; x++) { g.beginPath(); g.arc(98 + y * 5 + x * 32, 386 + y * 27, 14, (x + y) % 2 ? 0 : Math.PI, (x + y) % 2 ? Math.PI : 2 * Math.PI); g.stroke(); }
  g.fillStyle = '#ffd23c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 128px ${FONT}`; g.fillText('POULET', 730, 175); g.font = `700 86px ${FONT}`; g.fillText('im Chörbli', 730, 295); g.fillStyle = '#fff'; g.font = `600 60px ${FONT}`; g.fillText('Nächste Ausfahrt', 730, 440); });
const bill2 = () => canvasTex(1024, 400, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#24508f'); q.addColorStop(1, '#12305e'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#e8eef8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 150px ${FONT}`; g.fillText('DUVETS', w / 2, 140); g.font = `500 70px ${FONT}`; g.fillText('100% Schweizer Daunen', w / 2, 285); });
const bill3 = () => canvasTex(1024, 640, (g, w, h) => { g.fillStyle = '#f1c40f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fffdf5'; g.beginPath(); g.ellipse(250, 330, 215, 165, .2, 0, 7); g.fill(); const q = g.createRadialGradient(240, 300, 5, 260, 325, 95); q.addColorStop(0, '#ffd84a'); q.addColorStop(1, '#ee8a00'); g.fillStyle = q; g.beginPath(); g.arc(260, 325, 88, 0, 7); g.fill(); g.fillStyle = '#23180a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 118px ${FONT}`; g.fillText('RÖSTI', 735, 170); g.fillText('mit Ei', 735, 295); g.font = `600 58px ${FONT}`; g.fillText('Raststätte 800 m', 735, 450); });
const litPlane = (w, h, tex, k = .55) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: k, roughness: .6 }));

function treeTex(kind) {
  const t = canvasTex(512, 512, (g, w, h) => { const leaf = (x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, s, s * .55, r() * 6, 0, 7); g.fill(); };
    if (kind) { g.fillStyle = '#0b0c0a'; g.fillRect(w / 2 - 6, 60, 12, h);
      for (let y = 6; y < h - 24; y += kind > 1 ? rr(6, 17) : rr(5, 12)) { const f = y / h, L = (7 + Math.pow(f, kind > 1 ? .75 : 1.05) * w * (kind > 1 ? .30 : .36)) * rr(kind > 1 ? .45 : .68, 1.14); for (const s of [-1, 1]) { const LL = L * rr(.8, 1.15), dr = rr(.28, .5); for (let k = 0; k < LL; k += 2.2) { const q = k / LL, yy = y + k * dr - q * q * LL * .16, len = (1 - q * .55) * rr(9, kind > 1 ? 38 : 27) * (.5 + f * .7); const v = r(); g.strokeStyle = v < .12 ? '#2c3a30' : v < .5 ? '#141e17' : '#0c130f'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(w / 2 + s * k, yy); g.quadraticCurveTo(w / 2 + s * (k + 3), yy + len * .5, w / 2 + s * (k + rr(-2, 5)), yy + len); g.stroke(); } } } }
    else { const br = (x, y, a, l, d) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.strokeStyle = '#0e0d0b'; g.lineWidth = d * 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); if (d < 4) for (let i = 0; i < 20; i++) { const k = r(); leaf(x2 + rr(-30, 30), y2 + rr(-24, 24), rr(2, 4.6), k < .22 ? '#3b2a13' : k < .6 ? '#13180f' : '#1d2113'); } if (d > 1) for (let i = 0; i < 3; i++) br(x2, y2, a + rr(-.62, .62), l * rr(.62, .88), d - 1); }; br(w / 2, h, -Math.PI / 2 + .04, 112, 6); } });
  const im = t.image.getContext('2d').getImageData(0, 0, 512, 512), d = new Uint8Array(im.data.length), c = kind ? [14, 21, 17] : [22, 23, 15]; // Farbe in transparente Pixel bluten lassen
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4, j = ((511 - y) * 512 + x) * 4, a = im.data[i + 3]; for (let k = 0; k < 3; k++) d[j + k] = a > 200 ? im.data[i + k] : c[k]; d[j + 3] = a; }
  const o = new THREE.DataTexture(d, 512, 512); o.colorSpace = THREE.SRGBColorSpace; o.generateMipmaps = true; o.minFilter = THREE.LinearMipmapLinearFilter; o.magFilter = THREE.LinearFilter; o.anisotropy = 4; o.needsUpdate = true; return o; }
let treeMats; const o3 = new THREE.Object3D();
const treeGeo = (() => { const b = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0); return b; })();

const PROF = [[0, .0], [.035, .03], [.035, .075], [-.02, .11], [-.02, .15], [-.02, .19], [.035, .225], [.035, .27], [0, .31]]; // A-Profil Leitplanke
const NEWJ = [[-.32, 0], [-.32, .08], [-.17, .33], [-.10, .95], [-.07, 1.0], [.07, 1.0], [.10, .95], [.17, .33], [.32, .08], [.32, 0]];
export const CH = 420; let bannerT;

export function makeChunk(k) {
  const G = new THREE.Group(), b = new Builder(), L = CH, glows = [], kt = k % 3 === 0, inT = z => kt && z > T0 - 8 && z < T1 + 6; treeMats ||= [0, 1, 2].map(i => new THREE.MeshStandardMaterial({ map: treeTex(i), alphaTest: .3, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0, color: new THREE.Color(2.3, 2.5, 2.6) }));
  // Betonsockel + Leitplanke links, Mittelleitwand, Leitplanke rechts aussen
  b.add(sweepZ([[-9.5, 0], [-9.5, .52], [-9.46, .56], [-9.14, .56], [-9.08, .52], [-9.0, .06], [-8.86, 0]], 0, -L, 1.6, 40), 'concrete', { c: 0xc2beb6 });
  for (const [x, s] of [[-9.12, 1], [22.4, -1]]) for (const y of [.60]) b.add(sweepZ((s > 0 ? [...PROF, ...PROF.slice(1).map(p => [p[0], p[1] + .31])] : [...PROF].reverse()).map(p => [x + p[0] * s * 1.3, y + p[1] * 1.15]), 0, -L, 2, 60), 'zinc', { c: 0xb8b3a8 });
  for (let z = 3; z < L; z += 6) { b.box('dark', .012, .55, .03, [-9.045, .27, -z], 0x0a0a0a, { r: [0, 0, .1] }); b.add(sweepZ(NEWJ.map(p => [6.95 + p[0] * 1.03, p[1] * .484]), -z, -z - .035, 1.6, 1), 'dark', { c: 0x0a0a0a }); }
  for (let z = 2; z < L; z += 4) { b.box('zinc', .07, 1.28, .12, [-9.2, .64, -z], 0x8c9194); for (const y of [.78, 1.135]) { b.box('zinc', .02, .30, .34, [-9.07, y, -z], 0x54585b); b.cyl('dark', .018, .018, .03, [-9.055, y, -z], 0x101010, { r: [0, 0, Math.PI / 2], seg: 6 }); } b.box('zinc', .07, 1.0, .12, [22.5, .5, -z], 0x8c9194); }
  b.add(sweepZ([[22.3, 0], [22.3, .1], [22.8, .1], [22.8, 0]], 0, -L, 2, 4), 'concrete', { c: 0x9a968c });
  b.add(sweepZ(NEWJ.map(p => [6.95 + p[0], p[1] * .48]), 0, -L, 1.6, 40), 'concrete', { c: 0xc4bba8 });
  for (let z = 10; z < L; z += 25) { // Leitpfosten Schweiz: weiss mit schwarzem Band und Reflektor
    for (const [x, c, s] of [[-9.75, [1.5, 1.45, 1.3], 1], [23.1, [1.5, 1.45, 1.3], -1]]) { b.box('matte', .12, 1.15, .1, [x, .57, -z], 0xd9d9d5); b.box('matte', .125, .24, .105, [x, .93, -z], 0x0c0c0c, { r: [0, 0, 0] }); b.box('glow', .05, .15, .02, [x, .93, -z + .06], 0xffffff, { k: .9 }); } }
  // Wiesen
  const gm = grass(); for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(130, L, 40, 60).rotateX(-Math.PI / 2), p = g.attributes.position, x0 = s < 0 ? -9.4 : 22.6; for (let i = 0; i < p.count; i++) { const d = p.getX(i) + 65, z = p.getZ(i) / L + .5; p.setX(i, x0 + s * d); const e = smooth(3, 40, d); const bk = s > 0 ? 5 * smooth(1.5, 13, d) * [14, -196, -406].reduce((a, c) => a + Math.exp(-(((p.getZ(i) - L / 2 - c) / 30) ** 2)), 0) : 0; p.setY(i, bk - .03 + e * (1.2 + 7 * N.fbm(d / 160 + (s > 0 ? .4 : 0), z, 3, 3)) * (1)); } if (s < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } g.computeVertexNormals(); const m = new THREE.Mesh(g, gm); m.position.z = -L / 2; m.receiveShadow = true; G.add(m); }
  // Bäume
  const tg = [[], [], []], put = (sd, d, z, kd, h) => { if (sd < 0 && z > 215 && z < 330 && d < 18) return; if (sd < 0 && z > 112 && z < 140 && d < 13) return; const hx = sd < 0 ? -9.4 - d : 22.6 + d, up = kt && z > T0 && z < T1 - 4 ? hillY(hx, z - T0) : 0; if (inT(z) && !up) return; const w = h * (kd ? rr(.62, .86) : rr(.9, 1.2)), a = rr(0, 3.1), ti = rr(-.025, .025); for (let q = 0; q < (kd ? 3 : 2); q++) { o3.position.set(sd < 0 ? -9.4 - d : 22.6 + d, d / 40 * 2 - .1 + up * .97, -z); o3.scale.set((q % 2 ? -1 : 1) * w, h, 1); o3.rotation.set(0, a + q * (kd ? 1.047 : 1.57), ti); o3.updateMatrix(); const g = treeGeo.clone().applyMatrix4(o3.matrix), n = g.attributes.normal; for (let v = 0; v < 4; v++) n.setXYZ(v, 0, .75, .66); tg[kd].push(g); } };
  // Waldstücke mit dichtem Saum, dazwischen einzelne Bäume und Büsche
  for (let c = 0; c < 9; c++) { const sd = c % 2 ? 1 : -1, z0 = rr(10, L - 40), d0 = rr(10, 26), len = rr(22, 60), con = r() < .7; for (let i = 0; i < 15; i++) put(sd, d0 + r() * 22, z0 + r() * len, con ? (r() < .5 ? 1 : 2) : 0, con ? rr(9, 21) : rr(7, 13)); }
  for (let i = 0; i < 26; i++) put(r() < .5 ? -1 : 1, 11 + r() * 70, r() * L, r() < .45 ? 0 : 1 + (r() < .5), rr(6, 15)); for (let i = 0; i < 34; i++) put(r() < .5 ? -1 : 1, rr(3.5, 9), r() * L, 0, rr(1.6, 3.4));
  if (kt) for (let i = 0; i < 46; i++) { const x = rr(-22, 40), z = rr(T0 + 5, T1 - 25), sd = x < 6.9 ? -1 : 1; put(sd, sd < 0 ? -9.4 - x : x - 22.6, z, r() < .25 ? 0 : 1 + (r() < .5), rr(6, 14)); }
  tg.forEach((a, i) => { if (a.length) G.add(new THREE.Mesh(mergeGeometries(a), treeMats[i])); });
  // Signalbrücke: links Rückseiten, rechts lesbar
  { const z = -52, st = 0x7d8489; for (const x of [-10.2, 6.95, 24]) for (const o of [-.35, .35]) b.box('zinc', .14, 7.6, .14, [x + o * (x === 6.95 ? .4 : 1), 3.8, z], st);
    for (const y of [6.5, 7.6]) for (const o of [-.4, .4]) b.box('zinc', 34.4, .1, .1, [6.9, y, z + o], st); for (let x = -10; x < 24; x += 1.1) for (const o of [-.4, .4]) b.box('zinc', .05, 1.55, .05, [x + .55, 7.05, z + o], st, { r: [0, 0, (Math.round(x / 1.1) % 2 ? 1 : -1) * .78] });
    for (const x of [-3.7, 0, 3.7]) { b.rbox('dark', 1.55, 1.5, .35, .05, [x, 6.5, z + .5], 0x15171a); b.box('dark', 1.3, .08, .3, [x, 5.72, z + .5], 0x222222); for (const o of [-.4, .4]) b.box('dark', .25, .22, .4, [x + o, 5.62, z + .5], 0x0c0c0c); }
    const sg = [sign(['Zürich', 'Gackerswil'], { km: '12 km' }), sign(['Bern', 'Hühnerstall'], { km: '2 km', arrows: 1 }), sign(['Luzern', 'Eierbrugg'], { no: '2', km: '7 km' })][k % 3], sb = [sign(['Andere Seite'], { bg: '#0b4ea2', no: '', km: '2 km', arrows: 2 }), sign(['Gotthard', 'Güggelwil'], { no: '2', km: '88 km' }), sign(['Raststätte', 'Chörbli'], { bg: '#0b4ea2', no: '', km: '800 m', arrows: 0 })][k % 3];
    for (const [t, x] of [[sg, 11.6], [sb, 17.6]]) { const m = litPlane(5.2, 2.6, t, .42); m.position.set(x, 7.1, z + .62); G.add(m); b.box('dark', 5.3, 2.7, .1, [x, 7.1, z + .54], 0x555a5e); for (const o of [-1.4, 1.4]) glows.push([x + o, 5.6, z + 1.1, .5, [2, 2, 1.9]]); }
    for (const x of [11.8, 15.4]) { } }
  // Zieltafeln der Etappen über der Fahrbahn
  for (const [i, z, a, bg, km] of [[0, -100, ['Gackerswil'], '#00703c', 'Etappenziel'], [1, -128, ['Stauende'], '#0b4ea2', 'Etappenziel'], [1, -302, ['Raststätte', 'Chörbli'], '#0b4ea2', 'Etappenziel'], [2, -170, ['Gotthard'], '#6b3f1d', '2106 m']]) if (i === k % 3) { const st = 0x7d8489;
    for (const x of [-10.2, 6.95]) b.box('zinc', .22, 7.2, .22, [x, 3.6, z], st); for (const y of [6.1, 7.1]) b.box('zinc', 17.3, .13, .13, [-1.62, y, z], st); for (let x = -9.6; x < 6.6; x += 1.2) b.box('zinc', .05, 1.42, .05, [x + .6, 6.6, z], st, { r: [0, 0, (Math.round(x / 1.2) % 2 ? 1 : -1) * .86] });
    const m = litPlane(6.4, 3.2, sign(a, { bg, no: '', km, arrows: 0 }), .46); m.position.set(-6.6, 6.7, z + .22); G.add(m); b.box('dark', 6.5, 3.3, .1, [-6.6, 6.7, z + .14], 0x555a5e); for (const o of [-2, 0, 2]) glows.push([-6.6 + o, 4.9, z + .7, .5, [2, 2, 1.9]]);
    for (const x of [-8.75, 6.5]) { b.cyl('matte', .03, .03, 2.2, [x, 1.9, z + .3], 0xe9e9e4); for (let q = 0; q < 6; q++) b.box('matte', .2, .17, .02, [x + .13 + (q % 2) * .2 - .1, 2.9 - Math.floor(q / 2) * .17, z + .3], q % 4 < 2 ? 0xf2f2ee : 0x101010); } }
  // Plakat links
  { const z = -128, m = litPlane(8.6, 5.4, (k % 3 === 1 ? bill3 : bill1)(), .62); m.position.set(-15.4, 6.6, z); m.rotation.y = .2; G.add(m); b.box('dark', 8.9, 5.7, .25, [-15.45, 6.6, z - .18], 0x1c1c1c, { r: [0, .2, 0] }); for (const o of [-2.6, 2.6]) b.cyl('zinc', .16, .18, 5, [-15.4 + o, 1.9, z - .3 - o * .2], 0x777c80); for (const o of [-3, -1, 1, 3]) glows.push([-15.3 + o, 3.75, z + .6 - o * .2, .75, [3, 2.8, 2.3]]); }
  if (!kt) { const z = -250, m = litPlane(13, 5, bill2(), .36); m.position.set(29, 5, z); m.rotation.y = -.35; G.add(m); for (const o of [-4, 4]) b.cyl('zinc', .16, .18, 5, [29 + o, 1.8, z + o * .36 - .3], 0x777c80); }
  // Werbebanner an der Aussenplanke rechts
  bannerT ||= canvasTex(1024, 144, g => { g.fillStyle = '#0b2f6b'; g.fillRect(0, 0, 1024, 144); g.fillStyle = '#e9eef6'; g.fillRect(0, 0, 1024, 7); g.fillRect(0, 137, 1024, 7); g.font = `700 92px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BETTFEDERN GÜGGELI', 512, 78); });
  for (const z of [-36, -146, -262, -352]) { if (inT(-z)) continue; const m = litPlane(17, 2.4, bannerT, .40); m.position.set(22.15, 1.95, z); m.rotation.y = -1.32; G.add(m); }
  // Bahnbrücke
  for (const z of [-196, -406]) { const y = 7.4; b.box('concrete', 96, 1.35, 9, [6.9, y, z], 0x8b857a, { uv: 2.2 }); b.box('concrete', 96, .85, .28, [6.9, y + 1.05, z + 4.4], 0xa39d90, { uv: 2.2 }); b.box('concrete', 96, .85, .28, [6.9, y + 1.05, z - 4.4], 0xa39d90, { uv: 2.2 }); b.box('zinc', 96, .05, .05, [6.9, y + 1.95, z + 4.4], 0x8e9397); for (let x = -40; x < 54; x += 2) b.box('zinc', .04, .5, .04, [x, y + 1.7, z + 4.4], 0x8e9397);
    for (const o of [-3.6, -1.2, 1.2, 3.6]) b.box('concrete', 96, .55, .35, [6.9, y - .92, z + o], 0x8b857a, { uv: 2.2 });
    for (const x of [-11.6, 6.95, 25]) { for (const o of [-2.8, 0, 2.8]) { const pg = new THREE.CylinderGeometry(.42, .42, 7, 24), pu = pg.attributes.uv; for (let i = 0; i < pu.count; i++) pu.setXY(i, pu.getX(i) * 1.5 + o * .13, pu.getY(i) * 3.6); b.add(pg, 'concrete', { p: [x, 3.4, z + o], c: 0xc4beb2 }); } b.box('concrete', 1.2, .7, 8, [x, 6.5, z], 0xbcb6aa, { uv: 2 }); }
    for (const x of [-40, 53]) b.box('concrete', 10, 7, 9, [x, 3.4, z], 0x7d786c, { uv: 2.2 }); for (const x of [-6, -1, 4, 10, 15, 20]) { b.box('glow', 1.1, .05, .12, [x, y - 1.22, z + 1.2], 0xffe2b0, { k: 5 }); glows.push([x, y - 1.3, z + 1.3, .55, [2, 1.6, 1]]); }
    // Schweizerfahne am Geländer
    if (z < -200) continue; const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7, 10, 4), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, emissive: 0x3a0404, map: canvasTex(128, 128, g => { g.fillStyle = '#d8141c'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.fillRect(52, 26, 24, 76); g.fillRect(26, 52, 76, 24); }) })); const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4) * .12); f.geometry.computeVertexNormals(); f.position.set(1.1, y + 3.1, z + 4.5); G.add(f); b.cyl('zinc', .035, .035, 3.4, [.22, y + 2.5, z + 4.5], 0xa0a4a6); }
  // Notrufsäule, Lärmschutzwand, Kandelaber
  b.rbox('paint', .42, 1.55, .34, .06, [-10.2, .95, -92], 0xe8590c); b.box('glow', .3, .3, .02, [-10.2, 1.45, -91.81], 0xffffff, { k: .8 }); glows.push([-10.2, 1.85, -91.8, .5, [2.4, 1, .25]]);
  for (let z = 236; z < 330; z += 4) { if (inT(z)) continue; b.box('concrete', .16, 3.1, 3.86, [-10.6, 1.6, -z], z % 8 ? 0x8d8874 : 0x7d8272, { uv: 1.9 }); b.box('zinc', .24, 3.4, .16, [-10.6, 1.7, -z + 2], 0x5f6568); }
  for (const z of [22, 100, 178, 262, 345]) { if (inT(z)) continue; b.cyl('zinc', .06, .1, 7.7, [-10.3, 3.85, -z], 0x9da2a5); b.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-10.3, 7.6, -z), new THREE.Vector3(-10.2, 9.5, -z), new THREE.Vector3(-8.4, 9.45, -z)), 12, .05, 6), 'zinc', { c: 0x9da2a5 }); b.box('glow', .7, .05, .2, [-8.4, 9.4, -z], 0xffe0b4, { k: 14 }); glows.push([-8.4, 9.35, -z, 1.7, [3.4, 2.7, 1.8]]); }
  // Baustellenbaken am Mittelstreifen
  for (let i = 0; i < 9; i++) { const z = -300 - i * 7; b.box('matte', .26, 1.0, .05, [6.2, .62, z], 0xe9e9e4); for (let j = 0; j < 3; j++) b.box('matte', .25, .15, .052, [6.2, .3 + j * .32, z], 0xcf1a14, { r: [0, 0, 0] }); b.box('dark', .4, .1, .3, [6.2, .05, z], 0x111111); glows.push([6.2, 1.24, z + .06, .6, [3.2, 1.5, .25], i]); b.add(new THREE.SphereGeometry(.07, 10, 8), 'glow', { p: [6.2, 1.2, z], c: 0xffa21a, k: 3 }); }
  // Stahlschiene auf der Mittelwand, Lichter in der Ferne
  b.add(sweepZ([...PROF].reverse().map(p => [6.80 - p[0] * 1.25, .47 + p[1] * .85]), 0, -L, 2, 60), 'zinc', { c: 0x9aa3ab });
  for (let z = 2; z < L; z += 4) { b.box('zinc', .02, .285, .30, [6.78, .60, -z], 0x59616a); b.box('zinc', .08, .30, .10, [6.86, .58, -z], 0x6c747b); for (const y of [.53, .67]) b.cyl('dark', .016, .016, .03, [6.765, y, -z], 0x101010, { r: [0, 0, Math.PI / 2], seg: 6 }); }
  for (let i = 0; i < 44; i++) { const sd = i % 3 ? 1 : -1, z = -rr(8, L - 8), d = rr(14, 62), w = r() < .72; if (inT(-z)) continue; glows.push([sd < 0 ? -9.4 - d : 22.6 + d, rr(1.2, 4.6) + d * .05, z, rr(.45, .95), w ? [2.6, 1.7, .8] : [2, 2, 1.9]]); }
  // Baustelle im Mittelgrund: Leitkegel, Schranken, Lampen
  for (let i = 0; i < 30; i++) { const z = -56 - i * 5.2, x = 6.12; b.box('dark', .42, .05, .42, [x, .025, z], 0x141414); b.cyl('matte', .035, .17, .72, [x, .41, z], 0xd8420e, { seg: 14 }); b.cyl('matte', .098, .125, .15, [x, .40, z], 0xf0efe8, { seg: 14 }); b.cyl('matte', .062, .085, .11, [x, .60, z], 0xf0efe8, { seg: 14 }); if (i % 3 === 0) { b.add(new THREE.SphereGeometry(.065, 10, 8), 'glow', { p: [x, .82, z], c: 0xffa21a, k: 3 }); glows.push([x, .84, z + .06, .5, [3.2, 1.5, .25], i % 9]); } }
  for (const z of [-66, -92, -118, -144, -170, -192, -288]) for (const x of [6.22]) { for (const o of [-.34, .34]) b.box('zinc', .06, 1.25, .06, [x + o, .62, z], 0x8c9194); b.box('matte', .82, .26, .05, [x, .98, z], 0xe9e9e4); b.box('matte', .82, .26, .05, [x, .52, z], 0xe9e9e4); for (let j = 0; j < 3; j++) for (const y of [.52, .98]) b.box('matte', .14, .262, .054, [x - .27 + j * .27, y, z], 0xcf1a14); glows.push([x + .34, 1.42, z + .06, .55, [3.2, 1.5, .25], 4]); b.add(new THREE.SphereGeometry(.07, 10, 8), 'glow', { p: [x + .34, 1.38, z], c: 0xffa21a, k: 3 }); }
  // Bauernhaus + Kirche
  { const gable = (w, h, d) => { const q = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
    const h = (x, z, w, d, hh, c, rf) => { const y0 = 1.2, rh = w * .34, e = hh * .45, sl = Math.atan2(rh, w / 2), rl = Math.hypot(w / 2, rh) + 1.3;
      b.box('concrete', w, e + .6, d, [x, y0 + e / 2 - .3, z], 0xf2ead8, { uv: 2 }); b.box('matte', w + .1, hh - e, d + .1, [x, y0 + e + (hh - e) / 2, z], c); for (let i = 0; i < hh - e; i += .34) b.box('matte', w + .16, .05, d + .16, [x, y0 + e + i, z], 0x1c0f07);
      b.add(gable(w + .1, rh, d + .1), 'matte', { p: [x, y0 + hh, z], c }); for (const s of [-1, 1]) { b.box('zinc', rl, .22, d + 2.6, [x + s * (rl / 2 - .02) * Math.cos(sl), y0 + hh + rh + .12 - rl / 2 * Math.sin(sl), z], rf, { r: [0, 0, -s * sl] }); b.box('matte', rl, .3, .1, [x + s * (rl / 2 - .02) * Math.cos(sl), y0 + hh + rh + .02 - rl / 2 * Math.sin(sl), z + d / 2 + 1.3], 0x6a4326, { r: [0, 0, -s * sl] }); }
      b.box('concrete', .9, 2, .9, [x + w * .22, y0 + hh + rh * .8, z - d * .2], 0xb5aea0); b.box('matte', w + .3, .14, 1.2, [x, y0 + e, z + d / 2 + .6], 0x5b3a22); b.box('matte', w + .3, .75, .08, [x, y0 + e + .5, z + d / 2 + 1.2], 0x70482a); for (let i = 0; i < 9; i++) b.box('matte', .34, .22, .2, [x - w * .44 + i * w * .11, y0 + e + .92, z + d / 2 + 1.28], i % 2 ? 0xb3161c : 0x7d1216);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const wx = x - w * .36 + i * w * .24, wy = y0 + (j ? e + 1.35 : e * .55), on = r() < .55; b.box('matte', 1.35, 1.35, .08, [wx, wy, z + d / 2 + .06], 0xe9e4d8); b.box(on ? 'glow' : 'glass', 1.12, 1.12, .06, [wx, wy, z + d / 2 + .09], on ? 0xffb45e : 0x0b0f14, on ? { k: rr(.6, 1.6) } : {}); b.box('matte', .07, 1.12, .04, [wx, wy, z + d / 2 + .13], 0xe9e4d8); b.box('matte', 1.12, .07, .04, [wx, wy, z + d / 2 + .13], 0xe9e4d8); for (const s of [-1, 1]) b.box('matte', .5, 1.35, .07, [wx + s * .95, wy, z + d / 2 + .07], j ? 0x2c5a3a : 0x8c1c1c); }
      b.box('glow', .9, .9, .06, [x, y0 + hh + rh * .32, z + d / 2 + .09], 0xffc37a, { k: 1 }); };
    h(-37, -170, 13, 11, 6.4, 0x8a5530, 0x4a3a34); h(-56, -196, 10, 12, 5.6, 0x7a4a2c, 0x55504c); h(46, -120, 13, 10, 6.4, 0x94613a, 0x503c34); if (!kt) h(60, -330, 14, 10, 6.4, 0x7f4e2e, 0x4d4644); if (!kt) h(39, -372, 10, 9, 5.6, 0x8c5a36, 0x4a3a34);
    if (!kt) { b.box('matte', 4.6, 14, 4.6, [-66, 8, -262], 0x8c877c); const s = new THREE.CylinderGeometry(.001, 3.4, 11, 4); s.rotateY(Math.PI / 4); b.add(s, 'matte', { p: [-66, 20.4, -262], c: 0x27160f }); b.box('matte', 8, 7, 15, [-66, 4.5, -272], 0x827d72); b.cyl('glow', .95, .95, .1, [-66, 12.6, -259.66], 0xffe6b8, { r: [Math.PI / 2, 0, 0], k: 1.6, seg: 20 }); } }
  if (kt) addTunnel(G, glows, gm, litPlane);
  G.add(b.group({ cast: false })); for (const o of G.children) { o.updateMatrix(); }
  G.userData.glows = glows; return G;
}
let gmat; function grass() { if (gmat) return gmat; const t = canvasTex(512, 512, (g, w) => { g.fillStyle = '#1a2212'; g.fillRect(0, 0, w, w); for (let i = 0; i < 26000; i++) { const k = r(); g.strokeStyle = k < .15 ? '#4b4826' : k < .5 ? '#26331a' : k < .8 ? '#1a2611' : '#34421f'; g.lineWidth = 1; const x = r() * w, y = r() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-3, 3), y - rr(3, 10)); g.stroke(); } }, { repeat: true }); t.repeat.set(60, 190); return gmat = new THREE.MeshStandardMaterial({ map: t, roughness: .8, bumpMap: t, bumpScale: 4 }); }

// ---------- Zug auf der Bahnbrücke
export function makeTrain() { const b = new Builder(); for (let c = 0; c < 6; c++) { const x = c * 25.4; b.rbox('paint', 24.8, 3.3, 2.8, .3, [x, 2.4, 0], c ? 0xd9d9d6 : 0xc4121a); b.box('dark', 24.4, .7, 2.6, [x, .55, 0], 0x0b0b0b); b.box('paint', 24.4, .3, 2.84, [x, 3.7, 0], 0xb8121a); for (let i = 0; i < 11; i++) if (c) b.box('glow', 1.5, .85, 2.86, [x - 10.6 + i * 2.12, 2.65, 0], 0xffd9a0, { k: 1.1 }); } return b.group({ cast: false }); }
