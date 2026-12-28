import * as THREE from 'three';
import { clamp, lerp, smooth, damp, rand, pick, R, canvasTex } from './util.js';
import { Road } from './road.js';
import { makeSky, makeAlps, alpsLights, makeChunk, makeTrain, CH, FOG } from './env.js';
import { makeVehicle, Wheels } from './vehicles.js';
import { Chicken, fGeo, fMat } from './chicken.js';
import { Sprites, makeRain } from './fx.js';
import { Post } from './post.js';
import { Gore } from './gore.js';
import { stage } from './route.js';
import { Stau, solid, collide, J0 } from './stau.js';
import { Rast, leftEdge, rastPave } from './rast.js';
import { Wetter } from './wetter.js';
import { coarse, touch, Quality } from './handy.js';
import { uTun } from './tun.js';
import { T0, T1 } from './tunnel.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const step = async (t) => { $('load').textContent = t; await new Promise(r => setTimeout(r, 20)); };

async function boot() {
  await step('Asphalt wird gegossen …');
  await Promise.race([Promise.all([600, 700, 500].map(w => document.fonts.load(`${w} 40px Hind`))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(FOG, .0040);
  const cam = new THREE.PerspectiveCamera(70, 1, .035, 4500); cam.layers.enable(1); scene.add(cam);
  const road = new Road(scene), sky = makeSky(scene, renderer);
  await step('Alpen werden gefaltet …'); const alps = makeAlps(); scene.add(alps);
  const chunks = []; for (let i = 0; i < 3; i++) { await step(`Autobahn wird gebaut … ${i + 1}/3`); const c = makeChunk(i); c.userData.i = i; chunks.push(c); scene.add(c); if (i === 1) { const m = rastPave(road.mat); c.add(m); road.extra = m; } }
  await step('Verkehr rollt an …');
  const train = makeTrain(); scene.add(train); let trainX = 200;
  const wheels = new Wheels(scene), hen = new Chicken(); scene.add(hen.g); cam.add(hen.fp); hen.fp.position.set(0, -.098, -.10);
  const puffs = new Sprites(scene, 1000, 'puff'), glows = new Sprites(scene, 420, 'glow'), drops = new Sprites(scene, 1400, 'drop'), rain = makeRain(scene), snd = new Sound(), gore = new Gore(scene, calm);

  // Licht
  const hemi = new THREE.HemisphereLight(0x7f9ccb, 0x1c1a18, .36), hA = new THREE.Color(0x7f9ccb), hB = new THREE.Color(0xffc489), fA = FOG.clone(), fB = new THREE.Color(.085, .060, .036), fW = new THREE.Color(); scene.add(hemi);
  const key = new THREE.SpotLight(0xffd0a4, 100, 17, .62, 1, 1.62); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.camera.near = .5; key.shadow.camera.far = 24; key.shadow.bias = -.0006; key.shadow.normalBias = .01; key.shadow.radius = 1.6; scene.add(key, key.target);
  const beams = [0, 1, 2, 3].map(() => { const s = new THREE.SpotLight(0xffe4bc, 0, 75, .92, 1, 1.35); scene.add(s, s.target); return s; });
  const red = new THREE.PointLight(0xff2410, 0, 9, 1.6); scene.add(red);

  // Lose Federn und Blätter
  const DN = 90, leafM = fMat.clone(); leafM.alphaTest = .4; const deb = new THREE.InstancedMesh(fGeo, leafM, DN); deb.frustumCulled = false; const D = []; const o3 = new THREE.Object3D(), tq = new THREE.Vector3(), tc = new THREE.Color();
  for (let i = 0; i < DN; i++) { D.push({ p: new THREE.Vector3(rand(-9, 7), .01, rand(-40, 4)), v: new THREE.Vector3(), r: new THREE.Vector3(Math.PI / 2, 0, rand(0, 6)), w: 0, s: rand(.05, .10) }); deb.setColorAt(i, tc.set(pick([0x6b3410, 0x8a4a14, 0x4a2a10, 0x9b6a22, 0x722010]))); } scene.add(deb);

  // Nachbearbeitung
  const post = new Post(), F = post.uniforms;
  const gq = new Quality({ post, road, key, rain }); let q = 1, top = 0, W = 0, H = 0;
  const size = () => { W = innerWidth || 1280; H = innerHeight || 720; const t = gq.top(W, H); if (Math.abs(t - top) > .001) q = top = t; renderer.setPixelRatio(q); renderer.setSize(W, H, false); post.size(W * q, H * q); road.resize(W * q, H * q); cam.aspect = W / H; F.uAsp.value = W / H; cam.updateProjectionMatrix(); };
  addEventListener('resize', () => { size(); if (S.paused) draw(); }); size();
  $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); pause(true); }); $('c').addEventListener('webglcontextrestored', () => location.reload());
  const blob = new THREE.Mesh(new THREE.CircleGeometry(.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, map: canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.9)'); q.addColorStop(.5, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }) })); blob.layers.set(1); blob.renderOrder = 2; scene.add(blob);

  let last = performance.now(), acc = 0, cnt = 0, manual = false;
  // ---------- Spielzustand
  const lanes = [{ x: -3.7, v: 22.5, m: ['lkw', 'lkw', 'lkw', 'kombi', 'suv', 'bus', 'limo', 'van'] }, { x: 0, v: 26.5, m: ['lkw', 'kombi', 'suv', 'limo', 'van', 'kombi', 'moto', 'lkw'] }, { x: 3.7, v: 31.5, m: ['limo', 'suv', 'kombi', 'limo', 'moto', 'van'] }, { x: -7.2, v: 20, m: ['lkw', 'lkw', 'lkw', 'lkw', 'bus', 'kombi', 'van', 'limo'] }];
  const pool = {}, vs = [], far = []; const get = k => { const a = pool[k] ||= []; const i = a.length > 2 ? Math.floor(R() * a.length) : -1; if (i >= 0) { const v = a.splice(i, 1)[0]; v.g.visible = true; return v; } const v = makeVehicle(k); scene.add(v.g); return v; }; const free = v => { v.g.visible = false; pool[v.kind].push(v); };
  let best = 0; try { best = +localStorage.getItem('huhn-best') || 0; } catch { }
  const S = { mode: 'intro', t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, air: false, ph: 0, run: 0, bonus: 0, combo: 1, comboT: 0, fp: 0, k: 0, kv: 0, view: null, shake: 0, wind: 0, dead: 0, camp: 0, cd: 0, roll: 0, spin: null, paused: false };
  const wx = new Wetter({ scene, sky, alps, rain, snd, calm }); let stau, rast; const keys = {};
  const spawn = (L, z) => { let kind = pick(L.m); const v = get(kind); v.lane = L; v.x = L.x + (kind === 'moto' ? rand(-1, 1) : rand(-.22, .22) * (v.truck ? .5 : 1)); v.z = z; v.v = L.v; v.passed = v.honk = v.rear = false; v.over = null; v.tx = null; v.brake = 0; v.acc = 0; v.ex = v.en = 0; v.warn = false; v.exTry = false; v.jam = v.go = v.park = v.filt = v.roofed = false; v.spin = rand(0, 6); vs.push(v); return v; };
  // Ankunftsfenster beim Huhn; höchstens eine weitere Spur darf gleichzeitig belegt sein
  const busy = (L, z, len = 12) => { const vr = L.v - (S.vz || -4.8), a = (S.z - z - len / 2) / vr - .42, b = (S.z - z + len / 2) / vr + .42, l = new Set(); for (const v of vs) if (v.lane !== L && v.z < S.z - 4) { const r = v.v - (S.vz || -4.8), t = (S.z - v.z) / r, h = v.L / 2 / r; if (t + h > a && t - h < b) l.add(v.lane); } return l.size; };
  // Wer auf einer Linie stehen bleibt, bekommt Besuch: ein Fahrzeug wechselt mit Blinker die Spur
  const hunt = () => { const x = clamp(S.x, -7.7, 5.6), mx = clamp(S.x, -8.15, 5.9), clear = (v, w) => vs.every(u => { if (u === v || Math.abs(u.x - x) > u.w + w + .25) return true; const d0 = u.z - v.z, T = (S.z - v.z) / (v.v - S.vz), d1 = d0 + (u.v - v.v) * T, m = (u.L + v.L) / 2 + 3; return d0 * d1 > 0 && Math.min(Math.abs(d0), Math.abs(d1)) > m; });
    const c = vs.filter(v => v.tx === null && !v.truck && S.z - v.z > 95 && S.z - v.z < 230 && Math.abs(v.x - x) < 3.2 && clear(v, v.w)).sort((a, b) => b.z - a.z)[0]; if (c) { c.tx = x; return true; }
    const mz = stau.on ? Math.max(S.z - 260, stau.base - J0 + 4) : S.z - 260; if (S.z - mz < 90 || busy({ x: mx, v: 27 }, mz, 2) > 1) return false; const m = spawn({ x: mx, v: 27, m: ['moto'] }, mz); m.x = mx; if (clear(m, m.w)) return true; vs.pop(); free(m); return false; };
  stau = new Stau({ vs, lanes, spawn, free, snd }); rast = new Rast({ vs, lanes, spawn, makeVehicle, scene });
  const reset = () => { gore.clear(); { const o = S.z; S.z = 0; for (const v of far) v.z -= o; for (const d of D) d.p.z -= o; puffs.live.length = drops.live.length = 0; S.st = 0; stau.reset(); rast.reset(); wx.start(); } sx = 0; press('sp', false); D.forEach((d, i) => { if (d.c0) deb.setColorAt(i, d.c0), d.s = d.s0, deb.instanceColor.needsUpdate = true; }); for (const v of vs) free(v); vs.length = 0; Object.assign(S, { x: 0, y: 0, vx: 0, vy: 0, vz: -4.8, air: false, hunt: 0, jb: 0, edge: 0, time: 0, cx: 99, foc: false, run: 0, bonus: 0, combo: 1, comboT: 0, fp: 0, k: 0, kv: 0, shake: 0, dead: 0, camp: 0, roll: 0, z0: S.z, spin: null }); lanes.forEach((L, i) => { L.v = L.v0 ??= L.v; L.next = 0; for (let d = 85 + i * 32; d < 400; d += rand(55, 105)) if (busy(L, S.z - d) < 3) spawn(L, S.z - d); }); F.uFade.value = 0; hen.body.rotation.set(0, 0, 0); };
  for (let i = 0; i < 9; i++) { const v = makeVehicle(pick(i % 3 ? ['kombi', 'suv', 'limo', 'van'] : ['lkw', 'bus'])); v.g.rotation.y = Math.PI; scene.add(v.g); v.x = [17.4, 13.7, 10][i % 3]; v.v = [23, 29, 34][i % 3]; v.z = -i * 48 + rand(-10, 10); far.push(v); }
  const go = () => { snd.start(); reset(); S.mode = 'run'; $('intro').hidden = $('gq').hidden = true; S.aim = null; $('over').hidden = true; $('hud').hidden = false; snd.cluck(); };
  const jump = () => { if (S.mode !== 'run') return; if (S.air || S.cd > 0) { S.jb = .34; return; } S.jb = 0; S.vy = 5.0; S.air = true; snd.flap(); snd.cluck(1.2); };
  const map = { KeyW: 'w', ArrowUp: 'w', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', KeyS: 's', ArrowDown: 's', Space: 'sp' };
  let prevA = 0, off = false, fails = 0, good = 0, wait = 8, up = false;
  const held = new Set(), letGo = () => { held.clear(); for (const k in keys) press(k, false); }; // zwei Tasten für dieselbe Richtung zählen einzeln
  const press = (k, on) => { if (on && k === 'sp' && !keys.sp) { if (S.mode === 'intro' || (S.mode === 'over' && S.dead > .95)) go(); else jump(); } keys[k] = on; $('k-' + k)?.classList.toggle('on', on); };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = map[e.code]; if (k) held.add(e.code); if (S.paused) { if (e.repeat) return; if (k || e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); pause(false); if (k && k !== 'sp') press(k, true); } return; } if (e.code === 'Escape') { if (!e.repeat) pause(true); return; } if (e.code === 'Enter' && S.mode !== 'run' && e.target.tagName !== 'BUTTON') press('sp', true), press('sp', false); if (k) { if (k === 'sp' && e.target.tagName === 'BUTTON' && S.mode !== 'run') { if (e.repeat) e.preventDefault(); return; } e.preventDefault(); if (!e.repeat) press(k, true); } if (e.code === 'KeyC' && !e.repeat) S.view = (S.view ?? (S.fp > .5 ? 1 : 0)) ? 0 : 1; });
  addEventListener('keyup', e => { if (e.key === 'Meta') letGo(); held.delete(e.code); const k = map[e.code]; if (k && ![...held].some(c => map[c] === k)) press(k, false); }); const keep = () => { const m = Math.floor(S.run + S.bonus); if (S.mode === 'run' && !manual && m > best) try { localStorage.setItem('huhn-best', m); } catch { } };
  const pause = on => { if (on && (S.mode !== 'run' || manual)) return; S.paused = on; if (on) keep(); $('pause').hidden = !on; $('gq').hidden = !on; if (on) drop(); on ? snd.x?.suspend() : snd.x?.resume(); last = performance.now(); if (!on) $('pause').blur(); };
  addEventListener('blur', () => { letGo(); pause(true); }); addEventListener('pagehide', () => keep()); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); snd.x?.suspend(); } else if (!S.paused) snd.x?.resume(); }); $('pause').onclick = () => pause(false);
  for (const k of ['w', 'a', 'd', 'sp']) { const b = $('k-' + k); let id = null; b.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; press(k, true); try { b.setPointerCapture(id); } catch { } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === id) { id = null; press(k, false); } }); }
  const drop = touch($('c'), S, press), grafik = () => { for (const b of $('gq').children) if (b.dataset.q) b.setAttribute('aria-pressed', +b.dataset.q === gq.sel); };
  for (const b of $('gq').children) if (b.dataset.q) b.onclick = () => { gq.choose(+b.dataset.q); top = 0; off = false; prevA = fails = good = acc = cnt = 0; size(); grafik(); if (S.paused || S.mode === 'intro') draw(); }; grafik(); $('tp1').onclick = () => pause(true); $('tp2').onclick = () => { S.view = (S.view ?? (S.fp > .5 ? 1 : 0)) ? 0 : 1; };
  if (coarse) { let wl = null; $('go').addEventListener('click', async () => { try { wl ??= await navigator.wakeLock?.request('screen'); wl?.addEventListener('release', () => wl = null); } catch { } }); }
  $('go').onclick = go; $('again').onclick = go;

  const say = (t, side) => { document.querySelector('.pop.' + side)?.remove(); const e = document.createElement('div'); e.className = 'pop ' + side; e.textContent = t; $('hud').append(e); setTimeout(() => e.remove(), 1100); };
  const close = (v, gap, txt, pts) => { const side = v.x < S.x ? 'l' : 'r'; const moved = Math.abs(S.x - S.cx) > .7 || txt !== 'Knapp'; if (S.comboT > 0) S.combo = moved ? Math.min(5, S.combo + 1) : Math.max(1, S.combo - 1); S.cx = S.x; S.comboT = 4.5; const p = pts * S.combo; S.bonus += p; say(`${txt} +${p}`, side); snd.bonus(); };
  const plumes = (a, b, vz, up) => { for (let i = a; i < b; i++) { const d = D[i]; if (!d.c0) d.c0 = new THREE.Color(), deb.getColorAt(i, d.c0), d.s0 = d.s; d.p.set(S.x + rand(-.25, .25), S.y + .35 + rand(-.15, .35), S.z - rand(.1, .9)); d.v.set(rand(-2.6, 2.6), rand(.8, up), vz * rand(.93, 1.12)); d.w = 1.8; d.k = .3; d.s = rand(.06, .13); deb.setColorAt(i, tc.set(pick([0xf0e2c4, 0xe6d6b8, 0xcdb890, 0xb5622a, 0x7d0d0c, 0x5e0808]))); } deb.instanceColor.needsUpdate = true; };
  // Zwischenziel erreicht: Bonusmeter und Einblendung
  const goal = () => { const g = stage(S.st++), p = 25 * (g.lap + 1); S.bonus += p; snd.goal(); $('toast').hidden = false; $('tn').textContent = g.name; $('tp').textContent = `Etappe ${S.st} geschafft, +${p} m`; const e = $('toast'); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; S.toast = 2.6; };
  const kill = v => { S.mode = 'over'; S.dead = 0; S.kv = S.k = 0; { const fr = v.z + v.L / 2; if (S.z > fr - 1.3 && S.y < .9) S.z = Math.max(S.z, fr + .55); } // vor die Front, damit man das Auto kommen sieht
    const T = v.truck; S.spin = { x: rand(-11, -7), y: rand(-4, 4), z: rand(6, 11) * (R() < .5 ? -1 : 1) }; S.vx = (S.x - v.x) * 2.6 + rand(-1.5, 1.5); S.vy = T ? 4.9 : 6; S.vz = v.v * 1.07; S.kv = Math.sign(S.spin.z) * (T ? 11 : 8); S.hits = 0; burst(v, 1.2); v.brake = 8; for (const u of vs) if (u !== v && u.z < v.z && Math.abs(u.x - v.x) < u.w + v.w + .2) u.brake = 16; S.shake = T ? 2.6 : 2; snd.crash(T); gore.hit(S); S.rx = S.ry = S.rz = 0; plumes(0, 60, S.vz, 5.5); const m = Math.floor(S.run + S.bonus), nb = m > best; if (nb) { best = m; try { localStorage.setItem('huhn-best', best); } catch { } } $('om').textContent = `${m} m`; $('ob').textContent = nb ? 'Neuer Rekord' : `Rekord ${best} m`; { const g = stage(S.st); $('oz').textContent = `Etappe ${S.st + 1}: Noch ${Math.max(1, Math.ceil(g.at - S.run))} m bis ${g.name}`; } $('toast').hidden = true; };

  // ---------- Simulation
  const hitb = (v, x, y, z) => { for (const b of v.boxes) if (x + .11 > v.x + b[0] && x - .11 < v.x + b[1] && y + .46 > b[2] && y < b[3] && z + .2 > v.z + b[4] && z - .24 < v.z + b[5]) return true; return false; };
  function sim(dt) {
    S.t += dt; let run = S.mode === 'run';
    if (run) {
      const tv = keys.w ? 7.2 : keys.s ? 2.6 : 4.8, ax = keys.a || keys.d ? (S.aim = null, (keys.d ? 1 : 0) - (keys.a ? 1 : 0)) : S.aim != null ? clamp((S.aim - S.x) * 1.75, -1, 1) : 0, px = S.x, pz = S.z; S.vz = damp(S.vz, -tv, 4, dt); S.vx = damp(S.vx, ax * (S.air ? 6.2 : 5.2), S.aim != null ? 18 : S.air ? 5 : 9, dt); if (S.aim != null && (S.aimT -= dt) <= 0) S.aim = null; S.x += S.vx * dt; S.z += S.vz * dt; const le = leftEdge(S.run); if (S.x < le) S.x = le, S.vx = 0; if (S.x > 5.75) S.x = 5.75, S.vx = 0; { const c = collide(vs, S, px, pz, le); if (c.hit && !S.bump) { S.bump = .5; S.shake = Math.max(S.shake, .35); snd.bump(); } if (S.bump > 0) S.bump -= dt; else S.bump = 0; if (!S.air && S.y > c.g + .06) S.air = true, S.vy = 0; S.gy = c.g; if (c.roof && !c.roof.roofed && S.y < c.g + .1) { c.roof.roofed = true; close(c.roof, 0, 'Übers Dach', 8); } } S.run = Math.max(0, -S.z); if (S.run >= stage(S.st).at) goal(); if (S.toast > 0 && (S.toast -= dt) <= 0) $('toast').hidden = true;
      if (S.air) { S.vy -= (keys.sp && S.vy > -2 ? 5.0 : 11) * dt; S.y += S.vy * dt; if (S.y <= S.gy && S.vy <= 0) { S.y = S.gy; S.air = false; S.cd = .28; if (S.y) snd.bump(); else for (let i = 0; i < 10; i++) drops.spawn(dropAt(S.x, S.z, 1.4)); snd.step(); } }
      S.cd -= dt; if (S.jb > 0) { S.jb -= dt; if (!S.air && S.cd <= 0) jump(); } const p0 = Math.floor(S.ph / Math.PI); S.ph += -S.vz * dt * 3.1; if (!S.air && Math.floor(S.ph / Math.PI) !== p0) { snd.step(); if (!S.y) for (let i = 0; i < 3; i++) drops.spawn(dropAt(S.x, S.z, .7)); }
      S.comboT -= dt; if (S.comboT <= 0) S.combo = 1; S.camp = Math.abs(S.x - (S.px ?? S.x)) < 1.4 ? S.camp + dt : 0; if (S.camp === 0) S.px = S.x; S.px ??= S.x;
      // Verkehr nachschieben, eine Lücke bleibt immer
      S.time += dt; const dif = smooth(0, 90, S.time), up = 1 + .2 * smooth(45, 260, S.time); for (const L of lanes) L.v = L.v0 * up; S.edge = S.x > 5 || (S.x < -7.8 && S.x > -8.6) ? S.edge + dt : Math.max(0, S.edge - dt * .35); stau.step(dt, S); rast.step(dt, S, close); lanes.forEach((L, i) => { if (!stau.open(S)) { L.next = Math.min(L.next, rand(0, 40)); return; } L.next -= (L.v - S.vz) * dt; if (L.next <= 0) { const z = S.z - 420, n = busy(L, z); if (n < 3) { const v = spawn(L, z); L.next = v.L + lerp(rand(46, 105), rand(30, 62), dif); } else L.next = 12; } });
      S.hunt -= dt; if ((S.camp > 2.6 || (S.edge > 3.2 && (S.x > 5 || S.x < -7.8))) && S.hunt <= 0) S.hunt = !(stau.on && stau.at(S) > J0 - 25) && hunt() ? 3.2 : .5;
      S.fp = damp(S.fp, S.view ?? (S.run > 13 ? 1 : 0), 3.2, dt);
    } else if (S.mode === 'over') {
      S.dead += dt; S.vz *= Math.exp(-.35 * dt); S.vy -= 9.8 * dt; S.x += S.vx * dt; S.y += S.vy * dt; S.z += S.vz * dt; if (S.y < 0) { if (S.vy < -1.5 && S.hits < 3) { const q = clamp(-S.vy / 6); S.hits++; S.shake = Math.max(S.shake, 1.9 * q); S.kv -= Math.sign(S.spin.z) * 7 * q; snd.thud(q); gore.bounce(S, q); plumes(50 + S.hits * 10, 60 + S.hits * 10, S.vz * .8, 3); } S.y = 0; S.vy *= -.46; S.vz *= .6; S.vx *= .6; for (const k of 'xyz') S.spin[k] *= .5; } if (S.y < .02 && S.dead > .5) { const P = Math.PI; S.rx = damp(S.rx, Math.round(S.rx / P / 2) * P * 2, 9, dt); S.rz = damp(S.rz, (Math.floor(S.rz / P) + .5) * P, 9, dt); } // bleibt auf der Seite liegen
      S.rx += S.spin.x * dt; S.ry += S.spin.y * dt; S.rz += S.spin.z * dt; F.uFade.value = smooth(1.75, 2.15, S.dead); if (S.dead > .9) $('over').hidden = false, $('hud').hidden = true; if (S.dead > .95 && !S.foc) S.foc = true, $('again').focus({ preventScroll: true });
    } else { S.ph += dt * 3.6 * 3.1; S.vz = -3.6; S.z += S.vz * dt; for (const L of lanes) if (L !== lanes[3]) { L.next -= (L.v + 3.6) * dt; if (L.next <= 0) { spawn(L, S.z - 420); L.next = rand(50, 110); } } S.x = -6.9; S.y = 0; }
    // Fahrzeuge
    S.wind = damp(S.wind, 0, 2.4, dt); let nearest = 0;
    for (let i = vs.length - 1; i >= 0; i--) { const v = vs[i]; if (v.brake) v.v = Math.max(3, v.v - v.brake * dt); if (v.tx !== null) v.x += clamp(v.tx - v.x, -2.1 * dt, 2.1 * dt); v.z += v.v * dt; v.spin += v.v * dt; v.g.position.set(v.x, Math.sin(S.t * 9 + v.x * 5 + i) * .006, v.z); v.g.updateMatrixWorld(); const front = v.z + v.L / 2, dx = Math.abs(v.x - S.x), gap = dx - v.w - .11;
      if (run && !solid(v) && hitb(v, S.x, S.y, S.z)) { kill(v); run = false; v.over = null; }
      if (!v.honk && run && S.z - front < 48 && S.z - front > 20 && gap < .2) { v.honk = true; if (R() < .55) snd.horn(v, clamp((v.x - S.x) / 3, -1, 1)); }
      if (!v.passed && front > S.z && solid(v)) v.passed = v.rear = true; if (!v.passed && front > S.z) { v.passed = true; v.gap = gap; snd.whoosh(v, clamp((v.x - S.x) / 3, -.9, .9), Math.max(0, gap)); S.wind = Math.max(S.wind, (v.truck ? 1 : .55) * clamp(1 - gap / 5)); S.shake = Math.max(S.shake, (v.truck ? .7 : .36) * clamp(1 - gap / 3)); S.kv += (Math.sign(S.x - v.x) || 1) * (v.truck ? 1 : .55) * clamp(1 - gap / 2.5) * 3.2; /* Druckwelle */ if (gap < 2.2) burst(v, clamp(1.2 - gap / 2)); if (run && gap > 0 && gap < 1.0) close(v, gap, 'Knapp', 3); }
      if (run && !solid(v) && gap <= (v.truck ? -.22 : 0) && !v.over && front > S.z && v.z - v.L / 2 < S.z) v.over = S.y > .6 && !v.truck ? 'Überflogen' : 'Untendurch'; if (v.over && v.z - v.L / 2 > S.z) { if (run) close(v, gap, v.over, v.over === 'Untendurch' ? 12 : 8); v.over = null; }
      if (v.passed && !v.rear && v.z - v.L / 2 > S.z) { v.rear = true; const q = clamp(1 - gap / 2.5); S.kv -= (Math.sign(S.x - v.x) || 1) * (v.truck ? 1 : .5) * q * 1.9; S.shake = Math.max(S.shake, (v.truck ? .45 : .2) * q); } // Sog hinter dem Heck
      nearest = Math.max(nearest, clamp(1 - Math.hypot(dx, Math.max(0, Math.abs(v.z - S.z) - v.L / 2)) / 26)); if (v.z - v.L / 2 > S.z + 14) { free(v); vs.splice(i, 1); v.over = null; continue; } spray(v, dt, 1); }
    if (snd.near) snd.near.gain.value = nearest * nearest * .16;
    for (const v of far) { v.z -= v.v * dt; v.spin += v.v * dt; if (v.z < S.z - 430) v.z = S.z + rand(15, 60); if (v.z > S.z + 80) v.z -= 420; v.g.position.set(v.x, 0, v.z); v.g.updateMatrixWorld(); spray(v, dt, -1); }
    // Lose Teile
    gore.step(dt, S.dead, S.mode === 'over');
    for (const d of D) { const w = S.wind; if (d.w > 0 || (w > .3 && R() < 1 - Math.pow(.84, dt * 60) && Math.abs(d.p.z - S.z) < 7)) { if (d.w <= 0) { d.k = 0; d.w = rand(.6, 1.6); d.v.set(rand(-1.5, 1.5), rand(.8, 2.6), rand(2, 7)); } d.w -= dt; d.v.y -= 2.6 * dt; d.v.multiplyScalar(Math.exp(-(d.k || 1.1) * dt)); d.p.addScaledVector(d.v, dt); d.r.x += dt * 7 * d.v.y; d.r.y += dt * 5; if (d.p.y < .012) { d.p.y = .012; d.w = 0; d.r.x = Math.PI / 2; d.r.y = rand(-.15, .15); } else d.w = Math.max(d.w, .02); } if (d.p.z > S.z + 5) { d.p.set(rand(-9, 7), .012, S.z - rand(18, 42)); d.w = 0; d.r.x = Math.PI / 2; } if (d.p.z < S.z - 60) d.p.z = S.z - rand(5, 40); }
    const lt = p => { let k = 0; for (const v of vs) { const d = p.z - v.z - v.L / 2; if (d > -1 && d < 24 && Math.abs(p.x - v.x) < 3) k += (1 - d / 24) * .8; } k = Math.min(k, 1.4); return [.13 + k * 1.1 + p.warm, .155 + k * .95 + p.warm * .7, .20 + k * .72 + p.warm * .4]; };
    { const B = puffs.mesh.material.uniforms.uBox.value, c = vs.filter(v => S.z - v.z < 60 + v.L).sort((a, b) => Math.abs(a.z - S.z) - Math.abs(b.z - S.z)); B.forEach((b, i) => c[i] ? b.set(c[i].x, c[i].z, c[i].w, c[i].L / 2) : b.set(0, 1e6, 0, 0)); }
    puffs.step(dt, lt); drops.step(dt, p => [1.35, 1.29, 1.17]);
    trainX -= 34 * dt; if (trainX < -330) trainX = 260 + rand(100, 300);
  }
  const dropAt = (x, z, k) => ({ x: x + rand(-.08, .08), y: .02, z: z + rand(-.1, .1), vx: rand(-1, 1) * k, vy: rand(.6, 1.8) * k, vz: rand(-1, .6) * k, g: 9.8, drag: .3, s: .004, grow: 0, life: .45, t: 0, a: .45, rot: 0 });
  // Schwall beim knappen Vorbeifahren: Gischtfahne und Tropfen quer über die Sicht
  function burst(v, k) { const sd = Math.sign(S.x - v.x) || 1, ex = v.x + sd * v.w;
    for (let i = 0; i < 16 * k; i++) puffs.spawn({ x: ex + sd * rand(.35, .7), y: rand(.15, .6), z: S.z - rand(1.2, 7), vx: sd * rand(.4, 2.2), vy: rand(.2, 1.3), vz: rand(3, 9), g: 0, drag: 1.7, s: rand(.22, .4), grow: rand(1, 1.8), life: rand(.5, 1.1), t: 0, a: .20, rot: rand(0, 6), warm: .2 });
    for (let i = 0; i < 90 * k; i++) drops.spawn({ x: ex + sd * rand(.05, .4), y: rand(.05, .5), z: S.z - rand(.8, 5), vx: sd * rand(.6, 4.5), vy: rand(.6, 4), vz: rand(2, 11), g: 9.8, drag: .5, s: .003 + .012 * R() ** 3, grow: 0, life: rand(.3, .8), t: 0, a: .15 + .6 * R() * R(), rot: R() }); }
  function spray(v, dt, dir) { const dz = S.z - v.z; if (dz > 130 || dz < -14 || (dz > 42 && puffs.live.length > 600)) return; if (v.v < 2) return; const rate = Math.min(1, v.v / 14) * wx.spray * (v.truck ? 84 : v.kind === 'moto' ? 14 : 50) * (dir < 0 ? .4 : 1) * (dz > 50 ? .55 : dir > 0 && dz < 11 && dz > -9 ? 2.1 : 1); v.acc = (v.acc || 0) + rate * dt; const hot = dir > 0 && dz < 11 && dz > -9; while (v.acc > 1) { v.acc--; const w = pick(v.wheels), rear = dir > 0 ? -1 : 1, wz = v.z + w[2] * dir; puffs.spawn({ x: v.x + w[0] * dir + Math.sign(w[0]) * dir * .42, y: .22, z: wz + rear * .4, vx: Math.sign(w[0]) * dir * rand(.1, hot ? 2.4 : 1.3), vy: v.truck ? rand(1.0, 3.4) : rand(.6, 1.9), vz: dir * v.v * rand(.42, .62), g: 0, drag: 1.5, s: hot ? .34 : .30, grow: rand(1.0, 2.0) * (v.truck ? 1.45 : .95) * (hot ? 1.5 : 1), life: (v.truck ? rand(.50, 1.10) : rand(.42, .90)) * (hot ? 1.3 : 1), t: 0, a: hot ? .42 : .22, rot: rand(0, 6), warm: hot ? .15 : 0 }); if (dir > 0 && dz < 30) for (let i = 0; i < (hot ? 14 : 5); i++) drops.spawn({ x: v.x + w[0] + Math.sign(w[0]) * .2, y: rand(.03, .3), z: wz + rand(-.55, .35), vx: Math.sign(w[0]) * rand(.4, hot ? 5 : 3.4), vy: rand(.5, hot ? 4.4 : 3.4), vz: v.v * rand(.3, .7), g: 9.8, drag: .4, s: hot ? .003 + .013 * R() ** 3 : .003 + .005 * R(), grow: 0, life: rand(.25, .8), t: 0, a: .08 + .55 * R() * R(), rot: R() }); } }

  // ---------- Bild
  const eu = new THREE.Euler(0, 0, 0, 'YXZ'), hq = new THREE.Vector3(); let sx = 0;
  function view(dt) {
    const f = smooth(0, 1, S.fp), dead = S.mode === 'over'; hen.g.position.set(S.x, S.y, S.z); hen.g.rotation.set(0, 0, 0); hen.setGhost(f > .82); hen.fp.visible = f > .82; f > .82 && !dead ? hen.g.scale.set(.74, 1.24, .70) : hen.g.scale.setScalar(1.12); hen.cone(f > .82 && !S.air && !dead); // schlanker Schatten in der Schnabelsicht
    hen.animate(S.ph, -S.vz, S.air, S.t, dt, clamp(S.vx * .07, -.4, .4));
    if (dead) { hen.g.rotation.set(S.rx, S.ry, S.rz); tq.set(0, .28, 0).applyQuaternion(hen.g.quaternion); hen.g.position.set(S.x - tq.x, S.y + .17 + .11 * Math.abs(tq.y / .28) - tq.y, S.z - tq.z); } // dreht um den Rumpf, nicht um die Füsse
    sx = damp(sx, S.x, 7, dt); S.shake = damp(S.shake, 0, 3.2, dt); for (let i = 0; i < 2; i++) { S.kv += (-90 * S.k - 9 * S.kv) * dt / 2; S.k += S.kv * dt / 2; } S.roll = damp(S.roll, -S.vx * .017, 6, dt);
    const k = calm ? .15 : 1, n = i => (Math.sin(S.t * 37 + i * 9) + Math.sin(S.t * 61.3 + i * 5)) * .5 * S.shake * k, bob = S.air ? 0 : Math.sin(S.ph * 2) * k; const idle = S.mode === 'intro';
    const tp = idle ? hq.set(S.x - (W < H ? .1 : .95) + Math.sin(S.t * .2) * .15, .50, S.z + 1.25) : hq.set(lerp(sx, S.x, .4), .70 + S.y * .75, S.z + 1.50); cam.position.set(lerp(tp.x, S.x, f), lerp(tp.y, S.y + .375 + bob * .014, f), lerp(tp.z, S.z - .22, f)); cam.position.x += S.k * f * k + n(1) * .03 + Math.sin(S.ph) * .010 * f * k * (S.air ? 0 : 1); cam.position.y = Math.max(.12, cam.position.y + n(2) * .03);
    eu.set(lerp(idle ? -.02 : -.165, -.285 + (S.air ? S.vy * -.018 : 0), f) + n(3) * .036, idle ? (W < H ? 0 : -.28) : S.vx * -.008 + n(4) * .012, S.roll + Math.sin(S.ph) * .0065 * k * f + n(5) * .035 - S.k * .6 * f * k); F.uRot.value = 0; if (dead) { const a = clamp((S.dead - .16) / 1.35), kk = f * k, ro = Math.sign(S.spin.z) * 1.5 * (1 - (1 - a) ** 2) * (calm ? 0 : kk); F.uRot.value = calm ? 0 : clamp((ro - (S.ro || 0)) / Math.max(dt, .004) / 40, -.12, .12); S.ro = ro; eu.x += (Math.sin(Math.PI * clamp(S.dead / .32)) * .24 + .02 * smooth(.2, 1.0, S.dead)) * kk; eu.y += S.ry * .12 * kk; eu.z += ro; } else S.ro = 0; cam.quaternion.setFromEuler(eu);
    cam.fov = (W < H ? 88 : 68) + f * (W < H ? 6 : 16) + smooth(4.8, 7.2, -S.vz) * 5 * f * k; cam.updateProjectionMatrix(); hen.fp.position.y = (W < H ? -.128 : -.114) - bob * .0034; hen.fp.position.x = Math.sin(S.ph - .7) * -.0022 * k; hen.fp.rotation.z = S.vx * -.018; const asp = W < H ? .66 : 1.06; hen.fp.scale.setScalar(asp); cam.updateMatrixWorld(); { const d = hq.set(0, 0, -1).transformDirection(cam.matrixWorldInverse), e = cam.projectionMatrix.elements; if (d.z < -.3) F.uVp.value.set(clamp(.5 - d.x / d.z * e[0] * .5), clamp(.5 - d.y / d.z * e[5] * .5)); }
    blob.position.set(S.x, .015 + (S.gy || 0), S.z); blob.scale.setScalar(.6 + S.y * .25); blob.material.opacity = smooth(.05, .5, S.y - (S.gy || 0)) * .75; blob.visible = S.air;
    // Licht folgt
    key.position.set(S.x - lerp(2.6, 1.45, f), lerp(2.9, 2.35, f) + S.y * .5, S.z + 4.1); key.target.position.set(S.x + .55, .1, S.z - lerp(2.4, 3, f)); F.uFP.value = f;
    const near = vs.filter(v => v.z < S.z - .5 - v.L / 2).sort((a, b) => b.z - a.z); { const U = road.uniforms.uLamp.value; for (let i = 0; i < 8; i++) { const v = near[2 + (i >> 1)]; if (!v) { U[i].w = 0; continue; } const l = v.lamps[0], lx = v.lamps.length > 1 ? Math.abs(l[0]) * (i % 2 ? 1 : -1) : 0; U[i].set(v.x + lx, l[1], v.z + l[2] + .1, 17 * smooth(75, 45, S.z - v.z - v.L / 2)); } } beams.forEach((s, i) => { const v = near[i >> 1], si = i % 2 ? 1 : -1; if (!v) { s.intensity = 0; return; } const l = v.lamps[0], lx = v.lamps.length > 1 ? Math.abs(l[0]) * si : 0, d = S.z - v.z - v.L / 2; s.position.set(v.x + lx, l[1], v.z + l[2] + .1); s.target.position.set(v.x + lx * 1.15, .1, v.z + l[2] + 14); s.intensity = 17 * smooth(75, 45, d); });
    const back = vs.filter(v => v.z - v.L / 2 > S.z - 5).sort((a, b) => a.z - b.z)[0]; if (back) { red.position.set(back.x, .7, back.z - back.L / 2 - .3); red.intensity = 3; } else red.intensity = 0;
    // Endlos-Kulisse
    { const n = Math.floor((-S.z - 24) / CH); for (const c of chunks) { const k = n + ((c.userData.i - n) % 3 + 3) % 3; c.position.z = -k * CH; } }
    { const z = chunks[0].position.z; uTun.value.set(z - T0, z - T1); S.tun = smooth(z - T0 + 3, z - T0 - 14, cam.position.z) * smooth(z - T1 - 2, z - T1 + 14, cam.position.z); wx.step(dt, S, S.tun); scene.fog.density = lerp(wx.fog(fW, fA), .0040, S.tun); hemi.intensity = lerp(.36 * lerp(.35, 1, clamp(wx.day)) + wx.fl * .5, .95, S.tun); hemi.color.lerpColors(hA, hB, S.tun); scene.environmentIntensity = lerp(.54 * wx.day + wx.fl * .5, .17, S.tun); F.uExp.value = 1 + .22 * wx.w.night; scene.fog.color.lerpColors(fW, fB, S.tun); snd.tunnel(S.tun); }
    const near0 = chunks.reduce((a, c) => { const z = c.position.z - 196; return z < S.z + 5 && z > a ? z : a; }, -1e9); train.position.set(trainX, 8.1, near0); rain.uniforms.uB.value = chunks.reduce((a, c) => { for (const o of [196, 406]) { const z = c.position.z - o; if (z < S.z + 5 && z > a) a = z; } return a; }, -1e9); alps.position.z = S.z; alps.position.x = S.x * .9; road.update(S.z, S.t); sky.uniforms.uT.value = S.t; rain.uniforms.uT.value = S.t;
    for (let i = 0; i < DN; i++) { const d = D[i]; o3.position.copy(d.p); o3.rotation.set(d.r.x, d.r.y, d.r.z); o3.scale.set(d.s * .7, d.s, d.s); o3.updateMatrix(); deb.setMatrixAt(i, o3.matrix); } deb.instanceMatrix.needsUpdate = true;
    // Leuchten
    glows.begin(); const cz = cam.position.z, put = (x, y, z, s, c, a) => { const d = Math.max(0, cz - z); if (z > cz) return; const at = Math.exp(-d * .0034); glows.put(x, y, z, s * (1 + d * .005), c[0], c[1], c[2], a * at); };
    for (const v of vs) for (const l of v.lamps) put(v.x + l[0], l[1], v.z + l[2] + .1, l[3] * .92, [3.3, 2.75, 2.05], .85 * smooth(.5, 8, cz - v.z - l[2])); for (const v of vs) for (const l of v.lamps) put(v.x + l[0] * .9, l[1] - .05, v.z + l[2] + .3, v.truck ? 3.6 : 2.9, [1.5, 1.2, .85], .24 * smooth(4, 12, cz - v.z - l[2])); for (const v of vs) if (v.tx !== null && Math.abs(v.tx - v.x) > .05 && Math.floor(S.t * 3.2) % 2 === 0) { const s = Math.sign(v.tx - v.lane.x) || 1; put(v.x + s * v.w * .86, .75, v.z + v.L / 2 + .1, .7, [3.6, 1.6, .2], 1); } for (const v of far) for (const l of v.tails) put(v.x - l[0], l[1], v.z - l[2] + .1, l[3], [3, .28, .1], .8);
    for (const c of chunks) for (const l of c.userData.glows) { const z = c.position.z + l[2]; if (z < cz && z > cz - 480) put(l[0], l[1], z, l[3], l[4], l[5] === undefined ? .8 : (Math.floor(S.t * 7) % 9 === l[5] ? 1.5 : .35)); } for (const l of alpsLights) glows.put(l[0], l[1], S.z + l[2], l[3], l[4][0], l[4][1], l[4][2], .8); glows.end();
    wheels.update([...vs, ...far, ...rast.parked], S.z); F.uT.value = S.t % 1000; F.uWet.value = damp(F.uWet.value, .62 * (1 - S.tun) * (wx.w.snow > .5 ? .25 : clamp(wx.w.rain, .12, 1.25)) + S.wind * 1.2, S.wind > .3 ? 6 : .8, dt); F.uBlur.value = calm ? 0 : clamp(.25 + S.wind * .8 + (dead ? .9 : 0)) * f;
    const m = Math.floor(S.run + S.bonus); $('m').textContent = `${m} m`; $('b').textContent = `Rekord ${Math.max(best, m)} m`; $('x').textContent = S.combo > 1 ? `×${S.combo}` : ''; { const g = stage(S.st), a = S.st ? stage(S.st - 1).at : 0, r = Math.max(0, Math.ceil(g.at - S.run)), t = `${g.name} ${r} m`; if (S.zt !== t) { S.zt = t; $('zn').textContent = g.name; $('zm').textContent = `${r} m`; $('zb').style.transform = `scaleX(${clamp((S.run - a) / (g.at - a)).toFixed(3)})`; } }
  }
  function draw() { renderer.info.reset(); cam.layers.set(0); road.cam.layers.set(0); cam.layers.enable(1); hen.fp.visible && (hen.fp.visible = false, hen.fp.userData.v = 1); road.render(renderer, scene, cam); if (hen.fp.userData.v) hen.fp.visible = true, hen.fp.userData.v = 0; post.render(renderer, scene, cam); }

  reset(); for (let i = 0; i < 60; i++) sim(1 / 30); view(.03); renderer.compile(scene, cam); draw();
  $('load').hidden = true; $('go').hidden = false; $('go').focus({ preventScroll: true });
  const frame = now => { requestAnimationFrame(frame); if (manual || S.paused) { last = now; return; } const raw = (now - last) / 1000; last = now; let dt = Math.min(raw, .05); acc += raw; if (raw > .25) { acc = cnt = 0; } else if (++cnt === 50) { const a = acc / 50; acc = cnt = 0; if (prevA && a > prevA * .93) { if (++fails >= 3) { q = top; off = true; prevA = 0; size(); } } else fails = 0; // hilft weniger Auflösung nicht, bremst der Bildschirm und nicht die Grafik
      if (gq.auto && a > .0195 && !off && q <= top * .66 && gq.lv < 2) { gq.set(gq.lv + 1); top = 0; prevA = fails = good = 0; size(); } else if (gq.auto && !off && a > .0195 && q > Math.min(.6, top * .6)) { prevA = a; q = Math.max(Math.min(.6, top * .6), q * .87); size(); good = 0; if (up) wait = Math.min(wait * 2, 128), up = false; } else { prevA = 0; good = a < .0178 ? good + 1 : 0; if (q < top && good >= wait) q = Math.min(top, q / .87), up = true, good = 0, size(); } } if (S.mode === 'over' && S.dead < .34) dt *= S.dead < .012 ? .08 : .3; const n = dt > .02 ? 2 : 1; for (let i = 0; i < n; i++) sim(dt / n); view(dt); draw(); };
  requestAnimationFrame(frame);
  // Prüfzugang für Tests: Zeit von Hand weiterschalten
  window.huhn = { gq, wx, stau, view, draw, post, road, rain, puffs, glows, drops, hen, chunks, wheels, alps, key, beams, S, vs, lanes, renderer, cam, scene, go, press, spawn, kill, get q() { return q; }, set q(v) { q = v; size(); }, sim, hold(on = true) { manual = on; last = performance.now(); }, tick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) { sim(dt); view(dt); } draw(); } };
}
const LCOL = 0xfff0d8;
boot().catch(e => { console.error(e); $('load').hidden = false; $('load').textContent = 'Das Spiel konnte nicht starten. Es braucht einen Browser mit WebGL 2.'; });
