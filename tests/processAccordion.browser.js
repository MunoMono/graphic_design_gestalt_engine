export async function runProcessAccordionAudit() {
  const processButton = [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === "Process");
  const editor = document.querySelector("#sandbox-code");
  if (!processButton || !editor) throw new Error("Process controls or sandbox are unavailable.");

  const failures = [];
  let checks = 0;
  const check = (condition, label) => {
    checks += 1;
    if (!condition) failures.push(label);
  };
  const waitForUpdate = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const wasProcessOpen = processButton.getAttribute("aria-expanded") === "true";
  const originalCode = editor.value;
  let sections = [];

  try {
    if (!wasProcessOpen) {
      processButton.click();
      await waitForUpdate();
    }

    const list = processButton.closest("li").querySelector(".gestalt-accordion--nested");
    if (!list) throw new Error("Process subsections are unavailable.");
    sections = [...list.children].map((item) => ({
      item,
      button: item.querySelector(":scope > button"),
    }));
    const expected = [
      ["Output treatment", ["#process-select", "#process-intensity-slider-label", "#process-scale-slider-label"]],
      ["Monochromatics", ["#monochromatics-toggle", "#monochromatics-base", "#monochromatics-hue-label", "#monochromatics-tint-label", "#monochromatics-tone-label", "#monochromatics-shade-label"]],
      ["Chaos", ["#chaos-slider-label"]],
    ];
    check(sections.length === expected.length, "Three Process subsections are present");
    for (const [index, [title, selectors]] of expected.entries()) {
      const section = sections[index];
      check(section?.button?.textContent.trim() === title, `${title} is in the expected position`);
      if (!section?.button) continue;
      section.wasOpen = section.button.getAttribute("aria-expanded") === "true";
      check(selectors.every((selector) => section.item.querySelector(selector)), `${title} contains its controls`);
      if (!section.wasOpen) section.button.click();
    }
    await waitForUpdate();
    check(sections.every(({ button }) => button.getAttribute("aria-expanded") === "true"), "All subsections can remain open together");
    check(!!sections[1].item.querySelector('[aria-label="Monochromatics colour range"]'), "Monochromatics displays its colour range");

    for (const { button } of sections) {
      button.click();
      await waitForUpdate();
      check(button.getAttribute("aria-expanded") === "false", `${button.textContent.trim()} collapses`);
      check(sections.filter((section) => section.button !== button).every((section) => section.button.getAttribute("aria-expanded") === "true"), "Other subsections stay open");
      button.click();
      await waitForUpdate();
      check(button.getAttribute("aria-expanded") === "true", `${button.textContent.trim()} reopens`);
    }
    check(editor.value === originalCode, "Expanding and collapsing does not change settings");
    check(!!document.querySelector("#sizeHierarchy-slider-label"), "Hierarchy controls remain available");
  } finally {
    for (const { button, wasOpen } of sections) {
      if (button && wasOpen !== undefined && (button.getAttribute("aria-expanded") === "true") !== wasOpen) button.click();
    }
    if (!wasProcessOpen) processButton.click();
  }

  return { checks, failures };
}

export async function runRemovedMonochromaticsImportAudit() {
  const editor = document.querySelector("#sandbox-code");
  const input = document.querySelector('input[type="file"]');
  if (!editor || !input) throw new Error("Sandbox import is unavailable.");
  const originalCode = editor.value;
  const failures = [];
  let checks = 0;
  const check = (condition, label) => {
    checks += 1;
    if (!condition) failures.push(label);
  };
  const waitFor = async (condition) => {
    const end = Date.now() + 5000;
    while (!condition()) {
      if (Date.now() > end) throw new Error("Sandbox import did not complete.");
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  };
  const upload = (state) => {
    const files = new DataTransfer();
    files.items.add(new File([JSON.stringify(state)], "old-state.json", { type: "application/json" }));
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  try {
    for (const settings of [
      { monochromaticsMappingVersion: 999, monochromaticsEnabled: true, monochromaticsFamily: "Unknown", monochromaticsBass: 200 },
      { tonalRangeEnabled: true, tonalRangeFamily: "Unknown", tonalRangeDarker: 10 },
    ]) {
      upload({ ...JSON.parse(originalCode), process: "Halftone", ...settings });
      await waitFor(() => document.body.textContent.includes("settings were discarded"));
      const state = JSON.parse(editor.value);
      check(state.process === "Halftone", "Other imported settings remain applied");
      check(Object.keys(settings).every((key) => !Object.hasOwn(state, key)), "Removed settings are discarded");
      const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
      setValue.call(editor, originalCode);
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      await waitFor(() => !document.body.textContent.includes("settings were discarded"));
    }
  } finally {
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setValue.call(editor, originalCode);
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === "Apply code").click();
  }
  return { checks, failures };
}
