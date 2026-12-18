import { bufferedModel } from "@/lib/modelWorker";
import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Minus, Plus, RotateCcw, ScanLine, Orbit, Pause } from "lucide-react";
import { hardware, loadModel, software, type View } from "@/lib/model";
import type projects from "@/data/projects.json";

const initial: View = { yaw: 0.46, pitch: 0.43, zoom: 0.55, wire: false };
type Renderer = ReturnType<typeof bufferedModel> | NonNullable<ReturnType<typeof hardware>>;
type Action = "zoom in" | "zoom out" | "reset" | "spin" | "wire";
export function Viewer({ work, motion }: { work: (typeof projects)[number]; motion: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const action = useRef<(name: Action) => void>(() => {});
  const [state, setState] = useState("loading");
  const [expanded, setExpanded] = useState(false);
  const [spin, setSpin] = useState(false);
  const [wire, setWire] = useState(false);
  // Preserve the canvases and their GPU context across Previous/Next. Reset
  // controls before painting so the previous model never appears with a new title.
  const [source, setSource] = useState(work.id);
  if (source !== work.id) {
    setSource(work.id);
    setState("loading");
    setExpanded(false);
    setSpin(false);
    setWire(false);
  }
  useEffect(() => {
    const el = stage.current!;
    const [canvas, backup] = el.querySelectorAll("canvas");
    const controller = new AbortController(),
      { signal } = controller;
    // Hold the last frame while the scene zooms out. Don't start a new
    // rendering context if the project was dismissed during the mesh load.
    const dialog = el.closest("dialog");
    const exiting = () => signal.aborted || dialog?.hasAttribute("data-returning");
    let renderer: Renderer | undefined;
    let presented = false;
    const target = { ...initial },
      view = { ...initial };
    const pointers = new Map<number, { x: number; y: number }>();
    let dragTime = 0,
      width = 1,
      height = 1,
      px = 1,
      py = 1;
    let frame = 0,
      last = 0,
      velocity = 0,
      pinched = 0,
      turning = false;
    const request = () => {
      if (renderer && !frame && !document.hidden) frame = requestAnimationFrame(render);
    };
    const turn = (v: boolean) => {
      if (turning !== v) setSpin(v);
      turning = v;
      velocity = 0;
      request();
    };
    const move = () => {
      target.zoom = Math.max(0.26, Math.min(0.92, target.zoom));
      target.pitch = Math.max(-1.36, Math.min(1.36, target.pitch));
      request();
    };
    function render(now: number) {
      frame = 0;
      if (!renderer || exiting()) return;
      const elapsed = last ? now - last : 16;
      const dt = Math.min(48, elapsed);
      last = now;
      if (turning) target.yaw += dt * 0.00028;
      if (!pointers.size && Math.abs(velocity) > 0.000035) {
        target.yaw += velocity * dt;
        velocity *= Math.exp(-dt / 230);
      }
      let changing = false;
      const weight =
        motion && (renderer.gpu || !pointers.size)
          ? 1 - Math.exp(-dt / (pointers.size ? 14 : 78))
          : 1;
      for (const k of ["yaw", "pitch", "zoom"] as const) {
        const d = target[k] - view[k];
        if (Math.abs(d) > 0.00035 && weight < 1) {
          view[k] += d * weight;
          changing = true;
        } else view[k] = target[k];
      }
      view.wire = target.wire;
      renderer.draw(view, px, py);
      if (renderer.gpu && !presented) {
        presented = true;
        setState("hardware");
      }
      if (changing || turning || (!pointers.size && Math.abs(velocity) > 0.000035)) request();
      else last = 0;
    }
    function resize() {
      if (!renderer) return;
      const { clientWidth: w, clientHeight: h } = el;
      width = Math.max(1, w);
      height = Math.max(1, h);
      const ratio = Math.min(
        devicePixelRatio || 1,
        2,
        (renderer.gpu ? 1180 : 520) / Math.max(1, w, h),
      );
      const nextX = Math.max(1, Math.round(w * ratio)),
        nextY = Math.max(1, Math.round(h * ratio));
      if (nextX === px && nextY === py && last) return;
      px = nextX;
      py = nextY;
      request();
    }
    const obs = new ResizeObserver(resize);
    obs.observe(el);
    action.current = (name) => {
      if (name === "spin") {
        turn(!turning);
        return;
      }
      if (name !== "wire") turn(false);
      if (name === "reset") {
        // Return via the nearest equivalent angle, even after many full turns.
        const arc = Math.atan2(Math.sin(view.yaw - initial.yaw), Math.cos(view.yaw - initial.yaw));
        view.yaw = initial.yaw + arc;
        Object.assign(target, initial);
      }
      if (name === "zoom in") target.zoom *= 1.2;
      if (name === "zoom out") target.zoom /= 1.2;
      if (name === "wire") target.wire = !target.wire;
      setWire(target.wire);
      move();
    };
    // Wheel zoom is confined to the immersive viewer.
    el.addEventListener(
      "wheel",
      (e) => {
        if (!renderer || e.ctrlKey || e.metaKey || !el.closest(".expanded-view")) return;
        e.preventDefault();
        turn(false);
        const dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
        target.zoom *= Math.exp(-Math.max(-180, Math.min(180, dy)) * 0.0016);
        move();
      },
      { passive: false, signal },
    );
    el.addEventListener(
      "dblclick",
      () => {
        if (!renderer) return;
        turn(false);
        target.zoom = target.zoom > initial.zoom * 1.2 ? initial.zoom : 0.78;
        move();
      },
      { signal },
    );
    const distance = () => {
      const [a, b] = pointers.values();
      return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    el.addEventListener(
      "pointerdown",
      (e) => {
        if (!renderer || e.button !== 0) return;
        el.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        dragTime = e.timeStamp;
        pinched = distance();
        turn(false);
      },
      { signal },
    );
    el.addEventListener(
      "pointermove",
      (e) => {
        const prev = pointers.get(e.pointerId);
        if (!prev) return;
        const sampleTime = Math.max(6, e.timeStamp - dragTime);
        dragTime = e.timeStamp;
        const dx = e.clientX - prev.x,
          dy = e.clientY - prev.y;
        prev.x = e.clientX;
        prev.y = e.clientY;
        if (pointers.size > 1) {
          const next = distance();
          if (pinched > 10) target.zoom *= next / pinched;
          pinched = next;
          velocity = 0;
        } else {
          const delta = (dx * 4.2) / width;
          target.yaw += delta;
          target.pitch += (dy * 3.5) / height;
          if (motion && renderer?.gpu)
            velocity = 0.5 * velocity + 0.5 * Math.max(-0.004, Math.min(0.004, delta / sampleTime));
        }
        move();
      },
      { signal },
    );
    el.addEventListener(
      "lostpointercapture",
      (e) => {
        pointers.delete(e.pointerId);
        if (e.timeStamp - dragTime > 100) velocity = 0;
        request();
      },
      { signal },
    );
    el.addEventListener(
      "keydown",
      (e) => {
        if (
          !["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "+", "=", "-"].includes(
            e.key,
          )
        )
          return;
        e.preventDefault();
        turn(false);
        if (e.key === "Home") action.current("reset");
        if (e.key === "ArrowRight") target.yaw += 0.22;
        if (e.key === "ArrowLeft") target.yaw -= 0.22;
        if (e.key === "ArrowUp") target.pitch -= 0.16;
        if (e.key === "ArrowDown") target.pitch += 0.16;
        if (e.key === "+" || e.key === "=") target.zoom *= 1.2;
        if (e.key === "-") target.zoom /= 1.2;
        move();
      },
      { signal },
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        last = 0;
        request();
      },
      { signal },
    );
    async function open() {
      try {
        const model = await loadModel(work.id);
        if (exiting()) return;
        function startRotation() {
          if (!motion) return;
          view.yaw = 0.18;
          view.zoom = 0.46;
          turn(true);
        }
        function fallback() {
          const start = !renderer;
          renderer?.free();
          renderer = bufferedModel(backup, model, software, () => {
            if (!exiting()) setState("software");
          });
          if (start) startRotation();
          resize();
        }
        try {
          renderer = hardware(canvas, model);
        } catch {
          renderer = undefined;
        }
        if (!renderer) {
          fallback();
          return;
        }
        canvas.addEventListener("webglcontextlost", fallback, { once: true, signal });
        resize();
        startRotation();
      } catch {
        if (!signal.aborted) setState("poster");
      }
    }
    // Let the dialog and its existing artwork paint before setting up WebGL.
    const warmup = requestAnimationFrame(() => {
      const task = window.setTimeout(open, 0);
      signal.addEventListener("abort", () => clearTimeout(task), { once: true });
    });
    return () => {
      controller.abort();
      cancelAnimationFrame(warmup);
      obs.disconnect();
      action.current = () => {};
      cancelAnimationFrame(frame);
      renderer?.free();
    };
  }, [work.id, motion]);
  const live = state === "hardware" || state === "software";
  return (
    <div className={"viewer" + (expanded ? " expanded-view" : "")} data-render={state}>
      <div
        className="turntable"
        ref={stage}
        tabIndex={live ? 0 : -1}
        role="group"
        aria-label={
          work.title +
          " model. Drag or press the arrow keys to rotate. Pinch or use plus and minus to zoom."
        }
      >
        <canvas hidden={state !== "hardware"} />
        <canvas hidden={state !== "software"} />
        <img
          src={"/work/" + work.id + (work.id === "resumeiq" ? ".svg" : ".webp")}
          alt={live ? "" : work.title}
          aria-hidden={live}
        />
      </div>
      <div className="model-help">
        {live
          ? expanded
            ? "Drag to rotate · Pinch or scroll to zoom"
            : "Drag to rotate · Pinch or use + / − to zoom"
          : state === "poster"
            ? "Project illustration"
            : "Loading model…"}
      </div>
      {live && (
        <div className="model-tools" aria-label="3D view controls">
          <button aria-label="Zoom out" onClick={() => action.current("zoom out")}>
            <Minus />
          </button>
          <button aria-label="Zoom in" onClick={() => action.current("zoom in")}>
            <Plus />
          </button>
          <button
            aria-label="Reset view"
            title="Reset view"
            onClick={() => action.current("reset")}
          >
            <RotateCcw />
          </button>
          {motion && (
            <button
              aria-label={spin ? "Pause rotation" : "Rotate automatically"}
              title={spin ? "Pause rotation" : "Rotate automatically"}
              onClick={() => action.current("spin")}
            >
              {spin ? <Pause /> : <Orbit />}
            </button>
          )}
          <button
            aria-pressed={expanded}
            aria-label={expanded ? "Exit immersive view" : "Immersive view"}
            title={expanded ? "Exit immersive view" : "Immersive view"}
            onClick={() => {
              stage.current?.closest("dialog")?.scrollTo(0, 0);
              setExpanded(!expanded);
            }}
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button className="xray" aria-pressed={wire} onClick={() => action.current("wire")}>
            <ScanLine />
            X-ray
          </button>
        </div>
      )}
    </div>
  );
}
