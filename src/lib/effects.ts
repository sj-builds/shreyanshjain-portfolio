const names = [
  "select",
  "wave",
  "target",
  "visor-in",
  "visor-out",
  "next",
  "xray",
  "orbit",
  "copied",
  "code-ready",
  "delivered",
  "retry",
] as const;
type Name = (typeof names)[number];
let output: ReturnType<typeof effects> | undefined;
export function playCue(name: Name) {
  output?.play(name);
}
export function effectsLevel() {
  try {
    const level = localStorage.getItem("sj-effects");
    if (level !== null && +level >= 0 && +level <= 100) return +level;
  } catch {
    /* Storage is optional. */
  }
  return 62;
}
export function adjustEffects(level: number) {
  try {
    localStorage.setItem("sj-effects", String(level));
  } catch {
    /* Session only. */
  }
  output?.level(level);
}
export function effects(audio: AudioContext) {
  const bus = audio.createGain();
  bus.gain.value = 0;
  bus.connect(audio.destination);
  let volume = effectsLevel(),
    enabled = false,
    serial = 0,
    last = -Infinity;
  let load: AbortController | undefined;
  const buffers = new Map<Name, AudioBuffer>();
  const voices = new Set<{ node: AudioBufferSourceNode; gain: GainNode }>();
  function fade() {
    for (const { node, gain } of voices) {
      gain.gain.setTargetAtTime(0, audio.currentTime, 0.008);
      node.stop(audio.currentTime + 0.05);
    }
    voices.clear();
  }
  function mix() {
    bus.gain.setTargetAtTime(enabled ? volume / 100 : 0, audio.currentTime, 0.012);
  }
  function ready(on: boolean) {
    enabled = on;
    mix();
    if (!on) {
      serial++;
      load?.abort();
      load = undefined;
      fade();
      return;
    }
    if (load) return;
    const { signal } = (load = new AbortController());
    for (const name of names)
      if (!buffers.has(name)) {
        void fetch("/audio/orbit/" + name + ".wav", { signal })
          .then((r) => r.arrayBuffer())
          .then((data) => audio.decodeAudioData(data))
          .then((b) => {
            if (!signal.aborted) buffers.set(name, b);
          })
          .catch(() => {});
      }
  }
  function play(name: Name) {
    const now = performance.now();
    if (!enabled || document.hidden || !volume || (name === "select" && now - last < 80)) return;
    last = now;
    if (name.startsWith("visor-")) fade();
    const token = ++serial;
    const fire = () => {
      const buffer = buffers.get(name);
      if (!buffer || serial !== token || !enabled || voices.size >= 3 || document.hidden) return;
      const node = audio.createBufferSource(),
        gain = audio.createGain();
      node.buffer = buffer;
      node.connect(gain).connect(bus);
      const voice = { node, gain };
      voices.add(voice);
      node.onended = () => {
        voices.delete(voice);
        node.disconnect();
        gain.disconnect();
      };
      node.start();
    };
    if (name === "visor-in") window.setTimeout(fire, 75);
    else fire();
  }
  const api = {
    ready,
    play,
    level(value: number) {
      volume = value;
      mix();
    },
    close() {
      ready(false);
      buffers.clear();
      bus.disconnect();
      if (output === api) output = undefined;
    },
  };
  output = api;
  return api;
}
