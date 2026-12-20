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
      ["Monochromatics", ["#monochromatics-toggle", "#monochromatics-family", "#monochromatics-bass-label", "#monochromatics-treble-label"]],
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
