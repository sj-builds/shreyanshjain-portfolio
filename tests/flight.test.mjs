import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { interval, pathAt, chapterFrom, stops, ids, initial } from "../src/lib/flight.ts";
import { pose, solveArm } from "../src/lib/pose.ts";
import { prop } from "../src/lib/props.ts";
import projects from "../src/data/projects.json" with { type: "json" };
import air from "../src/data/ncrairlens-2024.json" with { type: "json" };
test("Chapter anchors settle and reverse", () => {
  assert.equal(new Set(ids).size, 10);
  assert.deepEqual(
    projects.map((p) => p.id),
    ids.slice(1, 5),
  );
  assert.deepEqual(interval([0, 900, 2210], 1555), { index: 1, p: 0.5 });
  for (const [i, s] of stops.entries()) {
    assert.equal(chapterFrom("#" + s.id), s.id);
    for (const mobile of [true, false]) {
      const path = Array.from({ length: 101 }, (_, k) => pathAt(i, k / 100, mobile));
      for (let k = 100; k >= 0; k--) assert.deepEqual(path[k], pathAt(i, k / 100, mobile));
      assert.equal(path[75].u, 1);
      assert.equal(path[45].owner, "hand");
      assert.ok(Math.abs(path[100].x - pathAt(Math.min(9, i + 1), 0, mobile).x) < 1e-6);
      assert.ok(path[75].arc < 1e-6);
      assert.equal(pathAt(i, 0.6, mobile, true).arc, 0);
    }
  }
});
test("Both physical rigs keep their pivots, fingers and visor surfaces", () => {
  for (const asset of ["pilot", "pilot-lite"]) {
    const b = readFileSync("public/orbit/" + asset + ".glb");
    assert.equal(b.toString("ascii", 0, 4), "glTF");
    const doc = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
    const roots = Object.fromEntries(doc.nodes.map((n) => [n.name, n.translation]));
    assert.equal(doc.nodes.length, 24);
    assert.equal(Object.keys(doc.extras.sockets).length, 10);
    for (const node of doc.nodes)
      assert.ok(doc.meshes[node.mesh].primitives[0].attributes._SURFACE >= 0);
    for (let i = 0; i < 10; i++)
      for (const p of [0, 0.25, 0.39, 0.62, 0.9]) {
        const f = pose(roots, doc.extras.sockets, pathAt(i, p), 0, 4, 0, false, 5);
        for (const key of Object.keys(roots))
          assert.ok(f[key].pos.every(Number.isFinite) && f[key].q.every(Number.isFinite));
      }
  }
  const result = solveArm([0, 0, 0], [1, 0, 0], [2, 0, 0], [9, 0, 0], [0, -1, 0]);
  assert.ok(Math.abs(Math.hypot(...result.joint) - 1) < 1e-6);
  assert.equal(prop(4, initial).hot.length, 5);
});
test("All twelve monthly means match the Delhi report in order", () => {
  assert.equal(air.unit, "µg/m³");
  assert.deepEqual(
    air.months.map((m) => m.month),
    Array.from({ length: 12 }, (_, i) => "2024-" + String(i + 1).padStart(2, "0")),
  );
  assert.deepEqual(
    air.months.map((m) => +m.pm25.toFixed(1)),
    [205.6, 102.5, 77.9, 71.7, 91.5, 61.9, 39.3, 27.7, 42.6, 112, 247.9, 170],
  );
  assert.deepEqual(
    air.months.map((m) => +m.pm10.toFixed(1)),
    [329.3, 204.5, 178.8, 201.1, 247.9, 197.3, 93.6, 65.5, 103.1, 246.3, 394.4, 279],
  );
});
