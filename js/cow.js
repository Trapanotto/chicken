import { M } from "./gl.js";

// Querschnitte in lokalen Koordinaten, Längsachse zum Maul hin.
export function cowMesh(b, x, y, p, angle, variant) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const point = (a, h, z) => [x + a * c + z * s, y + h, -p - a * s + z * c];
  const ivory = M(0xfaf2dd, 0.84),
    coat = M(variant > 0.5 ? 0x321e17 : 0x9b4826, 0.9),
    black = M(0x1e1410, 0.44),
    pink = M(0xe6a08a, 0.7),
    brass = M(0xe8a431, 0.36, { m: 0.6 }),
    strap = M(0xa81a12, 0.65);
  function shape(rows, mat, n = 10) {
    const rings = rows.map(([a, h, w, d, z = 0]) =>
      Array.from({ length: n }, (_, i) => {
        const t = (i * Math.PI * 2) / n;
        return point(a, h + d * Math.cos(t), z + w * Math.sin(t));
      }),
    );
    b.loft(rings, mat, { closed: true });
  }
  const joint = (A, B, r, q, m) =>
    b.cyl(point(...A), point(...B), r, q, 7, m, false);
  const dot = (a, h, z, r, m) => b.ball(...point(a, h, z), r, r, r, m, 6, 4);
  const spots = (i, j) => {
    const t = Math.cos(((j + 0.5) * Math.PI) / 7);
    return (i < 3 && t > -0.48) ||
      (i > 5 && i < 9 && t > -0.65) ||
      (i === 4 && t < -0.3) ||
      (i === 3 && j > 7 && variant > 0.5)
      ? coat
      : ivory;
  };
  shape(
    [
      [-1.03, 1.22, 0.01, 0.02],
      [-0.96, 1.19, 0.29, 0.34],
      [-0.78, 1.14, 0.43, 0.47],
      [-0.56, 1.08, 0.42, 0.5],
      [-0.31, 1.05, 0.43, 0.52],
      [-0.05, 1.07, 0.46, 0.52],
      [0.23, 1.1, 0.45, 0.48],
      [0.5, 1.14, 0.4, 0.46],
      [0.73, 1.17, 0.34, 0.43],
      [0.91, 1.23, 0.23, 0.31],
      [1, 1.3, 0.03, 0.05],
    ],
    spots,
    14,
  );
  shape(
    [
      [0.54, 1.27, 0.27, 0.31],
      [0.8, 1.35, 0.28, 0.34],
      [1.13, 1.54, 0.19, 0.26],
      [1.24, 1.57, 0.12, 0.16],
    ],
    coat,
  );
  shape(
    [
      [1, 1.57, 0.05, 0.1],
      [1.16, 1.58, 0.2, 0.25],
      [1.31, 1.56, 0.21, 0.26],
      [1.46, 1.41, 0.16, 0.2],
      [1.56, 1.34, 0.13, 0.12],
    ],
    (_, j) => (j === 0 || j === 9 ? ivory : coat),
  );
  shape(
    [
      [1.42, 1.34, 0.14, 0.09],
      [1.56, 1.32, 0.18, 0.12],
      [1.66, 1.33, 0.13, 0.083],
      [1.68, 1.33, 0.01, 0.01],
    ],
    pink,
  );
  for (const side of [-1, 1]) {
    dot(1.365, 1.603, side * 0.186, 0.044, black);
    dot(1.648, 1.36, side * 0.092, 0.03, black);
    joint(
      [1.18, 1.68, 0.14 * side],
      [1.09, 1.72, 0.38 * side],
      0.09,
      0.04,
      coat,
    );
    dot(1.12, 1.65, 0.33 * side, 0.048, brass);
    joint(
      [1.19, 1.75, 0.11 * side],
      [1.17, 1.855, 0.23 * side],
      0.055,
      0.036,
      ivory,
    );
    joint(
      [1.17, 1.855, 0.23 * side],
      [1.22, 1.97, 0.25 * side],
      0.036,
      0.003,
      ivory,
    );
    for (const fore of [-1, 1]) {
      const a = fore * 0.65,
        z = side * 0.235,
        ankle = a + 0.074 * side * fore;
      const knee = [a - (fore < 0 ? 0.12 : 0.025), 0.47, z];
      joint([a, 1.12, z], knee, fore < 0 ? 0.214 : 0.155, 0.083, coat);
      joint(knee, [ankle, 0.12, z], 0.077, 0.055, ivory);
      shape(
        [
          [ankle - 0.076, 0.085, 0.05, 0.062, z],
          [ankle, 0.085, 0.085, 0.084, z],
          [ankle + 0.13, 0.066, 0.071, 0.06, z],
        ],
        black,
        6,
      );
    }
  }
  shape(
    [
      [-0.75, 0.7, 0.025, 0.03],
      [-0.57, 0.64, 0.23, 0.18],
      [-0.34, 0.65, 0.19, 0.135],
      [-0.2, 0.69, 0.01, 0.01],
    ],
    pink,
  );
  joint([-0.94, 1.45, 0], [-1.12, 0.82, 0.05], 0.04, 0.025, coat);
  joint([-1.12, 0.82, 0.05], [-1.22, 0.44, 0.19], 0.025, 0.055, black);
  joint([0.94, 1.39, 0], [1.01, 1.43, 0], 0.324, 0.31, strap);
  joint([1.02, 1.13, 0], [1.02, 0.94, 0], 0.062, 0.117, brass);
  dot(1.02, 0.92, 0, 0.037, black);
}
