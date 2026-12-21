import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_MONOCHROMATICS, createMonochromaticsLookup, getMonochromaticsColours, mapMonochromaticsPixels, normalizeMonochromatics } from "./monochromatics.js";
import { SIGNAGE_BASE_COLOURS } from "./signagePalette.js";
import { hexToHsv, hexToRgb } from "./background.js";

const settings = (overrides = {}) => ({ ...DEFAULT_MONOCHROMATICS, ...overrides });
const colourAt = (lookup, value) => [...lookup.slice(value * 3, value * 3 + 3)];
const pixelLuminance = (rgb) => rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;

test("six bases retain the signage palette and hue wraps without changing a swatch", () => {
  assert.equal(SIGNAGE_BASE_COLOURS.length, 6);
  for (const base of SIGNAGE_BASE_COLOURS) {
    const original = base.color;
    assert.equal(getMonochromaticsColours(settings({ base: base.value })).original, original);
    assert.equal(getMonochromaticsColours(settings({ base: base.value, hue: -180 })).shifted,
      getMonochromaticsColours(settings({ base: base.value, hue: 180 })).shifted);
    assert.notEqual(getMonochromaticsColours(settings({ base: base.value, hue: 30 })).shifted, original);
    assert.equal(base.color, original);
  }
  const wrapped = getMonochromaticsColours(settings({ base: "factorySignal", hue: -30 })).shifted;
  assert.ok(hexToHsv(wrapped).hue > 330);
});

test("tint and shade independently extend their respective ends", () => {
  const narrow = settings({ base: "industrialAmber", hue: 0, tint: 0, tone: 0, shade: 0 });
  const baseline = createMonochromaticsLookup(narrow);
  const lighter = createMonochromaticsLookup({ ...narrow, tint: 100 });
  const darker = createMonochromaticsLookup({ ...narrow, shade: 100 });
  const base = hexToRgb(getMonochromaticsColours(narrow).shifted);
  assert.deepEqual(colourAt(baseline, 0), base);
  assert.deepEqual(colourAt(baseline, 255), base);
  assert.deepEqual(colourAt(lighter, 255), [255, 255, 255]);
  assert.deepEqual(colourAt(darker, 0), [0, 0, 0]);
  assert.deepEqual(colourAt(lighter, 32), colourAt(baseline, 32));
  assert.deepEqual(colourAt(darker, 224), colourAt(baseline, 224));
  assert.notDeepEqual(colourAt(lighter, 224), colourAt(baseline, 224));
  assert.notDeepEqual(colourAt(darker, 32), colourAt(baseline, 32));
});

test("tone independently mutes midtones toward brightness-matched grey", () => {
  const baseline = createMonochromaticsLookup(settings({ base: "kleinShift", tone: 0 }));
  const muted = createMonochromaticsLookup(settings({ base: "kleinShift", tone: 100 }));
  assert.deepEqual(colourAt(muted, 0), colourAt(baseline, 0));
  assert.deepEqual(colourAt(muted, 255), colourAt(baseline, 255));
  assert.notDeepEqual(colourAt(muted, 128), colourAt(baseline, 128));
  assert.ok(Math.max(...colourAt(muted, 128)) - Math.min(...colourAt(muted, 128)) <= 1);
  for (const value of [32, 64, 128, 192, 224]) {
    assert.ok(Math.abs(pixelLuminance(colourAt(muted, value)) - pixelLuminance(colourAt(baseline, value))) <= 1);
  }
});

test("the full range preserves brightness ordering for every base", () => {
  for (const base of SIGNAGE_BASE_COLOURS) {
    const lookup = createMonochromaticsLookup(settings({ base: base.value, tint: 100, tone: 100, shade: 100 }));
    for (let value = 1; value < 256; value += 1) {
      assert.ok(pixelLuminance(colourAt(lookup, value)) + 1 >= pixelLuminance(colourAt(lookup, value - 1)));
    }
  }
});

test("mapping is deterministic and preserves transparent pixels and alpha", () => {
  const source = new Uint8ClampedArray([80, 90, 100, 0, 0, 0, 0, 128, 128, 128, 128, 255, 255, 255, 255, 47]);
  const first = source.slice();
  const second = source.slice();
  mapMonochromaticsPixels(first, createMonochromaticsLookup(settings()));
  mapMonochromaticsPixels(second, createMonochromaticsLookup(settings()));
  assert.deepEqual(first, second);
  assert.deepEqual([...first.slice(0, 4)], [...source.slice(0, 4)]);
  assert.deepEqual([first[7], first[11], first[15]], [128, 255, 47]);
  assert.notDeepEqual([...first.slice(4, 7)], [...first.slice(8, 11)]);
  assert.notDeepEqual([...first.slice(8, 11)], [...first.slice(12, 15)]);
});

test("old configurations default off and invalid new settings are rejected", () => {
  assert.deepEqual(normalizeMonochromatics(), DEFAULT_MONOCHROMATICS);
  assert.equal(normalizeMonochromatics({ base: "acidDaffodil" }).enabled, false);
  for (const invalid of [null, [], { enabled: "true" }, { base: "unknown" }, { hue: 181 }, { tint: -1 }, { tone: 101 }, { shade: 1.5 }]) {
    assert.throws(() => normalizeMonochromatics(invalid), /Monochromatics/);
  }
});
