import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { decodeMesh, loadModel, unpack } from "../src/lib/model.ts";
import { bufferedModel } from "../src/lib/modelWorker.ts";

test("Mesh decoding can recover from a blocked worker and release a cancelled one", async () => {
  const bytes = Uint8Array.from(
    readFileSync(new URL("../public/work/air.lite.mesh", import.meta.url)),
  ).buffer;
  const original = globalThis.Worker;
  let blocked = true,
    released = 0;
  globalThis.Worker = class {
    postMessage() {
      if (blocked) throw new Error("Worker blocked");
    }
    terminate() {
      released++;
    }
  };
  try {
    const controller = new AbortController();
    assert.deepEqual(await decodeMesh(bytes, controller.signal), unpack(bytes));
    blocked = false;
    const pending = decodeMesh(bytes, controller.signal);
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
    assert.equal(released, 2);
  } finally {
    if (original === undefined) delete globalThis.Worker;
    else globalThis.Worker = original;
  }
});

test("A bubble shares pending and decoded meshes, and failed preloads can retry", async (t) => {
  const bytes = readFileSync(new URL("../public/work/resumeiq.lite.mesh", import.meta.url));
  let online = false;
  const request = t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url, "/work/resumeiq.lite.mesh");
    return online ? new Response(bytes) : new Response(null, { status: 503 });
  });
  await assert.rejects(loadModel("resumeiq"), /Model unavailable/);
  online = true;
  const hover = loadModel("resumeiq");
  assert.equal(loadModel("resumeiq"), hover);
  const model = await hover;
  assert.ok(model.points.length > 0);
  assert.equal(await loadModel("resumeiq"), model);
  assert.equal(request.mock.callCount(), 2);
});

test("all eight meshes keep their complete wireframe without duplicate edges", () => {
  for (const name of ["resumeiq", "city", "air", "eco"]) {
    for (const suffix of [".mesh", ".lite.mesh"]) {
      const bytes = readFileSync(new URL("../public/work/" + name + suffix, import.meta.url));
      const src = suffix === ".mesh" ? gunzipSync(bytes) : bytes;
      const { indices, edges } = unpack(Uint8Array.from(src).buffer);
      const expected = new Set();
      const key = (x, y) => [Math.min(x, y), Math.max(x, y)].join(",");
      for (let i = 0; i < indices.length; i += 3) {
        const [a, b, c] = indices.subarray(i, i + 3);
        expected.add(key(a, b)).add(key(b, c)).add(key(c, a));
      }
      assert.ok(edges.length < indices.length * 2);
      assert.equal(edges.length, expected.size * 2);
      for (let i = 0; i < edges.length; i += 2)
        assert.ok(expected.delete(key(edges[i], edges[i + 1])));
      assert.equal(expected.size, 0);
    }
  }
});
test("rapid gestures enqueue only the latest view and release late frames", () => {
  const original = { Worker: globalThis.Worker, OffscreenCanvas: globalThis.OffscreenCanvas };
  let worker;
  const frames = [];
  let closed = 0,
    ready = 0,
    draws = 0;
  try {
    globalThis.OffscreenCanvas = class {
      transferToImageBitmap() {}
    };
    globalThis.Worker = class {
      constructor() {
        worker = this;
      }
      postMessage(data) {
        if (data.view) frames.push(data.view.yaw);
      }
      terminate() {}
    };
    const canvas = {
      width: 200,
      height: 200,
      getContext() {
        return {
          clearRect() {},
          drawImage() {
            draws++;
          },
        };
      },
    };
    const done = (size = 200) =>
      worker.onmessage({
        data: {
          width: size,
          height: size,
          close() {
            closed++;
          },
        },
      });
    const model = bufferedModel(
      canvas,
      {},
      () => {
        throw Error("unexpected fallback");
      },
      () => ready++,
    );
    for (let i = 1; i <= 40; i++) model.draw({ yaw: i });
    assert.deepEqual(frames, [1]);
    done();
    assert.deepEqual(frames, [1, 40]);
    model.draw({ yaw: 41 }, 180, 180);
    // An old response must not resize or erase the frame on screen.
    done();
    assert.equal(canvas.width, 200);
    assert.equal(draws, 1);
    done(180);
    assert.equal(canvas.width, 180);
    assert.equal(draws, 2);
    model.draw({ yaw: 42 });
    model.free();
    done();
    assert.equal(draws, 2);
    assert.equal(ready, 1);
    assert.equal(closed, 4);
  } finally {
    for (const [k, v] of Object.entries(original)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  }
});
