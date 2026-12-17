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
  let width = canvas.width,
    height = canvas.height;
  // Setting either canvas dimension clears its pixels. Keep the last frame
  // visible until a replacement of the requested size is ready to present.
  function fit() {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }
  let busy = false,
    pending = false,
    disposed = false,
    presented = false;
  function reveal() {
    if (presented) return;
    presented = true;
    ready();
  }
  function draw(view: View, w = width, h = height) {
    width = w;
    height = h;
    if (disposed) return;
    latest = view;
    if (local) {
      fit();
      local.draw(view);
      reveal();
      return;
    }
    if (busy) {
      pending = true;
      return;
    }
    busy = true;
    worker!.postMessage({ width, height, view });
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
        if (width === data.width && height === data.height) {
          fit();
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
