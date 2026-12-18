import { createPose, greeting } from "./pose";
import { orbitPhysics } from "./orbitPhysics";
import { clamp01, flightPose, mix, smooth } from "./flight";
import type { suit } from "./suit";
import projects from "@/data/projects.json";

const accents = projects.map((p) => p.accent.split(",").map((c) => Number(c) / 255));
export function camera(scene: HTMLElement) {
  const abort = new AbortController(),
    { signal } = abort;
  const hero = scene.parentElement!;
  const rig = scene.querySelector<HTMLElement>(".rig")!;
  const pilot = scene.querySelector<HTMLElement>(".pilot")!;
  const canvas = scene.querySelector<HTMLCanvasElement>(".camera")!;
  const plot = document.querySelector<HTMLElement>("#air .plot")!;
  const section = document.querySelector<HTMLElement>("#projects")!;
  const path = document.querySelector<SVGPathElement>(".horizon path")!;
  const glint = document.querySelector<SVGCircleElement>(".horizon circle")!;
  const bubbles = Array.from(scene.querySelectorAll<HTMLButtonElement>(".satellite"));
  const images = bubbles.map((btn) => btn.querySelector("img")!);
  const parts = Array.from(pilot.querySelectorAll<HTMLElement>(".bone"));
  const { bones, step } = createPose();
  orbitPhysics(rig, signal);
  const device = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  const lite =
    device.connection?.saveData ||
    (device.deviceMemory ?? 8) < 4 ||
    navigator.hardwareConcurrency < 4;
  let renderer: ReturnType<typeof suit>;
  let repeat = false;
  let frame = 0,
    last = 0,
    time = 0,
    hello = -5,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    target = -1;
  let width = 0,
    height = 0,
    cx = 0,
    cy = 0,
    side = 0,
    excess = 0,
    end = 1,
    base = 0,
    left = 0,
    right = 0;
  let quality = 0,
    slow = 0,
    checkAfter = 1800;
  let active = true,
    dirty = true,
    loading = false,
    fallback = false;
  let rigRequested = false;
  function loadLayers() {
    if (rigRequested || renderer || signal.aborted) return;
    rigRequested = true;
    const directory = matchMedia("(max-width:550px)").matches ? "compact" : "suit";
    void Promise.all(
      parts.map((part) => {
        const image = part.querySelector("img")!;
        image.src = "/orbit/" + directory + "/" + image.dataset.bone + ".webp";
        return image.decode();
      }),
    )
      .then(() => {
        if (!signal.aborted) pilot.classList.add("ready");
      })
      .catch(() => {});
  }
  let flight = 0,
    dialog: HTMLDialogElement | undefined,
    finish: (() => void) | undefined;
  let destination = [0, 0];
  function measure() {
    dirty = false;
    width = document.documentElement.clientWidth;
    height = innerHeight;
    const rect = rig.getBoundingClientRect();
    side = rect.width;
    excess = Math.max(0, scene.clientHeight - height);
    cx = rect.left + side / 2;
    cy = rect.top + scrollY + side / 2;
    const chart = plot.getBoundingClientRect();
    left = chart.left;
    right = chart.right;
    base = chart.bottom + scrollY;
    end = Math.max(
      1,
      section.getBoundingClientRect().top +
        scrollY -
        parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
    );
    if (dialog) {
      const box = dialog.querySelector(".artifact")!.getBoundingClientRect();
      destination = [box.left + box.width / 2, Math.min(height * 0.65, box.top + box.height / 2)];
    }
  }
  function request() {
    if (!frame && !document.hidden && active) frame = requestAnimationFrame(update);
  }
  function resize() {
    dirty = true;
    request();
  }
  function drop() {
    renderer?.dispose();
    renderer = undefined;
    scene.classList.remove("mesh");
    loadLayers();
  }
  async function init() {
    if (
      loading ||
      renderer ||
      fallback ||
      lite ||
      !window.WebGL2RenderingContext ||
      innerHeight < 510
    )
      return;
    loading = true;
    try {
      const [{ suit }, bytes] = await Promise.all([
        import("./suit"),
        fetch("/orbit/pilot.glb", { signal }).then((r) => r.arrayBuffer()),
        Promise.allSettled(images.map((i) => i.decode())),
      ]);
      if (signal.aborted) return;
      renderer = suit(canvas, bytes, bones, images);
      if (!renderer) fallback = true;
      request();
    } catch {
      fallback = true;
    } finally {
      loading = false;
      if (!renderer) loadLayers();
    }
  }
  function update(now: number) {
    frame = 0;
    if (!active || document.hidden) return;
    if (dirty) measure();
    const elapsed = last ? now - last : 16;
    last = now;
    const dt = Math.min(elapsed, 80) / 1000;
    if (!dialog || flight < 1 || finish) time += dt;
    if (dialog) {
      flight = clamp01(flight + (finish ? -dt / 0.5 : dt / 0.83));
      if (finish && !flight) {
        const done = finish;
        finish = undefined;
        done();
        return;
      }
    }
    const p = clamp01((scrollY - excess) / Math.max(1, end - excess));
    const pose = flightPose(p, flight);
    const key = scene.dataset.flying;
    const index = key ? projects.findIndex((a) => a.art === key) : target;
    const focus = index >= 0 ? index : p > 0.03 ? 2 : -1;
    const follow = 1 - Math.exp(-dt / 0.085);
    x += ((focus < 0 ? tx : focus === 0 || focus === 2 ? -1 : 1) - x) * follow;
    y += ((focus < 0 ? ty : focus < 2 ? -0.75 : 0.58) - y) * follow;
    if (repeat && time - hello >= greeting) {
      repeat = false;
      hello = time;
    }
    step(time, time - hello, x, y);
    if (dialog) {
      dialog.style.setProperty("--entry", String(pose.dialog));
      scene.classList.toggle("asleep", flight === 1);
    }
    scene.style.setProperty("--depart", String(pose.depart));
    hero.style.setProperty("--home", String(1 - smooth(0.04, 0.32, flight)));
    hero.style.setProperty("--utilities", String(1 - smooth(0.13, 0.33, p)));
    scene.classList.toggle("diving", p > 0.25);
    scene.style.setProperty("--visible", String(pose.opacity));
    if (!dialog) {
      section.style.setProperty("--scale-visibility", String(smooth(0.825, 0.88, p)));
      section.style.setProperty("--reveal", String(pose.reveal));
      section.style.setProperty("--paper", String(0.91 + 0.09 * smooth(0.59, 0.82, p)));
      if (p === 1 || p === 0) scene.classList.toggle("passed", p === 1);
      else scene.classList.remove("passed");
    }
    const aimX = mix(width * (width < 801 ? 0.5 : 0.73), (left + right) / 2, pose.align);
    const aimY = mix(height * 0.39, base - scrollY, pose.align);
    const aim = smooth(0.14, 0.64, flight);
    if (renderer && pose.opacity > 0) {
      renderer.draw(
        width,
        height,
        cx,
        cy - Math.min(excess, scrollY),
        side,
        pose,
        mix(aimX, destination[0], aim),
        mix(aimY, destination[1], aim),
        x,
        y,
        time,
        index,
        accents[Math.max(index, 0)],
        quality,
      );
      scene.classList.add("mesh");
      if (now > checkAfter) {
        slow = Math.max(0, slow + (elapsed > 31 ? 1 : -0.55));
        if (slow > 38) {
          slow = 0;
          quality++;
          checkAfter = now + 2800;
          if (quality === 2) scene.classList.add("quiet");
          if (quality >= 4) {
            drop();
            fallback = true;
          }
        }
      }
    } else if (!renderer) {
      bones.forEach((b, i) => {
        parts[i].style.transform =
          "translate(" +
          ((b.x - b.px) * 100) / b.width +
          "%," +
          ((b.y - b.py) * 100) / b.height +
          "%) rotate(" +
          b.angle +
          "rad) rotateY(" +
          b.yaw +
          "rad)";
      });
      pilot.style.translate = Math.sin(time) * 4 + "px " + Math.sin(time * 1.2) * 5 + "px";
    }
    // Flatten a purely decorative reflection onto the measured zero line.
    // Data stays untouched. Only the clip on the real series changes.
    const a = pose.align;
    const opacity = smooth(0.56, 0.64, p) * (1 - smooth(0.82, 0.84, p)) * (1 - flight);
    path.parentElement!.style.opacity = String(opacity);
    if (opacity) {
      const start = mix(width * (width < 801 ? 0.17 : 0.54), left, a),
        stop = mix(width * 0.93, right, a),
        h = mix(height * 0.29, base - scrollY, a);
      const bend = height * 0.086 * (1 - a);
      path.setAttribute(
        "d",
        "M" +
          start +
          " " +
          (h + bend) +
          " Q" +
          (start + stop) / 2 +
          " " +
          (h - bend) +
          " " +
          stop +
          " " +
          h,
      );
      const t = mix(0.94, 7 / 11, a);
      glint.setAttribute("cx", String(mix(start, stop, t)));
      glint.setAttribute("cy", String(h + bend * (1 - t) * (1 - 3 * t)));
    }
    if ((!dialog && p < 1) || (dialog && flight < 1) || finish) request();
    else last = 0;
  }
  function visibility() {
    active = !document.hidden && (!document.querySelector("dialog[open]") || !!dialog);
    scene.classList.toggle("asleep", !active || flight === 1);
    if (!active) {
      cancelAnimationFrame(frame);
      last = frame = 0;
      return;
    }
    resize();
  }
  function land() {
    dialog?.removeAttribute("data-flight");
    dialog = undefined;
    finish = undefined;
    flight = 0;
    visibility();
  }
  scene.addEventListener(
    "launch",
    (event) => {
      dialog = (event as CustomEvent<HTMLDialogElement>).detail;
      dialog.dataset.flight = "";
      visibility();
    },
    { signal },
  );
  scene.addEventListener(
    "return",
    (event) => {
      finish = (event as CustomEvent<() => void>).detail;
      request();
    },
    { signal },
  );
  scene.addEventListener("land", land, { signal });
  const watch = new MutationObserver((records) => {
    if (
      records.some(
        (r) =>
          r.target instanceof HTMLDialogElement ||
          [...r.addedNodes, ...r.removedNodes].some((node) => node instanceof HTMLDialogElement),
      )
    )
      visibility();
  });
  watch.observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["open"],
    childList: true,
  });
  const layout = new ResizeObserver(resize);
  for (const el of [scene, rig, section, plot]) layout.observe(el);
  document.fonts.ready.then(() => {
    if (!signal.aborted) resize();
  });
  window.addEventListener("scroll", request, { passive: true, signal });
  window.addEventListener(
    "resize",
    () => {
      resize();
      void init();
    },
    { signal },
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "mouse" && !dialog) {
        tx = (e.clientX / width) * 2 - 1;
        ty = (e.clientY / height) * 2 - 1;
      }
    },
    { signal, passive: true },
  );
  document.addEventListener(
    "pointerleave",
    () => {
      tx = ty = 0;
    },
    { signal },
  );
  document.addEventListener("visibilitychange", visibility, { signal });
  bubbles.forEach((b, i) => {
    for (const type of ["pointerenter", "focus"])
      b.addEventListener(
        type,
        () => {
          target = i;
        },
        { signal },
      );
    for (const type of ["pointerleave", "blur"])
      b.addEventListener(
        type,
        () => {
          if (target === i) target = -1;
        },
        { signal },
      );
  });
  scene.querySelector(".greet")!.addEventListener(
    "click",
    () => {
      loadLayers();
      if (time - hello > greeting - 0.18) hello = time;
      else repeat = true;
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      drop();
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      void init();
    },
    { signal },
  );
  if (lite || !window.WebGL2RenderingContext || innerHeight < 510) loadLayers();
  visibility();
  const reserve = window.setTimeout(loadLayers, 1800);
  const warm = window.setTimeout(() => {
    if (scrollY < end && active) void init();
  }, 400);
  const onEnter = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && performance.now() > 400 && active) void init();
  });
  onEnter.observe(scene);
  return () => {
    abort.abort();
    clearTimeout(warm);
    clearTimeout(reserve);
    cancelAnimationFrame(frame);
    drop();
    layout.disconnect();
    watch.disconnect();
    onEnter.disconnect();
    dialog?.removeAttribute("data-flight");
    scene.classList.remove("quiet", "passed", "asleep");
    scene.removeAttribute("style");
    hero.style.removeProperty("--home");
    hero.style.removeProperty("--utilities");
    scene.classList.remove("diving");
    section.style.removeProperty("--reveal");
    section.style.removeProperty("--paper");
    section.style.removeProperty("--scale-visibility");
    path.parentElement?.style.removeProperty("opacity");
    finish?.();
  };
}
