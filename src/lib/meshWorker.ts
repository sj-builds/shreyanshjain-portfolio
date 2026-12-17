import { unpack } from "./mesh";

self.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
  const model = unpack(data);
  self.postMessage(model, {
    transfer: [model.points.buffer, model.indices.buffer, model.edges.buffer],
  });
};
