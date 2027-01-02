import { M, K } from "./gl.js";
import { uv } from "./atlas.js";
const cream = M(0xfbf8ec, 0.32),
  wine = M(0x921528, 0.22),
  navy = M(0x143973, 0.19),
  sky = M(0xabc5d5, 0.35),
  silver = M(0xadb3bb, 0.33, { m: 0.65 }),
  chrome = M(0xe1deda, 0.17, { m: 0.78 }),
  black = M(0x121419, 0.22),
  rubber = M(0x19191c, 0.83),
  glass = M([0.018, 0.037, 0.055], 0.09, { k: K.GLASS }),
  white = M([1, 0.97, 0.87], 0.2, { e: 5 }),
  red = M(0xe31721, 0.34),
  tail = M([1, 0.03, 0.01], 0.3, { k: K.TAIL, e: 3 }),
  amber = M(0xff8c13, 0.25, { e: 1.1 }),
  sign = M([1, 1, 1], 0.45, { k: K.SIGN });
const sides = [-1, 1];
function line(b, a, c, r, m) {
  b.cyl(a, c, r, r, 6, m, false);
}
function circle(b, x, y, z, r, m, n = 14) {
  for (let j = 0; j < n; j++) {
    const p = (i) => [
      x + r * Math.cos((i * 6.283) / n),
      y + r * Math.sin((i * 6.283) / n),
      z,
    ];
    line(b, p(j), p(j + 1), 0.013, m);
  }
}
function plate(b, key, z, y, w = 0.38) {
  const s = Math.sign(z),
    h = w * 0.115;
  b.quad(
    [(-s * w) / 2, y - h, z],
    [(s * w) / 2, y - h, z],
    [(s * w) / 2, y + h, z],
    [(-s * w) / 2, y + h, z],
    sign,
    uv["plate_" + key],
  );
}
function lamp(b, x, y, z, r) {
  b.ball(x, y, z, r, r, r * 0.71, chrome, 10, 6);
  b.ball(x, y, z + r * 0.43, r * 0.82, r * 0.82, r * 0.37, white, 10, 5);
}
// Horizontale, abgerundete Querschnitte mit vier frei wählbaren Fensterholmen.
function shell(b, rows, materials, fine) {
  const n = fine ? 40 : 12;
  const shape = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.36);
  const rings = rows.map(([y, w, back, front]) =>
    Array.from({ length: n }, (_, i) => {
      const t = (i * 2 * Math.PI) / n;
      return [
        w * shape(Math.sin(t)),
        y,
        (back + front) / 2 + ((front - back) / 2) * shape(Math.cos(t)),
      ];
    }),
  );
  b.loft(
    rings,
    (i, j) => {
      const mat = materials[i];
      if (mat !== glass) return mat;
      return j % (n / 4) === Math.floor(n / 8) ? materials[i - 1] : glass;
    },
    { closed: true },
  );
}
export function postDetails(b, fine) {
  b.box(0, 3.188, 0, 2.42, 0.112, 11.99, cream);
  b.box(0, 1.173, 6.09, 2.28, 0.069, 0.041, red);
  b.box(0, 2.923, 6.105, 2.12, 0.33, 0.03, black);
  b.quad(
    [-0.91, 2.775, 6.133],
    [0.91, 2.775, 6.133],
    [0.91, 3.066, 6.133],
    [-0.91, 3.066, 6.133],
    M([1, 1, 1], 0.4, { k: K.SIGN, e: 1.6 }),
    uv.bus,
  );
  b.box(0, 3.155, 6.012, 2.25, 0.112, 0.085, cream);
  for (const s of sides) {
    const panel = (z, y, w, h, m, d = 1.27) =>
      b.box(s * d, y, z, 0.018, h, w, m);
    panel(-0.72, 1.554, 10.17, 0.074, red);
    panel(0, 2.917, 11.73, 0.37, black);
    panel(0, 3.135, 11.73, 0.084, cream);
    line(b, [s * 1.281, 1.54, 4.35], [s * 1.281, 1.17, 5.87], 0.041, red);
    const p = (z, y) => [s * 1.284, y, z * s];
    const pt = (i) =>
      p(
        0.21 + 0.62 * Math.cos((i * Math.PI) / 10),
        1 + 0.395 * Math.sin((i * Math.PI) / 10),
      );
    for (let i = 0; i < 20; i++) line(b, pt(i), pt(i + 1), 0.048, black);
    line(b, p(-0.98, 1.01), p(-0.63, 0.71), 0.048, black);
    line(b, p(-0.63, 0.71), p(0.13, 0.59), 0.052, black);
    b.cyl(p(0.24, 0.6), p(1.48, 1.3), 0.052, 0.204, 6, black, true);
    panel(-4.66, 1.21, 0.41, 0.095, red);
    panel(-4.66, 1.21, 0.11, 0.39, red);
    panel(-5, 1.21, 0.107, 0.41, black);
    panel(-5.11, 1.32, 0.22, 0.15, black);
    if (fine) {
      for (const z of [-1.7, 0.2, 1.96]) panel(z, 0.94, 0.014, 0.97, rubber);
      for (const z of [-4.6, -1.84, 1.88, 4.55])
        panel(z, 0.66, 0.15, 0.055, amber);
      line(b, [s * 0.91, 1.27, 6.14], [s * 0.22, 1.45, 6.14], 0.018, black);
    }
  }
}
function microlino(b, fine) {
  shell(
    b,
    [
      [0.18, 0.02, -0.1, 0.1],
      [0.2, 0.59, -1.19, 1.13],
      [0.48, 0.718, -1.25, 1.24],
      [0.88, 0.731, -1.02, 1.17],
      [0.92, 0.725, -1, 1.14],
      [1.21, 0.666, -0.82, 0.94],
      [1.39, 0.556, -0.63, 0.69],
      [1.47, 0.446, -0.51, 0.54],
      [1.5, 0.02, -0.05, 0.05],
    ],
    [black, navy, navy, cream, glass, glass, cream, black],
    fine,
  );
  for (const s of sides) {
    b.ball(s * 0.709, 0.91, 0.79, 0.112, 0.097, 0.136, navy, 10, 6);
    lamp(b, s * 0.713, 0.91, 0.88, 0.076);
    line(b, [s * 0.708, 0.91, -0.04], [s * 0.635, 1.36, -0.04], 0.012, chrome);
    b.ball(s * 0.626, 0.385, 0.79, 0.126, 0.214, 0.324, navy, 10, 5);
  }
  b.box(0, 0.679, 1.231, 1.02, 0.037, 0.034, white);
  b.box(0, 0.577, -1.224, 1.06, 0.047, 0.05, tail);
  plate(b, 'microlino', 1.26, 0.41, 0.32);
  plate(b, 'microlino', -1.254, 0.4, 0.27);
}
function charleston(b, fine) {
  shell(
    b,
    [
      [0.19, 0.02, -0.1, 0.1],
      [0.23, 0.61, -1.81, 0.79],
      [0.89, 0.656, -1.62, 0.73],
      [0.97, 0.65, -1.54, 0.67],
      [1.37, 0.608, -1.22, 0.44],
      [1.51, 0.56, -0.999, 0.35],
      [1.6, 0.485, -0.8, 0.12],
      [1.625, 0.02, -0.55, -0.1],
    ],
    [black, wine, wine, glass, glass, rubber, rubber],
    fine,
  );
  shell(
    b,
    [
      [0.255, 0.375, 0.49, 1.84],
      [0.508, 0.436, 0.46, 1.883],
      [0.76, 0.429, 0.41, 1.747],
      [0.936, 0.401, 0.45, 1.33],
      [0.992, 0.215, 0.53, 0.9],
      [0.994, 0.01, 0.6, 0.7],
    ],
    [wine, wine, wine, wine, wine],
    fine,
  );
  b.box(0, 0.53, 1.883, 0.536, 0.286, 0.038, chrome);
  b.box(0, 0.53, 1.904, 0.49, 0.25, 0.016, black);
  for (let i = 0; i < 5; i++)
    b.box(0, 0.435 + i * 0.048, 1.918, 0.484, 0.009, 0.01, chrome);
  b.box(0, 0.294, 1.91, 1.54, 0.074, 0.067, chrome);
  for (const s of sides) {
    for (const z of [1.215, -1.18]) {
      const rings = Array.from({ length: fine ? 15 : 9 }, (_, i) => {
        const a = (Math.PI * i) / (fine ? 14 : 8);
        return [
          [0.39, 0.36],
          [0.41, 0.478],
          [0.65, 0.493],
          [0.79, 0.441],
          [0.792, 0.366],
        ].map(([x, r]) => [
          s * x,
          0.29 + r * Math.sin(a),
          z + (r + 0.13) * Math.cos(a),
        ]);
      });
      b.loft(rings, black, { closed: true });
    }
    b.ball(s * 0.55, 0.835, 1.49, 0.133, 0.131, 0.177, black, 10, 6);
    lamp(b, s * 0.55, 0.842, 1.602, 0.11);
    b.ball(s * 0.694, 0.487, 1.747, 0.051, 0.051, 0.051, amber, 7, 4);
    b.box(s * 0.424, 0.375, 1.943, 0.044, 0.231, 0.039, chrome);
    for (const h of [0.554, 0.608])
      line(b, [0, h, 1.94], [s * 0.073, h - 0.048, 1.94], 0.013, cream);
    line(b, [s * 0.64, 0.87, 0.632], [s * 0.64, 1.48, 0.35], 0.022, wine);
    line(b, [s * 0.66, 0.89, -0.22], [s * 0.605, 1.55, -0.22], 0.026, wine);
    line(b, [s * 0.655, 0.89, -1.04], [s * 0.572, 1.44, -0.86], 0.032, black);
    b.ball(s * 0.74, 1.01, 0.49, 0.083, 0.06, 0.033, chrome, 8, 5);
    const trim = (i) => [
      s * 0.663,
      0.382 + 0.42 * Math.pow(i / 12, 4),
      0.637 - i * 0.14,
    ];
    for (let i = 0; i < 12; i++) line(b, trim(i), trim(i + 1), 0.012, cream);
    b.box(s * 0.55, 0.58, -1.751, 0.12, 0.13, 0.04, tail);
  }
  plate(b, 'charleston', 1.953, 0.31, 0.305);
}
function t2(b, fine) {
  shell(
    b,
    [
      [0.22, 0.01, -0.1, 0.1],
      [0.27, 0.84, -2.18, 2.19],
      [1.136, 0.89, -2.24, 2.24],
      [1.237, 0.88, -2.21, 2.22],
      [1.826, 0.831, -2.14, 2.04],
      [1.926, 0.804, -2.09, 2.01],
      [1.984, 0.631, -1.94, 1.92],
      [2, 0.02, -0.1, 0.1],
    ],
    [black, sky, cream, glass, cream, cream, cream],
    fine,
  );
  b.box(0, 0.314, 2.245, 1.77, 0.107, 0.095, cream);
  b.box(0, 1.015, 2.25, 1.12, 0.125, 0.037, chrome);
  if (fine)
    for (let i = -15; i <= 15; i++)
      b.box(i * 0.034, 1.015, 2.274, 0.017, 0.096, 0.012, black);
  b.ball(0, 0.753, 2.246, 0.155, 0.155, 0.02, black, 14, 6);
  circle(b, 0, 0.753, 2.273, 0.141, cream);
  for (const s of sides) {
    line(b, [0, 0.746, 2.276], [s * 0.06, 0.87, 2.276], 0.013, cream);
    line(b, [0, 0.746, 2.276], [s * 0.051, 0.654, 2.276], 0.013, cream);
    line(b, [s * 0.051, 0.654, 2.276], [s * 0.111, 0.822, 2.276], 0.013, cream);
    lamp(b, s * 0.612, 0.704, 2.158, 0.143);
    b.box(s * 0.65, 1.012, 2.172, 0.138, 0.107, 0.071, amber);
    for (const z of [-0.74, 0.685])
      line(b, [s * 0.879, 1.18, z], [s * 0.836, 1.85, z], 0.046, cream);
    b.box(s * 0.951, 1.29, 1.582, 0.14, 0.19, 0.074, chrome);
    b.box(s * 0.677, 0.72, -2.17, 0.143, 0.27, 0.065, tail);
  }
  plate(b, 't2', 2.3, 0.316);
}
function cybertruck(b, fine) {
  b.box(0, 0.685, 0, 2.03, 0.694, 5.65, silver);
  b.box(0, 0.384, 0, 2.08, 0.137, 5.7, black);
  const profile = [
    [-2.825, 1.33, 1.01],
    [-1.36, 1.565, 0.914],
    [-0.27, 1.81, 0.811],
    [0.15, 1.81, 0.809],
    [1.74, 1.317, 0.937],
    [2.825, 1.078, 1.014],
  ];
  for (let i = 0; i < profile.length - 1; i++) {
    const [z, y, x] = profile[i],
      [Z, Y, X] = profile[i + 1];
    b.quad(
      [-x, y, z],
      [-X, Y, Z],
      [X, Y, Z],
      [x, y, z],
      i === 0 ? black : i === 4 ? silver : glass,
    );
    for (const s of sides) {
      const pts = [
        [s * 1.015, 1.022, Z],
        [s * 1.015, 1.022, z],
        [s * x, y, z],
        [s * X, Y, Z],
      ];
      b.quad(
        ...(s > 0 ? pts : pts.reverse()),
        i === 0 || i === 4 ? silver : glass,
      );
    }
  }
  b.box(0, 1.17, -2.8, 2.02, 0.317, 0.06, silver);
  b.box(0, 1.29, -2.85, 2, 0.065, 0.03, tail);
  b.box(0, 1.05, 2.837, 2.04, 0.055, 0.05, white);
  for (const s of sides) {
    b.box(s * 0.96, 1.295, 1.23, 0.281, 0.119, 0.203, black);
    for (const z of [1.85, -1.79]) {
      const path = [
        [-0.64, 0.36],
        [-0.45, 0.903],
        [0.45, 0.903],
        [0.64, 0.36],
      ];
      for (let i = 0; i < 3; i++) {
        const point = (j) => [s * 1.04, path[j][1], z + path[j][0]];
        line(b, point(i), point(i + 1), 0.075, black);
      }
    }
  }
  plate(b, 'cybertruck', 2.865, 0.435);
}
export const special = { microlino, charleston, t2, cybertruck };
