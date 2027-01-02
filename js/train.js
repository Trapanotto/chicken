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
  // Abgerundete Führerstände und geneigte Frontscheiben einer Re 460.
  chassis(0, 17.9, 5.5);
  const nose = (side) =>
    [
      [-9.22, 8.62, 0.97, 0],
      [-9.31, 9.22, 1.15, 0],
      [-9.11, 10.02, 1.29, 0],
      [-8.47, 11.18, 1.31, 0],
      [-8.12, 11.54, 1.16, 0],
    ].map(([x, y, w]) => [
      [x * side, y, -w],
      [x * side, y, w],
      [(x + 0.42) * side, y, 1.43],
      [(x + 0.42) * side, y, -1.43],
    ]);
  box(0, 10.04, 0, 15.85, 3.1, 2.86, red);
  for (const s of [-1, 1]) {
    const rings = nose(s);
    b.loft(rings, (i, j) => (i === 2 && j === 0 ? glass : red), {
      closed: true,
    });
    for (let i = 0; i < 4; i++) {
      const a = rings[i][2],
        d = rings[i + 1][2],
        c = [7.81 * -s, d[1], 1.43],
        q = [7.81 * -s, a[1], 1.43];
      b.quad(...(s === 1 ? [a, q, c, d] : [q, a, d, c]), red);
    }
    box(-8.35 * s, 8.59, 0, 1.55, 0.42, 2.58, graphite);
    for (const z of [-0.84, 0.84])
      box(-9.32 * s, 9.28, z, 0.1, 0.19, 0.46, lamp);
    box(-8.46 * s, 11.23, 0, 0.22, 0.15, 0.34, lamp);
    const win = [
      [-8.66, 10.03],
      [-7.08, 10.03],
      [-7.08, 11.07],
      [-8.06, 11.07],
    ].map(([x, y]) => [x * s, y, 1.46]);
    b.quad(...(s === 1 ? win : win.reverse()), glass);
    panel(-6.52 * s, 9.92, 0.88, 2.67, graphite);
    panel(-6.52 * s, 9.92, 0.81, 2.59, red, 1.46);
    panel(-6.52 * s, 10.52, 0.6, 0.91, glass, 1.49);
    box(4.1 * s, 11.67, 0, 3.65, 0.27, 1.88, graphite);
  }
  box(0, 11.51, 0, 16.27, 0.28, 2.51, graphite);
  for (let j = 0; j < 9; j++)
    panel(0, 10.76 + j * 0.075, 11.91, 0.033, graphite);
  for (let j = 0; j < 5; j++)
    panel(0, 8.73 + j * 0.082, 11.92, 0.028, graphite);
  sign(-2.64, 9.94, 2.91, 1.46, uv.rail);
  sign(0.76, 9.94, 3.92, 1.46, uv.loco);
  for (const z of [-0.46, 0.46]) {
    rod([-5, 11.76, z], [-2.67, 12.43, z], 0.065);
    rod([-2.67, 12.43, z], [-4.55, 13.12, z]);
    rod([5, 11.76, z], [2.74, 11.91, z]);
  }
  box(-4.55, 13.14, 0, 0.21, 0.075, 2.11, graphite);
  // InterCity-Wagen mit Fensterband, Faltenbälgen und roten Einstiegstüren.
  for (let i = 0; i < 6; i++) {
    const x = 22.5 + i * 26.4;
    chassis(x, 25.7, 9.45);
    box(x - 13.16, 9.97, 0, 0.85, 2.67, 2.38, rubber);
    box(x, 9.98, 0, 25.72, 2.72, 2.86, enamel);
    b.loft(
      [-12.86, 12.86].map((d) =>
        [
          [-1.43, 11.27],
          [-1.33, 11.55],
          [-1, 11.72],
          [0, 11.8],
          [1, 11.72],
          [1.33, 11.55],
          [1.43, 11.27],
        ].map(([z, y]) => [x + d, y, z]),
      ),
      steel,
      { up: true },
    );
    panel(x, 11.24, 25.72, 0.13, red);
    panel(x, 10.38, 21.82, 1.39, graphite);
    for (let j = 0; j < 11; j++) {
      const a = x + (j - 5) * 1.95;
      panel(a, 10.39, 1.72, 1.08, rubber, 1.46);
      panel(a, 10.39, 1.6, 0.96, (i + j) % 4 === 0 ? glass : lit, 1.48);
      panel(a, 10.79, 1.6, 0.14, steel, 1.5);
      panel(a - 0.25, 10.02, 0.67, 0.27, graphite, 1.5);
    }
    for (const side of [-1, 1]) {
      const a = x + side * 11.72;
      panel(a, 9.94, 1.45, 2.75, red, 1.46);
      panel(a, 10.41, 0.86, 1.17, glass, 1.48);
      panel(a, 8.67, 1.52, 0.15, steel, 1.48);
      if (i === 0)
        panel(x + side * 9.7, 11.09, 2.4, 0.11, M(0xffcc22, 0.4), 1.47);
    }
    sign(x - 1.15, 9.18, 1.31, 0.66, uv.rail);
    sign(x + 0.42, 9.18, 1.81, 0.66, uv.sbb);
  }
  return b.mesh(gl).instanced(1);
}
