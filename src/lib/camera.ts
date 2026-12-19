import { interval, pathAt, mix, smooth, stops, type Demo } from "./flight";
import { blend, type V } from "./pose";
import type { suit } from "./suit";

export type State = {
  d: Demo;
  motion: boolean;
  listening: boolean;
  reading: boolean;
  busy: boolean;
};
export function camera(stage: HTMLElement, read: () => State, change: (i: number) => void) {
  const abort = new AbortController(),
    { signal } = abort;
  const canvas = stage.querySelector("canvas")!,
    sky = stage.querySelector<HTMLElement>(".tour-sky")!,
    dot = stage.querySelector<HTMLElement>(".spark")!,
    greet = stage.querySelector<HTMLButtonElement>(".greet")!,
    light = stage.querySelector<HTMLElement>(".nebula")!,
    dawn = stage.querySelector<HTMLElement>(".sunrise")!;
  const drift = [0, 0],
    pointer = [0, 0];
  const fine = matchMedia("(hover:hover) and (pointer:fine)");
  const sections = stops.map((s) => document.getElementById(s.id)!);
  const from = document.getElementById("name-period")!,
    to = document.getElementById("contact-period")!;
  const m = matchMedia("(max-width:759px) and (orientation:portrait), (max-width:580px)");
  const gl = window.WebGL2RenderingContext;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  let low =
    !navigator.onLine ||
    !!nav.connection?.saveData ||
    (nav.deviceMemory ?? 8) < 4 ||
    navigator.hardwareConcurrency < 4;
  let anchors: number[] = [],
    bounds: DOMRect,
    hero: V,
    finish: V,
    top = 0,
    w = 1,
    h = 1,
    last = -1,
    time = 0,
    wave = -5,
    sent = -5,
    frame = 0,
    prev = 0,
    slow = 0,
    cool = 0,
    quality = 0,
    revision = 0,
    height = 1,
    radius = 12,
    lastY = -1,
    rushingUntil = 0,
    published = -1,
    lastMotion = false,
    lastStage = -1;
  let renderer: ReturnType<typeof suit>,
    lost = false,
    paused = false,
    dirty = true,
    focus = false;
  const on = (target: EventTarget, type: string, callback: () => void) =>
    target.addEventListener(type, callback, { signal, passive: true });
  const center = (el: Element) => {
    const box = el.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2 - top];
  };
  function measure() {
    lastY = -1;
    height = innerHeight;
    radius = from.offsetWidth * 0.85;
    bounds = stage.getBoundingClientRect();
    w = bounds.width;
    h = bounds.height;
    top = bounds.top;
    const max = document.documentElement.scrollHeight - innerHeight;
    anchors = sections.map((el) =>
      Math.min(max, Math.round(el.getBoundingClientRect().top + scrollY)),
    );
    hero = center(from);
    hero[1] += from.offsetHeight * 0.36;
    hero[1] += m.matches
      ? scrollY
      : scrollY - Math.min(scrollY, sections[0].offsetHeight - innerHeight);
    finish = center(to);
    finish[1] += to.offsetHeight * 0.36;
    finish[1] += scrollY - anchors[9];
    dirty = false;
  }
  function refresh() {
    if (!frame && !document.hidden && !signal.aborted) frame = requestAnimationFrame(render);
  }
  function resize() {
    dirty = true;
    refresh();
  }
  function fallback() {
    lastY = -1;
    renderer?.dispose();
    renderer = undefined;
    stage.classList.remove("rendered");
  }
  async function load() {
    if (!gl || lost) return;
    const key = ++revision;
    if (!navigator.onLine && !navigator.serviceWorker?.controller) return;
    try {
      const [module, bytes] = await Promise.all([
        import("./suit"),
        fetch("/orbit/pilot" + (low ? "-lite" : "") + ".glb", { signal }).then((r) => {
          if (!r.ok) throw Error();
          return r.arrayBuffer();
        }),
      ]);
      if (signal.aborted || key !== revision || lost) return;
      renderer?.dispose();
      renderer = module.suit(canvas, bytes, low);
      lastY = -1;
      refresh();
    } catch {
      if (!signal.aborted && key === revision) {
        fallback();
        if (!low) {
          low = true;
          void load();
        }
      }
    }
  }
  const place = (el: HTMLElement, v: V, scale = 1) => {
    el.style.transform =
      "translate3d(" + v[0] + "px," + v[1] + "px,0) translate(-50%,-50%) scale(" + scale + ")";
  };
  function render(now: number) {
    frame = 0;
    if (signal.aborted || document.hidden || paused) return;
    if (dirty) measure();
    const state = read(),
      { motion, d } = state;
    const delta = prev ? now - prev : 0;
    prev = now;
    const moving = motion && !focus && !state.busy;
    if (moving) time += Math.min(delta, 52) / 1000;
    if (!motion) {
      time = 0;
      drift.fill(0);
    } else if (moving) {
      const follow = 1 - Math.exp(-Math.min(60, delta) / 175);
      drift[0] += (pointer[0] - drift[0]) * follow;
      drift[1] += (pointer[1] - drift[1]) * follow;
    }
    const y = Math.max(0, window.scrollY);
    const { index, p: raw } = interval(anchors, y);
    const total = (anchors[index + 1] ?? 0) - anchors[index];
    const mobile = m.matches;
    const travel = mobile ? Math.max(150, height - h - top - 26) : height;
    const p =
      (mobile || index) && total > travel ? Math.max(0, 1 - ((1 - raw) * total) / travel) : raw;
    const path = pathAt(index, p, mobile, !motion);
    const { active, grip, arc } = path;
    // Always render the current scroll sample, but avoid publishing skipped chapters
    // to React while a fast fling is crossing multiple sections in a few frames.
    const rushing =
      moving &&
      !!renderer &&
      lastY >= 0 &&
      delta > 0 &&
      Math.abs(y - lastY) > height * Math.min(34, delta) * 0.004;
    if (rushing) rushingUntil = now + 115;
    const fast = moving && !!renderer && now < rushingUntil;
    if (stage.classList.contains("rushing") !== fast) stage.classList.toggle("rushing", fast);
    if (last !== active) {
      stage.dataset.stop = stops[active].id;
      last = active;
    }
    if (published !== active && (!rushing || published === -1)) {
      published = active;
      change(active);
    }
    if (mobile) {
      path.x = 0.5 + (path.x - 0.5) * 0.63;
      path.height *= 0.87;
    } else if (w / h < 1.34) path.height *= 0.85;
    if (!mobile) {
      const shift = (i: number) => (i === 6 || i === 7 ? 0.035 : 0);
      path.x += mix(shift(index), shift(path.next), path.u);
    }
    const off = mobile ? y : index === 0 ? Math.max(0, y - (anchors[1] - height)) : 0;
    const origin = [hero[0], hero[1] - off];
    const destination = [finish[0], finish[1] + anchors[9] - y];
    const end = mobile
      ? [w * 0.5, h * 0.6]
      : index === 8
        ? [finish[0], Math.min(h * 0.58, destination[1])]
        : finish;
    const update =
      y !== lastY || motion !== lastMotion || (!mobile && motion && !fast && lastStage === -1);
    if (update) {
      lastY = y;
      lastMotion = motion;
      const phase = index + path.u;
      const home = 1 - smooth(0.02, 0.98, phase);
      const arrival = smooth(8.05, 8.99, phase);
      const opening = index ? 0 : motion ? 1 - smooth(0.14, 0.34, p) : 1;
      sections[0].style.setProperty("--opening", String(opening));
      if (!mobile)
        stage.style.setProperty("--side", String(Math.min(1, Math.max(0, (path.x - 0.32) / 0.36))));
      if (!renderer) {
        stage.style.setProperty("--lx", path.x * 100 + "%");
        stage.style.setProperty("--ly", path.y * 100 + "%");
        stage.style.setProperty(
          "--suit",
          Math.min(h * path.height * 1.16, w * (mobile ? 0.75 : 0.39)) + "px",
        );
      }
      sky.style.opacity = String(0.24 + 0.76 * Math.max(home, arrival));
      dawn.style.opacity = String(arrival * 0.76);
      // Keep the full-resolution Earth on a stable layer. Parallax comes from
      // the star field, rim light and camera, without resampling the entire sky.
      light.style.transform = "translate3d(" + (path.x - 0.5) * 85 + "%," + 3 * path.turn + "%,0)";
      light.style.opacity = String(0.09 + 0.62 * (1 - home - arrival) + 0.13 * arc);

      const nameHome = index === 0 && (motion ? p < 0.15 : active === 0);
      const contactHome = active === 9 && (!motion || index === 9 || p > 0.74);
      from.style.opacity = nameHome ? "1" : "0";
      to.style.opacity = contactHome ? "1" : "0";
      const hideSpark = nameHome || contactHome,
        hideGreeting = active !== 0 || grip > 0.04;
      if (dot.hidden !== hideSpark) dot.hidden = hideSpark;
      if (greet.hidden !== hideGreeting) greet.hidden = hideGreeting;
      if (!greet.hidden)
        place(greet, [
          w * path.x,
          h * path.y + Math.min(h * path.height * 0.55, w * 0.19, h * 0.355),
        ]);
      // Apply only a short edge fade. Live forms and keyboard focus keep full contrast.
      const nextStage = mobile || !motion || fast ? -1 : index;
      if (lastStage !== nextStage) {
        if (lastStage >= 0)
          for (const n of [lastStage, lastStage + 1])
            sections[n]?.style.removeProperty("--arrival");
        lastStage = nextStage;
      }
      if (nextStage >= 0) {
        if (index)
          sections[index].style.setProperty("--arrival", String(1 - 0.84 * smooth(0.26, 0.59, p)));
        sections[index + 1]?.style.setProperty(
          "--arrival",
          String(0.16 + 0.84 * smooth(0.42, 0.73, p)),
        );
      }
    }

    const pos = renderer?.draw(
      w,
      h,
      path,
      d,
      time,
      motion ? time - wave : 10,
      state.listening || state.reading,
      motion ? time - sent : 10,
      quality,
      origin,
      end,
      drift,
    );
    stage.classList.toggle("rendered", !!pos);
    if (!dot.hidden) {
      const hand = pos?.hand ?? [w * path.x - h * 0.18, h * path.y - h * 0.1];
      const signal = pos?.light ?? [
        w * path.x + (stops[active].textSide === "left" ? -1 : 1) * h * 0.23,
        h * path.y,
      ];
      const target = active === 0 ? origin : active === 9 ? destination : signal;
      const loc = blend(target, hand, grip);
      const size = mix(active === 0 || active === 9 ? radius : 9, 12, grip);
      place(dot, loc, (size / 12) * (state.listening || state.reading ? 1.65 : 1));
    }
    if (moving && pos && now > cool && delta > 0 && delta < 200) {
      slow = Math.max(0, slow + (delta > 31 ? 1 : -0.45));
      // Adapt sooner during sustained fast input. Keep the buffer stable on healthy frames.
      if (slow > (now < rushingUntil ? 9 : 40)) {
        slow = 0;
        quality++;
        cool = now + (now < rushingUntil ? 1500 : 4200);
        if (quality === 3 && !low) {
          low = true;
          void load();
        } else if (quality >= 4 && delta > 58) {
          fallback();
          refresh();
        }
      }
    }
    if (moving && renderer) refresh();
  }
  const ro = new ResizeObserver(resize);
  for (const el of [stage, ...sections]) ro.observe(el);
  on(window, "resize", resize);
  on(window, "online", () => {
    if (!renderer && !lost) void load();
  });
  window.addEventListener(
    "pointermove",
    (e) => {
      if (!fine.matches || e.pointerType !== "mouse" || m.matches || focus || !read().motion)
        return;
      pointer[0] = e.clientX / w - 0.5;
      pointer[1] = e.clientY / h - 0.5;
    },
    { passive: true, signal },
  );
  on(document, "pointerleave", () => pointer.fill(0));
  on(window, "scroll", refresh);
  on(document, "visibilitychange", () => {
    prev = 0;
    refresh();
  });
  on(document, "focusin", () => {
    focus = !!document.activeElement?.matches("textarea,input:not([type=range])");
    refresh();
  });
  on(document, "focusout", () => {
    focus = false;
    refresh();
  });
  on(window, "sj-wave", () => {
    if (time - wave > 2.34) wave = time;
    refresh();
  });
  on(window, "sj-delivered", () => {
    sent = time;
    refresh();
  });
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      lost = true;
      revision++;
      fallback();
      refresh();
    },
    { signal },
  );
  on(canvas, "webglcontextrestored", () => {
    lost = false;
    void load();
  });
  document.fonts.ready.then(resize);
  void load();
  refresh();
  return {
    refresh,
    close() {
      paused = true;
      abort.abort();
      cancelAnimationFrame(frame);
      ro.disconnect();
      fallback();
    },
  };
}
