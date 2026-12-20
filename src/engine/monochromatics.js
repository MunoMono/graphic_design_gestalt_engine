import { hexToRgb, rgbToHex } from "./background.js";
import { SIGNAGE_COLOUR_FAMILIES } from "./signagePalette.js";

export const MONOCHROMATICS_MAPPING_VERSION = 2;

export const DEFAULT_MONOCHROMATICS_STATE = {
  monochromaticsEnabled: false,
  monochromaticsFamily: "circuitGreen",
  monochromaticsBass: 100,
  monochromaticsTreble: 100,
};

function legacyPosition(family, position) {
  const dark = hexToRgb(family.dark.color);
  const light = hexToRgb(family.light.color);
  return dark.map((channel, index) => {
    if (position <= 25) return channel * position / 25;
    if (position <= 75) return channel + (light[index] - channel) * (position - 25) / 50;
    return light[index] + (255 - light[index]) * (position - 75) / 25;
  });
}

function closestReach(base, reference, extreme, target) {
  const project = (start, end, offset) => {
    const direction = end.map((channel, index) => channel - start[index]);
    const squaredLength = direction.reduce((sum, channel) => sum + channel * channel, 0);
    const projection = direction.reduce((sum, channel, index) => sum + channel * (target[index] - start[index]), 0);
    const amount = Math.max(0, Math.min(1, projection / squaredLength));
    const distance = start.reduce((sum, channel, index) => sum + (channel + direction[index] * amount - target[index]) ** 2, 0);
    return { reach: offset + amount * 100, distance };
  };
  const first = project(base, reference, 0);
  const second = project(reference, extreme, 100);
  return Math.round(first.distance <= second.distance ? first.reach : second.reach);
}

export function normalizeMonochromaticsState(state = {}) {
  if (Object.hasOwn(state, "monochromaticsMappingVersion") && state.monochromaticsMappingVersion !== MONOCHROMATICS_MAPPING_VERSION) {
    throw new Error(`Unsupported Monochromatics mapping version: ${String(state.monochromaticsMappingVersion)}.`);
  }
  const hasLegacy = ["tonalRangeEnabled", "tonalRangeFamily", "tonalRangeDarker", "tonalRangeLighter"].some((key) => Object.hasOwn(state, key));
  const hasCurrent = Object.keys(DEFAULT_MONOCHROMATICS_STATE).some((key) => Object.hasOwn(state, key));
  let values = state;
  if (hasLegacy && !hasCurrent) {
    const legacyValue = (key, fallback) => Object.hasOwn(state, key) ? state[key] : fallback;
    const enabled = legacyValue("tonalRangeEnabled", false);
    const familyValue = legacyValue("tonalRangeFamily", "circuitGreen");
    const darker = legacyValue("tonalRangeDarker", 25);
    const lighter = legacyValue("tonalRangeLighter", 75);
    const family = SIGNAGE_COLOUR_FAMILIES.find((item) => item.value === familyValue);
    if (typeof enabled !== "boolean" || !family || !Number.isInteger(darker) || !Number.isInteger(lighter) || darker < 0 || lighter > 100 || darker > lighter) {
      throw new Error("Invalid legacy Tonal Range settings.");
    }
    const base = hexToRgb(family.dark.color);
    values = {
      monochromaticsEnabled: enabled,
      monochromaticsFamily: familyValue,
      monochromaticsBass: closestReach(base, hexToRgb(family.deep.color), [0, 0, 0], legacyPosition(family, darker)),
      monochromaticsTreble: closestReach(base, hexToRgb(family.light.color), [255, 255, 255], legacyPosition(family, lighter)),
    };
  }
  const result = { ...DEFAULT_MONOCHROMATICS_STATE, ...Object.fromEntries(
    Object.keys(DEFAULT_MONOCHROMATICS_STATE).filter((key) => Object.hasOwn(values, key)).map((key) => [key, values[key]]),
  ) };
  if (typeof result.monochromaticsEnabled !== "boolean") {
    throw new Error("Monochromatics enabled must be true or false.");
  }
  if (!SIGNAGE_COLOUR_FAMILIES.some((family) => family.value === result.monochromaticsFamily)) {
    throw new Error("Choose a valid Monochromatics colour family.");
  }
  for (const key of ["monochromaticsBass", "monochromaticsTreble"]) {
    if (typeof result[key] !== "number" || !Number.isInteger(result[key]) || result[key] < 0 || result[key] > 200) {
      throw new Error(`${key} must be a whole number between 0 and 200.`);
    }
  }
  return result;
}

export function getMonochromaticsEndpoints(state) {
  const { monochromaticsFamily, monochromaticsBass, monochromaticsTreble } = normalizeMonochromaticsState(state);
  const family = SIGNAGE_COLOUR_FAMILIES.find((item) => item.value === monochromaticsFamily);
  const base = hexToRgb(family.dark.color);
  const endpoint = (hex, reach, extreme) => {
    const reference = hexToRgb(hex);
    const from = reach <= 100 ? base : reference;
    const to = reach <= 100 ? reference : [extreme, extreme, extreme];
    const amount = (reach <= 100 ? reach : reach - 100) / 100;
    return rgbToHex(...from.map((channel, index) => channel + (to[index] - channel) * amount));
  };
  return {
    bass: endpoint(family.deep.color, monochromaticsBass, 0),
    base: family.dark.color,
    treble: endpoint(family.light.color, monochromaticsTreble, 255),
  };
}

export function createMonochromaticsLookup(state) {
  const endpoints = getMonochromaticsEndpoints(state);
  const bass = hexToRgb(endpoints.bass);
  const base = hexToRgb(endpoints.base);
  const treble = hexToRgb(endpoints.treble);
  const lookup = new Uint8ClampedArray(256 * 3);
  for (let tone = 0; tone < 256; tone += 1) {
    const shadow = tone <= 128;
    const endpoint = shadow ? bass : treble;
    const amount = Math.sqrt(shadow ? (128 - tone) / 128 : (tone - 128) / 127);
    for (let channel = 0; channel < 3; channel += 1) {
      lookup[tone * 3 + channel] = Math.round(base[channel] + (endpoint[channel] - base[channel]) * amount);
    }
  }
  return lookup;
}

export function mapMonochromaticsPixels(pixels, lookup) {
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] === 0) continue;
    const tone = Math.round(pixels[index] * 0.299 + pixels[index + 1] * 0.587 + pixels[index + 2] * 0.114) * 3;
    pixels[index] = lookup[tone];
    pixels[index + 1] = lookup[tone + 1];
    pixels[index + 2] = lookup[tone + 2];
  }
}

export function applyMonochromaticsToCanvas(context, width, height, state) {
  const lookup = createMonochromaticsLookup(state);
  for (let y = 0; y < height; y += 128) {
    const rows = Math.min(128, height - y);
    const image = context.getImageData(0, y, width, rows);
    mapMonochromaticsPixels(image.data, lookup);
    context.putImageData(image, 0, y);
  }
}
