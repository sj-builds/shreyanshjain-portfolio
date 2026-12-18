import { stops, mix, smooth, type Path } from "./flight";
export type V = number[];
export type Frame = { pos: V; q: V };
export type Rig = Record<string, V>;
export const add = (a: V, b: V) => a.map((v, i) => v + b[i]);
export const sub = (a: V, b: V) => a.map((v, i) => v - b[i]);
export const mul = (a: V, n: number) => a.map((v) => v * n);
export const blend = (a: V, b: V, t: number) => a.map((v, i) => mix(v, b[i], t));
const dot = (a: V, b: V) => a.reduce((n, c, i) => n + c * b[i], 0);
const len = (a: V) => Math.hypot(...a);
const unit = (a: V) => mul(a, 1 / (len(a) || 1));
const cross = (a: V, b: V) => [
  a[1] * b[2] - b[1] * a[2],
  a[2] * b[0] - b[2] * a[0],
  a[0] * b[1] - b[0] * a[1],
];
export function rot(q: V, v: V) {
  const t = mul(cross(q, v), 2);
  return add(add(v, mul(t, q[3])), cross(q, t));
}
export function product(a: V, b: V) {
  return [
    ...add(cross(a, b), add(mul(a.slice(0, 3), b[3]), mul(b.slice(0, 3), a[3]))),
    a[3] * b[3] - dot(a.slice(0, 3), b),
  ];
}
export function slerp(a: V, b: V, t: number) {
  const d = dot(a, b),
    target = d < 0 ? mul(b, -1) : b;
  if (Math.abs(d) > 0.9995) return unit(blend(a, target, t));
  const theta = Math.acos(Math.abs(d));
  return mul(
    add(mul(a, Math.sin((1 - t) * theta)), mul(target, Math.sin(t * theta))),
    1 / Math.sin(theta),
  );
}
export function rotation(x: number, y: number, z: number) {
  const [sx, sy, sz] = [x, y, z].map((v) => Math.sin(v / 2)),
    [cx, cy, cz] = [x, y, z].map((v) => Math.cos(v / 2));
  return [
    sx * cy * cz - cx * sy * sz,
    cx * sy * cz + sx * cy * sz,
    cx * cy * sz - sx * sy * cz,
    cx * cy * cz + sx * sy * sz,
  ];
}
function between(a: V, b: V) {
  const v = unit(a),
    w = unit(b),
    d = dot(v, w);
  if (d < -0.9999) return [...unit(cross(v, Math.abs(v[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1])), 0];
  return unit([...cross(v, w), 1 + d]);
}
// Law of cosines with a preferred bend plane. Project an unreachable
// destination back onto the arm's reach sphere, keeping both bones rigid.
export function solveArm(shoulder: V, elbow: V, wrist: V, target: V, pole: V) {
  const a = len(sub(elbow, shoulder)),
    b = len(sub(wrist, elbow)),
    v = sub(target, shoulder);
  const d = Math.min(a + b - 0.006, Math.max(Math.abs(a - b) + 0.01, len(v)));
  const dir = len(v) < 1e-6 ? [1, 0, 0] : unit(v);
  const axis = unit(sub(pole, mul(dir, dot(pole, dir))));
  const h = (a * a - b * b + d * d) / (2 * d);
  const joint = add(shoulder, add(mul(dir, h), mul(axis, Math.sqrt(Math.max(0, a * a - h * h)))));
  return { joint, hand: add(shoulder, mul(dir, d)) };
}
export function pose(
  rig: Rig,
  tips: Rig,
  path: Path,
  time: number,
  wave: number,
  point: number,
  listening: boolean,
  delivered: number,
) {
  const frames: Record<string, Frame> = {};
  const { index, next, u, grip, lead } = path;
  const at = (v: number[]) => mix(v[index], v[next], u);
  const breathe = Math.sin(time * 1.22) * 0.026;
  const lift = smooth(0, 0.46, wave) * (1 - smooth(1.56, 2.34, wave));
  const hello = lift * Math.sin((wave - 0.38) * 6.8);
  function set(name: string, q: V, parent?: string) {
    const pos = parent
      ? add(frames[parent].pos, rot(frames[parent].q, sub(rig[name], rig[parent])))
      : rig[name];
    frames[name] = { q, pos };
  }
  const torso = rotation(0, -0.07 * grip, breathe - 0.065 * grip + 0.06 * lift);
  set("torso", torso);
  const look = [-0.05, 0.25, -0.15, -0.21, 0.24, 0.16, -0.14, -0.22, 0.22, -0.18];
  const nod = smooth(0, 0.3, delivered) * (1 - smooth(0.3, 0.85, delivered));
  set(
    "head",
    rotation(
      at([0.015, 0.17, 0.24, 0.06, 0.2, 0.08, 0.19, 0.03, 0.02, 0.05]) + 0.11 * grip + 0.15 * nod,
      mix(look[index], look[next], lead) - 0.24 * (lead - u) + 0.03 * hello,
      -0.04 + 0.09 * lift + (listening ? 0.115 : 0) + breathe,
    ),
    "torso",
  );
  for (const side of [-1, 1]) {
    const l = side < 0,
      stem = l ? "left" : "right",
      hip = l ? "farBoot" : "nearBoot",
      knee = stem + "Knee";
    const drift = side * (0.045 * Math.sin(time * 0.67) + 0.12 * path.turn);
    set(hip, product(torso, rotation(0, drift, drift)), "torso");
    set(knee, product(frames[hip].q, rotation(0.065 + drift, 0, 0.05 * side - 0.12 * grip)), hip);
    set(stem + "Ankle", product(frames[knee].q, rotation(-drift, 0, -drift * 0.65)), knee);
    const shoulder = l ? "reach" : "sleeve",
      elbow = l ? "leftElbow" : "forearm",
      wrist = l ? "leftWrist" : "wave";
    set(shoulder, torso, "torso");
    const root = frames[shoulder].pos;
    const operating = at(
      l ? [0, 0, 1, 1, 0, 0, 1, 1, 0, 0.75] : [0, 1, 0, 0, 1, 1, 0, 0, 0.35, 0.72],
    );
    const extension = grip * (l === (index === 8 || stops[index].textSide === "left") ? 1 : 0.22);
    const rest = add(root, rot(torso, sub(rig[wrist], rig[shoulder])));
    const offset = add(rest, [
      0,
      breathe * 1.8 + (l ? 0 : 0.17 * lift + 0.06 * hello),
      0.045 * Math.sin(time * 0.86),
    ]);
    const reach = add(root, [side * (l ? 1.08 : 1.12), 0.02 + point * 0.44, l ? 0.57 : 0.66]);
    const target = blend(
      blend(offset, reach, operating),
      add(root, [side * 1.29, 0.19, 0.26]),
      extension,
    );
    const { joint, hand } = solveArm(root, rig[elbow], rig[wrist], target, [
      side * 0.46,
      -1,
      -0.55,
    ]);
    frames[shoulder].q = between(sub(rig[elbow], rig[shoulder]), sub(joint, root));
    set(elbow, between(sub(rig[wrist], rig[elbow]), sub(hand, joint)), shoulder);
    const handQ = rotation(
      0.08 * operating,
      l ? -0.1 * extension : 0.13 * hello,
      (l ? -0.04 : -0.85) * operating + 0.25 * hello * (l ? 0 : 1) + breathe,
    );
    set(wrist, handQ, elbow);
    const thumb = stem + "Thumb",
      digit = stem + "Index";
    const a = tips[thumb],
      b = tips[digit],
      baseA = rig[thumb],
      baseB = rig[digit];
    // Find a common reachable pinch point on the two finger spheres.
    const pinch = solveArm(
      baseA,
      a,
      add(a, [len(sub(b, baseB)), 0, 0]),
      baseB,
      sub(blend(a, b, 0.5), baseA),
    ).joint;
    for (const name of ["Thumb", "Index", "Middle", "Ring", "Little"]) {
      const key = stem + name;
      const q =
        name === "Index" || name === "Thumb"
          ? slerp(
              [0, 0, 0, 1],
              between(sub(tips[key], rig[key]), sub(pinch, rig[key])),
              0.87 * extension,
            )
          : rotation(0.73 * operating + 0.47 * extension, 0, 0.42 * side * operating);
      set(key, product(handQ, q), wrist);
    }
    const tip = (key: string) => add(frames[key].pos, rot(frames[key].q, sub(tips[key], rig[key])));
    frames[stem + "Grip"] = { pos: blend(tip(digit), tip(thumb), 0.5), q: handQ };
    frames[stem + "Point"] = { pos: tip(digit), q: handQ };
  }
  return frames;
}
