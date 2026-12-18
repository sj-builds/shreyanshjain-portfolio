import { useEffect, useRef } from "react";
import { ArrowDown, ArrowUp, Box, LayoutGrid } from "lucide-react";
import projects from "@/data/projects.json";
import { flightPose, projectStop, smooth } from "@/lib/flight";
import { sceneRenderer, starTunnel } from "@/lib/flightScene";
import { loadModel } from "@/lib/model";

function runFlight(deck: HTMLElement) {
  const stage = deck.parentElement!,
    track = stage.parentElement!;
  const home = stage.querySelector<HTMLElement>(".flight-home")!;
  const space = home.querySelector<HTMLElement>(".space")!;
  const copy = home.querySelector<HTMLElement>(".inside")!;
  const visor = space.querySelector<HTMLElement>(".visor-image")!;
  const model = deck.querySelector<HTMLElement>(".flight-object")!;
  const captions = Array.from(deck.querySelectorAll<HTMLElement>(".flight-caption"));
  const stops = Array.from(deck.querySelectorAll<HTMLButtonElement>("[data-stop]"));
  const prev = deck.querySelector<HTMLButtonElement>(".flight-prev")!;
  const next = deck.querySelector<HTMLButtonElement>(".flight-next")!;
  const guide = deck.querySelector<HTMLElement>(".flight-orbit")!;
  const pilot = deck.querySelector<HTMLElement>(".flight-guide")!;
  const bar = deck.querySelector<HTMLElement>(".flight-distance i")!;
  const stars = starTunnel(deck.querySelector<HTMLCanvasElement>(".flight-stars")!);
  const renderer = sceneRenderer(model);
  const controller = new AbortController(),
    { signal } = controller;
  const count = projects.length;
  let width = 0,
    height = 0,
    step = 1,
    start = 0,
    midX = 0,
    midY = 0,
    scale = 1,
    centerY = 0;
  let frame = 0,
    prior = 0,
    position = -1,
    active = -1,
    shown = false,
    measuring = true,
    prepared = false;
  let previousCaption: HTMLElement | undefined;
  function measure() {
    measuring = false;
    stage.style.removeProperty("top");
    space.style.removeProperty("transform");
    const hero = home.getBoundingClientRect(),
      box = visor.getBoundingClientRect();
    width = hero.width;
    height = deck.offsetHeight;
    const excess = Math.max(0, hero.height - height);
    stage.style.top = -excess + "px";
    start = track.getBoundingClientRect().top + scrollY + excess;
    step = (track.offsetHeight - stage.offsetHeight) / (count + 0.82);
    centerY = hero.height - height / 2;
    midX = box.left + box.width / 2 - hero.left;
    midY = box.top + box.height / 2 - hero.top;
    scale = Math.min(
      13,
      Math.max(6, width / Math.max(1, box.width), height / Math.max(1, box.height)),
    );
    stars.resize(width, height);
    position = -1;
  }
  function arrange(p: number, rest: number) {
    const pose = flightPose(p, count, rest);
    const { dive, reveal, side, turn, local, index } = pose;
    const transition = p > 0 && p < 1;
    const complete = p >= 1;
    if (!complete) {
      const z = Math.pow(scale, dive);
      const aim = smooth(0, 0.82, p);
      const x = (width / 2 - midX) * aim + midX * (1 - z),
        y = (centerY - midY) * aim + midY * (1 - z);
      space.style.transform =
        p > 0 ? "translate3d(" + x + "px," + y + "px,0) scale(" + z + ")" : "";
      copy.style.opacity = String(1 - smooth(0.015, 0.33, p));
      copy.style.translate = "0 " + -Math.min(1, p) * 60 + "px";
      home.style.setProperty("--depart", String(1 - smooth(0.04, 0.37, p)));
      home.style.setProperty("--reflection", String(smooth(0.1, 0.65, p) * 0.92));
    }
    home.toggleAttribute("data-diving", transition);
    home.inert = p > 0.29;
    if (complete !== space.hasAttribute("data-submerged")) {
      space.toggleAttribute("data-submerged", complete);
      home.style.visibility = complete ? "hidden" : "";
    }
    if (!prepared && p > 0.035) {
      prepared = true;
      void loadModel(projects[0].art).catch(() => {});
    }
    deck.style.opacity = String(reveal);
    deck.inert = reveal < 0.62;
    deck.style.visibility = reveal > 0 ? "visible" : "hidden";
    if (p < 0.35) {
      if (shown) {
        renderer.clear();
        shown = false;
        active = -1;
      }
      return;
    }
    shown = true;
    if (index !== active) {
      active = index;
      const work = projects[index];
      deck.style.setProperty("--tint", work.accent);
      if (previousCaption && previousCaption !== captions[index]) {
        if (previousCaption.contains(document.activeElement))
          stops[index].focus({ preventScroll: true });
        previousCaption.hidden = true;
      }
      previousCaption = captions[index];
      previousCaption.hidden = false;
      for (const [i, button] of stops.entries())
        button.setAttribute("aria-current", String(i === index));
      const following = projects[index + 1];
      if (
        following &&
        !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
      )
        void loadModel(following.art).catch(() => {});
      prev.setAttribute("aria-label", index === 0 ? "Return to astronaut" : "Previous project");
      next.setAttribute("aria-label", index === count - 1 ? "See project grid" : "Next project");
    }
    const warp = Math.exp(-Math.pow((p - 0.75) / 0.23, 2));
    stars.draw(p, warp, width <= 740 && height > 520);
    bar.style.transform = "scaleX(" + Math.min(1, Math.max(0.01, (p - 0.7) / (count + 0.12))) + ")";
    guide.style.transform = "rotate(" + (-17 + 9 * p) + "deg) scale(" + (1 + 0.12 * turn) + ")";
    pilot.style.transform = `translate3d(${-9 * Math.sin(p * 1.36)}%,${7 * Math.cos(p * 2.2)}%,0) rotate(${-24 + Math.sin(p * 1.2) * 14}deg)`;
    const caption = captions[index];
    caption.style.opacity = String(pose.copy);
    caption.style.transform =
      "perspective(900px) translate3d(0," +
      -side * turn * 46 +
      "px," +
      -turn * 90 +
      "px) rotateX(" +
      side * turn * 7 +
      "deg)";
    model.style.opacity = String(pose.model);
    model.style.transform =
      "translate3d(" +
      -side * turn * 14 +
      "%," +
      -local * 4 +
      "%,0) rotate(" +
      -side * turn * 9 +
      "deg)";
    renderer.draw(index, pose.view);
  }
  let rest = 1,
    changedAt = 0,
    lastGoal = -1;
  function update(now: number) {
    frame = 0;
    if (document.hidden) return;
    if (measuring) measure();
    const goal = Math.max(0, Math.min(count + 0.82, (scrollY - start) / Math.max(1, step)));
    const delta = goal - position;
    if (goal !== lastGoal) {
      lastGoal = goal;
      changedAt = now;
    }
    const settling = goal > 0.74 && goal < count + 0.82;
    const resting = !settling || now - changedAt > 90;
    if (!delta && rest === 1 && resting) return;
    const dt = prior ? Math.min(70, now - prior) : 16;
    prior = now;
    rest = rest + ((resting ? 1 : 0) - rest) * (1 - Math.exp(-dt / (resting ? 65 : 24)));
    if (resting && rest > 0.994) rest = 1;
    position =
      position < 0 || Math.abs(delta) > 1.4 || Math.abs(delta) < 0.001
        ? goal
        : position + delta * (1 - Math.exp(-dt / 48));
    arrange(position, rest);
    if (position !== goal || rest !== 1) request();
    else prior = 0;
  }
  function request() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(update);
  }
  function seek(i: number) {
    if (i >= count) {
      document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    window.scrollTo({ top: i < 0 ? 0 : start + projectStop(i) * step, behavior: "smooth" });
  }
  prev.addEventListener("click", () => seek(active - 1), { signal });
  next.addEventListener("click", () => seek(active + 1), { signal });
  stops.forEach((b, i) => b.addEventListener("click", () => seek(i), { signal }));
  const observer = new ResizeObserver(() => {
    measuring = true;
    request();
  });
  observer.observe(home);
  observer.observe(deck);
  observer.observe(track);
  window.addEventListener("scroll", request, { signal, passive: true });
  document.addEventListener("visibilitychange", request, { signal });
  request();
  return () => {
    controller.abort();
    observer.disconnect();
    renderer.dispose();
    cancelAnimationFrame(frame);
    home.inert = false;
    home.removeAttribute("data-diving");
    home.removeAttribute("style");
    stage.style.removeProperty("top");
    space.removeAttribute("data-submerged");
    space.style.removeProperty("transform");
    copy.style.removeProperty("opacity");
    copy.style.removeProperty("translate");
  };
}

export function FlightDeck({ open }: { open: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => runFlight(ref.current!), []);
  return (
    <div className="flight-deck" ref={ref} role="region" aria-label="Project flythrough">
      <canvas className="flight-stars" aria-hidden="true" />
      <div className="flight-orbit" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="flight-object" aria-hidden="true">
        <img alt="" />
        <canvas />
        <canvas />
      </div>
      <img className="flight-guide" src="/orbit/pilot.webp" width="1248" height="1248" alt="" />
      <div className="flight-layout wrap">
        {projects.map((work, i) => (
          <div key={work.art} className="flight-caption" hidden>
            <div className="flight-kicker">
              <i />0{i + 1} / 0{projects.length}
              <span />
              {work.role}
            </div>
            <h2>
              {work.title}
              <span>.</span>
            </h2>
            <p>{work.summary}</p>
            <button
              type="button"
              className="btn primary"
              aria-haspopup="dialog"
              onClick={() => open(i)}
            >
              <Box size={18} /> Explore in 3D
            </button>
          </div>
        ))}
        <div className="flight-rail">
          <button type="button" className="flight-prev" aria-label="Previous project">
            <ArrowUp size={18} />
          </button>
          <div className="flight-stops">
            <div className="flight-distance">
              <i />
            </div>
            {projects.map((p, i) => (
              <button
                key={p.art}
                type="button"
                data-stop={i}
                aria-label={"Go to " + p.title}
                title={p.title}
              >
                <span>0{i + 1}</span>
              </button>
            ))}
          </div>
          <button type="button" className="flight-next" aria-label="Next project">
            <ArrowDown size={18} />
          </button>
          <a href="#projects">
            <LayoutGrid size={17} />
            All projects
          </a>
        </div>
      </div>
    </div>
  );
}
