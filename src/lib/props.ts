import { add, rot, rotation, type V } from "./pose";
import type { Demo } from "./flight";
// Geometry is generated only when the selected example changes. All props
// share the suit depth buffer and a single interleaved triangle buffer.
const ink = [0.012, 0.042, 0.095],
  steel = [0.085, 0.16, 0.24],
  white = [0.67, 0.85, 1],
  cyan = [0.12, 0.92, 0.79],
  blue = [0.09, 0.38, 1],
  amber = [1, 0.31, 0.07];
export const campuses = [
  [-0.85, 0, 0.88],
  [0, -0.6, 0.56],
  [0.72, -0.35, 0.75],
  [-0.25, 0.45, 0.45],
  [0.7, 0.43, 0.5],
];
export function prop(index: number, d: Demo) {
  const vertices: number[] = [],
    hot: V[] = [];
  let light = [0, 0, 0];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    t: number,
    col: V,
    shine = 0,
    angle = 0,
  ) {
    const q = rotation(0, 0, angle);
    const origin = [x, y, z],
      size = [w / 2, h / 2, t / 2];
    for (let n = 0; n < 3; n++)
      for (const sign of [-1, 1]) {
        const normal = rot(
          q,
          [0, 1, 2].map((i) => (i === n ? sign : 0)),
        );
        for (const [u, v] of [
          [-1, -1],
          [-1, 1],
          [1, 1],
          [1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          const xyz = [0, 0, 0];
          xyz[n] = size[n] * sign;
          xyz[(n + 1) % 3] = u * size[(n + 1) % 3];
          xyz[(n + 2) % 3] = v * size[(n + 2) % 3];
          vertices.push(...add(origin, rot(q, xyz)), ...normal, ...col, 1, 0.42, 0.21, 0, shine);
        }
      }
  }
  function slab(w: number, h: number) {
    box(0, 0, -0.07, w + 0.04, h + 0.04, 0.13, steel);
    box(0, 0, 0, w, h, 0.035, ink);
    for (const s of [-1, 1]) box(0, (s * h) / 2, 0.025, w, 0.018, 0.02, blue, 0.5);
  }
  function pin(x: number, y: number, z: number, c: V = cyan) {
    box(x, y, z / 2, 0.028, 0.028, z, c, 0.55);
    box(x, y, z, 0.145, 0.145, 0.155, c, 0.75, 0.785);
    box(x, y, z + 0.08, 0.073, 0.073, 0.015, white, 0.25, 0.785);
  }
  if (index === 1) {
    slab(1.51, 1.92);
    box(-0.43, 0.67, 0.04, 0.28, 0.28, 0.045, cyan, 0.2);
    for (let i = 0; i < 3; i++)
      box(0.18, 0.75 - i * 0.085, 0.048, i === 0 ? 0.67 : 0.52, 0.04, 0.02, white, 0.16);
    for (let j = 0; j < 4; j++) {
      const y = 0.29 - j * 0.32;
      box(-0.54, y, 0.046, 0.085, 0.085, 0.023, j <= d.step ? cyan : steel, 0.22);
      box(-0.01, y, 0.04, 0.76, 0.044, 0.025, white, 0.11);
      box(0.09, y - 0.095, 0.04, 0.96, 0.021, 0.026, steel, 0.4);
    }
    light = [-0.65, 0.29 - Math.max(0, d.step) * 0.32, 0.088];
    box(0, light[1], 0.076, 1.66, 0.021, 0.02, d.invalid ? amber : cyan, 0.78);
  } else if (index === 2) {
    slab(2.36, 1.66);
    for (let i = -2; i < 3; i++) box(i * 0.45, 0, 0.03, 0.038, 1.5, 0.012, steel, 0, -0.18);
    for (let i = -1; i < 2; i++) box(0, i * 0.48, 0.035, 2.23, 0.053, 0.015, steel, 0, 0.09);
    for (const [x, y, w, h] of [
      [-0.7, 0.16, 0.3, 0.19],
      [0.62, -0.24, 0.44, 0.24],
      [-0.6, -0.39, 0.46, 0.22],
      [0.72, 0.37, 0.35, 0.28],
      [-0.06, -0.54, 0.4, 0.15],
    ]) {
      box(x, y, 0.14, w, h, 0.21, [0.23, 0.3, 0.39]);
      box(x, y, 0.26, w + 0.025, h + 0.03, 0.055, amber);
      for (let j = -1; j <= 1; j++)
        box(x + j * 0.09, y - h / 2, 0.14, 0.041, 0.024, 0.075, white, 0.31);
    }
    pin(0, 0.15, 0.57, amber);
    const x = d.group === "group" ? 0 : d.group === "separate" ? 0.68 : 0.33;
    light = [x, d.group === "group" ? 0.15 : 0.03, 0.68];
    if (x) pin(x, 0.03, 0.68);
  } else if (index === 3) {
    for (let k = 0; k < 36; k++) {
      const a = (k * Math.PI) / 18;
      box(0.75 * Math.cos(a), 0.75 * Math.sin(a), 0, 0.072, 0.143, 0.15, steel, 0.06, a);
      box(0.69 * Math.cos(a), 0.69 * Math.sin(a), 0.09, 0.029, 0.12, 0.04, blue, 0.48, a);
    }
    box(0, 0, 0, 1.1, 0.017, 0.018, cyan, 0.6);
    box(0, 0, 0, 0.015, 1.1, 0.017, cyan, 0.43);
    box(-0.8, -0.8, 0, 0.98, 0.19, 0.17, steel, 0.05, 0.785);
    light = [0, 0, 0.05];
  } else if (index === 4) {
    slab(2.6, 2.06);
    for (const v of [-0.53, 0.34]) box(v, 0, 0.02, 0.06, 1.93, 0.01, steel);
    campuses.forEach(([x, y, z], i) => {
      const on = d.building === i || d.other === i,
        c = on ? cyan : steel;
      box(x, y, z * 0.5, 0.43, 0.43, z, steel);
      box(x, y, z, 0.48, 0.48, 0.07, c, on ? 0.49 : 0);
      for (let f = 0.13; f < z - 0.03; f += 0.15)
        for (const j of [-1, 0, 1])
          box(x + j * 0.12, y - 0.22, f, 0.072, 0.022, 0.073, on ? cyan : white, on ? 0.58 : 0.07);
      hot.push([x, y, z + 0.07]);
      if (i === d.building) light = hot[i];
    });
  } else if (index === 5) {
    slab(2, 1.39);
    for (const s of [-1, 1]) {
      box(s * 0.48, 0.02, 0.03, 0.91, 1.29, 0.044, d.note ? white : [0.29, 0.49, 0.62]);
      for (let k = 0; k < 7; k++)
        box(
          s * 0.49,
          0.34 - k * 0.13,
          0.075,
          k === 0 ? 0.47 : 0.67,
          0.032,
          0.014,
          k ? steel : blue,
        );
    }
    light = [0.01, -0.08, 0.11];
  } else if (index === 6 || index === 7) {
    const n = index === 6 ? 4 : 5,
      sel = index === 6 ? d.skill : d.role;
    slab(2.6, index === 6 ? 0.97 : 0.53);
    box(0, 0, 0.056, 2.39, 0.032, 0.022, blue, 0.42);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.5;
      box(x, 0, 0.11, 0.27, 0.27, 0.1, steel, 0.12, 0.785);
      box(x, 0, 0.18, 0.17, 0.17, 0.05, i === sel ? cyan : white, 0.23, 0.785);
      if (i === sel) light = [x, 0, 0.22];
      if (index === 6) {
        box(x, 0.3, 0.05, 0.031, 0.18, 0.01, cyan, 0.4);
        box(x, -0.31, 0.05, 0.23, 0.034, 0.02, white);
      }
    }
  }
  return { data: new Float32Array(vertices), hot, light };
}
