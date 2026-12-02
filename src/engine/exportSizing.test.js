import test from "node:test";
import assert from "node:assert/strict";
import { getExportMetrics } from "./exportSizing.js";

test("Instagram Reels format uses 1080x1920 base and export dimensions", () => {
  const metrics = getExportMetrics({ format: "instagramReels", scale: 1, dpi: 150 });

  assert.equal(metrics.formatLabel, "Instagram Reels");
  assert.equal(metrics.baseWidth, 1080);
  assert.equal(metrics.baseHeight, 1920);
  assert.equal(metrics.finalWidth, 1080);
  assert.equal(metrics.finalHeight, 1920);
});
