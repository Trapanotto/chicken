// Testfahrer: spielt viele Läufe ohne Browser und meldet Reichweite und Fehler. Aufruf: node test/bot.mjs [Läufe] [Sekunden]
import { Game, solid } from '../js/game.js';
const X = [-8.2, -7, -5.4, -3.7, -1.85, 0, 1.85, 3.7, 5.7], N = +process.argv[2] || 10, MAX = +process.argv[3] || 150, out = [], ev = {};
for (let n = 0; n < N; n++) {
  const g = new Game(e => ev[e] = (ev[e] || 0) + 1); g.start(); let t = 0, tx = 0, stuck = 0, f = 0;
  while (g.mode === 'run' && t < MAX) {
    if (f++ % 6 === 0) {
      let best = -1e9;
      for (const x of X) {
        let m = 9;
        for (const v of g.cars) {
          const so = solid(v), r = Math.max(.5, v.v - g.vz), w = v.w + (so ? .16 : .3), a = (g.z - v.z - v.L / 2 - (so ? .26 : .5)) / r + (so ? .12 : 0), b = (g.z - v.z + v.L / 2 + .5) / r; if (b < 0) continue; const vx = v.tx ?? v.x;
          for (let q = Math.max(0, a); q <= Math.min(b, 4); q += .05) { const hx = g.x + Math.sign(x - g.x) * Math.min(Math.abs(x - g.x), q * 4.8); if (Math.abs(hx - v.x) < w || (q > 1 && Math.abs(hx - vx) < w)) { m = Math.min(m, q); break; } }
        }
        const s = Math.min(m, 4) * 10 - Math.abs(x - g.x) / 4.8 * 1.2 - Math.abs(x) * .15; if (s > best) { best = s; tx = x; }
      }
    }
    if (g.bump > 0) { if (++stuck > 90) { tx = X[Math.floor(Math.random() * X.length)]; if (stuck > 150) stuck = 0; } } else stuck = Math.max(0, stuck - 1);
    g.keys.left = tx < g.x - .12; g.keys.right = tx > g.x + .12; g.keys.up = n % 2 > 0; g.step(1 / 60); t += 1 / 60;
    if (![g.x, g.y, g.z, g.vx, g.vz].every(Number.isFinite)) throw Error('Ungültiger Zustand');
  }
  for (let i = 0; i < 180; i++) g.step(1 / 60);
  out.push([Math.round(g.run), Math.round(t), g.killer?.kind || 'überlebt']);
}
const r = out.map(o => o[0]).sort((a, b) => a - b); console.log('Meter Median', r[r.length >> 1], 'Min', r[0], 'Max', r.at(-1)); console.log(out.slice(0, 20).map(o => o.join('/')).join('  ')); console.log(ev);
