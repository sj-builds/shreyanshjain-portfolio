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
    beam = stage.querySelector<SVGPathElement>(".sample-beam path")!;
  const hot = Array.from(stage.querySelectorAll<HTMLButtonElement>(".model-target"));
  const sections = stops.map((s) => document.getElementById(s.id)!);
  const from = document.getElementById("name-period")!,
    to = document.getElementById("contact-period")!;
  const air = document.querySelector<HTMLElement>("#air .plot")!;
  const m = matchMedia("(max-width:759px) and (orientation:portrait), (max-width:580px)");
  const gl = window.WebGL2RenderingContext;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  let low =
    !!nav.connection?.saveData || (nav.deviceMemory ?? 8) < 4 || navigator.hardwareConcurrency < 4;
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
    revision = 0;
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
    renderer?.dispose();
    renderer = undefined;
    stage.classList.remove("rendered");
  }
  async function load() {
    if (!gl || lost) return;
    const key = ++revision;
    try {
      const images = Array.from(stage.querySelectorAll<HTMLImageElement>(".mirrors img"));
      const [module, bytes] = await Promise.all([
        import("./suit"),
        fetch("/orbit/pilot" + (low ? "-lite" : "") + ".glb", { signal }).then((r) => {
          if (!r.ok) throw Error();
          return r.arrayBuffer();
        }),
        Promise.all(images.map((img) => img.decode().catch(() => {}))),
      ]);
      if (signal.aborted || key !== revision || lost) return;
      renderer?.dispose();
      renderer = module.suit(canvas, bytes, images);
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
  const place = (el: HTMLElement, v: V) => {
    el.style.transform = "translate3d(" + v[0] + "px," + v[1] + "px,0) translate(-50%,-50%)";
  };
  function render(now: number) {
    frame = 0;
    if (signal.aborted || document.hidden || paused) return;
    if (dirty) measure();
    const state = read(),
      { motion, d } = state;
    const delta = prev ? now - prev : 0;
    prev = now;
    if (motion && !focus) time += Math.min(delta, 65) / 1000;
    const { index, p: raw } = interval(anchors, scrollY);
    const total = (anchors[index + 1] ?? 0) - anchors[index];
    const travel = m.matches ? Math.max(160, innerHeight - h - top - 40) : innerHeight;
    const p =
      (m.matches || index) && total > travel ? Math.max(0, 1 - ((1 - raw) * total) / travel) : raw;
    sections[0].style.setProperty(
      "--opening",
      String(index ? 0 : motion ? 1 - smooth(0.125, 0.325, p) : 1),
    );
    const path = pathAt(index, p, m.matches, !motion);
    const { active, grip, arc } = path;
    if (last !== active) {
      stage.dataset.stop = stops[active].id;
      last = active;
      change(active);
    }
    const mobile = m.matches;
    stage.style.setProperty("--side", String(Math.min(1, Math.max(0, (path.x - 0.32) / 0.36))));
    stage.style.setProperty("--lamp", state.listening || state.reading ? "1.65" : "1");
    if (mobile) {
      path.x = 0.5 + (path.x - 0.5) * 0.59;
      path.height *= 0.87;
    } else if (w / h < 1.34) path.height *= 0.85;
    if (!mobile) {
      path.x += (index === 4 ? 1 - path.u : path.next === 4 ? path.u : 0) * -0.028;
      const shift = (i: number) => (i === 2 || i === 6 || i === 7 ? 0.035 : 0);
      path.x += mix(shift(index), shift(path.next), path.u);
    }
    const off = mobile
      ? 0
      : index === 0
        ? Math.max(0, scrollY - (sections[0].offsetHeight - innerHeight))
        : 0;
    const origin = mobile ? [w * 0.43, h * 0.61] : [hero[0], hero[1] - off];
    const end = mobile
      ? [w * 0.5, h * 0.6]
      : index === 8
        ? [finish[0], Math.min(h * 0.58, finish[1] + anchors[9] - scrollY)]
        : finish;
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
      0,
    );
    stage.classList.toggle("rendered", !!pos);
    const side = stops[active].textSide === "left" ? -1 : 1;
    stage.style.setProperty("--lx", path.x * 100 + "%");
    stage.style.setProperty("--ly", path.y * 100 + "%");
    stage.style.setProperty(
      "--suit",
      Math.min(h * path.height * 1.16, w * (mobile ? 0.75 : 0.39)) + "px",
    );
    sky.style.transform =
      "translate3d(" +
      (path.x - 0.5) * -9 +
      "%," +
      (arc * 3 + 2 * path.turn) +
      "%,0) scale(" +
      (1.07 + 0.065 * arc) +
      ")";
    const proxy = [w * path.x, h * path.y],
      hand = pos?.hand ?? [proxy[0] - h * 0.18, proxy[1] - h * 0.1];
    const light = pos?.light ?? [proxy[0] + side * h * 0.23, proxy[1]];
    const point = pos?.point ?? light;
    const chosen = air.querySelector(".chosen");
    const chart = chosen && active === 3 && !mobile ? center(chosen) : light;
    const target = active === 0 ? origin : active === 9 ? end : active === 3 ? chart : light;
    const amount = motion ? smooth(0.17, 0.32, p) * (1 - smooth(0.62, 0.746, p)) : 0;
    let loc = blend(target, hand, amount);
    if (index === 0 && mobile && motion)
      loc = blend([hero[0], hero[1] - scrollY], hand, smooth(0.15, 0.32, p));
    if (mobile && index === 0 && p > 0.62) loc = blend(hand, light, smooth(0.62, 0.74, p));
    if (active === 9 && index === 8 && motion)
      loc = blend(
        hand,
        [center(to)[0], center(to)[1] + to.offsetHeight * 0.36],
        smooth(0.58, 0.75, p),
      );
    const nameHome = index === 0 && (motion ? p < 0.15 : active === 0);
    const contactHome = active === 9 && (!motion || index === 9 || p > 0.74);
    from.style.opacity = nameHome ? "1" : "0";
    to.style.opacity = contactHome ? "1" : "0";
    dot.hidden = nameHome || contactHome || (!mobile && active === 3 && amount < 0.001);
    dot.style.setProperty(
      "--radius",
      mix(active === 0 || active === 9 ? from.offsetWidth * 0.85 : 10, 12, grip) + "px",
    );
    place(dot, loc);
    const horizon = stage.querySelector<SVGPathElement>(".horizon-guide")!;
    const reveal = index === 2 && p > 0.3 && p < 0.78 && motion && !mobile;
    if (reveal && pos) {
      const b = air.getBoundingClientRect(),
        u = smooth(0.37, 0.63, p),
        a = pos.head;
      horizon.setAttribute(
        "d",
        "M" +
          mix(a[0] - pos.size * 0.65, b.left, u) +
          " " +
          mix(a[1], b.bottom, u) +
          " Q" +
          mix(a[0], b.left + b.width / 2, u) +
          " " +
          mix(a[1] - 40, b.bottom, u) +
          " " +
          mix(a[0] + pos.size * 0.65, b.right, u) +
          " " +
          mix(a[1], b.bottom, u),
      );
    }
    horizon.style.opacity = reveal
      ? String(smooth(0.3, 0.42, p) * (1 - smooth(0.67, 0.78, p)))
      : "0";
    const show = active > 0 && active < 8 && grip < 0.9;
    beam.parentElement!.style.opacity = show ? String((1 - grip) * 0.8) : "0";
    if (show) {
      const start = active === 3 && pos ? pos.head : point,
        elbow = (start[0] + target[0]) * 0.5;
      beam.setAttribute(
        "d",
        "M" + start.join(" ") + " Q" + elbow + " " + (target[1] - 22) + " " + target.join(" "),
      );
    }
    if (index === 2)
      air.style.setProperty(
        "--trace",
        String(motion ? smooth(0.63, 0.75, p) : Number(active === 3)),
      );
    else air.style.setProperty("--trace", "1");
    for (const [i, button] of hot.entries()) {
      const pt = pos?.hot[i];
      button.hidden = !pt || active !== 4 || arc > 0.05;
      if (pt && active === 4) place(button, pt);
    }
    const greet = stage.querySelector<HTMLButtonElement>(".greet")!;
    greet.hidden = active !== 0 || grip > 0.04;
    place(greet, [proxy[0], proxy[1] + Math.min(h * path.height * 0.55, w * 0.19, h * 0.355)]);
    if (motion && pos && now > cool && delta > 0 && delta < 200 && !state.busy) {
      slow = Math.max(0, slow + (delta > 31 ? 1 : -0.45));
      if (slow > 50) {
        slow = 0;
        quality++;
        cool = now + 4200;
        if (quality === 3 && !low) {
          low = true;
          void load();
        } else if (quality >= 4) fallback();
      }
    }
    if (motion && !focus && !document.querySelector(".detail[open]") && renderer) refresh();
  }
  const ro = new ResizeObserver(resize);
  for (const el of [stage, ...sections]) ro.observe(el);
  on(window, "resize", resize);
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
