import { software, type Model, type View } from "./model";

type RenderRequest = { view: View; width: number; height: number };
const port = self as unknown as {
  onmessage: (event: MessageEvent<Model | RenderRequest>) => void;
  postMessage: (image: ImageBitmap, transfer: Transferable[]) => void;
};
const canvas = new OffscreenCanvas(1, 1);
let painter: ReturnType<typeof software>;
port.onmessage = ({ data }) => {
  if ("points" in data) {
    painter = software(canvas, data);
    return;
  }
  if (canvas.width !== data.width || canvas.height !== data.height) {
    canvas.width = data.width;
    canvas.height = data.height;
  }
  painter.draw(data.view);
  const frame = canvas.transferToImageBitmap();
  port.postMessage(frame, [frame]);
};
