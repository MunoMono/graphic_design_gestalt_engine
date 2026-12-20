import p5 from "p5";
import { getMonochromaticsEndpoints } from "../src/engine/monochromatics.js";
import { SIGNAGE_COLOUR_FAMILIES } from "../src/engine/signagePalette.js";

export async function runMonochromaticsControlsAudit() {
  const editor = document.querySelector("#sandbox-code");
  const fileInput = document.querySelector('input[type="file"]');
  const canvas = document.querySelector('[aria-label="Graphic Design Gestalt Engine canvas"] canvas');
  const toggle = document.querySelector("#monochromatics-toggle");
  const sliders = ["bass", "treble"].map((name) => document.querySelector(`#monochromatics-${name}`));
  if (!editor || !fileInput || !canvas || toggle?.getAttribute("aria-checked") !== "true" || sliders.some((slider) => !slider?.getBoundingClientRect().width)) {
    throw new Error("Open Process > Monochromatics, enable it, and activate an element before running this audit.");
  }

  const original = editor.value;
  const config = () => JSON.parse(editor.value);
  if (!Object.values(config().gestaltControls.elements).some((element) => element.active)) {
    throw new Error("Activate an element before running this audit.");
  }

  const failures = [];
  let checks = 0;
  const check = (condition, label) => {
    checks += 1;
    if (!condition) failures.push(label);
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (condition, message) => {
    for (let attempt = 0; attempt < 150; attempt += 1) {
      if (condition()) return;
      await wait(20);
    }
    throw new Error(message);
  };
  const originalRedraw = p5.prototype.redraw;
  let redraws = 0;
  p5.prototype.redraw = function (...args) {
    if (this.canvas === canvas) redraws += 1;
    return originalRedraw.apply(this, args);
  };

  try {
    for (const [index, slider] of sliders.entries()) {
      const name = index === 0 ? "Bass" : "Treble";
      const other = sliders[1 - index];
      const otherValue = other.getAttribute("aria-valuenow");
      const initial = Number(slider.getAttribute("aria-valuenow"));
      const target = initial > 100 ? 40 : 160;
      const track = slider.closest(".cds--slider");
      const rect = track.getBoundingClientRect();
      const x = (value) => rect.left + rect.width * value / 200;
      const y = rect.top + rect.height / 2;
      const event = (type, value, buttons) => new MouseEvent(type, { bubbles: true, clientX: x(value), clientY: y, buttons });

      redraws = 0;
      slider.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, pointerType: "mouse", clientX: x(initial), clientY: y, buttons: 1 }));
      slider.dispatchEvent(event("mousedown", initial, 1));
      for (let step = 1; step <= 3; step += 1) {
        document.dispatchEvent(event("mousemove", initial + (target - initial) * step / 3, 1));
        await wait(180);
      }
      check(redraws === 0, `${name}: preview does not redraw during a drag`);
      check(Number(slider.getAttribute("aria-valuenow")) === target, `${name}: slider reaches the dragged position`);
      check(other.getAttribute("aria-valuenow") === otherValue, `${name}: other slider stays fixed`);

      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1, pointerType: "mouse", clientX: x(target), clientY: y }));
      document.dispatchEvent(event("mouseup", target, 0));
      await waitFor(() => redraws > 0, `${name}: preview did not update after release.`);
      await wait(300);

      const state = config();
      const family = SIGNAGE_COLOUR_FAMILIES.find((item) => item.label === state.monochromaticsFamily);
      const endpoints = getMonochromaticsEndpoints({ ...state, monochromaticsFamily: family.value });
      const readout = document.querySelector('[aria-label="Effective Monochromatics colours"]').textContent;
      check(state[`monochromatics${name}`] === target, `${name}: configuration retains the selected value`);
      check(Number(slider.getAttribute("aria-valuenow")) === target && other.getAttribute("aria-valuenow") === otherValue, `${name}: sliders stay fixed after release`);
      check(readout.includes(endpoints.bass.toUpperCase()) && readout.includes(endpoints.base.toUpperCase()) && readout.includes(endpoints.treble.toUpperCase()), `${name}: endpoint readouts match configuration`);
      check(redraws === 1, `${name}: preview redraws once after release`);
    }
  } finally {
    p5.prototype.redraw = originalRedraw;
    const transfer = new DataTransfer();
    transfer.items.add(new File([original], "original-state.json", { type: "application/json" }));
    fileInput.files = transfer.files;
    fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    await waitFor(() => editor.value === original, "Could not restore the original state.");
  }

  return { checks, failures };
}
