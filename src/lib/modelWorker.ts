import type { Model, View, software } from "./model";

// Send at most one frame at a time. Intermediate pointer positions are
// discarded instead of queuing a growing backlog during pinch or rotation.
export function bufferedModel(
  canvas: HTMLCanvasElement,
  model: Model,
  fallback: typeof software,
  ready: () => void,
) {
  const ctx = canvas.getContext("2d")!;
  let worker: Worker | undefined;
  let local: ReturnType<typeof software> | undefined;
  let latest: View | undefined;
  let busy = false,
    pending = false,
    disposed = false,
    presented = false;
  function reveal() {
    if (presented) return;
    presented = true;
    ready();
  }
  function draw(view: View) {
    if (disposed) return;
    latest = view;
    if (local) {
      local.draw(view);
      reveal();
      return;
    }
    if (busy) {
      pending = true;
      return;
    }
    busy = true;
    worker!.postMessage({ width: canvas.width, height: canvas.height, view });
  }
  function recover() {
    if (disposed || local) return;
    worker?.terminate();
    local = fallback(canvas, model);
    if (latest) draw(latest);
  }
  try {
    if (typeof OffscreenCanvas === "undefined" || !OffscreenCanvas.prototype.transferToImageBitmap)
      recover();
    else {
      worker = new Worker(new URL("./raster.ts", import.meta.url), { type: "module" });
      worker.onerror = (event) => {
        event.preventDefault();
        recover();
      };
      worker.onmessageerror = recover;
      worker.onmessage = ({ data }: MessageEvent<ImageBitmap>) => {
        if (disposed || local) {
          data.close();
          return;
        }
        if (canvas.width === data.width && canvas.height === data.height) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(data, 0, 0);
          reveal();
        }
        data.close();
        busy = false;
        if (pending && latest) {
          pending = false;
          draw(latest);
        }
      };
      worker.postMessage(model);
    }
  } catch {
    recover();
  }
  return {
    gpu: false,
    draw,
    free() {
      disposed = true;
      worker?.terminate();
      local?.free();
    },
  };
}
