import { useEffect, useRef, useState } from "react";

import { effects } from "./effects";
function savedLevel() {
  try {
    const value = Number(localStorage.getItem("sj-volume") ?? 38);
    if (value >= 0 && value <= 100) return value;
  } catch {
    // Keep the default if storage is unavailable.
  }
  return 38;
}

// Stream only after a user gesture. A media element keeps decoding off the UI
// thread and avoids expanding the whole song into a PCM buffer on phones.
function player(failed: () => void) {
  const song = new Audio();
  song.crossOrigin = "anonymous";
  song.loop = true;
  song.preload = "none";
  let context: AudioContext | undefined, gain: GainNode | undefined;
  let wanted = false,
    level = 0,
    quiet = false,
    generation = 0,
    timer = 0;
  try {
    context = new AudioContext({ latencyHint: "playback" });
    gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(context.destination);
    context.createMediaElementSource(song).connect(gain);
  } catch {
    void context?.close().catch(() => {});
    gain = context = undefined;
  }
  const fx = context ? effects(context) : undefined;
  function mix() {
    const volume = wanted && !document.hidden ? level * (quiet ? 0.13 : 1) : 0;
    if (!gain || !context) {
      song.volume = volume;
      return;
    }
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(volume, now, volume ? 0.105 : 0.028);
  }
  function error() {
    if (!wanted) return;
    wanted = false;
    update();
    failed();
  }
  function update(event?: Event) {
    const token = ++generation;
    clearTimeout(timer);
    mix();
    fx?.ready(wanted && !document.hidden && event?.type !== "pagehide");
    if (!wanted || document.hidden || event?.type === "pagehide") {
      const pause = () => {
        song.pause();
        if (context?.state === "running") void context.suspend().catch(() => {});
      };
      if (document.hidden || event?.type === "pagehide" || !gain) pause();
      else timer = window.setTimeout(pause, 165);
      return;
    }
    if (!song.src || song.error) song.src = "/music/blue-hour.mp3";
    // Both calls must happen synchronously within the click on mobile Safari.
    void Promise.all([context?.resume(), song.play()]).catch(() => {
      if (generation === token) error();
    });
  }
  song.addEventListener("error", error);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("pagehide", update);
  window.addEventListener("pageshow", update);
  return {
    set(on: boolean, value: number) {
      level = value / 100;
      wanted = on;
      update();
    },
    volume(value: number) {
      level = value / 100;
      mix();
    },
    duck(value: boolean) {
      quiet = value;
      mix();
    },
    close() {
      generation++;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pagehide", update);
      window.removeEventListener("pageshow", update);
      song.removeEventListener("error", error);
      fx?.close();
      song.pause();
      song.removeAttribute("src");
      song.load();
      void context?.close().catch(() => {});
    },
  };
}

export function useMusic() {
  const [sound, setSound] = useState(false);
  const level = useRef<number | null>(null);
  const getVolume = () => level.current ?? savedLevel();
  const [error, setError] = useState(false);
  const track = useRef<ReturnType<typeof player> | null>(null);
  useEffect(
    () => () => {
      track.current?.close();
      track.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!error) return;
    const id = window.setTimeout(() => setError(false), 4400);
    return () => clearTimeout(id);
  }, [error]);
  function toggleSound() {
    const failed = () => {
      setSound(false);
      setError(true);
    };
    try {
      if (sound) window.speechSynthesis?.cancel();
      setError(false);
      track.current ??= player(failed);
      track.current.set(!sound, getVolume());
      setSound(!sound);
    } catch {
      failed();
    }
  }
  function setVolume(v: number) {
    level.current = v;
    track.current?.volume(v);
    try {
      localStorage.setItem("sj-volume", String(v));
    } catch {
      // Session only.
    }
  }
  return { sound, toggleSound, getVolume, setVolume, error, track };
}
