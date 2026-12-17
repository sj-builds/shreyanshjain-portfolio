import { useEffect, useRef, useState } from "react";

const notes = {
  focus: [659],
  launch: [440, 659],
  ready: [659, 880],
  sent: [523, 659, 784, 1047],
  retry: [392, 330],
};

export function useContactSound() {
  const context = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(
    () => () => {
      void context.current?.close().catch(() => {});
      context.current = null;
    },
    [],
  );

  function play(cue: keyof typeof notes) {
    const audio = context.current;
    if (!audio || audio.state !== "running" || document.hidden) return;
    // A device or audio policy failure must never interrupt a verification request.
    try {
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
      setUnsupported(true);
      setEnabled(false);
      context.current = null;
      void audio.close().catch(() => {});
    }
  }

  async function toggle() {
    if (context.current) {
      void context.current.close().catch(() => {});
      context.current = null;
      setEnabled(false);
      return;
    }
    try {
      const audio = new AudioContext();
      context.current = audio;
      await audio.resume();
      if (context.current !== audio) return;
      setEnabled(true);
      play("ready");
    } catch {
      void context.current?.close().catch(() => {});
      context.current = null;
      setEnabled(false);
      setUnsupported(true);
    }
  }

  return { enabled, unsupported, toggle, play };
}
