// Dünne Schicht über WebGL 2: Matrizen, Programme, Netze
export const mat4 = {
  persp(o, fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); o.fill(0); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(o, r, t, n, f) { o.fill(0); o[0] = 1 / r; o[5] = 1 / t; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  mul(o, a, b) { for (let c = 0; c < 4; c++) { const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3]; for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[r + 4] * y + a[r + 8] * z + a[r + 12] * w; } return o; },
  // Lage aus Position, Drehung (YXZ) und Massstab
  trs(o, x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) {
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
    o[0] = (c * e + d * f * b) * sx; o[1] = a * f * sx; o[2] = (c * f * b - d * e) * sx; o[3] = 0; o[4] = (d * e * b - c * f) * sy; o[5] = a * e * sy; o[6] = (d * f + c * e * b) * sy; o[7] = 0; o[8] = a * d * sz; o[9] = -b * sz; o[10] = a * c * sz; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
  },
  // Umkehrung einer starren Lage (nur Drehung und Verschiebung)
  rigidInv(o, m) { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[j * 4 + i] = m[i * 4 + j]; o[3] = o[7] = o[11] = 0; for (let i = 0; i < 3; i++) o[12 + i] = -(m[i * 4] * m[12] + m[i * 4 + 1] * m[13] + m[i * 4 + 2] * m[14]); o[15] = 1; return o; },
  look(o, e, d) { const l = Math.hypot(d[0], d[1], d[2]), z = [-d[0] / l, -d[1] / l, -d[2] / l], h = Math.hypot(z[2], z[0]) || 1, x = [z[2] / h, 0, -z[0] / h], y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]]; for (let i = 0; i < 3; i++) { o[i * 4] = x[i]; o[i * 4 + 1] = y[i]; o[i * 4 + 2] = z[i]; } o[3] = o[7] = o[11] = 0; o[12] = -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]); o[13] = -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]); o[14] = -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]); o[15] = 1; return o; },
};

// Programme werden gesammelt gestartet und erst beim ersten Gebrauch geprüft, so übersetzt der Treiber parallel
export class Program {
  constructor(gl, vs, fs, defs = '') {
    this.gl = gl; this.u = {}; const p = this.p = gl.createProgram(), head = `#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n${defs}\n`;
    this.sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, head + s); gl.compileShader(h); gl.attachShader(p, h); return h; });
    ['aP', 'aN', 'aC', 'aM', 'aU', 'iA', 'iB', 'iC'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
  }
  get ready() { const e = this.gl.getExtension('KHR_parallel_shader_compile'); return !e || this.gl.getProgramParameter(this.p, e.COMPLETION_STATUS_KHR); }
  use() {
    const gl = this.gl; if (!this.ok) {
      if (!gl.getProgramParameter(this.p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(this.sh.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(this.p));
      this.ok = true; const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(this.p, i).name.replace('[0]', ''); this.u[a] = gl.getUniformLocation(this.p, a); }
      for (const s of this.sh) gl.deleteShader(s);
    } gl.useProgram(this.p); return this.u;
  }
}

// Netzbauer. Ein Punkt: Ort, Normale, Farbe + Rauheit, Material (Metall, Leuchten, Art, Knochen), Bildkoordinate
export const M = (c, r = .8, o = {}) => ({ c: typeof c === 'number' ? hex(c) : c, r, m: 0, e: 0, k: 0, ...o });
export const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => Math.pow(v / 255, 2.2));
export const K = { PLAIN: 0, PAINT: 1, SIGN: 2, TILES: 3, GRAIN: 4, GRASS: 5, LEAF: 6, ROCK: 7, LAMP: 8, TAIL: 9, GLASS: 10 };
const FACES = { Z: [[0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], z: [[0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], X: [[1, 0, 0], [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], x: [[-1, 0, 0], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], Y: [[0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], y: [[0, -1, 0], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] };
export class Builder {
  constructor() { this.d = new Float32Array(1 << 16); this.i = []; this.n = 0; this.ox = this.oy = this.oz = 0; this.bone = 0; }
  v(x, y, z, nx, ny, nz, m, u = 0, w = 0, k = 1) {
    let o = this.n * 16, d = this.d; if (o + 16 > d.length) { this.d = new Float32Array(d.length * 2); this.d.set(d); d = this.d; } const c = m.c;
    d[o] = x + this.ox; d[o + 1] = y + this.oy; d[o + 2] = z + this.oz; d[o + 3] = nx; d[o + 4] = ny; d[o + 5] = nz; d[o + 6] = c[0] * k; d[o + 7] = c[1] * k; d[o + 8] = c[2] * k; d[o + 9] = m.r; d[o + 10] = m.m; d[o + 11] = m.e / 16; d[o + 12] = m.k; d[o + 13] = this.bone; d[o + 14] = u; d[o + 15] = w; return this.n++;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  // Viereck a b c d gegen den Uhrzeigersinn, uv = [u0, v0, u1, v1] mit v0 unten
  quad(a, b, c, d, m, uv = [0, 0, 0, 0]) {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = d[0] - a[0], Y = d[1] - a[1], Z = d[2] - a[2]; let nx = y * Z - z * Y, ny = z * X - x * Z, nz = x * Y - y * X; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const o = this.v(...a, nx, ny, nz, m, uv[0], uv[1]); this.v(...b, nx, ny, nz, m, uv[2], uv[1]); this.v(...c, nx, ny, nz, m, uv[2], uv[3]); this.v(...d, nx, ny, nz, m, uv[0], uv[3]); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // Quader um die Mitte; faces: Auswahl aus "xXyYzZ"
  box(x, y, z, sx, sy, sz, m, faces = 'xXyYzZ', ry = 0) {
    const a = sx / 2, b = sy / 2, c = sz / 2, C = ry ? Math.cos(ry) : 1, S = ry ? Math.sin(ry) : 0;
    for (const f of faces) { const F = FACES[f], n = F[0], o = this.n; for (let q = 1; q < 5; q++) { const e = F[q]; this.v(x + e[0] * a * C + e[2] * c * S, y + e[1] * b, z - e[0] * a * S + e[2] * c * C, n[0] * C + n[2] * S, n[1], n[2] * C - n[0] * S, m); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  }
  // Gitter aus Ringen gleicher Punktzahl mit weichen Normalen; mat ist ein Material oder (i, j) => Material
  loft(rings, mat, { closed = false, inside = false, up = false, uv = null, shade = null } = {}) {
    const R = rings.length, S = rings[0].length, N = new Float64Array(R * S * 3), g = (i, j) => rings[i][closed ? j % S : j], J = closed ? S : S - 1;
    // Aussenseite selbst bestimmen: Normalen zeigen vom Schwerpunkt weg (oder hin, wenn inside)
    const mid = [0, 0, 0]; for (const r of rings) for (const p of r) for (let k = 0; k < 3; k++) mid[k] += p[k] / R / S; let flip = false;
    let nx = 0, ny = 0, nz = 0; const f = (i, j) => { const a = g(i, j), b = g(i, j + 1), c = g(i + 1, j + 1), d = g(i + 1, j), x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2], X = d[0] - b[0], Y = d[1] - b[1], Z = d[2] - b[2]; nx = y * Z - z * Y; ny = z * X - x * Z; nz = x * Y - y * X; return a; };
    let out = 0; for (let i = 0; i < R - 1; i++) for (let j = 0; j < J; j++) { const p = f(i, j); out += up ? ny : nx * (p[0] - mid[0]) + ny * (p[1] - mid[1]) + nz * (p[2] - mid[2]); } flip = (out < 0) !== inside;
    const put = (p, q, w) => { const o = (p * S + (closed ? q % S : q)) * 3; N[o] += nx * w; N[o + 1] += ny * w; N[o + 2] += nz * w; };
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < J; j++) { f(i, j); const w = (flip ? -1 : 1) / Math.sqrt(Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); put(i, j, w); put(i, j + 1, w); put(i + 1, j + 1, w); put(i + 1, j, w); }
    const fn = typeof mat === 'function', maps = new Map(), get = (i, j, m) => { let c = maps.get(m); if (!c) maps.set(m, c = new Int32Array(R * (S + 1)).fill(-1)); const k = i * (S + 1) + j; if (c[k] < 0) { const o = (i * S + (closed ? j % S : j)) * 3, l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1, p = g(i, j), t = uv ? uv(i, j) : null; c[k] = this.v(p[0], p[1], p[2], N[o] / l, N[o + 1] / l, N[o + 2] / l, m, t ? t[0] : 0, t ? t[1] : 0, shade ? shade(i, j) : 1); } return c[k]; };
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < J; j++) { const m = fn ? mat(i, j) : mat; if (!m) continue; const a = get(i, j, m), b = get(i, j + 1, m), c = get(i + 1, j + 1, m), d = get(i + 1, j, m); flip ? this.i.push(a, c, b, a, d, c) : this.i.push(a, b, c, a, c, d); }
    return { rings, N, S };
  }
  // Rohr oder Kegel zwischen zwei Punkten
  cyl(a, b, r0, r1, n, m, caps = true) {
    let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d); d = d.map(v => v / l); const h = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let u = cross(d, h); const q = Math.hypot(...u); u = u.map(v => v / q); const w = cross(d, u), o = this.n;
    for (let i = 0; i <= n; i++) { const t = i / n * 6.28319, c = Math.cos(t), s = Math.sin(t), x = u[0] * c + w[0] * s, y = u[1] * c + w[1] * s, z = u[2] * c + w[2] * s; this.v(a[0] + x * r0, a[1] + y * r0, a[2] + z * r0, x, y, z, m); this.v(b[0] + x * r1, b[1] + y * r1, b[2] + z * r1, x, y, z, m); if (i < n) { const k = o + i * 2; this.i.push(k, k + 2, k + 3, k, k + 3, k + 1); } }
    if (caps) for (const [p, r, s] of [[a, r0, -1], [b, r1, 1]]) { if (r < .001) continue; const c = this.v(...p, d[0] * s, d[1] * s, d[2] * s, m); for (let i = 0; i <= n; i++) { const t = i / n * 6.28319, C = Math.cos(t), S = Math.sin(t); this.v(p[0] + (u[0] * C + w[0] * S) * r, p[1] + (u[1] * C + w[1] * S) * r, p[2] + (u[2] * C + w[2] * S) * r, d[0] * s, d[1] * s, d[2] * s, m); if (i < n) s > 0 ? this.i.push(c, c + 1 + i, c + 2 + i) : this.i.push(c, c + 2 + i, c + 1 + i); } }
  }
  ball(x, y, z, rx, ry, rz, m, n = 10, k = 7) { const R = []; for (let i = 0; i <= k; i++) { const a = i / k * Math.PI, r = []; for (let j = 0; j < n; j++) { const b = j / n * 6.28319; r.push([x + Math.sin(a) * Math.cos(b) * rx, y + Math.cos(a) * ry, z + Math.sin(a) * Math.sin(b) * rz]); } R.push(r); } this.loft(R, m, { closed: true }); }
  mesh(gl) {
    const n = this.n, D = this.d, buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), b = new Int8Array(buf), c = new Uint8Array(buf), by = x => x <= 0 ? 0 : x >= 1 ? 255 : Math.round(x * 255);
    for (let i = 0; i < n; i++) { const o = i * 16, p = i * 8, q = i * 32; f[p] = D[o]; f[p + 1] = D[o + 1]; f[p + 2] = D[o + 2]; for (let k = 0; k < 3; k++) b[q + 12 + k] = Math.round(D[o + 3 + k] * 127); for (let k = 0; k < 3; k++) c[q + 16 + k] = by(Math.sqrt(Math.max(0, D[o + 6 + k]))); c[q + 19] = by(D[o + 9]); c[q + 20] = by(D[o + 10]); c[q + 21] = by(D[o + 11]); c[q + 22] = D[o + 12]; c[q + 23] = D[o + 13]; f[p + 6] = D[o + 14]; f[p + 7] = D[o + 15]; }
    return new Mesh(gl, buf, n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i));
  }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export class Mesh {
  constructor(gl, data, index) {
    this.gl = gl; this.count = index.length; this.type = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; this.bytes = index.BYTES_PER_ELEMENT;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const at = (i, n, t, norm, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, 32, o); };
    at(0, 3, gl.FLOAT, false, 0); at(1, 3, gl.BYTE, true, 12); at(2, 4, gl.UNSIGNED_BYTE, true, 16); at(3, 4, gl.UNSIGNED_BYTE, false, 20); at(4, 2, gl.FLOAT, false, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); gl.bindVertexArray(null);
  }
  // Exemplare: je 12 Zahlen (Ort + Drehung, Farbe + Variante, Massstab x, Massstab yz, Radwinkel, Bremslicht)
  instanced(max) {
    const gl = this.gl; this.inst = new Float32Array(max * 12); this.num = 0; this.ib = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, this.inst.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(5 + i, 1); } gl.bindVertexArray(null); return this;
  }
  add(x, y, z, ry, r, g, b, skin, sx, syz, spin, brake) { let o = this.num * 12; const a = this.inst; if (o >= a.length) return; this.num++; a[o++] = x; a[o++] = y; a[o++] = z; a[o++] = ry; a[o++] = r; a[o++] = g; a[o++] = b; a[o++] = skin; a[o++] = sx; a[o++] = syz; a[o++] = spin; a[o] = brake; }
  upload() { if (!this.num) return; const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.inst, 0, this.num * 12); }
  draw(start = 0, count = this.count) { const gl = this.gl; gl.bindVertexArray(this.vao); if (this.inst) { if (this.num) gl.drawElementsInstanced(gl.TRIANGLES, this.count, this.type, 0, this.num); } else gl.drawElements(gl.TRIANGLES, count, this.type, start * this.bytes); }
}
