// Haptics stay independent of music and never play an audio cue.
type Cue = "press" | "launch" | "wave" | "switch";
export function cueFor(target: Element): Cue {
  if (target.matches(".satellite,.work button,.model-nav button")) return "launch";
  if (target.matches(".greet")) return "wave";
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
