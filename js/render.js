import {wheelTypes} from './detail.js';
import { makeTrain } from './train.js';
// Darstellung: baut alles auf, wählt die Stufe und zeichnet ein Bild mit wenigen Aufrufen
import { Program, Mesh, mat4 } from './gl.js';
import * as S from './shaders.js';
import { makeCars, PARTS, PAINTS, TRUCK_PAINTS } from './cars.js';
import { makeWorld, makeAlps, makeGrain, BLOCK, BLOCKS } from './world.js';
import { makeChicken, makeBeak, Rig } from './chicken.js';
import { drawAtlas } from './atlas.js';
import { LAP, REST } from './route.js';
import { HEAPS } from './game.js';
import { clamp, lerp, smooth, rng } from './util.js';

// Stufen: Bildpunkte, Pixeldichte, Kantenglättung, Spiegelung, Schattenkarte, Scheinwerfer, Sichtweite, Regen, Teilchen
export const TIERS = [
  { name: 'Sparsam', px: .62e6, dpr: 1.5, aa: 0, mir: 0, sh: 0, nl: 4, far: 330, rain: 380, parts: 130, bloom: 0, lod: 22 },
  { name: 'Mittel', px: 1.2e6, dpr: 2, aa: 0, mir: .36, sh: 1024, nl: 4, far: 430, rain: 800, parts: 280, bloom: 4, lod: 38 },
  { name: 'Hoch', px: 2.5e6, dpr: 2, aa: 4, mir: .5, sh: 2048, nl: 8, far: 540, rain: 1500, parts: 520, bloom: 5, lod: 60, lens: 1 },
  { name: 'Ultra', px: 6.5e6, dpr: 2.5, aa: 4, mir: .75, sh: 3072, nl: 8, far: 600, rain: 2400, parts: 900, bloom: 6, lod: 110, lens: 1 },
];
const MAXP = 900;
// Kamera im Fahrzeug: dann zeichnen wir es nicht
const within = (v, c) => Math.abs(v.x - c.x) < (v.w || 1) + .12 && Math.abs(v.z - c.z) < v.L / 2 + .25 && c.y < (v.truck ? 3.9 : v.kind === 'ambulanz' ? 2.94 : v.kind === 'van' ? 2.4 : 1.75);

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', desynchronized: false }); if (!gl) throw Error('WebGL 2 fehlt');
    this.canvas = canvas; this.float = !!gl.getExtension('EXT_color_buffer_float'); this.half = !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('KHR_parallel_shader_compile'); this.canHDR = this.float || this.half;
    this.tier = -1; this.scale = 1; this.sets = []; this.empty = gl.createVertexArray(); this.vp = new Float32Array(16); this.vpm = new Float32Array(16); this.view = new Float32Array(16); this.proj = new Float32Array(16); this.cam = new Float32Array(16); this.sm = new Float32Array(16); this.t0 = new Float32Array(16); this.t1 = new Float32Array(16); this.rot = new Float32Array(9);
    this.lights = new Float32Array(32); this.boxes = new Float32Array(32); this.rig = new Rig(); this.fpM = new Float32Array(16 * 11); this.rt = new Float32Array(3); this.up = new Float32Array(3); this.trainX = 160; this.near = []; this.calls = 0;
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 1);
  }
  // Programme einer Stufe; schon beim Laden angestossen, damit der Treiber nebenher übersetzt
  programs(t) {
    if (this.sets[t]) return this.sets[t]; const gl = this.gl, T = TIERS[t], hdr = T.bloom > 0, d = `#define NL ${T.nl}\n${hdr ? '#define HDR\n' : ''}${T.mir ? '#define MIRROR\n' : ''}${T.sh ? '#define SHADOW\n' : ''}${T.lens ? '#define LENS\n' : ''}`, P = (v, f) => new Program(gl, v, f, d);
    const o = { solid: P(S.VS_SOLID, S.FS_SOLID), road: P(S.VS_ROAD, S.FS_ROAD), sky: P(S.VS_FULL, S.FS_SKY), glow: P(S.VS_GLOW, S.FS_GLOW), part: P(S.VS_PART, S.FS_PART), rain: P(S.VS_RAIN, S.FS_RAIN) };
    if (T.sh) o.depth = P(S.VS_SOLID, S.FS_DEPTH); if (hdr) { o.down = P(S.VS_FULL, S.FS_DOWN); o.upp = P(S.VS_FULL, S.FS_UP); o.comp = P(S.VS_FULL, S.FS_COMP); } return this.sets[t] = o;
  }
  ready(t) { return Object.values(this.programs(t)).every(p => p.ready); }

  // Aufbau in kleinen Schritten, dazwischen darf der Browser atmen
  async build(tier, pause) {
    const gl = this.gl, dens = tier > 0; this.programs(tier); this.noise = this.makeNoise(); await pause();
    this.atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, drawAtlas()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); this.aniso(4); await pause();
    this.world = makeWorld(gl, dens ? 1 : .55); await pause(); this.alps = makeAlps(gl, dens ? 200 : 110, dens ? 36 : 20); this.train = makeTrain(gl); this.grain = makeGrain(gl); await pause();
    this.cars = makeCars(gl); await pause(); this.hen = makeChicken(gl, Math.min(tier, 2)); this.beak = makeBeak(gl); await pause();
    // Strasse: grosses Viereck und Platz der Raststätte
    const R0 = REST[0], R1 = REST[1], v = [-9.45, 1, 25, 23.2, 1, 25, 23.2, 1, -620, -9.45, 1, 25, 23.2, 1, -620, -9.45, 1, -620], q = [[-8.9, R0 - 1], [-9.5, R0 - 1], [-13.5, R0 + 26], [-14, R0 + 44], [-47, R0 + 44], [-47, R1 - 34], [-14, R1 - 34], [-13.5, R1 - 26], [-9.5, R1 + 1], [-8.9, R1 + 1]];
    for (let i = 0; i < 4; i++) { const a = q[i === 0 ? 0 : i], b = q[i + 1], c = q[8 - i], d = q[9 - i]; for (const p of [a, b, c, a, c, d]) v.push(p[0], 0, -p[1]); }
    this.roadN = v.length / 3; this.road = gl.createVertexArray(); gl.bindVertexArray(this.road); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const inst = (n, k) => { const a = new Float32Array(n * k * 4), vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < k; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, k * 16, i * 16); gl.vertexAttribDivisor(i, 1); } return { a, vao, b, n: 0, max: n, k }; };
    this.glows = inst(420, 2); this.parts = inst(MAXP, 3); gl.bindVertexArray(null); this.setTier(tier);
  }
  aniso(n) { const gl = this.gl, e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, n); }
  // Kachelbares Rauschen: Höhe, Ableitungen (für Relief) und feines Korn
  makeNoise() {
    const gl = this.gl, N = 256, h = new Float32Array(N * N), r = rng(77); let amp = .5, sum = 0;
    for (let f = 8; f <= 128; f *= 2) { const g = Float32Array.from({ length: f * f }, r), s = N / f; for (let y = 0; y < N; y++) { const v = y / s, j = Math.floor(v), b = v - j, c = b * b * (3 - 2 * b), j0 = j % f * f, j1 = (j + 1) % f * f; for (let x = 0; x < N; x++) { const u = x / s, i = Math.floor(u), a = u - i, w = a * a * (3 - 2 * a), i1 = (i + 1) % f; h[y * N + x] += amp * ((g[j0 + i] * (1 - w) + g[j0 + i1] * w) * (1 - c) + (g[j1 + i] * (1 - w) + g[j1 + i1] * w) * c); } } sum += amp; amp *= .62; }
    const d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, v = h[i] / sum, dx = (h[y * N + (x + 1) % N] - h[i]) / sum, dy = (h[(y + 1) % N * N + x] - h[i]) / sum; d[i * 4] = clamp((v - .5) * 1.5 + .5) * 255; d[i * 4 + 1] = clamp(.5 + dx * 5) * 255; d[i * 4 + 2] = clamp(.5 + dy * 5) * 255; d[i * 4 + 3] = r() * 255; }
    // Grün trägt zugleich ein versetztes zweites Rauschen: Ableitungen mitteln sich dazu im Grossen auf 0.5
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); this.aniso(4); return t;
  }

  // ---- Bildgrössen und Zielpuffer
  setTier(t) { if (!this.canHDR) t = 0; if (t !== this.tier) { this.tier = t; this.T = TIERS[t]; this.P = this.programs(t); this.w = 0; if (this.shT) { this.gl.deleteTexture(this.shT); this.gl.deleteFramebuffer(this.shF); this.shT = null; } } this.resize(); }
  resize() {
    const W = innerWidth || 1280, H = innerHeight || 720, T = this.T; if (!T) return; const k = Math.min(devicePixelRatio || 1, T.dpr, Math.sqrt(T.px / (W * H))) * this.scale, w = Math.max(160, Math.round(W * k)), h = Math.max(160, Math.round(H * k)); if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h; const gl = this.gl; for (const f of this.bufs || []) { gl.deleteFramebuffer(f.f); if (f.t) gl.deleteTexture(f.t); if (f.r) f.r.forEach(r => gl.deleteRenderbuffer(r)); } this.bufs = []; if (!T.bloom) return;
    const IF = this.float ? gl.R11F_G11F_B10F : gl.RGBA16F, F = this.float ? gl.RGB : gl.RGBA; this.IF = IF;
    const tex = (w, h, mips) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (mips) gl.texStorage2D(gl.TEXTURE_2D, 5, IF, w, h); else gl.texImage2D(gl.TEXTURE_2D, 0, IF, w, h, 0, F, gl.HALF_FLOAT, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const buf = (w, h, depth, mips) => { w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); const o = { w, h, f: gl.createFramebuffer(), t: tex(w, h, mips) }; gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); o.r = [r]; } this.bufs.push(o); return o; };
    this.main = buf(w, h, !T.aa); this.ms = null;
    if (T.aa) { const max = gl.getInternalformatParameter(gl.RENDERBUFFER, IF, gl.SAMPLES), n = Math.min(T.aa, max?.[0] || 0), o = { w, h, f: gl.createFramebuffer(), r: [gl.createRenderbuffer(), gl.createRenderbuffer()] }; gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); [[IF, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([f, a], i) => { gl.bindRenderbuffer(gl.RENDERBUFFER, o.r[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, o.r[i]); }); this.bufs.push(o); this.ms = o; }
    this.mir = buf(w * T.mir, h * T.mir, true, true); this.bl = []; for (let i = 0, a = w / 2, b = h / 2; i < T.bloom && b > 4; i++, a /= 2, b /= 2) this.bl.push(buf(a, b));
    if (!this.shT && T.sh) { this.shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, T.sh, T.sh); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ---- Zustand eines Bildes einsammeln. f: { g, wx, cam, fp, dead, parts, dt, blur, wetLens, fade, vp }
  collect(f) {
    const { g, cam } = f, off = this.off = Math.floor(g.run / LAP) * LAP, cz = cam.z + off, C = this.cars, T = this.T, add = (v, x, ry, brake) => {
      const z = v.z + off, d = cz - z; if (d > T.far + 10 || d < -26 || within(v, cam)) return; const near = Math.abs(d) - v.L / 2 < T.lod ? 0 : 1, c = v.kind === 'polizei' ? [.94,.96,1] : v.kind === 'tesla' ? [.56,.022,.035] : v.truck || v.kind === 'lkw' || v.kind === 'bus' ? (v.kind === 'bus' ? [1, .63, .002] : TRUCK_PAINTS[Math.floor(v.tint * TRUCK_PAINTS.length)]) : PAINTS[Math.floor(v.tint * PAINTS.length)], y = v.v > 1 ? Math.sin(g.t * 9 + v.tint * 60) * .006 : 0;
      C[v.kind][near].add(x, y, z, ry, c[0], c[1], c[2], (v.kind === "polizei" || v.kind === "ambulanz") ? Math.sin(g.t * Math.PI * 4) : v.skin || 0, 1, 1, 0, brake + 2 * (v.plate ?? (Math.floor(v.tint * 64) || 0))); const s = Math.cos(ry), sin = Math.sin(ry); for (const w of PARTS[v.kind].wheels) C[near===0 ? (wheelTypes[v.kind] || 'wheel') : 'wheel'][near].add(x + (w[0]+.026*Math.sign(w[0])) * s + w[2]*sin, w[1], z + w[2] * s - w[0]*sin, ry, 1, 1, 1, 0, w[0] < 0 ? -w[3] : w[3], w[1], v.spin / w[1] * 1, 0);
    };
    for (const k in C) C[k][0].num = C[k][1].num = 0; const G = this.glows; G.n = 0; const put = (x, y, z, s, r, gg, b) => { if (G.n >= G.max) return; const o = G.n++ * 8, a = G.a; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = s; a[o + 4] = r; a[o + 5] = gg; a[o + 6] = b; };
    const near = this.near; near.length = 0; const day = .45 + .55 * f.wx.dark;
    for (const v of g.cars) { add(v, v.x, v.steer, v.brake || (v.v < .3 ? .6 : 0) ? 1 : 0); near.push(v); const z = v.z + off; if (z > cz + 12 || within(v, cam)) continue; if (v.kind === 'polizei' || v.kind === 'ambulanz') {
        const rescue = v.kind === 'ambulanz';
        const pulse=Math.sin(g.t*Math.PI*4), side=Math.sign(pulse);
        const brightness=Math.abs(pulse)*smooth(145,65,cz-z);
        put(v.x+side*(rescue?.83:.48),rescue?2.81:1.61,z+(rescue?1.26:0),1.26,.015*brightness,.57*brightness,5.8*brightness);
        put(v.x+side*.26,rescue?.87:.56,z+(rescue?3.16:2.37),.56,0,.36*brightness,3*brightness);
      }
      const L = PARTS[v.kind].lamp, d = cz - z - L[2], k = smooth(.3, 6, d) * day * lerp(.14, .8, smooth(4, 22, d)); if (d > T.far) continue; for (const s of L[0] ? [-1, 1] : [1]) { put(v.x + Math.sin(v.steer)*L[2] + s * L[0], L[1], z + L[2] + .05, L[3] * .8, 4.4 * k, 3.8 * k, 2.9 * k); if (d < 160) put(v.x + s * L[0], L[1], z + L[2] + .3, v.truck ? 3.4 : 2.7, .55 * k, .46 * k, .34 * k); } if (v.tx !== null && Math.abs(v.tx - v.x) > .05 && Math.floor(g.t * 3.2) % 2 === 0) { const s = Math.sign(v.tx - v.x); put(v.x + s * v.w * .88, .75, z + v.L / 2 + .1, .75, 5, 2, .2); } }
    for (const v of g.far) { add(v, v.x, Math.PI, 0); const z = v.z + off, L = PARTS[v.kind].tail, d = cz - z; if (d > 0 && d < T.far) for (const s of [-1, 1]) put(v.x + s * L[0], L[1], z - L[2] + .05, L[3] * 1.1, 2.6 * day, .16, .05); }
    // Parkierte Fahrzeuge der Raststätte
    const p = g.lapPos; if (p > REST[0] - T.far && p < REST[1] + 20) for (const v of PARKED) add(v, v.x, v.ry, 0);
    for (const k in C) { C[k][0].upload(); C[k][1].upload(); }
    // Scheinwerfer der nächsten Fahrzeuge und Standflächen
    near.sort((a, b) => b.z + b.L / 2 - a.z - a.L / 2); const L = this.lights; L.fill(0); let n = 0; for (const v of near) { const z = v.z + off, P = PARTS[v.kind].lamp, d = cz - z - v.L / 2; if (d < -1.2 || d > 90 || n >= T.nl) continue; const w = smooth(90, 55, d) * smooth(-1.2, 0, d) * (.55 + .65 * f.wx.dark); for (const s of P[0] ? [-1, 1] : [1]) if (n < T.nl) L.set([v.x + s * P[0], P[1], z + P[2], w * (P[0] ? 1 : 1.5)], n++ * 4); }
    near.sort((a, b) => Math.max(0, Math.abs(a.z - g.z) - a.L / 2) - Math.max(0, Math.abs(b.z - g.z) - b.L / 2)); const B = this.boxes; B.fill(0); for (let i = 0; i < 8; i++) { const v = near[i]; if (v) B.set([v.x, v.z + off, v.w, v.L / 2], i * 4); else B[i * 4 + 1] = 1e5; }
    // Leuchten der Kulisse
    const i0 = Math.floor(-(cz + 5) / BLOCK), i1 = Math.floor((-cz + T.far) / BLOCK); this.i0 = i0; this.i1 = i1; const wd = .3 + .7 * f.wx.dark; for (let i = i0; i <= i1; i++) { const lap = Math.floor(i / BLOCKS), a = this.world.glows[((i % BLOCKS) + BLOCKS) % BLOCKS], o = -lap * LAP; for (let j = 0; j < a.length; j += 7) { const z = a[j + 2] + o; if (z < cz && cz - z < T.far) put(a[j], a[j + 1], z, a[j + 3], a[j + 4] * wd, a[j + 5] * wd, a[j + 6] * wd); } }
    this.up2(G); const R = this.grain; R.num = 0; const lap = Math.floor((g.run + 300) / LAP), oz = off - lap * LAP; HEAPS.forEach((h, i) => { if (g.heaps[i] && cz + h.at - oz > -5 && cz + h.at - oz < 150) R.add(h.x, 0, oz - h.at, i, 1, 1, 1, 0, 1, 1, 0, 0); }); R.upload();
    // Während der Anfahrt einmal sicher im Sichtfeld kreuzen.
    const approach = g.mode==='run' && g.lapPos>=98 && g.lapPos<150;
    if (approach && !this.crossing) this.trainX=58;
    this.crossing=approach;
    this.trainX -= 20 * f.dt; if (this.trainX < -420) this.trainX = 260 + 300 * Math.random(); this.train.num = 0; for (const o of [0, -LAP]) if ((g.mode==='intro' || this.crossing || g.mode==='over') && Math.abs(o - 150 - cz) < T.far && this.trainX < 200 && !this.train.num) this.train.add(this.trainX, 0, o - 150, 0, 1, 1, 1, 0, 1, 1, 0, 0); this.train.upload();
    // Teilchen
    const Q = this.parts; Q.n = Math.min(f.parts.n, Q.max); Q.a.set(f.parts.a.subarray(0, Q.n * 12)); for (let i = 0; i < Q.n; i++) Q.a[i * 12 + 2] += off; this.up2(Q);
  }
  up2(o) { if (!o.n) return; const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.a, 0, o.n * o.k * 4); }

  common(u, f) {
    const gl = this.gl, w = f.wx, p = w.pal, c = this.c; if (u.uCam) gl.uniform3f(u.uCam, c[0], c[1], c[2]); for (const [n, k] of UN) if (u[n]) gl.uniform3fv(u[n], p[k]);
    if (u.uSunD) gl.uniform3fv(u.uSunD, SUN); if (u.uKeyD) gl.uniform3fv(u.uKeyD, KEY); if (u.uW) gl.uniform4f(u.uW, w.now.night, w.now.snow, w.wet, w.flash); if (u.uDen) gl.uniform1f(u.uDen, p.den); if (u.uT) gl.uniform1f(u.uT, f.g.t % 3600); if (u.uDark) gl.uniform1f(u.uDark, w.dark); if (u.uExp) gl.uniform1f(u.uExp, 1.18 + .45 * w.now.night - .12 * w.now.dawn);
    if (u.uL) gl.uniform4fv(u.uL, this.lights, 0, this.T.nl * 4); if (u.uS) gl.uniform4f(u.uS, f.g.x, f.g.y - f.g.ground, f.g.z + this.off, f.fp && !f.dead ? .75 : 1); if (u.tN) gl.uniform1i(u.tN, 0); if (u.tA) gl.uniform1i(u.tA, 1); if (u.tS) { gl.uniform1i(u.tS, 2); gl.uniformMatrix4fv(u.uSM, false, this.sm); gl.uniform1f(u.uSP, 1 / this.T.sh); } if (u.uRt) { gl.uniform3fv(u.uRt, this.rt); gl.uniform3fv(u.uUp, this.up); }
  }
  // Alle festen Körper: Huhn, Fahrzeuge, Kulisse von vorn nach hinten
  solids(P, vp, f, pass) {
    const gl = this.gl, u = P.use(), M = this; gl.uniformMatrix4fv(u.uVP, false, vp); if (pass !== 1) this.common(u, f); const mode = m => gl.uniform1i(u.uMode, m), fp = v => { if (u.uFP) gl.uniform1i(u.uFP, v); };
    mode(2); fp(1); if (f.showHen || pass === 1 && !f.fp || pass === 2) { gl.uniformMatrix4fv(u.uB, false, this.rig.m); this.hen.draw(); M.calls++; }
    if (pass === 1 && f.fp) { gl.uniformMatrix4fv(u.uB, false, this.rig.m); this.hen.draw(); M.calls++; }
    if (f.fp && pass === 0) { gl.uniformMatrix4fv(u.uB, false, this.fpM); this.beak.draw(); M.calls++; } fp(0);
    mode(1); for (const k in this.cars) for (const m of this.cars[k]) if (m.num) { m.draw(); M.calls++; } if (this.grain.num) { this.grain.draw(); M.calls++; } if (this.train.num && pass !== 1) { this.train.draw(); M.calls++; }
    mode(0); gl.vertexAttrib4f(5, 0, 0, 0, 0); const W = this.world, far = pass === 1 ? this.i0 : pass === 2 ? Math.min(this.i1, this.i0 + 5) : this.i1; let i = this.i0; while (i <= far) { const lap = Math.floor(i / BLOCKS), a = i - lap * BLOCKS, n = Math.min(BLOCKS - a, far - i + 1); gl.uniform1f(u.uZ, -lap * LAP); W.mesh.draw(W.start[a], W.start[a + n] - W.start[a]); M.calls++; i += n; }
    if (pass !== 1) { gl.uniform1f(u.uZ, this.c[2]); this.alps.draw(); M.calls++; }
  }
  full(P) { const gl = this.gl; gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); this.calls++; }
  tex(i, t, k) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }
  sky(f, mirror) { const gl = this.gl, u = this.P.sky.use(), r = this.rot, b = f.wx.bolt; this.common(u, f); gl.uniformMatrix3fv(u.uR, false, mirror ? r.map((v, i) => i % 3 === 1 ? -v : v) : r); gl.uniform2f(u.uTan, this.tan[0], this.tan[1]); gl.uniform4f(u.uBolt, f.wx.boltX || 0, b > 0 ? clamp(b / .15) : 0, f.wx.seed || 0, 0); gl.uniform1f(u.uFogK, Math.max(f.wx.now.fog, f.wx.now.snow * .8)); this.full(); }
  glow(f, vp, mir) { const gl = this.gl, G = this.glows; if (!G.n) return; const u = this.P.glow.use(); this.common(u, f); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1f(u.uMir, mir); gl.uniform1f(u.uPx, this.tan[1] * 2.2 / this.h); gl.uniform1f(u.uK, mir ? f.wx.wet * .9 : 1); gl.bindVertexArray(G.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, G.n); this.calls++; }

  render(f) {
    const gl = this.gl, T = this.T, cam = f.cam; this.calls = 0; this.collect(f); const { w, h } = this, c = this.c = [cam.x, cam.y, cam.z + this.off], asp = w / h; const ty = Math.tan(cam.fov * Math.PI / 360); this.tan = [ty * asp, ty];
    mat4.trs(this.cam, c[0], c[1], c[2], cam.rx, cam.ry, cam.rz); mat4.rigidInv(this.view, this.cam); mat4.persp(this.proj, cam.fov * Math.PI / 180, asp, .045, 4200); mat4.mul(this.vp, this.proj, this.view); const m = this.cam; this.rt.set([m[0], m[1], m[2]]); this.up.set([m[4], m[5], m[6]]); this.rot.set([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]);
    // Huhn und Schnabel
    const g = f.g, r = this.rig; r.update({ ...f.hen, z: f.hen.z + this.off }, g.phase, f.dead ? 0 : Math.hypot(g.vz,g.vx), g.air, g.t, f.dt, Math.atan2(g.vx, Math.max(1,-g.vz)), f.dead); if (f.fp) mat4.mul(this.fpM, this.cam, mat4.trs(this.t0, f.beak[0], f.beak[1], f.beak[2], 0, 0, f.beak[3], f.beak[4]));
    this.tex(0, this.noise); this.tex(1, this.atlas); gl.disable(gl.BLEND); gl.depthMask(true);
    if (T.sh) { // Schattenkarte rund ums Huhn
      const R = 9, X = g.x + 1, Z = g.z + this.off - 4.5; mat4.look(this.t0, [X + KEY[0] * 20, KEY[1] * 20, Z + KEY[2] * 20], KEY.map(v => -v)); const px = 2 * R / T.sh; this.t0[12] = Math.round(this.t0[12] / px) * px; this.t0[13] = Math.round(this.t0[13] / px) * px; mat4.mul(this.sm, mat4.ortho(this.t1, R, R, 4, 40), this.t0);
      this.tex(2, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF); gl.viewport(0, 0, T.sh, T.sh); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); this.solids(this.P.depth, this.sm, f, 1); gl.disable(gl.POLYGON_OFFSET_FILL); this.tex(2, this.shT);
    }
    if (T.mir) { // Spiegelbild der Szene an der Fahrbahn
      const b = this.mir; this.vpm.set(this.vp); for (let i = 4; i < 8; i++) this.vpm[i] *= -1; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const y = c[1]; c[1] = -y; this.solids(this.P.solid, this.vpm, f, 2); this.sky(f, true); c[1] = y;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); this.glow(f, this.vpm, 0); gl.disable(gl.BLEND); gl.depthMask(true); this.tex(3, b.t); gl.generateMipmap(gl.TEXTURE_2D);
    }
    const out = T.bloom ? this.ms || this.main : null; gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.solids(this.P.solid, this.vp, f, 0);
    { const u = this.P.road.use(); this.common(u, f); gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniform1f(u.uCz, c[2]); gl.uniform4fv(u.uC, this.boxes); gl.uniform1f(u.uFar, T.far); gl.uniform4f(u.uBl, f.blood[0], f.blood[1] + this.off, f.blood[2], 0); if (u.uRes) gl.uniform2f(u.uRes, w, h); if (u.tR) gl.uniform1i(u.tR, 3); gl.bindVertexArray(this.road); const p = g.lapPos; gl.uniform1f(u.uZ, p > REST[1] + 60 ? -LAP : 0); gl.drawArrays(gl.TRIANGLES, 0, this.roadN); this.calls++; }
    this.sky(f, false);
    // Durchsichtiges
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (!T.mir) { gl.blendFunc(gl.ONE, gl.ONE); this.glow(f, this.vp, 1); }
    if (this.parts.n) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); const u = this.P.part.use(); this.common(u, f); gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.bindVertexArray(this.parts.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.parts.n); this.calls++; }
    gl.blendFunc(gl.ONE, gl.ONE); this.glow(f, this.vp, 0);
    if (f.wx.fall > .02) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); const u = this.P.rain.use(); this.common(u, f); gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniform4f(u.uP, f.wx.snowing ? 1 : 0, Math.min(1, f.wx.fall), -g.vz * .5, 0); gl.bindVertexArray(this.empty); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(T.rain * Math.min(1, f.wx.fall / 1.2 + .2))); this.calls++; }
    gl.disable(gl.BLEND);
    if (T.bloom) this.post(f, w, h); gl.depthMask(true);
  }
  post(f, w, h) {
    const gl = this.gl, B = this.bl; gl.disable(gl.DEPTH_TEST);
    if (this.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    let u = this.P.down.use(); gl.uniform1i(u.tC, 0); let src = this.main; B.forEach((b, i) => { this.tex(0, src.t); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.uniform3f(u.uPx, 1 / src.w, 1 / src.h, i ? 0 : 1); this.full(); src = b; });
    u = this.P.upp.use(); gl.uniform1i(u.tC, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 2; i >= 0; i--) { const s = B[i + 1], b = B[i]; this.tex(0, s.t); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.uniform3f(u.uPx, 1 / s.w, 1 / s.h, .72); this.full(); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); u = this.P.comp.use(); this.common(u, f); this.tex(0, this.main.t); this.tex(4, B[0].t); gl.uniform1i(u.tC, 0); gl.uniform1i(u.tB, 4); gl.uniform4f(u.uF, f.blur, f.lens, w / h, 1); gl.uniform3f(u.uV, f.vp[0], f.vp[1], .022); this.full(); gl.enable(gl.DEPTH_TEST);
  }
}
const UN = [['uZen', 'zen'], ['uHor', 'hor'], ['uSunC', 'sun'], ['uCl', 'cl'], ['uCd', 'cd'], ['uKeyC', 'key'], ['uAmb', 'amb']], nrm = a => { const l = Math.hypot(...a); return new Float32Array(a.map(v => v / l)); };
const SUN = nrm([-.42, .075, -1]), KEY = Array.from(nrm([-.62, .78, .55]));
const PARKED = [['lkw', -22, 121, 0], ['lkw', -25.8, 124, 0], ['bus', -29.4, 122, 0], ['kombi', -31, 93, 1], ['limo', -31, 99.8, 1], ['suv', -31, 106.6, 1], ['van', -24.8, 79, 0]].map(([kind, x, p, r], i) => ({ kind, x, z: -REST[0] - p, ry: r ? Math.PI / 2 : 0, L: 6, v: 0, tint: (i * .37 + .1) % 1, skin: i % 3, spin: 0 }));
