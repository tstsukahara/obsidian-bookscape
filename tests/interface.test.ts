import assert from "node:assert/strict";
import test from "node:test";
import { appearance, displayDefaults, arrange, Card, releaseBook, setSpacing } from "../src/layout";

test("the overview stays compact and covers and labels appear independently", () => {
  const settings = { ...displayDefaults };
  const overview = appearance(1, settings);
  assert.equal(overview.covers, false);
  assert.equal(overview.labels, false);
  assert.equal(appearance(settings.labels, settings).labels, true);
  assert.equal(appearance(settings.labels, settings).covers, false);
  assert.equal(appearance(settings.covers, settings).covers, true);
  settings.covers = 0.5;
  settings.labels = 2;
  settings.size = 1.5;
  const custom = appearance(1, settings);
  assert.equal(custom.covers, true);
  assert.equal(custom.labels, false);
  assert.equal(custom.diameter, overview.diameter * 1.5);
  assert.equal(appearance(0.4, settings).covers, false);
});

test("released nodes settle while pins survive adjustments to spacing", () => {
  const a = { x: 25, y: 40 } as Card;
  const b = { x: 120, y: 60 } as Card;
  releaseBook(a, true);
  releaseBook(b, false);
  const sim = arrange([a, b], [{ source: a, target: b }]);
  const before = Math.hypot(a.x - b.x, a.y - b.y);
  setSpacing(sim, 2);
  sim.alpha(0.6).tick(70);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > before);
  assert.deepEqual([a.x, a.y], [25, 40]);
  assert.equal(b.fx, null);
  assert.equal(b.fy, null);
});
