import p5 from "p5";
import { DEFAULT_MACHINE_STATE, PROCESS_OPTIONS, createDefaultGestaltControls } from "../src/engine/constants.js";
import { createGestaltEngine, normalizeMachineState, renderCompositionToTarget } from "../src/engine/gestaltRuntime.js";
import { MONOCHROMATICS_MAPPING_VERSION } from "../src/engine/monochromatics.js";

export async function runMonochromaticsAudit() {
  const width = 240;
  const height = 140;
  const failures = [];
  let checks = 0;
  const check = (condition, label) => {
    checks += 1;
    if (!condition) failures.push(label);
  };
  let sketch;
  let surface;
  await new Promise((resolve) => {
    sketch = new p5((instance) => {
      instance.setup = () => {
        instance.createCanvas(width, height);
        instance.pixelDensity(1);
        surface = instance.createGraphics(width, height);
        surface.pixelDensity(1);
        instance.noLoop();
        setTimeout(resolve, 0);
      };
    });
  });
  const controls = createDefaultGestaltControls();
  controls.elements.shape.active = true;
  const base = normalizeMachineState({
    ...DEFAULT_MACHINE_STATE,
    seed: 42,
    gestaltControls: controls,
    backgroundOpacity: 0,
    monochromaticsFamily: "afterhoursMagenta",
  });
  const render = (state) => {
    renderCompositionToTarget(sketch, surface, state, width, height);
    return surface.drawingContext.getImageData(0, 0, width, height).data;
  };
  const same = (left, right) => left.every((value, index) => value === right[index]);

  try {
    check(normalizeMachineState({}).monochromaticsEnabled === false, "Older state defaults to Monochromatics off");
    const migrated = normalizeMachineState({ tonalRangeEnabled: true, tonalRangeFamily: "kleinShift", tonalRangeDarker: 25, tonalRangeLighter: 75 });
    check(migrated.monochromaticsEnabled && migrated.monochromaticsFamily === "kleinShift" && migrated.monochromaticsBass === 0 && migrated.monochromaticsTreble === 100, "Legacy machine state migrates");
    for (const { value, label } of PROCESS_OPTIONS) {
      const state = { ...base, process: value };
      const original = render(state);
      const treated = render({ ...state, monochromaticsEnabled: true });
      const repeated = render({ ...state, monochromaticsEnabled: true });
      const wide = render({ ...state, monochromaticsEnabled: true, monochromaticsBass: 200, monochromaticsTreble: 200 });
      const wideRepeated = render({ ...state, monochromaticsEnabled: true, monochromaticsBass: 200, monochromaticsTreble: 200 });
      check(original.every((value, index) => index % 4 !== 3 || value === treated[index]), `${label}: alpha unchanged`);
      check(original.some((value, index) => index % 4 === 3 && value === 0), `${label}: transparent pixels exist`);
      check(!same(original, treated), `${label}: treatment changes artwork`);
      check(same(treated, repeated), `${label}: deterministic`);
      check(original.every((value, index) => index % 4 !== 3 || value === wide[index]), `${label}: expanded range preserves alpha`);
      check(same(wide, wideRepeated), `${label}: expanded range is deterministic`);
    }

    const transparent = render(base);
    const emptyPixel = transparent.findIndex((value, index) => index % 4 === 3 && value === 0) - 3;
    const withSurface = render({ ...base, backgroundColor: "#d0b1ea", backgroundOpacity: 100, monochromaticsEnabled: true });
    check(emptyPixel >= 0 && same(withSurface.slice(emptyPixel, emptyPixel + 4), new Uint8ClampedArray([208, 177, 234, 255])), "Surface is not recoloured");
    const narrow = render({ ...base, monochromaticsEnabled: true, monochromaticsBass: 0, monochromaticsTreble: 0 });
    const wide = render({ ...base, monochromaticsEnabled: true, monochromaticsBass: 200, monochromaticsTreble: 200 });
    check(!same(narrow, wide), "Limits change the rendered range");

    const luminanceSpan = (pixels) => {
      const values = [];
      for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3] >= 128) {
          values.push((pixels[index] * 299 + pixels[index + 1] * 587 + pixels[index + 2] * 114) / 1000);
        }
      }
      values.sort((left, right) => left - right);
      return values[Math.floor(values.length * 0.9)] - values[Math.floor(values.length * 0.1)];
    };
    const amber = { ...base, monochromaticsEnabled: true, monochromaticsFamily: "industrialAmber" };
    const referenceSpan = luminanceSpan(render({ ...amber, monochromaticsBass: 100, monochromaticsTreble: 100 }));
    const wideSpan = luminanceSpan(render({ ...amber, monochromaticsBass: 200, monochromaticsTreble: 200 }));
    check(wideSpan >= 150 && wideSpan >= referenceSpan * 2.5, "Expanded range substantially increases visible artwork contrast");
  } finally {
    p5.Element.prototype.remove.call(surface);
    surface.canvas.width = 0;
    surface.canvas.height = 0;
    sketch.remove();
  }
  return { checks, failures };
}

export async function runMonochromaticsConfigAudit() {
  const editor = document.querySelector("#sandbox-code");
  const input = document.querySelector('input[type="file"]');
  const download = [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === "Download code");
  if (!editor || !input || !download) throw new Error("Sandbox controls are unavailable.");

  const original = editor.value;
  const failures = [];
  let checks = 0;
  const check = (condition, label) => {
    checks += 1;
    if (!condition) failures.push(label);
  };
  const upload = (name, contents) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([contents], name, { type: "application/json" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const waitFor = async (condition, message) => {
    for (let attempt = 0; attempt < 180; attempt += 1) {
      if (condition()) return;
      await new Promise(requestAnimationFrame);
    }
    throw new Error(message);
  };
  const config = () => JSON.parse(editor.value);

  try {
    const selected = { ...config(), process: "Halftone", monochromaticsEnabled: true, monochromaticsFamily: "Klein Shift", monochromaticsBass: 20, monochromaticsTreble: 180 };
    upload("monochromatics-state.json", JSON.stringify(selected));
    await waitFor(() => config().monochromaticsFamily === "Klein Shift" && config().monochromaticsEnabled, "Could not import Monochromatics state.");

    const createObjectURL = URL.createObjectURL;
    const anchorClick = HTMLAnchorElement.prototype.click;
    let blob;
    try {
      URL.createObjectURL = (value) => { blob = value; return "blob:monochromatics-audit"; };
      HTMLAnchorElement.prototype.click = () => {};
      download.click();
    } finally {
      URL.createObjectURL = createObjectURL;
      HTMLAnchorElement.prototype.click = anchorClick;
    }
    const saved = JSON.parse(await blob.text());
    check(saved.monochromaticsEnabled && saved.monochromaticsFamily === "Klein Shift" && saved.monochromaticsBass === 20 && saved.monochromaticsTreble === 180, "Downloaded state contains all Monochromatics settings");
    check(saved.monochromaticsMappingVersion === MONOCHROMATICS_MAPPING_VERSION, "Downloaded state records the expanded mapping version");
    check(saved.process === "Halftone", "Downloaded state retains Process");

    const olderMonochromatics = { ...saved, monochromaticsBass: 140 };
    delete olderMonochromatics.monochromaticsMappingVersion;
    upload("older-monochromatics.json", JSON.stringify(olderMonochromatics));
    await waitFor(() => config().monochromaticsBass === 140 && document.body.textContent.includes("Earlier Monochromatics or Tonal Range settings use the expanded mapping"), "Older Monochromatics import did not show its compatibility warning.");
    check(config().monochromaticsTreble === 180 && config().monochromaticsFamily === "Klein Shift", "Older Monochromatics settings load with unchanged slider values and a warning");

    const legacy = { ...saved };
    for (const key of ["monochromaticsMappingVersion", "monochromaticsEnabled", "monochromaticsFamily", "monochromaticsBass", "monochromaticsTreble"]) delete legacy[key];
    upload("legacy-state.json", JSON.stringify(legacy));
    await waitFor(() => config().monochromaticsEnabled === false, "Legacy import did not disable Monochromatics.");
    check(config().monochromaticsFamily === "Circuit Green" && config().monochromaticsBass === 100 && config().monochromaticsTreble === 100, "Legacy import restores Monochromatics defaults");

    upload("tonal-range-state.json", JSON.stringify({ ...legacy, tonalRangeEnabled: true, tonalRangeFamily: "Klein Shift", tonalRangeDarker: 25, tonalRangeLighter: 75 }));
    await waitFor(() => config().monochromaticsEnabled === true && document.body.textContent.includes("Earlier Monochromatics or Tonal Range settings use the expanded mapping"), "Tonal Range settings were not migrated with a warning.");
    check(config().monochromaticsFamily === "Klein Shift" && config().monochromaticsBass === 0 && config().monochromaticsTreble === 100, "Legacy Tonal Range settings migrate");

    upload("monochromatics-state.json", JSON.stringify(saved));
    await waitFor(() => config().monochromaticsBass === 20 && config().monochromaticsTreble === 180, "Saved Monochromatics state was not restored.");
    check(config().monochromaticsFamily === "Klein Shift" && config().process === "Halftone", "Imported state restores treatment and Process");
    check(!document.body.textContent.includes("Earlier Monochromatics or Tonal Range settings use the expanded mapping"), "Current mapping imports without a compatibility warning");

    upload("unknown-mapping.json", JSON.stringify({ ...saved, monochromaticsMappingVersion: 999 }));
    await waitFor(() => document.body.textContent.includes("Unsupported Monochromatics mapping version"), "Unsupported mapping version was not rejected.");
    check(config().monochromaticsBass === 20 && config().monochromaticsTreble === 180, "Unsupported mapping version leaves the composition unchanged");
  } finally {
    upload("original-state.json", original);
    await waitFor(() => editor.value === original, "Could not restore the original state.");
  }
  return { checks, failures };
}
