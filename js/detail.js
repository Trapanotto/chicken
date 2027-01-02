import { M, K } from "./gl.js";

const rubber = M(0x191b1e, 0.79),
  rub = M(0x0a0c0f, 0.94),
  alloy = M(0xc7cdd2, 0.26, { m: 0.81 }),
  steel = M(0x757a81, 0.41, { m: 0.68 }),
  anthracite = M(0x31363c, 0.35, { m: 0.52 }),
  cream = M(0xf5ecdc, 0.31),
  black = M(0x121418, 0.42),
  lamp = M(0xffa639, 0.32, { e: 0.67 }),
  trim = M(0x252930, 0.32),
  paint = M([1, 1, 1], 0.23, { k: K.PAINT });
const TAU = Math.PI * 2;
const ring = (b, profile, m, n = 24) =>
  b.loft(
    profile.map(([x, r]) =>
      Array.from({ length: n }, (_, j) => [
        x,
        r * Math.cos((j * TAU) / n),
        r * Math.sin((j * TAU) / n),
      ]),
    ),
    m,
    { closed: true },
  );
const line = (b, a, c, r, m) => b.cyl(a, c, r, r, 5, m, false);

// Ein gemeinsames Radnetz je Felgentyp, alle Räder einer Art in einem Zeichenaufruf.
export function wheelDetail(b, style) {
  const vintage = style === "classic",
    heavy = style === "heavy",
    dark = style === "dark";
  const lip = vintage ? 0.59 : heavy ? 0.57 : 0.713;
  ring(
    b,
    [
      [-0.5, 0.81],
      [-0.464, 0.93],
      [-0.366, 0.996],
      [-0.32, 1],
      [0.32, 1],
      [0.39, 0.986],
      [0.49, 0.927],
      [0.53, 0.838],
      [0.515, lip],
    ],
    rubber,
  );
  ring(
    b,
    [
      [0.516, lip],
      [0.54, lip - 0.023],
      [0.475, lip - 0.068],
    ],
    dark ? anthracite : alloy,
  );
  ring(
    b,
    [
      [0.475, lip - 0.068],
      [0.39, lip - 0.08],
      [0.38, 0.001],
    ],
    rub,
    18,
  );
  if (vintage || heavy) {
    ring(
      b,
      [
        [0.49, lip - 0.055],
        [0.445, 0.424],
        [0.455, 0.316],
        [0.52, 0.26],
        [0.54, 0.005],
      ],
      vintage ? cream : steel,
    );
    ring(
      b,
      [
        [0.52, 0.251],
        [0.591, 0.204],
        [0.635, 0.087],
        [0.64, 0.001],
      ],
      vintage ? alloy : anthracite,
      16,
    );
    for (let i = 0; i < (heavy ? 10 : 6); i++) {
      const a = (i * TAU) / (heavy ? 10 : 6),
        r = heavy ? 0.367 : 0.385;
      b.cyl(
        [0.453, Math.cos(a) * r, Math.sin(a) * r],
        [0.472, Math.cos(a) * r, Math.sin(a) * r],
        0.055,
        0.055,
        6,
        rub,
        true,
      );
    }
  } else {
    ring(
      b,
      [
        [0.425, 0.52],
        [0.43, 0.485],
        [0.425, 0.21],
      ],
      steel,
      18,
    );
    ring(
      b,
      [
        [0.46, 0.205],
        [0.523, 0.155],
        [0.535, 0.006],
      ],
      anthracite,
      14,
    );
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5;
      const pt = (r, t, x) => [x, r * Math.cos(a + t), r * Math.sin(a + t)];
      for (const s of [-1, 1]) {
        const corners = [
          pt(0.144, 0, 0.52),
          pt(0.68, s * 0.17, 0.482),
          pt(0.68, s * 0.315, 0.482),
          pt(0.185, s * 0.395, 0.511),
        ];
        b.quad(
          ...(s > 0 ? corners : corners.reverse()),
          dark ? anthracite : alloy,
        );
      }
      b.cyl(
        pt(0.113, 0, 0.525),
        pt(0.113, 0, 0.552),
        0.024,
        0.024,
        5,
        alloy,
        true,
      );
    }
  }
}
export const wheelTypes = {
  charleston: "classic",
  t2: "classic",
  microlino: "classic",
  bus: "heavy",
  lkw: "heavy",
  ambulanz: "heavy",
  cybertruck: "dark",
  suv: "dark",
};
const wiper = (b, x, y, z, w, tilt = 0.069) => {
  line(
    b,
    [x - w * 0.32, y, z],
    [x + 0.17 * w, y + tilt, z - 0.044],
    0.011,
    black,
  );
  line(
    b,
    [x - 0.27 * w, y + 0.022, z - 0.016],
    [x + w * 0.53, y + tilt * 1.49, z - 0.064],
    0.016,
    rubber,
  );
};
export function finishCar(b, s, Z, X, rect) {
  const { w, L, belt, roof, rs, re, zc, ax, r, electric, panel, deck } = s;
  const F = L / 2,
    bright = electric ? black : alloy;
  b.box(0, 0.178, -0.07, w * 1.62, 0.086, L - 0.82, rub);
  for (const d of [-1, 1]) {
    const sill = d * w;
    // Windschutzscheibe, Türrahmen und Fensterdichtungen.
    line(
      b,
      [sill * 0.867, belt + 0.012, zc - 0.04],
      [sill * 0.73, roof - 0.021, rs],
      0.026,
      paint,
    );
    line(
      b,
      [sill * 0.737, roof - 0.024, rs],
      [sill * 0.737, roof - 0.036, re],
      0.018,
      bright,
    );
    line(
      b,
      [sill * 0.907, belt - 0.013, zc],
      [sill * 0.907, belt - 0.013, re],
      0.017,
      bright,
    );
    wiper(b, d * w * 0.383, belt + 0.029, zc - 0.021, w * 0.85, 0.057);
    b.box(d * (w + 0.09), belt + 0.126, zc - 0.355, 0.14, 0.014, 0.011, cream);
    if (!deck && !panel && !s.police) {
      const y = roof + 0.058;
      for (const z of [rs - 0.23, re + 0.17])
        b.box(d * 0.56, y - 0.056, z, 0.064, 0.09, 0.16, black);
      line(b, [d * 0.56, y, rs - 0.17], [d * 0.56, y, re + 0.21], 0.026, steel);
    }
    for (const z of ax) {
      // Leicht ausgestellte Radlaufkante.
      const strips = Array.from({ length: 15 }, (_, i) => {
        const a = -0.17 + (i * (Math.PI + 0.34)) / 14;
        return [
          [0.041, 0.001],
          [0.061, 0.017],
          [0.081, -0.004],
        ].map(([dr, dx]) => [
          d * (w + dx),
          r + (r + dr) * Math.sin(a),
          z + (r + dr) * Math.cos(a),
        ]);
      });
      b.loft(strips, s.roof > 1.6 ? trim : paint);
    }
    // Karosseriefalze folgen der Form der Haube.
    Z(
      1,
      (u, v) => [
        d * w * (0.45 + 0.15 * u),
        s.hf + 0.022 + (s.hood - s.hf) * u + 0.005 * v,
      ],
      9,
      1,
      trim,
      0.005,
    );
    Z(1, rect(d * w * 0.74, d * w * 0.88, 0.242, 0.286), 4, 1, black, 0.009);
    Z(
      -1,
      rect(d * w * 0.48, d * w * 0.805, belt - 0.15, belt - 0.126),
      4,
      1,
      cream,
      0.016,
    );
    if (!electric) {
      b.cyl(
        [d * w * 0.57, 0.207, -F + 0.31],
        [d * w * 0.57, 0.207, -F + 0.008],
        0.061,
        0.061,
        10,
        steel,
        false,
      );
      b.cyl(
        [d * w * 0.57, 0.207, -F + 0.026],
        [d * w * 0.57, 0.207, -F + 0.006],
        0.049,
        0.049,
        10,
        rub,
        true,
      );
    }
    X(d, rect(ax[1] + 0.46, ax[0] - 0.46, 0.242, 0.268), 5, 1, trim, 0.008);
  }
  for (let i = 0; i < 3; i++)
    Z(
      1,
      rect(-w * 0.573, w * 0.573, 0.27 + i * 0.034, 0.278 + i * 0.034),
      6,
      1,
      steel,
      0.012,
    );
  if (!electric) {
    Z(
      1,
      rect(-w * 0.373, w * 0.373, s.hf - 0.082, s.hf - 0.065),
      6,
      1,
      alloy,
      0.014,
    );
    b.cyl(
      [0, s.hf - 0.136, F + 0.009],
      [0, s.hf - 0.136, F + 0.03],
      0.054,
      0.05,
      12,
      chromeMat,
      true,
    );
    b.cyl(
      [0, s.hf - 0.136, F + 0.031],
      [0, s.hf - 0.136, F + 0.034],
      0.035,
      0.035,
      12,
      black,
      true,
    );
  }
  Z(-1, rect(-0.54, 0.54, belt - 0.308, belt - 0.297), 6, 1, bright, 0.01);
}
const chromeMat = M(0x939ba1, 0.21, { m: 0.86 });
export function finishSpecial(b, k) {
  if (k === "moto") return;
  const glassTrim = M(0x30363b, 0.25);
  for (const d of [-1, 1]) {
    if (k === "bus" || k === "lkw" || k === "ambulanz") {
      const bus = k === "bus",
        truck = k === "lkw",
        F = bus ? 6.1 : truck ? 8.2 : 3.09;
      if (truck) wiper(b, d * 0.56, 2.035, F + 0.064, 1.1, 0.093);
      if (!truck && !bus) wiper(b, d * 0.39, 1.346, 2.778, 0.81, 0.069);
      const x = d * (bus ? 1.278 : truck ? 1.295 : 1.112);
      if (truck) {
        for (let i = 0; i < 7; i++)
          b.box(d * 1.282, 1.322, 3.48 - i * 1.8, 0.027, 0.067, 0.28, lamp);
        for (let i = 0; i < 3; i++)
          b.box(d * 1.178, 0.415 + i * 0.156, 5.45, 0.214, 0.061, 0.55, steel);
        b.box(d * 0.84, 3.354, 8.202, 0.258, 0.054, 0.03, lamp);
        b.box(d * 0.916, 2.548, -8.228, 0.041, 2.65, 0.06, alloy);
      } else {
        const z = bus ? 4.73 : 0.85;
        b.box(x, 1.015, z, 0.032, 0.043, 0.29, trim);
        if (bus) {
          for (let j = 0; j < 5; j++)
            b.box(x, 0.91, -5.47 + j * 0.09, 0.022, 0.39, 0.039, glassTrim);
          b.box(d * 0.677, 1.183, -6.116, 0.11, 0.529, 0.022, tailRed);
        } else {
          b.box(d * 0.022, 1.51, -3.115, 0.012, 2.12, 0.013, rubber);
          b.box(d * 0.73, 1.475, -3.118, 0.185, 0.045, 0.021, steel);
        }
      }
    } else if (k === "t2") {
      wiper(b, d * 0.372, 1.253, 2.236, 0.7, 0.079);
      for (let j = 0; j < 7; j++)
        b.box(
          d * (0.817 - j * 0.006),
          1.335 + j * 0.058,
          -1.88,
          0.036,
          0.026,
          0.214,
          trim,
        );
      line(
        b,
        [d * 0.885, 1.194, 1.92],
        [d * 0.885, 1.194, -1.91],
        0.014,
        alloy,
      );
      b.box(d * 0.883, 1.062, 0.731, 0.038, 0.04, 0.16, alloy);
      b.box(d * 0.874, 0.633, -1.76, 0.035, 0.05, 0.15, lamp);
    } else if (k === "charleston") {
      wiper(b, d * 0.261, 0.987, 0.68, 0.525, 0.056);
      for (const z of [-0.872, -0.089])
        b.box(d * 0.665, 0.782, z, 0.038, 0.034, 0.14, alloy);
      line(
        b,
        [d * 0.657, 0.861, 0.608],
        [d * 0.657, 0.861, -1.07],
        0.009,
        alloy,
      );
      b.box(d * 0.603, 0.375, -1.722, 0.253, 0.071, 0.097, steel);
    } else if (k === "microlino") {
      line(
        b,
        [d * 0.422, 0.939, 1.087],
        [d * 0.249, 1.045, 1.066],
        0.011,
        black,
      );
      b.box(d * 0.548, 0.582, 1.118, 0.097, 0.038, 0.063, lamp);
      b.box(d * 0.699, 0.348, -0.11, 0.017, 0.026, 0.84, steel);
    } else if (k === "cybertruck") {
      for (const z of [-1.246, -0.032, 1.198])
        b.box(d * 1.019, 0.738, z, 0.012, 0.58, 0.014, trim);
      line(
        b,
        [d * 1.016, 1.039, -0.15],
        [d * 0.815, 1.805, -0.15],
        0.034,
        trim,
      );
      line(
        b,
        [d * 1.02, 1.044, 1.75],
        [d * 0.816, 1.813, 0.15],
        0.026,
        silverEdge,
      );
      b.box(d * 0.83, 0.586, 2.841, 0.32, 0.03, 0.03, cream);
      b.box(d * 0.855, 0.405, 2.845, 0.339, 0.126, 0.068, rubber);
      b.box(d * 1.034, 0.368, 0, 0.075, 0.083, 2.36, rubber);
      if (d > 0)
        for (let i = 0; i < 3; i++)
          b.box(0, 0.397 + i * 0.038, 2.852, 1.345, 0.015, 0.024, steel);
    }
  }
}
const silverEdge = M(0xa8adb0, 0.31, { m: 0.56 }),
  tailRed = M(0xe11318, 0.3);
