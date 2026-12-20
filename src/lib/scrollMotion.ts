import { useLayoutEffect, useRef } from "react";

type TimelineConstructor = new (options: { source: Element; axis: "block" }) => AnimationTimeline;
type Track = { player: Animation; from: number; to: number; time: number; hold: boolean };

// Map native scroll position to transforms. The page keeps the same layout with
// or without motion, including before hydration and when deep linking.
export function useScrollMotion(enabled: boolean) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!enabled || !ref.current?.animate) return;
    const hero = ref.current;
    const about = document.getElementById("about")!;
    const experience = document.getElementById("experience")!;
    const contact = document.getElementById("contact")!;
    const Timeline = window.ScrollTimeline as unknown as TimelineConstructor | undefined;
    const timeline =
      Timeline && "rangeStart" in Animation.prototype
        ? new Timeline({ source: document.documentElement, axis: "block" })
        : null;

    const nativeHero = document.documentElement.dataset.viewTimeline === "on";
    const tracks: Track[] = [];
    let layers: Animation[] = [];
    let heroHeight = 0,
      lastPose = -1;
    let scrollFrame = 0;
    function play(element: Element, from: number, to: number, frames: Keyframe[], hold = false) {
      if (to <= from) return;
      const player = element.animate(frames, {
        fill: hold ? "both" : "none",
        ...(timeline
          ? { timeline, rangeStart: from + "px", rangeEnd: to + "px" }
          : { duration: 1000 }),
      });
      if (!timeline) player.pause();
      tracks.push({ player, from, to, time: NaN, hold });
    }
    // Only browsers without native scroll timelines need a scroll listener.
    function sync() {
      scrollFrame = 0;
      const y = window.scrollY;
      if (!nativeHero && heroHeight) {
        const pose = Math.min(1000, Math.max(0, (y * 1000) / heroHeight));
        if (pose !== lastPose) {
          for (const layer of layers) layer.currentTime = pose;
          lastPose = pose;
        }
      }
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
      if (!scrollFrame) scrollFrame = requestAnimationFrame(sync);
    }
    function clear() {
      for (const track of tracks) track.player.cancel();
      tracks.length = 0;
    }

    function build() {
      clear();
      // Batch layout reads before creating players. No geometry reads or
      // React updates run on the scroll path.
      const viewport = window.innerHeight;
      const maxScroll = document.documentElement.scrollHeight - viewport;
      if (maxScroll <= 0) return;
      const y = window.scrollY;
      const top = (element: Element) => element.getBoundingClientRect().top + y;
      heroHeight = hero.offsetHeight;
      const wide = hero.offsetWidth > 800;
      const aboutTop = top(about);
      const aboutEnd = aboutTop + about.offsetHeight;
      const careerTop = top(experience);
      const careerEnd = careerTop + experience.offsetHeight;
      const contactTop = top(contact);
      const horizonEnd = contactTop + contact.offsetHeight - viewport;
      const rows = Array.from(
        document.querySelectorAll<HTMLElement>(
          "main .reveal:not(#skills), #skills .skill, #contact .contact-text, #contact .signal-form",
        ),
        (el) => ({ el, start: top(el), height: el.offsetHeight }),
      );

      // The CSS players already exist before hydration. Seek those same
      // instances on older engines so the first scroll never resets.
      if (!nativeHero) {
        layers = hero
          .getAnimations({ subtree: true })
          .filter((a) => "animationName" in a && String(a.animationName).endsWith("-depth"));
        lastPose = -1;
      }

      // Two independent orbital paths follow the viewport across the whole
      // document, including expanded lab items and certifications.
      play(
        document.querySelector(".sky-near")!,
        0,
        maxScroll,
        [
          { transform: "translate3d(0,34vh,0) rotate(-30deg)" },
          { transform: "translate3d(-8vw,-12vh,0) rotate(46deg)" },
          { transform: "translate3d(3vw,-40vh,0) rotate(118deg)" },
          { transform: "translate3d(-5vw,6vh,0) rotate(208deg)" },
          { transform: "translate3d(0,-33vh,0) rotate(302deg)" },
        ],
        true,
      );
      play(
        document.querySelector(".sky-far")!,
        0,
        maxScroll,
        [
          { transform: "translate3d(0,-25vh,0) rotate(35deg)" },
          { transform: "translate3d(6vw,16vh,0) rotate(-52deg)" },
          { transform: "translate3d(0,-16vh,0) rotate(-143deg)" },
          { transform: "translate3d(5vw,30vh,0) rotate(-220deg)" },
        ],
        true,
      );

      for (const { el, start, height } of rows) {
        const card = el.classList.contains("work");
        const skill = el.classList.contains("skill");
        const lead = el.classList.contains("section-title");
        const from = Math.max(0, start - viewport);
        const even = el.matches(":nth-child(even)");
        const delay = card && even && wide ? viewport * 0.035 : 0;
        const to = Math.min(maxScroll, from + delay + viewport * (card || lead ? 0.31 : 0.22));
        const lift = Math.min(lead ? 85 : card ? 66 : skill ? 24 : 44, viewport * 0.095);
        const tilt = card ? "perspective(1100px) rotateX(6deg) scale(.975)" : "";
        play(el, from, to, [
          {
            opacity: 0,
            transform: "translateY(" + lift + "px) " + tilt,
            easing: "cubic-bezier(.21,.66,.35,1)",
          },
          { opacity: 1, transform: "none" },
        ]);
        if (card) {
          const turn = even ? -8 : 8;
          play(el.querySelector(".art img")!, from, start + height, [
            { transform: "perspective(850px) translateY(4%) rotateY(" + turn + "deg)" },
            { transform: "perspective(850px) translateY(0%) rotateY(0deg)", offset: 0.42 },
            { transform: "perspective(850px) translateY(-4%) rotateY(" + -turn + "deg)" },
          ]);
          // A narrow strip of reflected light crosses the glass as it turns.
          // Both layers follow the same scroll position on a fast reversal.
          play(el.querySelector(".art-glint")!, from, start + height, [
            { transform: "translateX(-160%)", opacity: 0 },
            { opacity: 0.15, offset: 0.32 },
            { transform: "translateX(440%)", opacity: 0, offset: 0.78 },
            { transform: "translateX(440%)", opacity: 0 },
          ]);
        }
      }
      play(about.querySelector(".eclipse")!, aboutTop - viewport, aboutEnd, [
        { transform: "translate3d(3%,24%,0) rotate(-58deg)" },
        { transform: "translate3d(-7%,0,0) rotate(0deg)" },
        { transform: "translate3d(0,-24%,0) rotate(72deg)" },
      ]);
      play(
        experience.querySelector(".journey-light")!,
        careerTop - viewport * 0.72,
        careerEnd - viewport * 0.34,
        [{ transform: "translateY(-100%)" }, { transform: "translateY(0%)" }],
        true,
      );
      play(
        contact.querySelector(".contact-horizon")!,
        contactTop - viewport,
        horizonEnd,
        [{ transform: "translateY(-14%) scaleX(-1)" }, { transform: "translateY(0) scaleX(-1)" }],
        true,
      );
      play(
        contact.querySelector(".ambient-sky")!,
        contactTop - viewport,
        maxScroll,
        [{ transform: "translate3d(-4%,19%,0)" }, { transform: "translate3d(0,0,0)" }],
        true,
      );
      if (!timeline || !nativeHero) sync();
    }

    const observer = new ResizeObserver(build);
    for (const item of document.querySelectorAll("main > section,.works,.lab,.split,footer"))
      observer.observe(item);
    // A quick reversal can cross several sections before the next paint.
    // Resume immediately, but only suspend layers that stay out of view.
    const pending = new Set<Element>();
    let pauseTimer = 0;
    const visibility = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) {
            pending.delete(target);
            target.removeAttribute("data-away");
          } else if (!target.hasAttribute("data-away")) {
            pending.add(target);
          }
        }
        window.clearTimeout(pauseTimer);
        if (pending.size) {
          pauseTimer = window.setTimeout(() => {
            for (const target of pending) target.toggleAttribute("data-away", true);
            pending.clear();
          }, 360);
        }
      },
      { rootMargin: "50% 0px" },
    );
    visibility.observe(hero);
    visibility.observe(about);
    visibility.observe(experience);
    visibility.observe(contact);
    if (!timeline || !nativeHero) window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      observer.disconnect();
      visibility.disconnect();
      window.clearTimeout(pauseTimer);
      hero.removeAttribute("data-away");
      about.removeAttribute("data-away");
      experience.removeAttribute("data-away");
      contact.removeAttribute("data-away");
      cancelAnimationFrame(scrollFrame);
      clear();
    };
  }, [enabled]);
  return ref;
}
