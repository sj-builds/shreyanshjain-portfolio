export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export function smooth(from: number, to: number, x: number) {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function flightPose(progress: number, flight = 0) {
  const p = clamp01(progress),
    t = clamp01(flight);
  const approach = smooth(0.168, 0.88, t);
  return {
    arc: (8 * smooth(0, 0.28, p) + 8 * smooth(0.24, 0.6, p)) * (1 - approach) + 16 * approach,
    dive: mix(0.16 * smooth(0, 0.32, p) + 0.84 * smooth(0.26, 0.82, p), 1, approach),
    align: smooth(0.56, 0.82, p),
    transfer: smooth(0.52, 0.65, p) * (1 - t),
    reveal: smooth(0.82, 1, p),
    opacity: (1 - smooth(0.6, 0.805, p)) * (1 - smooth(0.76, 1, t)),
    depart: (1 - smooth(0.02, 0.24, p)) * (1 - smooth(0.03, 0.36, t)),
    dialog: smooth(0.57, 1, t),
    reflection: smooth(0, 0.28, t),
  };
}
