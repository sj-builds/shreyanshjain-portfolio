import { hardware, loadModel, software, type View } from "./model";
import { bufferedModel } from "./modelWorker";
import projects from "@/data/projects.json";

type Renderer = ReturnType<typeof bufferedModel> | NonNullable<ReturnType<typeof hardware>>;

// Reuse one pair of drawing surfaces and the dialog's shared mesh cache.
// Late downloads and frames from a previous chapter must never cover the next one.
export function sceneRenderer(el: HTMLElement) {
  const [canvas, backup] = el.querySelectorAll("canvas");
  const poster = el.querySelector("img")!;
  let current = -1,
    sequence = 0;
  let gpu = true,
    width = 0,
    height = 0;
  let renderer: Renderer | undefined;
  let view: View | undefined;
  function paint() {
    if (!renderer || !width || !height || !view) return;
    const pixel = Math.min(
      devicePixelRatio || 1,
      2,
      (renderer.gpu ? 1280 : 510) / Math.max(width, height),
    );
    renderer.draw(
      view,
      Math.max(1, Math.round(width * pixel)),
      Math.max(1, Math.round(height * pixel)),
    );
    if (renderer.gpu) el.dataset.surface = "gpu";
  }
  function clear() {
    sequence++;
    renderer?.free();
    renderer = undefined;
    current = -1;
    delete el.dataset.surface;
  }
  function change(i: number) {
    clear();
    current = i;
    const id = sequence;
    const { art } = projects[i];
    poster.src = "/work/" + art + ".webp";
    void loadModel(art)
      .then((model) => {
        if (id !== sequence) return;
        if (gpu) renderer = hardware(canvas, model);
        if (!renderer)
          renderer = bufferedModel(backup, model, software, () => {
            if (id === sequence) el.dataset.surface = "cpu";
          });
        paint();
      })
      .catch(() => {
        if (id === sequence) delete el.dataset.surface;
      });
  }
  function lost(e: Event) {
    e.preventDefault();
    gpu = false;
    if (current >= 0) change(current);
  }
  canvas.addEventListener("webglcontextlost", lost);
  const resize = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    paint();
  });
  resize.observe(el);
  return {
    draw(i: number, next: View) {
      view = next;
      if (i !== current) change(i);
      else paint();
    },
    clear,
    dispose() {
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      clear();
    },
  };
}

// Project a deterministic field of stars through the camera, with longer
// exposure near the visor. The backdrop only repaints as the camera moves.
export function starTunnel(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const stars = Array.from({ length: 280 }, (_, i) => {
    const angle = i * 2.3999632,
      r = 0.07 + ((i * 137) % 227) / 227;
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r, d: ((i * 83) % 281) / 281 };
  });
  let w = 0,
    h = 0;
  return {
    resize(width: number, height: number) {
      w = canvas.width = Math.round(Math.min(1480, width * (devicePixelRatio || 1)));
      h = canvas.height = Math.round((w * height) / Math.max(width, 1));
    },
    draw(p: number, warp: number, portrait: boolean) {
      if (!ctx || !w || !h) return;
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(
        w * (0.5 + (portrait ? 0 : 0.21) * (1 - warp)),
        h * (0.5 - (portrait ? 0.19 : 0) * (1 - warp)),
      );
      ctx.rotate(p * 0.085);
      const focal = Math.max(w, h) * 0.43;
      ctx.strokeStyle = "#cbf7ff";
      for (const s of stars) {
        const z = 0.075 + ((s.d + 8 - p * 0.43 - warp * 0.19) % 1);
        const x = (s.x * focal) / z,
          y = (s.y * focal) / z;
        if (Math.abs(x) > w || Math.abs(y) > h) continue;
        ctx.globalAlpha = (1 - z * 0.86) * (0.38 + warp * 0.55);
        ctx.lineWidth = Math.min(2.4, 0.7 / z);
        const trail = 1 + 0.004 + warp * 0.19;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x * trail + 0.55, y * trail + 0.55);
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}
