import test from "node:test";
import assert from "node:assert/strict";
import { Quality } from "../js/quality.js";
import { Game } from "../js/game.js";
import { stage, LAP } from "../js/route.js";

function model(hdr = true) {
  const r = {
    gl: { getExtension: () => null },
    canHDR: hdr,
    scale: 1,
    ready: () => true,
    resize() {},
    setTier(t) {
      this.tier = t;
    },
  };
  const q = new Quality(r, { get: () => null, set() {} }, true);
  q.apply(q.initial);
  return q;
}
test("Unter Last sinkt zuerst die Auflösung, dann die Stufe", () => {
  const q = model();
  for (let i = 0; i < 27; i++) q.frame(1 / 26);
  assert.ok(q.r.scale < 1);
  assert.equal(q.r.tier, 1);
  for (let i = 0; i < 130; i++) q.frame(1 / 26);
  assert.equal(q.r.tier, 0);
  assert.ok(q.r.scale >= 0.72);
});
test("Stabile Bildrate erlaubt höhere Qualität, ohne HDR bleibt Sparsam", () => {
  for (const hdr of [true, false]) {
    const q = model(hdr);
    for (let i = 0; i < 720; i++) q.frame(1 / 60);
    assert.equal(q.r.tier, hdr ? 2 : 0);
  }
});
test("Manuelle Stufe bleibt fest", () => {
  const q = model();
  q.choose(3);
  for (let i = 0; i < 200; i++) q.frame(1 / 22);
  assert.equal(q.r.tier, 3);
  assert.equal(q.r.scale, 1);
});
test("Etappen wiederholen sich nach 1260 Metern", () => {
  for (let i = 0; i < 12; i++) assert.equal(stage(i + 6).at - stage(i).at, LAP);
});
test("Lauf, Flattern und Neustart", () => {
  const game = new Game(() => {});
  game.start();
  game.flap();
  for (let i = 0; i < 24; i++) game.step(1 / 120);
  assert.ok(game.run > 0 && game.y > 0);
  game.start();
  assert.equal(game.run, 0);
  assert.equal(game.y, 0);
});
test("Drei Spuren und Start in der Mitte", () => {
  const game = new Game(() => {});
  game.start();
  assert.deepEqual(
    game.lanes.map((l) => l.x),
    [-5.56, -1.32, 2.92],
  );
  assert.equal(game.x, game.lanes[1].x);
  assert.ok(game.cars.every((v) => game.lanes.includes(v.lane)));
});
test("Startbild weicht einem Lastwagen aus und kehrt zur Mitte zurück", () => {
  const g = new Game(() => {});
  const middle = g.lanes[1];
  g.cars.length = 0;
  g.spawn(middle, -62, ["lkw"]);
  g.spawn(g.lanes[0], -54, ["bus"]);
  assert.equal(g.x, middle.x);
  let peak = g.x;
  for (let i = 0; i < 480; i++) {
    g.step(1 / 120);
    assert.ok(g.cars.every((v) => !g.hitBy(v)));
    peak = Math.max(peak, g.x);
  }
  assert.ok(peak > middle.x + 1.8);
  assert.equal(g.x, middle.x);
  assert.equal(g.score, 0);
  g.start();
  assert.equal(g.aim, null);
  assert.equal(g.vx, 0);
});

test("Schwierigkeit steigt mit der Distanz und bleibt begrenzt", () => {
  const game = new Game(() => {});
  game.start();
  let last = -1;
  for (const d of [0, 100, 420, 1260, 2520, 5040, 10000]) {
    game.run = d;
    assert.ok(game.difficulty > last && game.difficulty <= 1);
    last = game.difficulty;
  }
  game.start();
  assert.equal(game.difficulty, 0);
});
test("Fahrzeugtypen haben Räder, Licht und passende Kollisionskörper", async () => {
  const { PARTS } = await import("../js/cars.js");
  const game = new Game(() => {});
  for (const kind of [
    "bus",
    "microlino",
    "charleston",
    "cybertruck",
    "t2",
    "tesla",
  ]) {
    const v = game.spawn(game.lanes[1], game.z, [kind]);
    v.x = game.x;
    assert.equal(PARTS[kind].wheels.length, 4);
    assert.ok(PARTS[kind].lamp[2] > 0 && PARTS[kind].tail[2] < 0);
    assert.ok(game.hitBy(v));
    v.x += v.w + 0.3;
    assert.ok(!game.hitBy(v));
  }
});

test("Einsatzwagen fährt auf der rechten Spur und belegt einen regulären Platz", () => {
  const g = new Game(() => {});
  g.start();
  const cars = g.cars.filter(v => v.kind === "polizei");
  assert.equal(cars.length, 1);
  assert.equal(cars[0].lane, g.lanes[2]);
  assert.ok(cars[0].v > 0);
  assert.equal(cars[0].z, -117);
  assert.notEqual(g.spawn(g.lanes[2], -440).kind, "polizei");
  g.t = g.nextPolice;
  assert.equal(g.spawn(g.lanes[2], -540).kind, "polizei");
});

test("Die erste Ambulanz folgt der Polizei mit genügend Abstand", () => {
  const g = new Game(() => {});
  g.start();
  const eta = kind => {
    const car = g.cars.find(v => v.kind === kind);
    return -car.z / (car.v - g.vz);
  };
  assert.ok(eta("ambulanz") - eta("polizei") > 3);
  g.t = g.nextAmbulance;
  assert.equal(g.spawn(g.lanes[1], -460).kind, "ambulanz");
  assert.notEqual(g.spawn(g.lanes[2], -470).kind, "polizei");
});
function encounter() {
  const g = new Game(() => {});
  g.start();
  g.cars.length = 0;
  const v = g.spawn(g.lanes[1], -40, ["kombi"]);
  v.x = g.x;
  return { g, v };
}

test("Freie Sicht: Auto lenkt sanft auf die freie Spur und passiert das Huhn", () => {
  const { g, v } = encounter();
  g.spawn(g.lanes[2], -40, ["lkw"]);
  g.stepCars(1/60);
  assert.equal(v.tx, g.lanes[0].x);
  assert.ok(v.steer < 0 && v.x > v.tx);
  for (let i=0; i<100; i++) {
    g.z += g.vz/60;
    g.stepCars(1/60);
  }
  assert.equal(g.mode, "run");
  assert.ok(v.passed && Math.abs(v.x - v.tx) < 1e-6);
});

test("Kein Ausweichen bei verdeckter Sicht, zu wenig Zeit oder belegten Spuren", () => {
  const { g, v } = encounter();
  g.spawn(g.lanes[1], -18, ["bus"]);
  g.avoidChicken(v);
  assert.equal(v.tx, null);
  g.cars.pop();
  v.z = -10;
  g.avoidChicken(v);
  assert.equal(v.tx, null);
  v.z = -40;
  g.spawn(g.lanes[0], -40, ["lkw"]);
  g.spawn(g.lanes[2], -63, ["tesla"]).v = 42;
  g.avoidChicken(v);
  assert.equal(v.tx, null);
});

import { Rig } from "../js/chicken.js";
import { STRIDE } from "../js/game.js";

test("Fuss bleibt beim Auftreten am Boden und die Gelenke bleiben verbunden", () => {
  const rig = new Rig();
  const o = {x:0,y:0,z:0,rx:0,ry:0,rz:0,s:1.12};
  for(let i=0; i<360; i++) {
    const phase=i*Math.PI/180;
    o.z=-phase/STRIDE;
    rig.update(o,phase,4.8,false,i/60,1/60,0,false);
    const foot=rig.b[9], shin=rig.b[7];
    if(phase < .15*o.s*STRIDE) {
      assert.ok(Math.abs(foot[13])<1e-5);
      assert.ok(Math.abs(foot[14]+.075*o.s)<1e-5);
    }
    for(let j=0;j<3;j++) {
      const joint=shin[12+j]-.105*shin[4+j]-.012*shin[8+j];
      assert.ok(Math.abs(joint-foot[12+j]-.009*foot[4+j])<1e-5);
    }
  }
});

test("64 aufeinanderfolgende Autos erhalten verschiedene Kontrollschilder", () => {
  const g = new Game(()=>{});
  const ids = Array.from({length:64},()=>g.spawn(g.lanes[1],-80,["kombi"]).plate);
  assert.equal(new Set(ids).size,64);
});
