type Cue = "press" | "launch" | "switch";
export function cueFor(target: Element): Cue {
  if (target.matches(".satellite,.destinations a,.work button,.model-nav button")) return "launch";
  if (target.matches(".setting,.palettes button")) return "switch";
  return "press";
}
export function vibrate(cue: Cue) {
  try {
    navigator.vibrate?.(cue === "launch" ? [12, 35, 17] : 8);
  } catch {
    /* Device policy may disallow vibration. */
  }
}
