import { add, rot, rotation, type V } from "./pose";
import type { Demo } from "./flight";
// Geometry is generated only when the selected notebook page, skill or timeline entry changes. All props
// share the suit depth buffer and a single interleaved triangle buffer.
const ink = [0.012, 0.042, 0.095],
  steel = [0.085, 0.16, 0.24],
  white = [0.67, 0.85, 1],
  cyan = [0.12, 0.92, 0.79],
  blue = [0.09, 0.38, 1];
export function prop(index: number, d: Demo) {
  const vertices: number[] = [];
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
  if (index === 5) {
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
  return { data: new Float32Array(vertices), light };
}
