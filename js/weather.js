// Wetter und Tageszeit entlang der Strecke: liefert Farben und Stärken als reine Zahlen
import { clamp, lerp, rand } from './util.js';
import { LAP } from './route.js';
const BASE = { night: 0, storm: 0, snow: 0, dawn: 0, fog: 0, rain: 1 }, KEYS = Object.keys(BASE);
// Zustand gilt ab "at", dazwischen wird überblendet; zwei Runden bis zur Wiederholung
const PLAN = [
  { at: 0 }, { at: 250 },
  { at: 385, storm: 1, rain: 1.7, night: .25 }, { at: 580, storm: 1, rain: 1.7, night: .35 },
  { at: 680, night: .8, rain: .55 }, { at: 800, night: .85, rain: .1 },
  { at: 900, night: .4, snow: 1, rain: 0 }, { at: 1190, night: .25, snow: 1, rain: 0 },
  { at: 1290, dawn: 1, rain: 0 }, { at: 1500, dawn: 1, rain: 0 },
  { at: 1645, fog: 1, rain: .25 }, { at: 1830, fog: 1, rain: .3 },
  { at: 1930, night: 1, rain: .7 }, { at: 2060, night: 1, storm: .7, rain: 1.4 },
  { at: 2170, night: .9, snow: 1, rain: 0 }, { at: 2420, night: .7, snow: 1, rain: 0 }, { at: 2520 },
].map(k => ({ ...BASE, ...k }));
const STARTS = [{}, { dawn: 1, rain: 0 }, { night: .9, rain: .5 }, { fog: .8, rain: .3 }];
// Farben je Stimmung: Zenit, Horizont, Sonnenschein, Wolken hell, Wolken dunkel, Hauptlicht, Umgebungslicht
const PAL = {
  dusk: { zen: [.055, .12, .30], hor: [.50, .36, .38], sun: [1.5, .62, .24], cl: [.62, .36, .36], cd: [.075, .085, .15], key: [.62, .50, .42], amb: [.20, .235, .34], den: .0036 },
  night: { zen: [.004, .008, .024], hor: [.022, .034, .07], sun: [.05, .07, .13], cl: [.035, .045, .08], cd: [.006, .009, .018], key: [.34, .29, .24], amb: [.045, .06, .105], den: .0036 },
  storm: { zen: [.03, .045, .07], hor: [.13, .165, .20], sun: [.10, .10, .11], cl: [.12, .145, .18], cd: [.018, .024, .036], key: [.28, .29, .32], amb: [.105, .13, .17], den: .0058 },
  snow: { zen: [.20, .24, .31], hor: [.36, .40, .47], sun: [.2, .2, .22], cl: [.38, .42, .48], cd: [.20, .23, .29], key: [.36, .38, .44], amb: [.27, .31, .39], den: .0088 },
  dawn: { zen: [.10, .24, .55], hor: [1.15, .60, .34], sun: [3.4, 1.55, .55], cl: [1.5, .72, .42], cd: [.20, .17, .26], key: [1.35, .86, .52], amb: [.30, .30, .40], den: .0028 },
  fog: { zen: [.27, .31, .37], hor: [.36, .39, .43], sun: [.4, .34, .26], cl: [.34, .37, .42], cd: [.27, .30, .35], key: [.34, .34, .35], amb: [.27, .30, .35], den: .0165 },
};
const COL = ['zen', 'hor', 'sun', 'cl', 'cd', 'key', 'amb'];

export class Weather {
  constructor(calm) { this.calm = calm; this.now = { ...BASE }; this.n = 0; this.flash = 0; this.next = 4; this.boom = -1; this.bolt = 0; this.pal = { den: 0 }; for (const c of COL) this.pal[c] = new Float32Array(3); this.first = STARTS[0]; this.step(0, 0); }
  start() { this.first = STARTS[this.n++ % STARTS.length]; this.flash = 0; this.next = 4; this.boom = -1; this.bolt = 0; }
  // gibt true zurück, wenn es jetzt donnern soll
  step(dt, run) {
    const r = run % (2 * LAP), w = this.now, p = this.pal; let i = 0; while (i < PLAN.length - 2 && PLAN[i + 1].at <= r) i++;
    const a = PLAN[i], b = PLAN[i + 1], k = clamp((r - a.at) / (b.at - a.at)), f = this.first;
    for (const q of KEYS) { let v = lerp(a[q], b[q], k); if (run < 385) v = lerp(f[q] ?? BASE[q], v, clamp((run - 250) / 135)); w[q] = v; }
    const mix = (n, t) => { if (t <= 0) return; for (const c of COL) for (let j = 0; j < 3; j++) p[c][j] = lerp(p[c][j], PAL[n][c][j], t); p.den = lerp(p.den, PAL[n].den, t); };
    mix('dusk', 1); mix('dawn', w.dawn); mix('storm', w.storm); mix('snow', w.snow); mix('fog', w.fog);
    if (w.night > 0) { const n = w.night, den = p.den; for (const c of COL) for (let j = 0; j < 3; j++) p[c][j] = lerp(p[c][j], PAL.night[c][j] * (1 + 1.6 * w.snow + .8 * w.fog), n); p.den = den; }
    // Blitz: ein einzelnes, weiches Aufleuchten, nie ein Flackern
    let thunder = false; this.flash *= Math.exp(-5.5 * dt); this.bolt = Math.max(0, this.bolt - dt);
    if (w.storm > .55 && (this.next -= dt) <= 0) { this.next = rand(6, 13); this.flash = this.calm ? .15 : .8; this.bolt = this.calm ? 0 : .22; this.boltX = rand(-.5, .5); this.seed = Math.random() * 9; this.boom = rand(.5, 2.4); }
    if (this.boom > 0 && (this.boom -= dt) <= 0) thunder = true;
    this.snowing = w.snow > .5; this.fall = this.snowing ? (w.snow - .5) * 2 : Math.max(0, w.rain * (1 - w.snow * 2)); this.wet = clamp(.35 + .5 * w.rain - .25 * w.snow - .12 * w.dawn, .18, 1); this.dark = clamp(.35 + w.night * .65 + w.storm * .4 - w.dawn * .35, 0, 1);
    return thunder;
  }
}
