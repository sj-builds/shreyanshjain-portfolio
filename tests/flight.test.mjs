import test from "node:test";
import assert from "node:assert/strict";
import { flightPose, projectStop } from "../src/lib/flight.ts";

test("Every project button centers the intended model in either direction", () => {
  for (const i of [0, 1, 2, 3, 2, 1, 0, 3, 0]) {
    const pose = flightPose(projectStop(i), 4);
    assert.equal(pose.index, i);
    assert.equal(pose.local, 0);
    assert.equal(pose.copy, 1);
    assert.equal(pose.model, 1);
    assert.equal(pose.turn, 0);
  }
});
test("The camera returns to the helmet and stays readable even if a swipe ends between projects", () => {
  const start = flightPose(-10, 4);
  assert.equal(start.dive, 0);
  assert.equal(start.reveal, 0);
  for (let n = 100; n < 600; n++) {
    const pose = flightPose(n / 100, 4, 1);
    assert.equal(pose.model, 1);
    assert.equal(pose.copy, 1);
    assert.ok(pose.index >= 0 && pose.index <= 3 && Number.isFinite(pose.view.yaw));
  }
  assert.equal(flightPose(2.025, 4).index, 1);
  assert.equal(flightPose(2.005, 4).index, 0);
  assert.equal(flightPose(999, 4).index, 3);
});
