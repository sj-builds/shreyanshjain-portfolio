import { smooth } from "./flight";

// Use the document's real scroll position so the camera, scrollbar and focus agree.
// A new gesture takes over immediately, even during a long in-page link transition.
export function createScroll() {
  let frame = 0;
  let wheelTarget: number | undefined;
  let lastFineInput = -Infinity;
  function cancel() {
    cancelAnimationFrame(frame);
    frame = 0;
    wheelTarget = undefined;
  }
  const limit = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const move = (top: number) => window.scrollTo({ top, behavior: "instant" });

  function to(target: number, animate: boolean, finish?: () => void) {
    cancel();
    const start = scrollY;
    const end = Math.max(0, Math.min(target, limit()));
    const distance = Math.abs(start - end);
    const duration = Math.min(2200, 350 + 500 * Math.sqrt(distance / innerHeight));
    let previous: number | undefined;
    let elapsed = 0;
    function tick(now: number) {
      // A delayed frame must not skip a section when the browser resumes drawing.
      elapsed += Math.min(34, now - (previous ?? now));
      previous = now;
      const t = elapsed / duration;
      if (t >= 1) {
        frame = 0;
        move(end);
        finish?.();
        return;
      }
      move(start + (end - start) * smooth(0, 1, t));
      frame = requestAnimationFrame(tick);
    }
    if (animate && distance > 4) frame = requestAnimationFrame(tick);
    else {
      move(end);
      finish?.();
    }
  }

  function wheel(event: WheelEvent) {
    if (
      !event.cancelable ||
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !event.deltaY ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      (event.target instanceof Element &&
        event.target.closest("input, textarea, select, [contenteditable], dialog")) ||
      document.querySelector("dialog[open]")
    ) {
      cancel();
      return;
    }
    const now = performance.now();
    // Leave high-resolution trackpad streams and their native inertia alone.
    if (event.deltaMode === 0 && (Math.abs(event.deltaY) < 40 || !Number.isInteger(event.deltaY)))
      lastFineInput = now;
    if (now - lastFineInput < 160) {
      cancel();
      return;
    }
    const delta =
      event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    const from = scrollY;
    const continuing = wheelTarget !== undefined && (wheelTarget - from) * delta > 0;
    const target = Math.max(0, Math.min(limit(), (continuing ? wheelTarget! : from) + delta));
    if (Math.abs(target - from) < 0.5) {
      cancel();
      return;
    }
    event.preventDefault();
    if (!continuing) cancel();
    wheelTarget = target;
    if (frame) return;
    let prev = now;
    let position = from;
    const tick = (time: number) => {
      if (Math.abs(scrollY - position) > 1.5) {
        cancel();
        return;
      }
      const dt = Math.min(34, Math.max(1, time - prev));
      prev = time;
      const goal = wheelTarget!;
      position += (goal - position) * (1 - Math.exp(-dt / 68));
      // Finish even on displays where scroll offsets round to device pixels.
      if (Math.abs(goal - position) < 1) {
        move(goal);
        cancel();
        return;
      }
      move(position);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  return { cancel, to, wheel };
}
