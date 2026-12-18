import { starField } from "@/lib/stars";
import { orbitPhysics } from "@/lib/orbitPhysics";
import { loadModel } from "@/lib/model";
import { useEffect, useRef, useState } from "react";
import { Hand } from "lucide-react";
import { createPose, cycle, frameSize, greeting } from "@/lib/pose";
import type { makeScene } from "@/lib/scene";
import projects from "@/data/projects.json";
import type { CSSProperties } from "react";
import layers from "@/data/rig.json";

type Device = Navigator & { connection?: { saveData: boolean }; deviceMemory?: number };

function prepareProject(art: string) {
  if (!(navigator as Device).connection?.saveData) {
    void loadModel(art).catch(() => {
      // A failed speculative load can be retried when the viewer opens.
    });
  }
}

// Bake the joint curves into compositor transforms for touch devices and
// browsers without hardware WebGL. The browser interpolates between samples.
function motionTracks(nodes: HTMLElement[], start: number, prior: number) {
  const pose = createPose();
  const frames: Keyframe[][] = nodes.map(() => []);
  const n = 84;
  for (let i = 0; i <= n; i++) {
    const t = (cycle * i) / n;
    pose.step(start + t, t);
    pose.bones.forEach((b, j) => {
      if (b.name === "torso") return;
      const dx = ((b.x - b.px) * 100) / b.width;
      const dy = ((b.y - b.py) * 100) / b.height;
      frames[j].push({
        transform: `translate3d(${dx}%,${dy}%,0) rotate(${b.angle}rad) rotateY(${b.yaw}rad) rotateX(${b.pitch}rad)`,
      });
    });
  }
  return nodes.flatMap((el, i) => {
    if (!frames[i].length) return [];
    const track = el.animate(frames[i], { duration: cycle * 1000, iterations: Infinity });
    track.currentTime = prior * 1000;
    return [track];
  });
}

export function Orbit({
  motion,
  launch,
}: {
  motion: boolean;
  launch: (index: number, bubble: HTMLButtonElement) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    if (!motion || broken) return;
    const scene = stage.current!,
      canvas = surface.current!;
    const planet = scene.querySelector<HTMLElement>(".planet")!;
    const rig = scene.querySelector<HTMLElement>(".rig")!;
    const plane = scene.querySelector<HTMLElement>(".orbit-plane")!;
    const nativeScroll =
      !!scene.closest(".flight-track") ||
      (CSS.supports("animation-timeline: view()") &&
        CSS.supports("animation-range: exit-crossing 0% exit-crossing 100%"));
    const dust = scene.querySelector<HTMLElement>(".dust")!;
    const pilot = scene.querySelector<HTMLElement>(".pilot")!;
    const trigger = scene.querySelector<HTMLButtonElement>(".greet")!;
    const nodes = Array.from(pilot.querySelectorAll<HTMLElement>(".bone"));
    const images = nodes.map((el) => el.querySelector("img")!);
    const { bones, step } = createPose();
    const controller = new AbortController(),
      { signal } = controller;
    orbitPhysics(rig, signal);
    const compact = matchMedia("(max-width:800px)");
    const device = navigator as Device;
    const lite =
      device.connection?.saveData ||
      (device.deviceMemory ?? 8) < 4 ||
      (device.hardwareConcurrency ?? 6) < 4;
    const stars = starField(
      scene.querySelector<HTMLCanvasElement>(".starfield")!,
      !!lite || compact.matches,
    );
    scene.addEventListener("launch", () => stars?.fly(), { signal });
    stars?.resize();
    const enhanced = !lite && !!window.WebGLRenderingContext;
    let renderer: ReturnType<typeof makeScene>;
    let tracks: Animation[] = [];
    let height = scene.clientHeight;
    let active = false,
      visible = false,
      ready = false,
      started = false;
    let x = 0,
      y = 0,
      z = 0,
      tx = 0,
      ty = 0,
      tz = 0;
    let frame = 0,
      last = 0,
      drawn = 0,
      clock = 0,
      helloAt = 0;
    let pulse: Animation | undefined;
    const contextLost = (e: Event) => {
      e.preventDefault();
      dropCanvas();
    };
    const contextRestored = () => {
      if (!signal.aborted) {
        started = false;
        if (active) void initialize();
      }
    };
    const stopTracks = () => {
      tracks.forEach((t) => t.cancel());
      tracks = [];
    };
    function startTracks() {
      if (!ready || renderer || tracks.length || !Element.prototype.animate) return;
      tracks = motionTracks(nodes, helloAt, clock - helloAt);
      if (!active) tracks.forEach((t) => t.pause());
    }
    function dropCanvas() {
      renderer?.dispose();
      renderer = undefined;
      pilot.classList.remove("rendering");
      startTracks();
    }
    function request() {
      if (active && !frame) frame = requestAnimationFrame(update);
    }
    function update(time: number) {
      frame = 0;
      const dt = last ? time - last : 16;
      last = time;
      const blend = 1 - Math.exp(-Math.min(dt, 80) / 68);
      const moving = Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(tz - z) > 0.001;
      x = moving ? x + (tx - x) * blend : tx;
      y = moving ? y + (ty - y) * blend : ty;
      z = moving ? z + (tz - z) * blend : tz;
      if (moving || (!drawn && !nativeScroll)) {
        planet.style.transform = `translate3d(${-x * 8}px,${-y * 6 + z * 114}px,0) scale(${1 + z * 0.17})`;
        dust.style.transform = `translate3d(${-x * 15}px,${-y * 11 + z * 156}px,0)`;
        const orbit = z * z * (3 - 2 * z);
        const ascent = y * 12 - orbit * (compact.matches ? 38 : 94);
        const zoom = 1 + orbit * (compact.matches ? 0.17 : 0.39);
        plane.style.transform = `translate3d(${x * 17 - orbit * (compact.matches ? 12 : 64)}px,${ascent}px,0) rotate(${x * 2.1 + orbit * 13}deg) scale(${zoom})`;
      }
      if (ready && (renderer || !tracks.length)) {
        clock += Math.min(dt, 100) / 1000;
        const waveTime = (clock - helloAt) % cycle;
        step(clock, waveTime, x, y);
        drawn = time;
        if (renderer) {
          renderer.draw(x, y, z, clock);
          if (!pilot.classList.contains("rendering")) pilot.classList.add("rendering");
        } else {
          // Basic fallback for browsers without Web Animations.
          bones.forEach((b, i) => {
            nodes[i].style.transform =
              "translate(" +
              ((b.x - b.px) * 100) / b.width +
              "%," +
              ((b.y - b.py) * 100) / b.height +
              "%) rotate(" +
              b.angle +
              "rad)";
          });
        }
      }
      // Native tracks interpolate on the compositor. Hardware rendering and
      // direct manipulation share one display-synchronized frame request.
      if (moving || (ready && (renderer || !tracks.length))) request();
      else last = 0;
    }
    function scroll() {
      if (!nativeScroll) tz = Math.min(1, Math.max(0, scrollY / Math.max(height, 1)));
      request();
    }
    function point(e: PointerEvent) {
      if (
        !active ||
        rig.classList.contains("dragging") ||
        e.pointerType === "touch" ||
        compact.matches
      )
        return;
      tx = (e.clientX / innerWidth) * 2 - 1;
      ty = (e.clientY / innerHeight) * 2 - 1;
      request();
    }
    function center() {
      tx = ty = 0;
      request();
    }
    function greet() {
      if (!ready) return;
      pulse?.cancel();
      pulse = trigger.querySelector("i")?.animate?.(
        [
          { opacity: 0, transform: "scale(.72)" },
          { opacity: 0.68, offset: 0.24 },
          { opacity: 0, transform: "scale(1.22)" },
        ],
        { duration: 850, easing: "ease-out" },
      );
      if (tracks.length) clock = helloAt + Number(tracks[0].currentTime ?? 0) / 1000;
      const waveTime = (clock - helloAt) % cycle;
      // Don't snap a lifted arm back to rest on a repeated tap.
      if (waveTime < greeting - 0.18) return;
      stopTracks();
      helloAt = clock;
      startTracks();
      request();
    }
    async function initialize() {
      if (started) return;
      started = true;
      try {
        await Promise.all(images.map((im) => im.decode()));
      } catch {
        // A breakpoint change may cancel an in-flight decode. A genuine
        // request failure also triggers the image's onError poster fallback.
        if (signal.aborted) return;
        if (images.some((im) => !im.complete)) {
          const pending = images.find((im) => !im.complete)!;
          started = false;
          pending.addEventListener("load", initialize, { once: true, signal });
          return;
        }
        if (images.some((im) => !im.naturalWidth)) {
          setBroken(true);
          return;
        }
      }
      if (signal.aborted) return;
      pilot.classList.add("ready");
      ready = true;
      // Animate immediately while the optional geometry loads. On the
      // enhanced path use the frame loop until we know a fallback is needed.
      if (!enhanced) startTracks();
      request();
      if (!enhanced) return;
      try {
        const [{ makeScene }, buffer] = await Promise.all([
          import("@/lib/scene"),
          fetch("/orbit/pilot.bin", { signal }).then((r) => r.arrayBuffer()),
        ]);
        if (signal.aborted) return;
        if (!active) {
          startTracks();
          return;
        }
        renderer = makeScene(canvas, images, bones, new Uint8Array(buffer));
        if (renderer) {
          if (tracks.length) clock = helloAt + Number(tracks[0].currentTime ?? 0) / 1000;
          stopTracks();
          last = drawn = 0;
          request();
        } else startTracks();
      } catch {
        if (!signal.aborted) dropCanvas();
      }
    }
    function visibility() {
      active =
        visible &&
        !scene.hasAttribute("data-submerged") &&
        !document.hidden &&
        !document.querySelector("dialog[open]");
      stars?.wake(active);
      scene.classList.toggle("asleep", !active);
      if (!active) {
        cancelAnimationFrame(frame);
        last = drawn = frame = 0;
        tracks.forEach((t) => t.pause());
        return;
      }
      tracks.forEach((t) => t.play());
      void initialize();
      scroll();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visibility();
    });
    // The camera scales the scene by up to 12x. Observe its stationary hero
    // container so the flight itself cannot toggle the animation loop.
    observer.observe(scene.parentElement ?? scene);
    const cameraWatch = new MutationObserver(visibility);
    cameraWatch.observe(scene, { attributes: true, attributeFilter: ["data-submerged"] });
    const modalWatch = new MutationObserver((records) => {
      if (!visible || document.hidden) return;
      // Ignore ordinary transcript, clock, and form text updates.
      if (
        !records.some(
          (r) =>
            r.target instanceof HTMLDialogElement ||
            [...r.addedNodes, ...r.removedNodes].some(
              (node) =>
                node instanceof HTMLElement &&
                (node.tagName === "DIALOG" || node.querySelector("dialog")),
            ),
        )
      )
        return;
      if (
        active !==
        (visible &&
          !scene.hasAttribute("data-submerged") &&
          !document.hidden &&
          !document.querySelector("dialog[open]"))
      )
        visibility();
    });
    modalWatch.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    const resize = new ResizeObserver(() => {
      height = scene.clientHeight;
      stars?.resize();
      renderer?.resize();
      // Resizing clears the canvas. Restore the paused astronaut for the trip
      // back through the visor if the screen rotated with a bubble open.
      if (!active && scene.dataset.flying) renderer?.draw(x, y, z, clock);
      drawn = 0;
      scroll();
    });
    resize.observe(scene);

    trigger.addEventListener("click", greet, { signal });
    canvas.addEventListener("webglcontextlost", contextLost, { signal });
    canvas.addEventListener("webglcontextrestored", contextRestored, { signal });
    if (!nativeScroll) window.addEventListener("scroll", scroll, { signal, passive: true });
    window.addEventListener("pointermove", point, { signal, passive: true });
    document.addEventListener("pointerleave", center, { signal });
    document.addEventListener("visibilitychange", visibility, { signal });
    return () => {
      controller.abort();
      stars?.wake(false);
      observer.disconnect();
      cameraWatch.disconnect();
      modalWatch.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      pulse?.cancel();
      stopTracks();
      renderer?.dispose();
      for (const el of [planet, dust, plane, ...nodes]) el.style.transform = "";
      pilot.classList.remove("rendering", "ready");
      scene.classList.remove("asleep");
    };
  }, [motion, broken]);

  return (
    <div className="space" ref={stage}>
      <i className="zenith" aria-hidden="true" />
      <picture className="planet">
        <source media="(max-width: 800px)" srcSet="/orbit/earth-small.webp" />
        <img src="/orbit/earth.webp" fetchPriority="high" alt="" />
      </picture>
      {motion && !broken && <canvas className="starfield" aria-hidden="true" />}
      <div className="dust">
        {Array.from({ length: 39 }, (_, i) => (
          <b
            key={i}
            style={{
              left: ((i * 67.71) % 98) + "%",
              top: ((i * 28.43) % 92) + "%",
              animationDelay: -(i % 8) * 0.63 + "s",
            }}
          />
        ))}
      </div>
      <i className="meteor one" />
      <i className="meteor two" />
      <div className="rig">
        <div className="orbit-plane">
          <div className="orbit-lines" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="rings" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="float">
            <div className="visor-image" aria-hidden="true" />
            {motion && !broken ? (
              <>
                <div className="pilot" aria-hidden="true">
                  {layers.map(({ name, left, top, width, height, px, py }) => (
                    <picture
                      className="bone"
                      key={name}
                      style={{
                        left: (left * 100) / frameSize + "%",
                        top: (top * 100) / frameSize + "%",
                        width: (width * 100) / frameSize + "%",
                        height: (height * 100) / frameSize + "%",
                        transformOrigin:
                          ((px - left) * 100) / width + "% " + ((py - top) * 100) / height + "%",
                      }}
                    >
                      <source
                        media="(max-width:550px)"
                        srcSet={"/orbit/compact/" + name + ".webp"}
                      />
                      <img
                        fetchPriority="high"
                        alt=""
                        width={width}
                        height={height}
                        src={"/orbit/suit/" + name + ".webp"}
                        onError={() => setBroken(true)}
                      />
                    </picture>
                  ))}
                  <canvas ref={surface} width={1} height={1} />
                </div>
                <button type="button" aria-label="Wave to the astronaut" className="greet">
                  <i aria-hidden="true" />
                  <span aria-hidden="true">
                    <Hand size={15} />
                    Say hi
                  </span>
                </button>
              </>
            ) : (
              <img
                className="poster"
                alt=""
                fetchPriority="high"
                width={1248}
                height={1248}
                src="/orbit/pilot.webp"
              />
            )}
          </div>
          <svg className="trajectory" viewBox="0 0 600 600" fill="none" aria-hidden="true">
            <defs>
              <linearGradient
                id="trail"
                gradientUnits="userSpaceOnUse"
                x1="42"
                y1="460"
                x2="552"
                y2="212"
              >
                <stop stopColor="currentColor" stopOpacity="0" />
                <stop offset=".36" stopColor="currentColor" stopOpacity=".585" />
                <stop offset=".75" stopColor="white" stopOpacity=".846" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              id="arc"
              d="M26 417 C 21 616 508 418 590 146"
              stroke="url(#trail)"
              strokeWidth=".9"
            />
            <use href="#arc" stroke="url(#trail)" strokeWidth="3.2" opacity=".24" />
            <use
              href="#arc"
              transform="translate(0 11)"
              stroke="url(#trail)"
              strokeDasharray="1 6"
              opacity=".68"
            />
          </svg>
          <i className="tracer" aria-hidden="true" />
          {projects.map((work, index) => (
            <button
              key={work.art}
              type="button"
              className={"satellite s" + index}
              data-work={work.art}
              aria-haspopup="dialog"
              aria-label={"Explore " + work.title + " in 3D"}
              aria-description={
                motion ? "Drag to move or activate to open the project." : undefined
              }
              style={{ "--light": work.accent } as CSSProperties}
              onPointerEnter={() => prepareProject(work.art)}
              onFocus={() => prepareProject(work.art)}
              onPointerDown={() => prepareProject(work.art)}
              onClick={(event) => launch(index, event.currentTarget)}
            >
              <span>
                <img
                  src={"/work/" + work.art + ".webp"}
                  decoding="async"
                  width="900"
                  height="545"
                  alt=""
                  draggable="false"
                />
              </span>
              <b>
                {work.title}
                {motion && <small>Drag or click</small>}
              </b>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
