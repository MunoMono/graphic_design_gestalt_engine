import { hexToHsv, hexToRgb, hsvToHex, rgbToHex } from "./background.js";
import { SIGNAGE_BASE_COLOURS } from "./signagePalette.js";

export const DEFAULT_MONOCHROMATICS = {
  enabled: false,
  base: "circuitGreen",
  hue: 0,
  tint: 65,
  tone: 25,
  shade: 75,
};

export function normalizeMonochromatics(settings = DEFAULT_MONOCHROMATICS) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    throw new Error("Monochromatics settings must be an object.");
  }
  const result = { ...DEFAULT_MONOCHROMATICS };
  for (const key of Object.keys(result)) {
    if (Object.hasOwn(settings, key)) result[key] = settings[key];
  }
  if (typeof result.enabled !== "boolean") throw new Error("Monochromatics enabled must be true or false.");
  if (!SIGNAGE_BASE_COLOURS.some((colour) => colour.value === result.base)) throw new Error("Choose a valid Monochromatics base colour.");
  for (const [key, min, max] of [["hue", -180, 180], ["tint", 0, 100], ["tone", 0, 100], ["shade", 0, 100]]) {
    if (!Number.isInteger(result[key]) || result[key] < min || result[key] > max) {
      throw new Error(`Monochromatics ${key} must be a whole number between ${min} and ${max}.`);
    }
  }
  return result;
}

export function getMonochromaticsColours(settings) {
  const { base, hue, tint, tone, shade } = normalizeMonochromatics(settings);
  const original = SIGNAGE_BASE_COLOURS.find((colour) => colour.value === base).color;
  const hsv = hexToHsv(original);
  const shifted = hue === 0 ? original : hsvToHex((hsv.hue + hue + 360) % 360, hsv.saturation, hsv.value);
  const rgb = hexToRgb(shifted);
  const mix = (target, amount) => rgbToHex(...rgb.map((channel, index) => channel + (target[index] - channel) * amount));
  const grey = Math.round(rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114);
  return {
    original,
    shifted,
    shade: mix([0, 0, 0], shade / 100),
    tone: mix([grey, grey, grey], tone / 100),
    tint: mix([255, 255, 255], tint / 100),
  };
}

export function createMonochromaticsLookup(settings) {
  const { tone } = normalizeMonochromatics(settings);
  const colours = getMonochromaticsColours(settings);
  const shade = hexToRgb(colours.shade);
  const base = hexToRgb(colours.shifted);
  const tint = hexToRgb(colours.tint);
  const lookup = new Uint8ClampedArray(256 * 3);
  for (let value = 0; value < 256; value += 1) {
    const position = value / 255;
    const left = position <= 0.5 ? shade : base;
    const right = position <= 0.5 ? base : tint;
    const fraction = position <= 0.5 ? position * 2 : (position - 0.5) * 2;
    const rgb = left.map((channel, index) => channel + (right[index] - channel) * fraction);
    const grey = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
    const strength = tone / 100 * 4 * position * (1 - position);
    for (let channel = 0; channel < 3; channel += 1) {
      lookup[value * 3 + channel] = Math.round(rgb[channel] + (grey - rgb[channel]) * strength);
    }
  }
  return lookup;
}

export function mapMonochromaticsPixels(pixels, lookup) {
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] === 0) continue;
    const offset = Math.round(pixels[index] * 0.299 + pixels[index + 1] * 0.587 + pixels[index + 2] * 0.114) * 3;
    pixels[index] = lookup[offset];
    pixels[index + 1] = lookup[offset + 1];
    pixels[index + 2] = lookup[offset + 2];
  }
}

export function applyMonochromaticsToCanvas(context, width, height, settings) {
  const lookup = createMonochromaticsLookup(settings);
  for (let y = 0; y < height; y += 128) {
    const rows = Math.min(128, height - y);
    const image = context.getImageData(0, y, width, rows);
    mapMonochromaticsPixels(image.data, lookup);
    context.putImageData(image, 0, y);
  }
}
