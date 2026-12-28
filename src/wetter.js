// Wetter und Tageszeit entlang der Strecke
import * as THREE from 'three';
import { clamp, lerp, rand } from './util.js';
import { LAP } from './route.js';
import { uDay, uSnow } from './tun.js';
const D = { night: 0, storm: 0, snow: 0, dawn: 0, fog: 0, rain: 1 }, KEYS = Object.keys(D);
// Zustand gilt ab "at", dazwischen wird überblendet; zwei Runden bis zur Wiederholung
const T = [
  { at: 0 }, { at: 250 },
  { at: 385, storm: 1, rain: 1.7, night: .25 }, { at: 580, storm: 1, rain: 1.7, night: .35 },
  { at: 680, night: .8, rain: .55 }, { at: 800, night: .85, rain: .1 },
  { at: 900, night: .45, snow: 1, rain: 0 }, { at: 1190, night: .3, snow: 1, rain: 0 },
  { at: 1290, dawn: 1, rain: 0 }, { at: 1500, dawn: 1, rain: 0 },
  { at: 1645, fog: 1, rain: .25 }, { at: 1830, fog: 1, rain: .3 },
  { at: 1930, night: 1, rain: .7 }, { at: 2060, night: 1, storm: .7, rain: 1.4 },
  { at: 2170, night: .9, snow: 1, rain: 0 }, { at: 2420, night: .7, snow: 1, rain: 0 },
  { at: 2520 },
].map(k => ({ ...D, ...k }));
const START = [{}, { dawn: 1, rain: 0 }, { night: .9, rain: .5 }, { fog: .8, rain: .3 }];

export class Wetter {
  constructor({ scene, sky, alps, rain, snd, calm }) { Object.assign(this, { sky, alps, rain, snd, calm }); this.w = { ...D }; this.n = 0; this.day = this.spray = 1; this.fl = 0; this.next = 4; this.boom = -1;
    const g = new THREE.BufferGeometry(); this.bp = new Float32Array(3 * 6 * 26); g.setAttribute('position', new THREE.BufferAttribute(this.bp, 3)); this.bolt = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.6, 7), fog: false, side: THREE.DoubleSide, transparent: true, depthWrite: false })); this.bolt.frustumCulled = false; this.bolt.visible = false; this.bolt.renderOrder = -4; scene.add(this.bolt); }
  start() { this.s0 = START[this.n++ % START.length]; this.fl = 0; this.next = 4; this.boom = -1; }
  strike(z) { const p = this.bp; let x = rand(-420, 420), y = 560, n = 0; const seg = (x0, y0, x1, y1, w) => { p.set([x0 - w, y0, z, x0 + w, y0, z, x1 + w, y1, z, x0 - w, y0, z, x1 + w, y1, z, x1 - w, y1, z], n); n += 18; }; let bx, by; for (let i = 0; i < 17; i++) { const X = x + rand(-26, 26), Y = y - 33; seg(x, y, X, Y, 1.5 - i * .05); x = X; y = Y; if (i === 6) bx = x, by = y; } for (let i = 0; i < 9; i++) { const X = bx + rand(4, 26), Y = by - 24; seg(bx, by, X, Y, .7 - i * .06); bx = X; by = Y; } this.bolt.geometry.attributes.position.needsUpdate = true; }
  step(dt, S, tun) { const run = S.mode === 'intro' ? 0 : S.run, r = run % (2 * LAP); let i = 0; while (i < T.length - 2 && T[i + 1].at <= r) i++; const a = T[i], b = T[i + 1], k = clamp((r - a.at) / (b.at - a.at)), w = this.w;
    for (const q of KEYS) { let v = lerp(a[q], b[q], k); if (run < 385 && this.s0) v = lerp({ ...D, ...this.s0 }[q], v, clamp((run - 250) / 135)); w[q] = v; }
    this.spray = clamp(.42 + .58 * w.rain - .1 * w.snow, .3, 1.15);
    // Blitz: ein einzelnes, weiches Aufleuchten, nie als Flackern
    this.fl *= Math.exp(-5.5 * dt); if (w.storm > .55 && S.mode !== 'intro') { this.next -= dt; if (this.next <= 0) { this.next = rand(6, 13); this.fl = this.calm ? .22 : .85; this.boom = rand(.5, 2.4); this.strike(S.z - 1150); this.bt = this.calm ? 0 : .22; } } if (this.boom > 0 && (this.boom -= dt) <= 0) this.snd.thunder(tun);
    this.bt = Math.max(0, (this.bt || 0) - dt); this.bolt.visible = this.bt > 0 && tun < .5; this.bolt.material.opacity = clamp(this.bt / .15);
    const day = this.day = (1 - .80 * w.night) * (1 - .34 * w.storm) * (1 + .30 * w.dawn) * (1 + .12 * w.snow); uDay.value = day + this.fl * .8; uSnow.value = w.snow;
    const u = this.sky.uniforms; u.uW1.value.set(w.night, w.storm, w.snow, w.dawn); u.uW2.value.set(w.fog, this.fl);
    { const m = this.alps.children[0].material, n = (1 - .84 * w.night) * (1 - .45 * w.storm) + this.fl * .7; m.color.setRGB(n * (1 + .55 * w.dawn), n * (1 + .16 * w.dawn), n); m.opacity = (1 - .94 * w.fog) * (1 - .72 * w.snow) * (1 - .35 * w.storm); }
    const R = this.rain.uniforms; R.uSn.value = w.snow > .5 ? 1 : 0; R.uK.value = w.snow > .5 ? (w.snow - .5) * 2 : w.rain * (1 - w.snow * 2); this.snd.wet?.(w.snow > .5 ? 0 : w.rain * (1 - w.snow)); }
  // Grundwerte für Licht und Dunst, der Tunnel mischt danach
  fog(c, base) { const w = this.w, n = (1 - .80 * w.night) * (1 - .30 * w.storm) + this.fl * .5; c.copy(base).multiplyScalar(n); c.lerp(_c.setRGB(.30, .22, .21), .55 * w.dawn); c.lerp(_c.setRGB(.20, .225, .26).multiplyScalar(1 - .78 * w.night), .85 * Math.max(w.fog, w.snow * .75)); return .0040 + .0125 * w.fog + .0045 * w.snow + .0012 * w.storm; }
}
const _c = new THREE.Color();
