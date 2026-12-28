import * as THREE from 'three';
import { rand, R, clamp, smooth } from './util.js';

// Blut beim Aufprall: Tropfen, Lachen auf der Strasse, Spritzer auf der Kamera
// Tropfenfeld: weiche Kreise summieren, Schwelle ziehen, aus der Dicke Licht rechnen
const field = (w, h, paint, lit) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  const dot = (x, y, r, k = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r * 1.7); q.addColorStop(0, `rgba(255,255,255,${k})`); q.addColorStop(.5, `rgba(255,255,255,${k * .55})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); };
  paint(dot); const im = g.getImageData(0, 0, w, h), d = im.data, f = new Float32Array(w * h); for (let i = 0; i < f.length; i++) f[i] = d[i * 4 + 3] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, v = f[i], a = smooth(.40, .50, v); if (!a) { d[i * 4 + 3] = 0; continue; }
    const nx = f[i + (x < w - 1 ? 1 : 0)] - f[i - (x ? 1 : 0)], ny = f[y < h - 1 ? i + w : i] - f[y ? i - w : i], t = smooth(.42, .95, v), hi = lit * smooth(.03, .10, -(nx * .5 + ny)) * (1 - t) * a, e = 1 - .35 * smooth(.62, .44, v);
    d[i * 4] = (112 - 62 * t) * e + 120 * hi; d[i * 4 + 1] = 3 + 74 * hi; d[i * 4 + 2] = 5 + 70 * hi; d[i * 4 + 3] = 255 * a * (.80 + .18 * t); }
  g.putImageData(im, 0, 0); return c;
};
const splat = (dot, x, y, r, dir) => {
  for (let i = 0; i < 9; i++) { const a = rand(0, 6.283), q = r * rand(0, .62); dot(x + Math.cos(a) * q, y + Math.sin(a) * q, r * rand(.3, .62), .7); }
  for (let j = 0; j < 9; j++) { const a = dir + rand(-1.1, 1.1) * rand(.3, 1), l = r * rand(1.2, 3.6); let q = r * rand(.10, .22); for (let k = 0; k < 7; k++) { const u = k / 6; if (R() < .45 + u * .2) dot(x + Math.cos(a) * l * u, y + Math.sin(a) * l * u, q * (1 - u * .55)); } dot(x + Math.cos(a) * l, y + Math.sin(a) * l, q * rand(.7, 1.25)); }
};
const drip = (dot, x, y, r, l) => { let q = x; for (let u = 0; u < l; u += r * .5) { q += rand(-.16, .16) * r; dot(q, y + u, r * (.9 - .35 * u / l)); } dot(q, y + l, r * 1.25); };
export class Gore {
  constructor(scene, calm) {
    this.calm = calm; this.n = 90; this.o = new THREE.Object3D();
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ color: 0x6a0507, roughness: .14, metalness: 0 }), this.n); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
    this.d = Array.from({ length: this.n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, on: false }));
    const tex = new THREE.CanvasTexture(field(192, 512, dot => { splat(dot, 96, 300, 34, -1.57); splat(dot, 88, 190, 20, -1.57); splat(dot, 108, 380, 24, 1.57); for (let i = 0; i < 26; i++) { const x = 96 + rand(-34, 34), y = rand(90, 330), l = rand(30, 110), q = rand(1.6, 4.5); for (let u = 0; u < l; u += q * .8) R() < .82 && dot(x + rand(-.5, .5), y + u, q * (1 - .5 * u / l)); } }, 0)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    this.pics = [0, 1, 2].map(() => field(960, 600, dot => { for (let i = 0; i < 9; i++) { const a = rand(0, 6.283), q = rand(.55, .98), x = 480 + Math.cos(a) * 480 * q, y = 300 + Math.sin(a) * 300 * q, r = 8 + 34 * R() ** 1.8; splat(dot, x, y, r, a); if (R() < .6) drip(dot, x + rand(-.3, .3) * r, y + r * .5, Math.max(2.6, r * .13), r * rand(1.2, 4)); } for (let i = 0; i < 70; i++) dot(rand(0, 960), rand(0, 600), 1.4 + 3.4 * R() ** 3); }, 1)); this.pi = 0;
    this.st = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, color: 0xb4a0a0, roughness: .2, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.visible = false; scene.add(m); return m; }); this.si = 0;
    const c = this.c = document.createElement('canvas'); c.id = 'blut'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:fixed;left:0;top:-3%;width:100%;height:104%;object-fit:cover;pointer-events:none;opacity:0'; document.getElementById('c').after(c);
  }
  stain(x, z, w, l) { const m = this.st[this.si++ % this.st.length]; m.position.set(x, .008 + this.si % 10 * .0004, z); m.scale.set(w, 1, l); m.rotation.y = rand(-.15, .15); m.visible = true; }
  spray(a, b, x, y, z, vz, up) { this.mesh.visible = true; for (let i = a; i < b; i++) { const d = this.d[i]; d.on = true; d.p.set(x + rand(-.15, .15), y + rand(.1, .5), z - rand(.1, .8)); d.v.set(rand(-2.8, 2.8), rand(.4, up), vz * rand(.9, 1.12)); d.s = rand(.005, .020) * (R() < .15 ? 1.7 : 1); } }
  hit(S) {
    this.spray(0, 60, S.x, S.y, S.z, S.vz, 4.5); this.stain(S.x, S.z, 1.3, 2.6);
    const c = this.c, p = this.pics[this.pi++ % 3], g = c.getContext('2d'); c.width = p.width; c.height = p.height; if (R() < .5) g.translate(c.width, 0), g.scale(-1, 1); g.drawImage(p, 0, 0);
  }
  bounce(S, q) { this.spray(60, 60 + Math.round(30 * q), S.x, S.y, S.z, S.vz * .85, 2.4); this.stain(S.x, S.z - .3, .9, 1.6 + 3 * q); }
  clear() { this.mesh.visible = false; for (const d of this.d) d.on = false; for (const m of this.st) m.visible = false; this.c.style.opacity = 0; }
  step(dt, dead, on) {
    if (!on) return; const o = this.o; this.d.forEach((d, i) => { if (d.on && d.p.y > .006) { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y <= .006) d.p.y = .006; } const f = d.p.y <= .006; o.position.copy(d.p); o.rotation.set(0, 0, 0); if (!d.on) o.scale.setScalar(0); else f ? o.scale.set(d.s * 1.5, d.s * .15, d.s * 2.6) : o.scale.set(d.s, d.s, d.s * 1.9); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); }); this.mesh.instanceMatrix.needsUpdate = true;
    this.c.style.opacity = clamp(dead / .03) * (1 - smooth(1.75, 2.15, dead)); if (!this.calm) this.c.style.transform = `translateY(${(clamp(dead / 2) * 1.6).toFixed(2)}%)`;
  }
}
