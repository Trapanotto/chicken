// Handy: Fingersteuerung, Grafikstufen, Knöpfe für Pause und Ansicht
import { clamp } from './util.js';
import { leftEdge } from './rast.js';
export const coarse = matchMedia('(pointer: coarse)').matches;

// Ziehen steuert, Wischen nach oben oder kurzes Tippen flattert
export function touch(el, S, press) {
  let id = null, x0 = 0, a0 = 0, t0 = 0, y0 = 0, far = 0, tr = [], up = false; const lift = () => { if (up) press('sp', false); up = false; };
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || S.mode !== 'run' || S.paused) return; e.preventDefault(); if (id !== null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch { } x0 = e.clientX; y0 = e.clientY; a0 = S.x; t0 = e.timeStamp; far = 0; tr = [[t0, x0, y0]]; });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id || S.mode !== 'run') return; const x = e.clientX, y = e.clientY, k = 9.5 / Math.min(innerWidth, 480); far = Math.max(far, Math.hypot(x - x0, y - y0));
    const a = a0 + (x - x0) * k, c = clamp(a, leftEdge(S.run), 5.75); if (c !== a) a0 = c, x0 = x; if (Math.abs(x - x0) > 5 || S.aim != null || c !== a) S.aim = c, S.aimT = 1e9; // am Rand neu ansetzen, damit der Rückweg sofort greift
    tr.push([e.timeStamp, x, y]); while (tr.length > 1 && e.timeStamp - tr[0][0] > 200) tr.shift(); const dy = tr[0][2] - y, dx = Math.abs(x - tr[0][1]); if (!up && dy > 34 && dy > dx * 1.3) { press('sp', true); up = true; tr = [[e.timeStamp, x, y]]; } });
  const end = e => { if (e.pointerId !== id) return; id = null; if (S.aim != null) S.aimT = .7; if (e.type === 'pointerup' && !up && far < 10 && e.timeStamp - t0 < 230) press('sp', true), press('sp', false); lift(); };
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, end); return () => { id = null; S.aim = null; lift(); };
}

// Stufen: Auflösung, Kantenglättung, Spiegelung, Schatten, Regen
const LV = [{ px: 1.6e6, dpr: 1.35, aa: 4, re: .5, sh: 1536, rain: 1500 }, { px: .95e6, dpr: 1.1, aa: coarse ? 2 : 4, re: .42, sh: 1024, rain: 1000 }, { px: .5e6, dpr: .85, aa: 0, re: .3, sh: 512, rain: 550, skip: true }];
export class Quality {
  constructor({ post, road, key, rain }) { Object.assign(this, { post, road, key, rain }); let s = null; try { s = localStorage.getItem('huhn-grafik'); } catch { } this.sel = ['0', '1', '2'].includes(s) ? +s : -1; this.lv = -1; this.set(this.sel < 0 ? (coarse ? 1 : 0) : this.sel); }
  get auto() { return this.sel < 0; }
  top(W, H) { const l = LV[this.lv], d = devicePixelRatio || 1; return coarse ? Math.min(d, Math.sqrt(l.px / (W * H))) : Math.min(d, l.dpr); }
  choose(n) { this.sel = n; try { n < 0 ? localStorage.removeItem('huhn-grafik') : localStorage.setItem('huhn-grafik', n); } catch { } this.set(n < 0 ? (coarse ? 1 : 0) : n); }
  set(n) { if (n === this.lv) return; this.lv = n; const l = LV[n], m = this.post.main, s = this.key.shadow; if (m.samples !== l.aa) { m.dispose(); m.samples = l.aa; } this.road.k = l.re; this.road.skip = !!l.skip; if (s.mapSize.x !== l.sh) { s.mapSize.set(l.sh, l.sh); s.map?.dispose(); s.map = null; } this.rain.userData.g.instanceCount = l.rain; }
}
