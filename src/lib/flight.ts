// One native scroll distance drives both directions, including fast jumps.
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export function smooth(from: number, to: number, x: number) {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}
export const projectStop = (index: number) => index + 1.515;
export function flightPose(progress: number, count: number, rest = 0) {
  const p = Math.max(0, Math.min(count + 0.82, progress));
  const dive = smooth(0, 0.99, p);
  const reveal = smooth(0.54, 0.93, p);
  const index = Math.min(count - 1, Math.max(0, Math.round(p - projectStop(0))));
  // Settle on the readable side of a chapter when a gesture ends mid-turn.
  // This only adjusts the camera, never the page scroll position.
  const local = (p - projectStop(index)) * (1 - rest * 0.76 * smooth(0.74, 1.01, p));
  const turn =
    (index === 0 && local < 0) || (index === count - 1 && local > 0)
      ? 0
      : smooth(0.29, 0.5, Math.abs(local));
  const side = local < 0 ? -1 : 1;
  const approach = 1 - smooth(0.6, 1.28, p);
  return {
    index,
    dive,
    reveal,
    local,
    turn,
    side,
    copy: smooth(0.69, 0.97, p) * (1 - turn * 0.96),
    model: smooth(0.61, 0.96, p) * (1 - turn * 0.94),
    view: {
      yaw: 0.46 + local * 1.14 + side * turn * 0.45,
      pitch: 0.42 + 0.13 * Math.sin(local * 3.2) + approach * 0.24,
      zoom: 0.5 - 0.12 * turn + 0.13 * approach,
      wire: false,
    },
  };
}
