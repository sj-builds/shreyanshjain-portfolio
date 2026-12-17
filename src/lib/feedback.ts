// All sounds share one context. No samples, microphone or autoplay on load.
type Cue = "hover" | "press" | "launch" | "back" | "wave" | "zoom" | "guide" | "switch";
const notes: Record<Cue, number[]> = {
  hover: [1174],
  press: [660, 988],
  wave: [523, 784, 1046],
  launch: [147, 294, 440, 587],
  back: [660, 392],
  zoom: [880, 1174],
  guide: [440, 659, 880],
  switch: [784, 1046],
};
export function cueFor(target: Element): Cue {
  if (target.matches(".satellite,.work button,.model-nav button")) return "launch";
  if (target.matches(".greet")) return "wave";
  if (target.matches(".dismiss")) return "back";
  if (target.matches(".model-tools button")) return "zoom";
  if (target.matches(".ask,.prompt button,.suggestions button")) return "guide";
  if (target.matches(".setting,.palettes button")) return "switch";
  return "press";
}
export function vibrate(cue: Cue) {
  try {
    navigator.vibrate?.(cue === "launch" ? [12, 35, 17] : cue === "wave" ? [8, 38, 8] : 8);
  } catch {
    /* Device policy may disallow vibration. */
  }
}
export function play(ctx: AudioContext, cue: Cue, position = 0) {
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  const at = ctx.currentTime;
  const pan = ctx.createStereoPanner?.();
  if (pan) {
    pan.pan.value = Math.max(-0.72, Math.min(0.72, position));
    pan.connect(ctx.destination);
  }
  const gain = cue === "hover" ? 0.008 : cue === "launch" ? 0.044 : 0.029;
  const length = cue === "hover" ? 0.075 : cue === "launch" ? 0.42 : cue === "wave" ? 0.29 : 0.17;
  notes[cue].forEach((pitch, i) => {
    const t = at + i * length * 0.32;
    const tone = ctx.createOscillator();
    const volume = ctx.createGain();
    tone.frequency.setValueAtTime(pitch * (cue === "launch" ? 0.72 : 0.985), t);
    tone.frequency.exponentialRampToValueAtTime(pitch, t + length * 0.36);
    volume.gain.setValueAtTime(0.00001, t);
    volume.gain.exponentialRampToValueAtTime(gain / (1 + i * 0.5), t + 0.008);
    volume.gain.exponentialRampToValueAtTime(0.00001, t + length);
    tone.connect(volume).connect(pan ?? ctx.destination);
    tone.start(t);
    tone.stop(t + length + 0.01);
  });
  if (cue !== "launch") return;
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.63), ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    env = ctx.createGain();
  source.buffer = noise;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(170, at);
  filter.frequency.exponentialRampToValueAtTime(4200, at + 0.58);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(0.055, at + 0.32);
  env.gain.exponentialRampToValueAtTime(0.0001, at + 0.62);
  source
    .connect(filter)
    .connect(env)
    .connect(pan ?? ctx.destination);
  source.start(at);
}
