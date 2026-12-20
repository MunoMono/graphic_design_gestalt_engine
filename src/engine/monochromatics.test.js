import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_MONOCHROMATICS_STATE, MONOCHROMATICS_MAPPING_VERSION, createMonochromaticsLookup, getMonochromaticsEndpoints, mapMonochromaticsPixels, normalizeMonochromaticsState } from "./monochromatics.js";
import { SIGNAGE_COLOUR_FAMILIES } from "./signagePalette.js";
import { hexToRgb } from "./background.js";

test("each family maps shadows, midtones and highlights to Deep, Dark and Light", () => {
  for (const family of SIGNAGE_COLOUR_FAMILIES) {
    const lookup = createMonochromaticsLookup({ monochromaticsFamily: family.value });
    assert.deepEqual([...lookup.slice(0, 3)], hexToRgb(family.deep.color), family.label);
    assert.deepEqual([...lookup.slice(384, 387)], hexToRgb(family.dark.color), family.label);
    assert.deepEqual([...lookup.slice(765, 768)], hexToRgb(family.light.color), family.label);
  }
});

test("Bass and Treble independently pass through their references and reach black or white", () => {
  assert.deepEqual(getMonochromaticsEndpoints({ monochromaticsBass: 0, monochromaticsTreble: 0 }), {
    bass: "#33ff00", base: "#33ff00", treble: "#33ff00",
  });
  assert.deepEqual(getMonochromaticsEndpoints({ monochromaticsBass: 0 }), {
    bass: "#33ff00", base: "#33ff00", treble: "#66ff1a",
  });
  assert.deepEqual(getMonochromaticsEndpoints({ monochromaticsTreble: 0 }), {
    bass: "#28c700", base: "#33ff00", treble: "#33ff00",
  });
  assert.deepEqual(getMonochromaticsEndpoints({ monochromaticsBass: 50, monochromaticsTreble: 150 }), {
    bass: "#2ee300", base: "#33ff00", treble: "#b3ff8d",
  });
  assert.deepEqual(getMonochromaticsEndpoints({ monochromaticsBass: 200, monochromaticsTreble: 200 }), {
    bass: "#000000", base: "#33ff00", treble: "#ffffff",
  });
  for (const family of SIGNAGE_COLOUR_FAMILIES) {
    const reference = getMonochromaticsEndpoints({ monochromaticsFamily: family.value, monochromaticsBass: 100, monochromaticsTreble: 100 });
    const extremes = getMonochromaticsEndpoints({ monochromaticsFamily: family.value, monochromaticsBass: 200, monochromaticsTreble: 200 });
    assert.deepEqual(reference, { bass: family.deep.color, base: family.dark.color, treble: family.light.color }, family.label);
    assert.deepEqual(extremes, { bass: "#000000", base: family.dark.color, treble: "#ffffff" }, family.label);
    let darker = hexToRgb(family.dark.color);
    let lighter = darker;
    for (let reach = 1; reach <= 200; reach += 1) {
      const endpoints = getMonochromaticsEndpoints({ monochromaticsFamily: family.value, monochromaticsBass: reach, monochromaticsTreble: reach });
      const nextDarker = hexToRgb(endpoints.bass);
      const nextLighter = hexToRgb(endpoints.treble);
      assert.ok(nextDarker.every((channel, index) => channel <= darker[index]), `${family.label} Bass ${reach}`);
      assert.ok(nextLighter.every((channel, index) => channel >= lighter[index]), `${family.label} Treble ${reach}`);
      darker = nextDarker;
      lighter = nextLighter;
    }
  }
});

test("Bass changes only darker tones and Treble changes only lighter tones", () => {
  const luminance = (lookup, tone) => (
    lookup[tone * 3] * 299 + lookup[tone * 3 + 1] * 587 + lookup[tone * 3 + 2] * 114
  );
  for (const family of SIGNAGE_COLOUR_FAMILIES) {
    const collapsed = createMonochromaticsLookup({ monochromaticsFamily: family.value, monochromaticsBass: 0, monochromaticsTreble: 0 });
    const bass = createMonochromaticsLookup({ monochromaticsFamily: family.value, monochromaticsBass: 200, monochromaticsTreble: 0 });
    const treble = createMonochromaticsLookup({ monochromaticsFamily: family.value, monochromaticsBass: 0, monochromaticsTreble: 200 });
    for (let tone = 0; tone < 256; tone += 1) {
      if (tone < 128) {
        assert.ok(luminance(bass, tone) <= luminance(collapsed, tone), `${family.label} Bass at ${tone}`);
        assert.deepEqual(treble.slice(tone * 3, tone * 3 + 3), collapsed.slice(tone * 3, tone * 3 + 3), `${family.label} Treble at ${tone}`);
      } else {
        assert.deepEqual(bass.slice(tone * 3, tone * 3 + 3), collapsed.slice(tone * 3, tone * 3 + 3), `${family.label} Bass at ${tone}`);
        assert.ok(luminance(treble, tone) >= luminance(collapsed, tone), `${family.label} Treble at ${tone}`);
      }
    }
    assert.ok(luminance(bass, 0) < luminance(collapsed, 0), `${family.label} darker endpoint`);
    assert.ok(luminance(treble, 255) > luminance(collapsed, 255), `${family.label} lighter endpoint`);
  }
});

test("expanded mapping provides substantial midtone contrast without reversing tones", () => {
  const luminance = (lookup, tone) => (
    (lookup[tone * 3] * 299 + lookup[tone * 3 + 1] * 587 + lookup[tone * 3 + 2] * 114) / 1000
  );
  for (const family of SIGNAGE_COLOUR_FAMILIES) {
    const lookup = createMonochromaticsLookup({ monochromaticsFamily: family.value, monochromaticsBass: 200, monochromaticsTreble: 200 });
    assert.ok(luminance(lookup, 192) - luminance(lookup, 64) >= 175, `${family.label} midtone contrast`);
    assert.deepEqual([...lookup.slice(384, 387)], hexToRgb(family.dark.color), `${family.label} fixed base`);
    for (let tone = 1; tone < 256; tone += 1) {
      assert.ok(luminance(lookup, tone) >= luminance(lookup, tone - 1), `${family.label} tone ${tone}`);
    }
  }
});

test("mapping preserves alpha and fully transparent pixels while retaining tonal variation", () => {
  const pixels = new Uint8ClampedArray([
    17, 18, 19, 0,
    0, 0, 0, 64,
    128, 128, 128, 127,
    255, 255, 255, 255,
  ]);
  mapMonochromaticsPixels(pixels, createMonochromaticsLookup({}));
  assert.deepEqual([...pixels.slice(0, 4)], [17, 18, 19, 0]);
  assert.deepEqual([...pixels.slice(4, 8)], [40, 199, 0, 64]);
  assert.deepEqual([...pixels.slice(8, 12)], [51, 255, 0, 127]);
  assert.deepEqual([...pixels.slice(12, 16)], [102, 255, 26, 255]);

  const wide = new Uint8ClampedArray([17, 18, 19, 0, 0, 0, 0, 64, 128, 128, 128, 127, 255, 255, 255, 255]);
  mapMonochromaticsPixels(wide, createMonochromaticsLookup({ monochromaticsBass: 200, monochromaticsTreble: 200 }));
  assert.deepEqual([...wide], [17, 18, 19, 0, 0, 0, 0, 64, 51, 255, 0, 127, 255, 255, 255, 255]);
});

test("older configurations default off or migrate Tonal Range settings", () => {
  assert.deepEqual(normalizeMonochromaticsState({}), DEFAULT_MONOCHROMATICS_STATE);
  assert.deepEqual(normalizeMonochromaticsState({
    tonalRangeEnabled: true, tonalRangeFamily: "kleinShift", tonalRangeDarker: 25, tonalRangeLighter: 75,
  }), {
    monochromaticsEnabled: true, monochromaticsFamily: "kleinShift", monochromaticsBass: 0, monochromaticsTreble: 100,
  });
  const migrated = normalizeMonochromaticsState({
    tonalRangeEnabled: true, tonalRangeFamily: "factorySignal", tonalRangeDarker: 0, tonalRangeLighter: 100,
  });
  assert.equal(migrated.monochromaticsBass, 200);
  assert.equal(migrated.monochromaticsTreble, 200);
  const intermediate = normalizeMonochromaticsState({
    tonalRangeEnabled: true, tonalRangeFamily: "industrialAmber", tonalRangeDarker: 10, tonalRangeLighter: 90,
  });
  assert.equal(intermediate.monochromaticsBass, 150);
  assert.equal(intermediate.monochromaticsTreble, 160);
  assert.deepEqual(normalizeMonochromaticsState({
    monochromaticsEnabled: true, monochromaticsFamily: "industrialAmber", monochromaticsBass: 140, monochromaticsTreble: 180,
  }), {
    monochromaticsEnabled: true, monochromaticsFamily: "industrialAmber", monochromaticsBass: 140, monochromaticsTreble: 180,
  });
  assert.deepEqual(normalizeMonochromaticsState({ monochromaticsMappingVersion: MONOCHROMATICS_MAPPING_VERSION }), DEFAULT_MONOCHROMATICS_STATE);
  assert.throws(() => normalizeMonochromaticsState({ tonalRangeEnabled: null }), /Invalid legacy/);
  assert.throws(() => normalizeMonochromaticsState({ tonalRangeDarker: 80, tonalRangeLighter: 20 }), /Invalid legacy/);
});

test("invalid Monochromatics settings report errors", () => {
  assert.throws(() => normalizeMonochromaticsState({ monochromaticsMappingVersion: 999 }), /Unsupported Monochromatics mapping version/);
  assert.throws(() => normalizeMonochromaticsState({ monochromaticsEnabled: "false" }), /true or false/);
  assert.throws(() => normalizeMonochromaticsState({ monochromaticsFamily: "unknown" }), /valid Monochromatics/);
  for (const value of [-1, 201, 2.5, "50", null]) {
    assert.throws(() => normalizeMonochromaticsState({ monochromaticsBass: value }), /whole number between 0 and 200/);
    assert.throws(() => normalizeMonochromaticsState({ monochromaticsTreble: value }), /whole number between 0 and 200/);
  }
});
