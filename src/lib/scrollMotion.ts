import { useLayoutEffect, useRef } from "react";

type TimelineConstructor = new (options: { source: Element; axis: "block" }) => AnimationTimeline;
type Track = { player: Animation; from: number; to: number; time: number; hold: boolean };

// A scroll distance maps directly to a frame. No queued tweens, wheel
// interception, or independent render loop when the page is resting.
export function useScrollMotion(enabled: boolean) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!enabled || !ref.current?.animate) return;
    const hero = ref.current;
    const stage = hero.querySelector<HTMLElement>(".visor-stage")!;
    const projects = document.getElementById("projects")!;
    const rig = stage.querySelector<HTMLElement>(".rig")!;
    const visor = stage.querySelector<HTMLElement>(".visor-image")!;
    const suit = stage.querySelector<HTMLElement>(".float")!;
    const poster = suit.querySelector<HTMLImageElement>(".poster")!;
    const Timeline = window.ScrollTimeline as unknown as TimelineConstructor | undefined;
    const timeline =
      Timeline && "rangeStart" in Animation.prototype
        ? new Timeline({ source: document.documentElement, axis: "block" })
        : null;

    const tracks: Track[] = [];
    let scrollFrame = 0,
      hideAt = Infinity;
    function play(element: Element, from: number, to: number, frames: Keyframe[], hold = false) {
      if (to <= from) return;
      const options: KeyframeAnimationOptions = {
        fill: hold ? "both" : "none",
        ...(timeline
          ? { timeline, rangeStart: from + "px", rangeEnd: to + "px" }
          : { duration: 1000 }),
      };
      const player = element.animate(frames, options);
      if (!timeline) player.pause();
      tracks.push({ player, from, to, time: NaN, hold });
    }
    function sync() {
      scrollFrame = 0;
      const y = window.scrollY;
      const hidden = y >= hideAt;
      if (stage.inert !== hidden) stage.inert = hidden;
      if (timeline) return;
      for (const track of tracks) {
        const time = Math.min(
          1000,
          Math.max(track.hold ? 0 : -1, (1000 * (y - track.from)) / (track.to - track.from)),
        );
        if (time === track.time) continue;
        track.time = time;
        track.player.currentTime = time;
      }
    }
    function scroll() {
      if (timeline) sync();
      else if (!scrollFrame) scrollFrame = requestAnimationFrame(sync);
    }
    function clear() {
      for (const track of tracks) track.player.cancel();
      tracks.length = 0;
    }
    function build() {
      clear();
      const h = stage.offsetHeight;
      const viewport = hero.offsetHeight - h;
      if (viewport <= 0) return;
      // Let a short landscape screen expose all of the home controls before pinning.
      const pin = Math.max(0, h - viewport);
      const travel = viewport * 0.94;
      const end = pin + travel;
      const bounds = stage.getBoundingClientRect();
      const suitBox = rig.getBoundingClientRect();
      const x = suitBox.left - bounds.left + visor.offsetLeft;
      const y = suitBox.top - bounds.top + visor.offsetTop;
      const dx = bounds.width / 2 - x;
      const dy = h - viewport / 2 - y;
      const zoom = Math.min(
        24,
        Math.max(10, bounds.width / (suitBox.width * 0.18), viewport / (suitBox.height * 0.13)),
      );
      const maxScroll = document.documentElement.scrollHeight - innerHeight;
      const pageY = window.scrollY;
      const rows = Array.from(
        document.querySelectorAll<HTMLElement>(
          "main .reveal:not(#skills), #skills .skill, #contact .contact-text, #contact .signal-form",
        ),
        (el) => ({ el, top: el.getBoundingClientRect().top + pageY }),
      );
      const about = document.getElementById("about")!;
      const aboutTop = about.getBoundingClientRect().top + pageY;
      const aboutEnd = aboutTop + about.offsetHeight;
      const planet = stage.querySelector(".planet")!;
      const bubbles = stage.querySelector(".bubble-field")!;
      const lines = stage.querySelector(".orbit-lines")!;

      // Give the camera a detailed layer up front, avoiding several raster
      // size changes mid-dive. Limit it to the selected artwork's pixel budget.
      const pixels = poster.currentSrc.endsWith("/pilot.webp") ? 1536 : 3072;
      const ratio = pixels / (suitBox.width * window.devicePixelRatio);
      poster.style.setProperty("--poster-scale", String(Math.max(1, Math.min(3, ratio))));
      stage.style.setProperty("--pin-top", -pin + "px");
      hideAt = pin + travel * 0.235;
      // The visor is the projection origin. Move toward it along the Z axis,
      // panning to the actual helmet location in each responsive layout.
      function camera(pan: number, depth: number) {
        return (
          "translate3d(" +
          dx * pan +
          "px," +
          dy * pan +
          "px,0) perspective(1000px) translateZ(" +
          depth +
          "px)"
        );
      }
      play(
        suit,
        pin,
        end,
        [
          { offset: 0, transform: camera(0, 0), opacity: 1, easing: "cubic-bezier(.32,0,.62,.59)" },
          { offset: 0.35, transform: camera(0.72, 445), easing: "cubic-bezier(.27,.43,.52,.92)" },
          { offset: 0.62, transform: camera(1, 786), opacity: 1 },
          { offset: 0.84, transform: camera(1, 1000 - 1000 / zoom), opacity: 0.28 },
          { offset: 0.96, transform: camera(1, 1000 - 960 / zoom), opacity: 0 },
          { offset: 1, transform: "none", opacity: 0 },
        ],
        true,
      );
      play(
        planet,
        pin,
        end,
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(1.17)", opacity: 0.65, offset: 0.38 },
          { transform: "scale(1.37)", opacity: 0, offset: 0.8 },
          { transform: "none", opacity: 0 },
        ],
        true,
      );
      play(
        stage.querySelector(".entry-shade")!,
        pin + travel * 0.36,
        pin + travel * 0.72,
        [{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }],
        true,
      );
      play(
        stage.querySelector(".ambient-sky")!,
        pin,
        pin + travel * 0.6,
        [{ opacity: 1 }, { opacity: 0 }],
        true,
      );
      play(lines, pin, pin + travel * 0.37, [{ opacity: 0.9 }, { opacity: 0 }], true);
      play(
        bubbles,
        pin,
        pin + travel * 0.25,
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(1.24)", opacity: 0 },
        ],
        true,
      );
      for (const el of stage.querySelectorAll(".intro,.ground")) {
        play(
          el,
          pin,
          pin + travel * 0.24,
          [
            { transform: "translateY(0)", opacity: 1 },
            { transform: "translateY(-" + Math.min(85, viewport * 0.1) + "px)", opacity: 0 },
          ],
          true,
        );
      }

      // Measure once per layout. Each row finishes its entrance before the
      // reading area, with a small offset for adjacent cards on wide screens.
      for (const { el, top } of rows) {
        const card = el.classList.contains("work");
        const skill = el.classList.contains("skill");
        const lead = el.classList.contains("section-title");
        const delay =
          card && el.matches(":nth-child(even)") && bounds.width > 800 ? viewport * 0.035 : 0;
        const from = Math.max(0, top - viewport);
        const to = Math.min(
          maxScroll,
          from + delay + viewport * (card ? 0.33 : lead ? 0.34 : 0.24),
        );
        const lift = Math.min(lead ? 105 : card ? 86 : skill ? 28 : 56, viewport * 0.12);
        const tilt = card ? "perspective(1100px) rotateX(6deg) scale(.975)" : "";
        play(el, from, to, [
          {
            opacity: 0,
            transform: "translateY(" + lift + "px) " + tilt,
            easing: "cubic-bezier(.21,.66,.35,1)",
          },
          { opacity: 1, transform: "none" },
        ]);
      }
      const eclipse = about.querySelector(".eclipse");
      if (eclipse)
        play(eclipse, aboutTop - viewport, aboutEnd, [
          { transform: "translateY(8%) rotate(-9deg)" },
          { transform: "translateY(-8%) rotate(9deg)" },
        ]);
      sync();
    }
    function toggle(active: boolean) {
      const before = projects.getBoundingClientRect().top;
      hero.toggleAttribute("data-dive", active);
      if (before <= innerHeight * 0.5) {
        window.scrollBy({
          top: projects.getBoundingClientRect().top - before,
          behavior: "instant",
        });
      }
    }
    toggle(true);
    // The first observation already runs before paint. Rebuilding a second
    // set of timelines on the first scroll can discard newly composited layers.
    const observer = new ResizeObserver(build);
    for (const item of document.querySelectorAll(
      "main > section,.visor-stage,.rig,.works,.lab,.split",
    ))
      observer.observe(item);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      observer.disconnect();
      cancelAnimationFrame(scrollFrame);
      clear();
      stage.inert = false;
      poster.style.removeProperty("--poster-scale");
      stage.style.removeProperty("--pin-top");
      toggle(false);
    };
  }, [enabled]);
  return ref;
}
