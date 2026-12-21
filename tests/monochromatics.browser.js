import p5 from "p5";
import { DEFAULT_MACHINE_STATE, PROCESS_OPTIONS, createDefaultGestaltControls } from "../src/engine/constants.js";
import { normalizeMachineState, renderCompositionToTarget } from "../src/engine/gestaltRuntime.js";

export async function runMonochromaticsRenderAudit() {
  const width = 240;
  const height = 140;
  const controls = createDefaultGestaltControls();
  controls.elements.shape.active = true;
  const base = normalizeMachineState({
    ...DEFAULT_MACHINE_STATE, gestaltControls: controls, backgroundOpacity: 0, seed: 42,
    monochromatics: { enabled: true, base: "industrialAmber", hue: 0, tint: 65, tone: 25, shade: 75 },
  });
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
        resolve();
      };
    });
  });
  const failures = [];
  let checks = 0;
  const check = (condition, label) => {
    checks += 1;
    if (!condition) failures.push(label);
  };
  const render = (state) => {
    renderCompositionToTarget(sketch, surface, state, width, height);
    return surface.drawingContext.getImageData(0, 0, width, height).data;
  };
  const same = (left, right) => left.every((value, index) => value === right[index]);
  try {
    for (const { value: process } of PROCESS_OPTIONS) {
      const state = { ...base, process };
      const untreated = render({ ...state, monochromatics: { ...state.monochromatics, enabled: false } });
      const treated = render(state);
      const repeat = render(state);
      check(same(treated, repeat), `${process}: deterministic`);
      check(!same(treated, untreated), `${process}: treatment changes artwork`);
      let transparent = 0;
      let partial = 0;
      let alphaMismatch = 0;
      for (let index = 3; index < treated.length; index += 4) {
        if (treated[index] === 0) transparent += 1;
        if (treated[index] > 0 && treated[index] < 255) partial += 1;
        if (treated[index] !== untreated[index]) alphaMismatch += 1;
      }
      check(transparent > 0 && partial > 0, `${process}: retains transparent and partially transparent pixels`);
      check(alphaMismatch === 0, `${process}: alpha is unchanged`);
    }
    const original = render(base);
    const luminances = [];
    for (let index = 0; index < original.length; index += 4) {
      if (original[index + 3] >= 128) {
        luminances.push(original[index] * 0.299 + original[index + 1] * 0.587 + original[index + 2] * 0.114);
      }
    }
    luminances.sort((a, b) => a - b);
    const span = luminances[Math.floor(luminances.length * 0.9)] - luminances[Math.floor(luminances.length * 0.1)];
    check(span >= 30, `Default treatment retains visible contrast (${span.toFixed(1)} RGB brightness levels)`);
    for (const [key, value] of [["hue", 60], ["tint", 0], ["tone", 100], ["shade", 0]]) {
      check(!same(original, render({ ...base, monochromatics: { ...base.monochromatics, [key]: value } })), `${key}: changes rendered pixels`);
    }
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
  if (!editor || !input) throw new Error("Sandbox import is unavailable.");
  const originalCode = editor.value;
  const originalCreate = URL.createObjectURL;
  const originalClick = HTMLAnchorElement.prototype.click;
  let savedBlob;
  const failures = [];
  let checks = 0;
  const check = (condition, label) => {
    checks += 1;
    if (!condition) failures.push(label);
  };
  const waitFor = async (condition) => {
    const end = Date.now() + 5000;
    while (!condition()) {
      if (Date.now() > end) throw new Error("Configuration update did not complete.");
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  };
  const upload = (state) => {
    const files = new DataTransfer();
    files.items.add(new File([JSON.stringify(state)], "state.json", { type: "application/json" }));
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const click = (name) => [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === name).click();
  try {
    const state = JSON.parse(originalCode);
    state.monochromatics = { enabled: true, base: "acidDaffodil", hue: -42, tint: 83, tone: 36, shade: 71 };
    upload(state);
    await waitFor(() => JSON.parse(editor.value).monochromatics?.hue === -42);
    URL.createObjectURL = (blob) => { savedBlob = blob; return originalCreate.call(URL, blob); };
    HTMLAnchorElement.prototype.click = function () {};
    click("Download code");
    check(!!savedBlob, "Configuration download produced a file");
    const saved = JSON.parse(await savedBlob.text());
    check(JSON.stringify(saved.monochromatics) === JSON.stringify(state.monochromatics), "Downloaded settings match controls");

    const old = { ...state };
    delete old.monochromatics;
    upload(old);
    await waitFor(() => JSON.parse(editor.value).monochromatics?.enabled === false);
    check(JSON.parse(editor.value).monochromatics.enabled === false, "Older configurations default to off");

    upload(saved);
    await waitFor(() => JSON.parse(editor.value).monochromatics?.hue === -42);
    check(JSON.stringify(JSON.parse(editor.value).monochromatics) === JSON.stringify(state.monochromatics), "Downloaded settings import unchanged");
  } finally {
    URL.createObjectURL = originalCreate;
    HTMLAnchorElement.prototype.click = originalClick;
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setValue.call(editor, originalCode);
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    click("Apply code");
  }
  return { checks, failures };
}

export async function measureMonochromaticsExport({ width = 3840, height = 2160 } = {}) {
  const controls = createDefaultGestaltControls();
  controls.elements.shape.active = true;
  const state = normalizeMachineState({
    ...DEFAULT_MACHINE_STATE, gestaltControls: controls, backgroundOpacity: 0,
    monochromatics: { enabled: true, base: "industrialAmber" },
  });
  let sketch;
  let surface;
  await new Promise((resolve) => {
    sketch = new p5((instance) => {
      instance.setup = () => {
        instance.createCanvas(1, 1);
        instance.pixelDensity(1);
        surface = instance.createGraphics(width, height);
        surface.pixelDensity(1);
        instance.noLoop();
        resolve();
      };
    });
  });
  try {
    const start = performance.now();
    renderCompositionToTarget(sketch, surface, state, width, height);
    const renderMs = performance.now() - start;
    const blob = await new Promise((resolve, reject) => {
      surface.canvas.toBlob((result) => result ? resolve(result) : reject(new Error("PNG encoding failed.")), "image/png");
    });
    const bitmap = await createImageBitmap(blob);
    const result = { width: bitmap.width, height: bitmap.height, renderMs: Math.round(renderMs), totalMs: Math.round(performance.now() - start), bytes: blob.size };
    bitmap.close();
    return result;
  } finally {
    p5.Element.prototype.remove.call(surface);
    surface.canvas.width = 0;
    surface.canvas.height = 0;
    sketch.remove();
  }
}
