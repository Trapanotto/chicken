import { Builder, M, K } from "./gl.js";
import { uv } from "./atlas.js";

export function makeTrain(gl) {
  const b = new Builder(),
    red = M(0xe01622, 0.32, { e: 0.12 }),
    enamel = M(0xf0f0ea, 0.38),
    graphite = M(0x303339, 0.45),
    rubber = M(0x15181b, 0.8),
    steel = M(0x626973, 0.37, { m: 0.65 }),
    glass = M(0x203340, 0.18),
    lit = M([0.81, 0.68, 0.45], 0.28, { e: 0.45 }),
    lamp = M([1, 0.91, 0.71], 0.2, { e: 5 }),
    ink = M([1, 1, 1], 0.48, { k: K.SIGN, e: 0.55 });
  const box = (...args) => b.box(...args);
  const panel = (x, y, w, h, m, z = 1.44) => box(x, y, z, w, h, 0.025, m, "Z");
  const sign = (x, y, w, h, map, z = 1.48) =>
    b.quad(
      [x - w / 2, y - h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x - w / 2, y + h / 2, z],
      ink,
      map,
    );
  const rod = (a, c, r = 0.043) => b.cyl(a, c, r, r, 6, graphite, false);
  function chassis(x, w, axle) {
    box(x, 8.54, 0, w, 0.42, 2.57, graphite);
    box(x, 8.13, 0, axle * 2 - 4.3, 0.47, 2.14, steel);
    for (const side of [-1, 1]) {
      const a = x + side * axle;
      for (const d of [-1.18, 1.18]) {
        b.cyl(
          [a + d, 8.13, 0.83],
          [a + d, 8.13, 1.16],
          0.43,
          0.43,
          12,
          rubber,
          true,
        );
        box(a + d, 8.14, 1.22, 0.39, 0.28, 0.15, steel);
      }
      box(a, 8.28, 1.18, 3.42, 0.19, 0.19, graphite);
      box(a, 8.34, 1.24, 1.1, 0.32, 0.16, rubber);
    }
  }
  // Die rote Linie folgt der gewölbten Nase bis an die Dachkante.
  const roof = M(0x162436, 0.32),
    windscreen = M(0x132135, 0.16),
    band = M(0x0b1016, 0.32);
  const pitch = 25.3,
    length = 7 * pitch - 0.4;
  function cab(x, dir) {
    const sections = [
      [0, 0.035, 8.33, 8.87, 9.03],
      [0.15, 0.62, 8.18, 8.99, 9.24],
      [0.48, 0.99, 8.14, 9.04, 9.42],
      [1.12, 1.24, 8.16, 9.15, 9.63],
      [2.04, 1.36, 8.21, 9.46, 10.06],
      [3.6, 1.425, 8.32, 10.25, 11.05],
      [4.56, 1.43, 8.43, 10.88, 11.61],
      [5.43, 1.43, 8.49, 11.34, 11.78],
      [6.2, 1.43, 8.51, 11.43, 11.88],
      [7.2, 1.43, 8.51, 11.43, 11.88],
    ];
    const rings = sections.map(([d, w, base, line, top]) => {
      const a = x + d * dir,
        h = Math.min(0.22, (top - line) * 0.59);
      const edge = [
        [0.78, base],
        [0.96, base + 0.06],
        [1, line - 0.09],
        [0.993, line],
        [0.988, line + h],
        [0.938, top - 0.045],
        [0.55, top],
        [0, top + 0.008],
      ];
      return [
        ...edge,
        ...edge
          .slice(0, -1)
          .reverse()
          .map(([z, y]) => [-z, y]),
      ].map(([z, y]) => [a, y, z * w]);
    });
    b.loft(
      rings,
      (i, j) => {
        const k = Math.min(j, 13 - j);
        if (j === 14) return graphite;
        if (k === 2 && i < 4) return red;
        if (k <= 2) return enamel;
        if (k === 3 || i < 4) return red;
        return i < 7 ? windscreen : roof;
      },
      { closed: true },
    );
    const side = (pts, m, z) => {
      const q = pts.map(([d, y]) => [x + dir * d, y, z]);
      b.quad(...(dir > 0 ? q : q.reverse()), m);
    };
    side(
      [
        [4.44, 10.06],
        [5.55, 10.06],
        [5.55, 10.94],
        [4.69, 10.74],
      ],
      band,
      1.443,
    );
    side(
      [
        [4.64, 10.16],
        [5.46, 10.16],
        [5.46, 10.78],
        [4.8, 10.65],
      ],
      glass,
      1.45,
    );
    side(
      [
        [1.33, 9.1],
        [1.82, 9.28],
        [2.48, 9.78],
        [2.12, 9.74],
      ],
      band,
      1.367,
    );
    side(
      [
        [1.6, 9.27],
        [1.77, 9.34],
        [2.24, 9.69],
        [2.13, 9.66],
      ],
      dir > 0 ? lamp : red,
      1.39,
    );
    panel(x + dir * 6.52, 9.91, 1.04, 2.31, steel);
    panel(x + dir * 6.52, 9.91, 0.986, 2.245, enamel, 1.46);
    panel(x + dir * 6.91, 9.43, 0.08, 0.29, graphite, 1.48);
    box(x + dir * 5.43, 8.41, 0, 3.69, 0.38, 2.47, graphite);
  }
  cab(0, 1);
  cab(length, -1);
  const carriage = (i) => {
    const l = i * pitch + (i === 0 ? 7.2 : 0),
      r = (i + 1) * pitch - 0.4 - (i === 6 ? 7.2 : 0);
    const x = (l + r) / 2,
      w = r - l;
    chassis(x, w, w / 2 - 2.58);
    if (i) box(l - 0.2, 10.07, 0, 0.53, 3.24, 2.6, rubber);
    b.loft(
      [l, r].map((a) =>
        [
          [-1.32, 8.51],
          [-1.43, 8.7],
          [-1.43, 11.43],
          [-1.36, 11.65],
          [-1.13, 11.83],
          [0, 11.89],
          [1.13, 11.83],
          [1.36, 11.65],
          [1.43, 11.43],
          [1.43, 8.7],
          [1.32, 8.51],
        ].map(([z, y]) => [a, y, z]),
      ),
      (_, j) => (j === 2 || j === 7 ? red : j >= 3 && j <= 6 ? roof : enamel),
      { closed: true },
    );
    for (const t of [-1, 1])
      box(x + t * 4.4, 11.92, 0, 3.45, 0.13, 1.95, graphite);
    panel(x, 10.12, w - 0.55, 1.35, band);
    const count = i === 0 || i === 6 ? 10 : 14,
      step = (w - 0.88) / count;
    const door = i === 0 ? 6 : i === 6 ? 3 : i % 2 ? 2 : 11;
    for (let j = 0; j < count; j++) {
      const a = l + 0.44 + step * (j + 0.5);
      if (j === door) {
        panel(a, 9.91, 1.24, 2.79, red, 1.47);
        panel(a, 10.14, 0.85, 1.16, band, 1.49);
        panel(a, 10.14, 0.7, 1, glass, 1.51);
        panel(a, 8.63, 1.25, 0.14, steel, 1.49);
        panel(a, 10.9, 1.46, 0.085, M(0xffc921, 0.4), 1.5);
      } else {
        const light = (i * 13 + j * 7) % 5 < 2;
        panel(a, 10.14, step - 0.26, 0.97, light ? lit : glass, 1.46);
        panel(a, 10.53, step - 0.26, 0.12, graphite, 1.48);
        if (light) panel(a - 0.17, 9.76, 0.55, 0.22, graphite, 1.48);
      }
    }
    const logo = door > 5 ? l + 2.1 : r - 6.3;
    sign(logo, 9.05, 1.35, 0.68, uv.rail);
    sign(logo + 2.56, 9.05, 3.76, 0.68, uv.sbb);
    if (i === 2 || i === 5) {
      for (const z of [-0.44, 0.44]) {
        rod([x - 2, 11.9, z], [x + 0.21, 12.47, z], 0.058);
        rod([x + 0.21, 12.47, z], [x - 1.43, 13.16, z]);
      }
      box(x - 1.43, 13.16, 0, 0.18, 0.065, 2.12, graphite);
    }
  };
  for (let i = 0; i < 7; i++) carriage(i);
  return b.mesh(gl).instanced(1);
}
