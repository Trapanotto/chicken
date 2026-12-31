// Ablauf: laden, Eingabe, Kamera, Oberfläche, Bildrate
import { Game, solid } from './game.js';
import { Weather } from './weather.js';
import { Renderer, TIERS } from './render.js';
import { Parts, lensBlood } from './fx.js';
import { Sound } from './audio.js';
import { PARTS } from './cars.js';
import { stage, leftEdge, RIGHT, TUNNEL, LAP } from './route.js';
import { clamp, lerp, smooth, damp } from './util.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;
const store = { get: k => { try { return localStorage.getItem('huhn-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('huhn-' + k, v); } catch { } } };
// Kurz Luft holen: über einen Nachrichtenkanal, den der Browser nicht drosselt
const chan = new MessageChannel(), waiting = []; chan.port1.onmessage = () => waiting.shift()?.(); const pause = () => new Promise(r => { waiting.push(r); chan.port2.postMessage(0); });

// ---- Oberfläche
let mode = 'load', paused = false, manual = false; const show = m => { mode = m; document.body.dataset.mode = m; };
const text = (e, t) => { if (e.t !== t) e.textContent = e.t = t; };
const pop = (t, left) => { const e = $('pop'); e.textContent = t; e.className = left ? 'l' : 'r'; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; };

// ---- Spiel und Ereignisse
const parts = new Parts(), wx = new Weather(calm), snd = new Sound(coarse && (navigator.hardwareConcurrency || 4) <= 4); let R;
const cam = { x: 0, y: .5, z: 0, rx: 0, ry: 0, rz: 0, fov: 68 }, V = { fp: 0, sx: 0, roll: 0, want: { ich: 1, hinten: 0 }[store.get('ansicht')] ?? null }, blood = [0, 0, 0];
const on = (n, d) => {
  const amb = wx.pal.amb;
  if (n === 'step') { snd.step(); if (!game.y && wx.wet > .3) for (let i = 0; i < 3; i++) parts.drop(game.x, .02, game.z, (Math.random() - .5) * 1.4, .5 + Math.random(), -Math.random(), amb); }
  else if (n === 'flap') { snd.flap(); parts.feathers(3, game, -2, 1.5, amb); learned('flap'); }
  else if (n === 'land') { d.roof ? snd.bump() : snd.step(); if (!d.roof && wx.wet > .3) for (let i = 0; i < 9; i++) parts.drop(game.x, .02, game.z, (Math.random() - .5) * 3, 1 + Math.random() * 1.5, (Math.random() - .5) * 2, amb); }
  else if (n === 'bonus') { pop(`${d.text} +${d.p}`, d.left); snd.bonus(); }
  else if (n === 'pass') { snd.pass(d.v, clamp((d.v.x - game.x) / 3, -.9, .9), d.gap); if (d.gap < 2.2 && wx.wet > .3) parts.burst(d.v, game.x, game.z, 1.2 - d.gap / 2, amb); }
  else if (n === 'horn') snd.horn(d, d.x - game.x); else if (n === 'bump') snd.bump();
  else if (n === 'stage') { snd.goal(); $('stage').textContent = d.name; const e = $('stage'); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; }
  else if (n === 'thud') { snd.thud(d); parts.feathers(8, game, game.vz * .7, 3, amb); parts.blood(12, game, game.vz * .5); }
  else if (n === 'crash') { snd.crash(d.v.truck); parts.feathers(46, game, game.vz, 5.5, amb); parts.blood(40, game, game.vz); lensBlood($('blood')); $('score').textContent = `${d.m} m`; $('best').textContent = d.record ? 'Neuer Rekord' : `Rekord ${game.best} m`; if (!manual) store.set('best', game.best); show('hit'); }
};
const game = new Game(on); game.best = +store.get('best') || 0;
const K = game.keys, clearKeys = () => { held.clear(); for (const k in K) K[k] = false; game.aim = null; };
function start() { snd.start(); wx.start(); parts.n = 0; blood[2] = 0; V.fp = 0; V.sx = 0; clearKeys(); game.start(); snd.cluck(); show('run'); hint(); $('stage').style.animation = 'none'; if (coarse) navigator.wakeLock?.request('screen').catch(() => {}); }
function setPause(p) { if (p && (game.mode !== 'run' || manual) || p === paused) return; paused = p; clearKeys(); snd.sleep(p); if (p) { if (game.score > game.best) store.set('best', game.score); labels(); show('pause'); } else { show('run'); last = 0; } }
const tap = () => { if (mode === 'intro' || mode === 'over') start(); };
// Kurzer Hinweis, bis beides einmal benutzt wurde
const done = new Set((store.get('gelernt') || '').split(',')); function learned(k) { if (done.has(k)) return; done.add(k); store.set('gelernt', [...done].join(',')); hint(); }
function hint() { text($('hint'), !done.has('move') ? coarse ? 'Ziehen zum Ausweichen' : 'A D  ausweichen' : !done.has('flap') ? coarse ? 'Tippen zum Flattern' : 'Leertaste  flattern' : ''); }
function labels() { $('o-view').textContent = 'Ansicht: ' + ((V.want ?? 1) ? 'Schnabel' : 'Hinter dem Huhn'); $('o-snd').textContent = 'Ton: ' + (snd.on ? 'an' : 'aus'); $('o-gfx').textContent = 'Grafik: ' + (Q.auto ? 'automatisch' : TIERS[R.tier].name); }
const swapView = () => { V.want = (V.want ?? (V.fp > .5 ? 1 : 0)) ? 0 : 1; store.set('ansicht', V.want ? 'ich' : 'hinten'); };

// ---- Tasten
const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'flap' }, held = new Set();
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = MAP[e.code], btn = e.target.tagName === 'BUTTON';
  if (e.code === 'Escape') { if (!e.repeat && (mode === 'run' || mode === 'pause')) setPause(!paused); return; } if (paused) { if (k === 'flap' && !btn) { e.preventDefault(); setPause(false); } return; }
  if (e.repeat) { if (k) e.preventDefault(); return; } if ((k === 'flap' || e.code === 'Enter') && !btn && mode !== 'run') { e.preventDefault(); tap(); return; }
  if (e.code === 'KeyC') swapView(); if (!k || mode !== 'run') return; e.preventDefault(); held.add(e.code); K[k] = true; if (k === 'flap') game.flap(); if (k === 'left' || k === 'right') learned('move');
});
addEventListener('keyup', e => { if (e.key === 'Meta') return clearKeys(); held.delete(e.code); const k = MAP[e.code]; if (k && ![...held].some(c => MAP[c] === k)) K[k] = false; });
// ---- Finger: ziehen steuert, tippen oder hochwischen flattert, zweiter Finger flattert ebenfalls
{
  const el = $('c'); let id = null, x0 = 0, y0 = 0, a0 = 0, t0 = 0, far = 0, up = false, tr = []; const lift = () => { K.flap = false; up = false; };
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); if (mode !== 'run') { tap(); return; } if (e.pointerType === 'mouse') return; if (id !== null) { K.flap = true; up = true; game.flap(); return; }
    id = e.pointerId; try { el.setPointerCapture(id); } catch { } x0 = e.clientX; y0 = e.clientY; a0 = game.x; t0 = e.timeStamp; far = 0; tr = [[t0, x0, y0]];
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id || mode !== 'run') return; const x = e.clientX, y = e.clientY; far = Math.max(far, Math.hypot(x - x0, y - y0)); const a = a0 + (x - x0) * 9.5 / Math.min(innerWidth, 480), c = clamp(a, leftEdge(game.run), RIGHT); if (c !== a) { a0 = c; x0 = x; }
    if (Math.abs(x - x0) > 5 || game.aim !== null || c !== a) { game.aim = c; game.aimT = 1e9; if (far > 30) learned('move'); }
    tr.push([e.timeStamp, x, y]); while (tr.length > 1 && e.timeStamp - tr[0][0] > 200) tr.shift(); const dy = tr[0][2] - y; if (!up && dy > 34 && dy > Math.abs(x - tr[0][1]) * 1.3) { K.flap = true; up = true; game.flap(); tr = [[e.timeStamp, x, y]]; }
  });
  const end = e => { if (e.pointerId !== id) { if (id !== null) lift(); return; } id = null; if (game.aim !== null) game.aimT = .7; if (e.type === 'pointerup' && !up && far < 10 && e.timeStamp - t0 < 230 && mode === 'run') game.flap(); lift(); }; addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
$('go').onclick = tap; $('again').onclick = tap; $('p').onclick = () => setPause(true); $('o-go').onclick = () => setPause(false); $('o-view').onclick = () => { swapView(); labels(); }; $('o-snd').onclick = () => { snd.toggle(); if (snd.on) snd.sleep(true); labels(); };
$('o-gfx').onclick = () => { const n = Q.auto ? 0 : R.tier + 1; Q.choose(n > 3 ? -1 : n); labels(); };
addEventListener('blur', () => setPause(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) { setPause(true); snd.sleep(true); } else if (!paused) snd.sleep(false); }); addEventListener('resize', () => { R?.resize(); if (paused) draw(0); }); addEventListener('contextmenu', e => e.preventDefault());
$('c').addEventListener('webglcontextlost', e => { e.preventDefault(); setPause(true); }); $('c').addEventListener('webglcontextrestored', () => location.reload());

// ---- Bildqualität: zuerst schätzen, dann im Titelbild messen, im Lauf nur noch nachregeln
const Q = {
  auto: true, lock: false, acc: 0, n: 0, prev: 0, fails: 0, good: 0, wait: 6, raised: false, cap: coarse ? 2 : 3, tests: 0,
  guess() { const s = store.get('stufe'); if (s !== null && TIERS[s]) { this.auto = false; return +s; } const g = R.gl, i = g.getExtension('WEBGL_debug_renderer_info'), n = i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : ''; if (!R.canHDR || /swiftshader|llvmpipe|software/i.test(n)) { this.cap = 0; return 0; } const p = store.get('passt'); if (p !== null && TIERS[p]) { this.tests = 2; return Math.min(+p, this.cap); } if (/mali-([t4]|g3|g5[0127])|adreno[^0-9]*[2-5]\d\d|powervr|videocore|intel.*hd graphics( [2-6]\d*)?/i.test(n) || (navigator.deviceMemory || 8) <= 3) return 0; return coarse ? 1 : 2; },
  choose(n) { this.auto = n < 0; if (n < 0) { try { localStorage.removeItem('huhn-stufe'); } catch { } n = coarse ? 1 : 2; this.tests = 0; } else store.set('stufe', n); this.set(n); draw(0); },
  set(n) { R.scale = 1; R.setTier(n); this.acc = this.n = this.prev = this.fails = this.good = 0; this.lock = false; if (this.auto) store.set('passt', n); },
  // Echte Rechenzeit eines Bildes: zeichnen und auf das Ergebnis warten
  async measure() {
    const px = new Uint8Array(4), once = () => { const t = performance.now(); draw(0); R.gl.readPixels(0, 0, 1, 1, R.gl.RGBA, R.gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    while (this.auto && this.tests < 4 && mode === 'intro') {
      this.tests++; once(); let ms = 1e9; for (let i = 0; i < 4; i++) { await new Promise(requestAnimationFrame); if (mode !== 'intro') return; ms = Math.min(ms, once()); }
      const t = R.tier; let n = t; if (ms < [5, 4.2, 4.2, 0][t] && t < this.cap && !this.down) n = t + 1; else if (ms > 12.5 && t > 0) { n = t - 1; this.down = true; } if (n === t) break;
      R.programs(n); while (!R.ready(n)) { await new Promise(r => setTimeout(r, 40)); if (mode !== 'intro') return; } this.set(n);
    } if (R.tier > 0) R.programs(R.tier - 1); // die nächsttiefere Stufe liegt bereit, falls das Gerät warm wird
  },
  frame(dt) {
    if (dt > .25 || !this.auto) { this.acc = this.n = 0; return; } this.acc += dt; if (++this.n < 45) return; const a = this.acc / this.n; this.acc = this.n = 0; if (this.lock) return;
    if (this.prev && a > this.prev * .93) { if (++this.fails >= 3) { R.scale = 1; R.resize(); this.lock = true; return; } } else this.fails = 0; // bringt weniger Auflösung nichts, bremst der Bildschirm und nicht die Grafik
    if (a > .0195) { this.good = 0; if (this.raised) { this.wait = Math.min(this.wait * 2, 120); this.raised = false; } if (R.scale > .66) { this.prev = a; R.scale *= .87; R.resize(); } else if (R.tier > 0 && R.ready(R.tier - 1)) this.set(R.tier - 1); else this.prev = 0; }
    else { this.prev = 0; if (R.scale < 1 && ++this.good >= this.wait) { R.scale = Math.min(1, R.scale / .87); R.resize(); this.raised = true; this.good = 0; } }
  },
};

// ---- Kamera
const F = { g: game, wx, cam, parts, hen: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1.12 }, beak: [0, 0, 0, 0, 1], vp: [.5, .5], blood, dt: 0, blur: 0, lens: 0, fp: false, dead: false, showHen: true };
function view(dt) {
  const g = game, dead = g.mode === 'over', idle = g.mode === 'intro', tall = innerWidth < innerHeight, k = calm ? .15 : 1; if (!dead) V.fp = idle ? 0 : damp(V.fp, V.want ?? (g.run > 13 ? 1 : 0), 3.2, dt); const f = smooth(0, 1, V.fp), t = g.t;
  F.fp = f > .82; F.dead = dead; F.showHen = !F.fp; F.dt = dt; Object.assign(F.hen, { x: g.x, y: g.y, z: g.z, rx: 0, ry: 0, rz: 0 });
  if (dead) { const h = F.hen; h.rx = g.rx; h.ry = g.ry; h.rz = g.rz; const up = Math.cos(g.rx) * Math.cos(g.rz); h.x += Math.sin(g.rz) * .30; h.y += .17 + .11 * Math.abs(up) - .30 * up; h.z -= Math.sin(g.rx) * .28 * Math.cos(g.rz); }
  V.sx = damp(V.sx, g.x, 7, dt); V.roll = damp(V.roll, -g.vx * .017, 6, dt);
  const n = i => (Math.sin(t * 37 + i * 9) + Math.sin(t * 61.3 + i * 5)) * .5 * g.shake * k, bob = g.air ? 0 : Math.sin(g.phase * 2) * k, step = g.air ? 0 : Math.sin(g.phase) * k;
  const bx = idle ? g.x + (tall ? .12 : -.80) + Math.sin(t * .2) * .2 : lerp(V.sx, g.x, .4), by = idle ? .46 : .74 + g.y * .75, bz = g.z + (idle ? 1.35 : 1.72);
  cam.x = lerp(bx, g.x, f) + g.push * f * k + n(1) * .03 + step * .01 * f; cam.y = Math.max(.12, lerp(by, g.y + .39 + bob * .014, f) + n(2) * .03); cam.z = lerp(bz, g.z - .22, f);
  cam.rx = lerp(idle ? .02 : -.165, (tall ? -.20 : -.215) + (g.air ? g.vy * -.018 : 0), f) + n(3) * .036; cam.ry = (idle ? tall ? 0 : -.26 : g.vx * -.008) + n(4) * .012; cam.rz = V.roll + step * .0065 * f + n(5) * .035 - g.push * .6 * f * k;
  if (dead) { const a = clamp((g.dead - .16) / 1.35), q = f * k; cam.rx += (Math.sin(Math.PI * clamp(g.dead / .32)) * .24 + .02 * smooth(.2, 1, g.dead)) * q; cam.ry += g.ry * .12 * q; cam.rz += calm ? 0 : Math.sign(g.spin.rz) * 1.5 * (1 - (1 - a) ** 2) * q; }
  cam.fov = (tall ? 84 : 66) + f * (tall ? 6 : 13) + smooth(4.8, 7.2, -g.vz) * 5 * f * k;
  const b = F.beak; b[0] = Math.sin(g.phase - .7) * -.0022 * k; b[1] = (tall ? -.130 : -.095) - bob * .0034; b[2] = -.095; b[3] = g.vx * -.018; b[4] = tall ? .66 : .80; F.vp[1] = clamp(.5 + Math.tan(-cam.rx) / Math.tan(cam.fov * Math.PI / 360) * .5);
  F.blur = calm ? 0 : clamp(.12 + g.wind * .75 + smooth(5, 7.2, -g.vz) * .35 + (dead ? .8 * (1 - clamp(g.dead)) : 0)) * f; const p = g.lapPos, tun = smooth(TUNNEL[0], TUNNEL[0] + 14, p) * (1 - smooth(TUNNEL[1] - 14, TUNNEL[1], p)); F.lens = damp(F.lens, f * (1 - tun) * (wx.snowing ? .15 : clamp(wx.now.rain)) + g.wind * .6 * f * wx.wet, 2.5, dt) * smooth(0, .5, f); snd.ambience(g.noise || 0, wx.snowing ? 0 : clamp(wx.now.rain * (1 - wx.now.snow), 0, 1.5), tun); V.tun = tun;
}
function sim(dt) {
  game.step(dt); const q = TIERS[R.tier].parts / 520; parts.max = TIERS[R.tier].parts; for (const v of game.cars) if (!solid(v)) parts.spray(v, PARTS[v.kind].wheels, game, wx, dt, wx.pal.amb, q); parts.step(dt); if (wx.step(dt, game.mode === 'intro' ? 0 : game.run)) snd.thunder(V.tun || 0);
  if (game.mode === 'over' && game.y < .02 && game.dead > .7) { if (!blood[2]) { blood[0] = game.x; blood[1] = game.z; } blood[0] = game.x; blood[1] = game.z; blood[2] = Math.min(.62, blood[2] + dt * .28); }
}
function hud() {
  text($('m'), `${game.score}`); text($('x'), game.combo > 1 ? `×${game.combo}` : ''); const s = stage(game.stage), a = game.stage ? stage(game.stage - 1).at : 0, p = Math.round(clamp((game.run - a) / (s.at - a)) * 200); if (hud.p !== p) { hud.p = p; $('bar').style.transform = `scaleX(${p / 200})`; }
}
function draw(dt) { view(dt); R.render(F); }

// ---- Hauptschleife
let last = 0; function frame(now) {
  requestAnimationFrame(frame); if (paused || manual || document.hidden) { last = 0; return; } if (!last) { last = now; return; } const raw = (now - last) / 1000; last = now; let dt = Math.min(raw, .05); if (mode === 'run') Q.frame(raw);
  if (game.mode === 'over' && game.dead < .34) dt *= game.dead < .012 ? .08 : .3; const n = Math.ceil(dt / .0125); for (let i = 0; i < n; i++) sim(dt / n); draw(dt); if (mode === 'run') hud(); if (mode === 'hit' && game.dead > .95) show('over');
}
(async () => {
  R = new Renderer($('c')); const t = Q.guess(); performance.mark('start'); await R.build(t, pause); performance.mark('gebaut'); while (!R.ready(t)) await new Promise(r => setTimeout(r, 15)); performance.mark('uebersetzt'); for (let i = 0; i < 90; i++) sim(1 / 30); draw(.016); show('intro'); window.readyAt = performance.now(); requestAnimationFrame(frame); if (Q.auto) setTimeout(() => Q.measure(), 250);
  // Prüfzugang: Zeit von Hand weiterschalten
  window.huhn = { game, R, Q, V, wx, cam, parts, F, start, sim, draw, show, hold(v = true) { manual = v; }, scene(run, x, fp, list = [], n = 40) { manual = true; start(); game.cars.length = 0; game.lanes.forEach(l => l.next = 9999); game.z = -run; game.run = run; while (stage(game.stage).at <= run) game.stage++; game.x = V.sx = game.campX = x; V.want = fp; V.fp = fp; for (const [k, X, d, v = 26] of list) { const c = game.spawn({ x: X, v }, game.z - d, [k]); c.x = X; } const h = game.hitBy; game.hitBy = () => false; for (let i = 0; i < n; i++) sim(1 / 60); game.hitBy = h; for (let i = 0; i < 30; i++) view(1 / 30); hud(); draw(1 / 60); return [game.mode, R.calls, R.tier, R.w, R.h]; } };
})().catch(e => { console.error(e); show('fail'); });
