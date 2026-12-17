import { useEffect, useRef } from "react";

const notes = {
  focus: [659],
  launch: [440, 659],
  ready: [659, 880],
  sent: [523, 659, 784, 1047],
  retry: [392, 330],
};

export function useContactSound() {
  const context = useRef<AudioContext | null>(null);

  useEffect(
    () => () => {
      void context.current?.close().catch(() => {});
      context.current = null;
    },
    [],
  );

  // Browsers require a user gesture before audio can start. No page-load sound.
  function unlock() {
    try {
      const audio = (context.current ??= new AudioContext());
      if (audio.state === "suspended") void audio.resume().catch(() => {});
    } catch {
      // The form still works when Web Audio is unavailable.
    }
  }

  async function play(cue: keyof typeof notes) {
    if (document.hidden) return;
    if (!context.current && navigator.userActivation?.isActive) unlock();
    const audio = context.current;
    if (!audio) return;
    // A device or audio policy failure must never interrupt a verification request.
    try {
      if (audio.state === "suspended") await audio.resume();
      if (context.current !== audio || audio.state !== "running" || document.hidden) return;
      const length = cue === "focus" ? 0.09 : 0.28;
      notes[cue].forEach((frequency, i) => {
        const start = audio.currentTime + i * 0.075;
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        tone.frequency.value = frequency;
        volume.gain.setValueAtTime(0, start);
        volume.gain.linearRampToValueAtTime(cue === "focus" ? 0.019 : 0.045, start + 0.012);
        volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
        tone.connect(volume).connect(audio.destination);
        tone.start(start);
        tone.stop(start + length);
      });
    } catch {
      if (context.current !== audio) return;
      context.current = null;
      void audio.close().catch(() => {});
    }
  }

  return { unlock, play };
}
