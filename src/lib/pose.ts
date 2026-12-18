import layers from "../data/rig.json";

// All pivots are the projected joint centers of the Blender rig, in pixels.
export const frameSize = 1248;
export const cycle = 9.6;
export const greeting = 2.85;
const radians = Math.PI / 180;
const { sin, cos } = Math;

export function createPose() {
  const bones = layers.map((part) => ({
    ...part,
    x: part.px,
    y: part.py,
    angle: 0,
    yaw: 0,
    pitch: 0,
  }));
  const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
  type Bone = (typeof bones)[number];
  function bend(b: Bone, angle: number, parent?: Bone) {
    b.angle = angle * radians;
    if (!parent) return;
    const s = sin(parent.angle),
      c = cos(parent.angle);
    const dx = b.px - parent.px,
      dy = b.py - parent.py;
    b.x = parent.x + dx * c - dy * s;
    b.y = parent.y + dx * s + dy * c;
    b.angle += parent.angle;
  }
  // The upper arm leads, then the elbow follows, then the wrist rolls.
  // The second arm and boots move in opposition to the shift in weight.
  function step(time: number, waveTime: number, lookX = 0, lookY = 0) {
    const phase = (2 * Math.PI * time) / cycle;
    const t = Math.max(0, Math.min(greeting, waveTime));
    const ease = (a: number) => 0.5 - 0.5 * cos(Math.PI * Math.min(1, Math.max(0, a)));
    const lift = ease(t / 0.55) * ease((greeting - t) / 0.64);
    const hello = lift * sin((t - 0.46) * Math.PI * 2.12);
    const breath = sin(phase * 2);
    const { torso, farBoot, nearBoot, reach, sleeve, forearm, head, wave } = byName;
    bend(torso, 0.6 * breath + 1.2 * lift);
    bend(farBoot, 4.7 * sin(phase * 2 + 0.6) + 2.2 * lift);
    bend(nearBoot, -5.7 * sin(phase * 2 - 0.4) - 2 * lift);
    bend(reach, 4.1 * sin(phase * 2 - 0.68) + 2 * sin(phase) + 3.4 * lift);
    bend(head, 2.3 * sin(phase + 0.4) - 4.4 * lift + 0.9 * hello + lookX * 2.9);
    head.yaw = 0.036 * sin(phase) + 0.048 * lookX + 0.025 * lift;
    head.pitch = 0.028 * lookY + 0.037 * lift * cos((t - 0.56) * 5);
    bend(sleeve, 2.8 * breath - 6.2 * lift);
    bend(forearm, 2.2 * sin(phase * 2 - 0.55) - 1.7 * lift + 5.8 * hello, sleeve);
    bend(
      wave,
      4 * sin(phase * 2 - 1.35) + 4 * lift + 15.5 * lift * sin((t - 0.55) * Math.PI * 2.12),
      forearm,
    );
    wave.yaw = 0.11 * hello;
    wave.pitch = 0.049 * lift;
  }
  return { bones, step };
}
export type Bone = ReturnType<typeof createPose>["bones"][number];
