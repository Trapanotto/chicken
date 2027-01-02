import { Quality } from "./quality.js";
// Ablauf: laden, Eingabe, Kamera, Oberfläche, Bildrate
import { Game, solid } from "./game.js";
import { Weather } from "./weather.js";
import { Renderer, TIERS } from "./render.js";
import { Parts, lensBlood } from "./fx.js";
import { Sound } from "./audio.js";
import { PARTS } from "./cars.js";
import { stage, leftEdge, RIGHT, TUNNEL, LAP } from "./route.js";
import { clamp, lerp, smooth, damp } from "./util.js";

const $ = (id) => document.getElementById(id),
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
  coarse = matchMedia("(pointer: coarse)").matches;
const store = {
  get: (k) => {
    try {
      return localStorage.getItem("huhn-" + k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem("huhn-" + k, v);
    } catch {}
  },
};
// Kurz Luft holen: über einen Nachrichtenkanal, den der Browser nicht drosselt
const chan = new MessageChannel(),
  waiting = [];
chan.port1.onmessage = () => waiting.shift()?.();
const pause = () =>
  new Promise((r) => {
    waiting.push(r);
    chan.port2.postMessage(0);
  });

// ---- Oberfläche
let mode = "load",
  paused = false;
const show = (m) => {
  mode = m;
  document.body.dataset.mode = m;
};
const text = (e, t) => {
  if (e.t !== t) e.textContent = e.t = t;
};
const pop = (t, left) => {
  const e = $("pop");
  e.textContent = t;
  e.className = left ? "l" : "r";
  e.style.animation = "none";
  void e.offsetWidth;
  e.style.animation = "";
};

// ---- Spiel und Ereignisse
const parts = new Parts(),
  wx = new Weather(calm),
  snd = new Sound(coarse && (navigator.hardwareConcurrency || 4) <= 4);
let R;
const cam = { x: 0, y: 0.5, z: 0, rx: 0, ry: 0, rz: 0, fov: 68 },
  V = {
    fp: 0,
    sx: 0,
    roll: 0,
    want: { ich: 1, hinten: 0 }[store.get("ansicht")] ?? 1,
  },
  blood = [0, 0, 0];
const on = (n, d) => {
  const amb = wx.pal.amb;
  if (n === "step") {
    snd.step();
    if (!game.y && wx.wet > 0.3)
      for (let i = 0; i < 3; i++)
        parts.drop(
          game.x,
          0.02,
          game.z,
          (Math.random() - 0.5) * 1.4,
          0.5 + Math.random(),
          -Math.random(),
          amb,
        );
  } else if (n === "flap") {
    snd.flap();
    parts.feathers(3, game, -2, 1.5, amb);
    learned("flap");
  } else if (n === "land") {
    d.roof ? snd.bump() : snd.step();
    if (!d.roof && wx.wet > 0.3)
      for (let i = 0; i < 9; i++)
        parts.drop(
          game.x,
          0.02,
          game.z,
          (Math.random() - 0.5) * 3,
          1 + Math.random() * 1.5,
          (Math.random() - 0.5) * 2,
          amb,
        );
  } else if (n === "bonus") {
    pop(`${d.text} +${d.p}`, d.left);
    snd.bonus();
  } else if (n === "pass") {
    snd.pass(d.v, clamp((d.v.x - game.x) / 3, -0.9, 0.9), d.gap);
    if (d.gap < 2.2 && wx.wet > 0.3)
      parts.burst(d.v, game.x, game.z, 1.2 - d.gap / 2, amb);
  } else if (n === "horn") snd.horn(d, d.x - game.x);
  else if (n === "bump") snd.bump();
  else if (n === "stage") {
    snd.goal();
    $("stage").textContent = d.name;
    const e = $("stage");
    e.style.animation = "none";
    void e.offsetWidth;
    e.style.animation = "";
  } else if (n === "thud") {
    snd.thud(d);
    parts.feathers(8, game, game.vz * 0.7, 3, amb);
    parts.blood(12, game, game.vz * 0.5);
  } else if (n === "crash") {
    snd.crash(d.v.truck);
    parts.feathers(46, game, game.vz, 5.5, amb);
    parts.blood(40, game, game.vz);
    lensBlood($("blood"));
    $("score").textContent = `${d.m} m`;
    $("best").textContent = d.record ? "Neuer Rekord" : `Rekord ${game.best} m`;
    store.set("best", game.best);
    show("hit");
  }
};
const game = new Game(on);
game.best = +store.get("best") || 0;
const K = game.keys,
  clearKeys = () => {
    held.clear();
    for (const k in K) K[k] = false;
    game.aim = null;
  };
function start() {
  snd.start();
  wx.start();
  parts.n = 0;
  blood[2] = 0;
  V.fp = 0;
  V.roll = 0;
  V.manual = false;
  V.sx = game.lanes[1].x;
  clearKeys();
  game.start();
  snd.cluck();
  show("run");
  last = 0;
  Q.reset();
  hud();
  hint();
  $("stage").style.animation = "none";
}
function setPause(p) {
  if ((p && game.mode !== "run") || p === paused) return;
  paused = p;
  clearKeys();
  snd.sleep(p);
  if (p) {
    if (game.score > game.best) store.set("best", game.score);
    labels();
    show("pause");
  } else {
    show("run");
    Q.reset();
    last = 0;
  }
}
const tap = () => {
  if (mode === "intro" || mode === "over") start();
};
// Kurzer Hinweis, bis beides einmal benutzt wurde
const done = new Set((store.get("gelernt") || "").split(","));
function learned(k) {
  if (done.has(k)) return;
  done.add(k);
  store.set("gelernt", [...done].join(","));
  hint();
}
function hint() {
  const h = $("hint");
  h.style.animation = "none";
  void h.offsetWidth;
  h.style.animation = "";
  text(
    $("hint"),
    !done.has("move")
      ? coarse
        ? "Ziehen zum Ausweichen"
        : "A D  ausweichen"
      : !done.has("flap")
        ? coarse
          ? "Tippen zum Flattern"
          : "Leertaste  flattern"
        : "",
  );
}
function labels() {
  $("o-view").textContent =
    "Ansicht: " + ((V.want ?? 1) ? "Schnabel" : "Hinter dem Huhn");
  $("o-snd").textContent = "Ton: " + (snd.on ? "an" : "aus");
  $("o-gfx").textContent =
    "Grafik: " + (Q.auto ? "automatisch" : TIERS[R.tier].name);
}
const swapView = () => {
  V.want = V.fp > 0.5 ? 0 : 1;
  V.manual = true;
  store.set("ansicht", V.want ? "ich" : "hinten");
};

// ---- Tasten
const MAP = {
    KeyW: "up",
    ArrowUp: "up",
    KeyS: "down",
    ArrowDown: "down",
    KeyA: "left",
    ArrowLeft: "left",
    KeyD: "right",
    ArrowRight: "right",
    Space: "flap",
  },
  held = new Set();
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = MAP[e.code],
    btn = e.target.tagName === "BUTTON";
  if (e.code === "Escape") {
    if (!e.repeat && (mode === "run" || mode === "pause")) setPause(!paused);
    return;
  }
  if (paused) {
    if (k === "flap" && !btn) {
      e.preventDefault();
      setPause(false);
    }
    return;
  }
  if (e.repeat) {
    if (k) e.preventDefault();
    return;
  }
  if ((k === "flap" || e.code === "Enter") && !btn && mode !== "run") {
    e.preventDefault();
    tap();
    return;
  }
  if (e.code === "KeyC") swapView();
  if (!k || mode !== "run") return;
  e.preventDefault();
  held.add(e.code);
  K[k] = true;
  if (k === "flap") game.flap();
  if (k === "left" || k === "right") learned("move");
});
addEventListener("keyup", (e) => {
  if (e.key === "Meta") return clearKeys();
  held.delete(e.code);
  const k = MAP[e.code];
  if (k && ![...held].some((c) => MAP[c] === k)) K[k] = false;
});
// ---- Finger: ziehen steuert, tippen oder hochwischen flattert, zweiter Finger flattert ebenfalls
{
  const el = $("c");
  let id = null,
    x0 = 0,
    y0 = 0,
    a0 = 0,
    t0 = 0,
    far = 0,
    up = false,
    tr = [];
  const lift = () => {
    K.up = held.has("KeyW") || held.has("ArrowUp");
    K.down = held.has("KeyS") || held.has("ArrowDown");
    K.flap = false;
    up = false;
  };
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (mode !== "run") {
      tap();
      return;
    }
    if (id !== null) {
      K.flap = true;
      up = true;
      game.flap();
      return;
    }
    id = e.pointerId;
    try {
      el.setPointerCapture(id);
    } catch {}
    x0 = e.clientX;
    y0 = e.clientY;
    a0 = game.x;
    t0 = e.timeStamp;
    far = 0;
    tr = [[t0, x0, y0]];
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id || mode !== "run") return;
    const x = e.clientX,
      y = e.clientY;
    far = Math.max(far, Math.hypot(x - x0, y - y0));
    const a = a0 + ((x - x0) * 9.5) / Math.min(innerWidth, 480),
      c = clamp(a, leftEdge(game.run), RIGHT);
    if (c !== a) {
      a0 = c;
      x0 = x;
    }
    if (Math.abs(x - x0) > 5 || game.aim !== null || c !== a) {
      game.aim = c;
      game.aimT = 1e9;
      if (far > 30) learned("move");
    }
    K.up = y0 - y > 64;
    K.down = y - y0 > 64;
    tr.push([e.timeStamp, x, y]);
    while (tr.length > 1 && e.timeStamp - tr[0][0] > 200) tr.shift();
    const dy = tr[0][2] - y;
    if (!up && dy > 34 && dy > Math.abs(x - tr[0][1]) * 1.3) {
      K.flap = true;
      up = true;
      game.flap();
      tr = [[e.timeStamp, x, y]];
    }
  });
  const end = (e) => {
    if (e.pointerId !== id) {
      if (id !== null) lift();
      return;
    }
    id = null;
    if (game.aim !== null) game.aimT = 0.7;
    if (
      e.type === "pointerup" &&
      !up &&
      far < 10 &&
      e.timeStamp - t0 < 230 &&
      mode === "run"
    )
      game.flap();
    lift();
  };
  addEventListener("pointerup", end);
  addEventListener("pointercancel", end);
}
$("go").onclick = tap;
$("again").onclick = tap;
$("p").onclick = () => setPause(true);
$("o-go").onclick = () => setPause(false);
$("o-view").onclick = () => {
  swapView();
  labels();
};
$("o-snd").onclick = () => {
  snd.toggle();
  if (snd.on) snd.sleep(true);
  labels();
};
$("o-gfx").onclick = () => {
  const n = Q.auto ? 0 : R.tier + 1;
  Q.choose(n > 3 ? -1 : n);
  draw(0);
  labels();
};
addEventListener("blur", () => setPause(true));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    setPause(true);
    snd.sleep(true);
  } else if (!paused) snd.sleep(false);
});
addEventListener("resize", () => {
  R?.resize();
  if (paused) draw(0);
});
addEventListener("contextmenu", (e) => e.preventDefault());
$("c").addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  setPause(true);
});
$("c").addEventListener("webglcontextrestored", () => location.reload());

let Q;
// ---- Kamera
const F = {
  g: game,
  wx,
  cam,
  parts,
  hen: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1.12 },
  beak: [0, 0, 0, 0, 1],
  vp: [0.5, 0.5],
  blood,
  dt: 0,
  blur: 0,
  lens: 0,
  fp: false,
  dead: false,
  showHen: true,
};
function view(dt) {
  const g = game,
    dead = g.mode === "over",
    idle = g.mode === "intro",
    tall = innerWidth < innerHeight,
    k = calm ? 0.15 : 1;
  if (!dead)
    V.fp = idle ? 0 : damp(V.fp, g.time < 1 && !V.manual ? 0 : V.want, 8, dt);
  const f = smooth(0, 1, V.fp),
    t = g.t;
  F.fp = f > 0.82;
  F.dead = dead;
  F.showHen = !F.fp;
  F.dt = dt;
  Object.assign(F.hen, { x: g.x, y: g.y, z: g.z, rx: 0, ry: 0, rz: 0 });
  if (dead) {
    const h = F.hen;
    h.rx = g.rx;
    h.ry = g.ry;
    h.rz = g.rz;
    const up = Math.cos(g.rx) * Math.cos(g.rz);
    h.x += Math.sin(g.rz) * 0.3;
    h.y += 0.17 + 0.11 * Math.abs(up) - 0.3 * up;
    h.z -= Math.sin(g.rx) * 0.28 * Math.cos(g.rz);
  }
  V.sx = damp(V.sx, g.x, 7, dt);
  V.roll = damp(V.roll, -g.vx * 0.017, 6, dt);
  const n = (i) =>
      (Math.sin(t * 37 + i * 9) + Math.sin(t * 61.3 + i * 5)) *
      0.5 *
      g.shake *
      k,
    bob = g.air ? 0 : Math.sin(g.phase * 2) * k,
    step = g.air ? 0 : Math.sin(g.phase) * k;
  const bx = idle
      ? lerp(V.sx, g.x, tall ? 0.76 : 0.4)
      : lerp(V.sx, g.x, 0.4),
    by = idle ? 0.64 : 0.74 + g.y * 0.75,
    bz = g.z + (idle ? (tall ? 1.78 : 1.64) : 1.72);
  cam.x = lerp(bx, g.x, f) + g.push * f * k + n(1) * 0.03 + step * 0.01 * f;
  cam.y = Math.max(0.12, lerp(by, g.y + 0.39 + bob * 0.014, f) + n(2) * 0.03);
  cam.z = lerp(bz, g.z - 0.22, f);
  cam.rx =
    lerp(
      idle ? -0.065 : -0.165,
      (tall ? -0.2 : -0.215) + (g.air ? g.vy * -0.018 : 0),
      f,
    ) +
    n(3) * 0.036;
  cam.ry = (idle ? 0 : g.vx * -0.008) + n(4) * 0.012;
  cam.rz = V.roll + step * 0.0065 * f + n(5) * 0.035 - g.push * 0.6 * f * k;
  if (dead) {
    const a = clamp((g.dead - 0.16) / 1.35),
      q = f * k;
    cam.rx +=
      (Math.sin(Math.PI * clamp(g.dead / 0.32)) * 0.24 +
        0.02 * smooth(0.2, 1, g.dead)) *
      q;
    cam.ry += g.ry * 0.12 * q;
    cam.rz += calm ? 0 : Math.sign(g.spin.rz) * 1.5 * (1 - (1 - a) ** 2) * q;
  }
  cam.fov =
    (tall ? 84 : 66) +
    f * (tall ? 6 : 13) +
    smooth(4.8, 7.2, -g.vz) * 5 * f * k;
  const b = F.beak;
  b[0] = Math.sin(g.phase - 0.7) * -0.0022 * k;
  b[1] = (tall ? -0.13 : -0.095) - bob * 0.0034;
  b[2] = -0.095;
  b[3] = g.vx * -0.018;
  b[4] = tall ? 0.66 : 0.8;
  F.vp[1] = clamp(
    0.5 + (Math.tan(-cam.rx) / Math.tan((cam.fov * Math.PI) / 360)) * 0.5,
  );
  F.blur = calm
    ? 0
    : clamp(
        0.12 +
          g.wind * 0.75 +
          smooth(5, 7.2, -g.vz) * 0.35 +
          (dead ? 0.8 * (1 - clamp(g.dead)) : 0),
      ) * f;
  const p = g.lapPos,
    tun =
      smooth(TUNNEL[0], TUNNEL[0] + 14, p) *
      (1 - smooth(TUNNEL[1] - 14, TUNNEL[1], p));
  F.lens =
    damp(
      F.lens,
      f * (1 - tun) * (wx.snowing ? 0.15 : clamp(wx.now.rain)) +
        g.wind * 0.6 * f * wx.wet,
      2.5,
      dt,
    ) * smooth(0, 0.5, f);
  snd.siren(g);
  snd.ambience(
    g.noise || 0,
    wx.snowing ? 0 : clamp(wx.now.rain * (1 - wx.now.snow), 0, 1.5),
    tun,
  );
  V.tun = tun;
}
function sim(dt) {
  game.step(dt);
  const q = TIERS[R.tier].parts / 520;
  parts.max = TIERS[R.tier].parts;
  for (const v of game.cars)
    if (!solid(v))
      parts.spray(v, PARTS[v.kind].wheels, game, wx, dt, wx.pal.amb, q);
  parts.step(dt);
  if (wx.step(dt, game.mode === "intro" ? 0 : game.run))
    snd.thunder(V.tun || 0);
  if (game.mode === "over" && game.y < 0.02 && game.dead > 0.7) {
    if (!blood[2]) {
      blood[0] = game.x;
      blood[1] = game.z;
    }
    blood[0] = game.x;
    blood[1] = game.z;
    blood[2] = Math.min(0.62, blood[2] + dt * 0.28);
  }
}
function hud() {
  text($("m"), `${game.score} m`);
  text($("x"), game.combo > 1 ? `×${game.combo}` : "");
  const s = stage(game.stage),
    a = game.stage ? stage(game.stage - 1).at : 0,
    p = Math.round(clamp((game.run - a) / (s.at - a)) * 200);
  if (hud.p !== p) {
    hud.p = p;
    $("bar").style.transform = `scaleX(${p / 200})`;
  }
}
function draw(dt) {
  view(dt);
  R.render(F);
}

// Feste Simulationsschritte, höchstens acht pro Bild.
let last = 0,
  rest = 0;
const stepTime = 1 / 120;
function frame(now) {
  requestAnimationFrame(frame);
  if (paused || document.hidden) {
    last = 0;
    return;
  }
  if (!last) {
    last = now;
    rest = 0;
    return;
  }
  const raw = (now - last) / 1000;
  if ((mode === "intro" || mode === "over") && raw < 0.032) return;
  last = now;
  if (mode === "run") Q.frame(raw);
  let dt = Math.min(raw, 8 * stepTime);
  if (mode === "hit" && game.dead < 0.34) dt *= game.dead < 0.012 ? 0.08 : 0.3;
  rest += dt;
  while (rest >= stepTime) {
    sim(stepTime);
    rest -= stepTime;
  }
  draw(dt);
  if (mode === "run") hud();
  if (mode === "hit" && game.dead > 0.95) show("over");
}

async function boot() {
  R = new Renderer($("c"));
  Q = new Quality(R, store, coarse);
  let progress = 0;
  await R.build(Q.initial, async () => {
    $("progress").style.transform =
      "scaleX(" + Math.min(0.94, ++progress / 7) + ")";
    await pause();
  });
  while (!R.ready(Q.initial)) await new Promise(requestAnimationFrame);
  V.sx = game.x;
  for (let i = 0; i < 30; i++) sim(1 / 30);
  draw(0.016);
  $("go").disabled = false;
  $("go").textContent = "Losrennen";
  show("intro");
  performance.mark("spielbereit");
  requestAnimationFrame(frame);
}
boot().catch((e) => {
  console.error(e);
  window.failed();
});
