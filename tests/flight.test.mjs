import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flightPose } from "../src/lib/flight.ts";
import { answer, work } from "../src/lib/guide.ts";
import air from "../src/data/ncrairlens-2024.json" with { type: "json" };
import rig from "../src/data/rig.json" with { type: "json" };

test("The visor path retraces from the same progress and ends on the complete data", () => {
  const poses = Array.from({ length: 101 }, (_, i) => flightPose(i / 100));
  assert.equal(poses[0].dive, 0);
  assert.ok(Math.abs(poses[28].arc - 8) < 0.4);
  assert.equal(poses[60].arc, 16);
  assert.equal(poses[82].opacity, 0);
  assert.equal(poses[82].align, 1);
  assert.equal(poses[82].reveal, 0);
  assert.equal(poses[100].reveal, 1);
  assert.deepEqual(flightPose(200), poses[100]);
  for (let i = 100; i > 0; i--) {
    assert.deepEqual(poses[i], flightPose(i / 100));
    assert.ok(poses[i - 1].dive <= poses[i].dive);
    assert.equal(flightPose(0, i / 100).reveal, 0);
  }
  assert.equal(flightPose(0, 1).dialog, 1);
  assert.equal(flightPose(0, 0.16).dive, 0);
});
test("The physical suit keeps the eight rig pivots and its visor material", () => {
  const bytes = readFileSync("public/orbit/pilot.glb");
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  for (const part of rig) {
    const node = doc.nodes.find((n) => n.name === part.name);
    const [x, y, z] = node.translation;
    assert.ok(Math.abs(12.72 - z - part.depth) < 0.001);
    assert.ok(Math.abs((0.5 + ((x / part.depth) * 68) / 36) * 1248 - part.px) < 0.1);
    assert.ok(Math.abs((0.5 - ((y / part.depth) * 68) / 36) * 1248 - part.py) < 0.1);
    assert.ok(doc.meshes[node.mesh].primitives[0].attributes._SURFACE >= 0);
  }
});
test("Featuring air leaves every guide lookup in place", () => {
  assert.deepEqual(
    work.map((p) => p.art ?? p.title),
    ["vault", "city", "air", "eco", "ResumeIQ", "Digital Detective", "NUTRIPACK"],
  );
  assert.deepEqual(
    answer("Recruiter brief").related.map((i) => work[i].title),
    ["Digital Detective", "NCRAirLens", "Secure Password Vault"],
  );
  assert.deepEqual(
    answer("Live demos").related.map((i) => work[i].art),
    ["air", "eco"],
  );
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
