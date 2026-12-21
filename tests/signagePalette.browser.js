export async function runSignagePaletteAudit() {
  const originalPalette = document.querySelector('[role="group"][aria-label="Biennale palette"]');
  const palette = document.querySelector('[role="group"][aria-label="Biennale signage and wayfinding"]');
  const hexInput = document.querySelector('[aria-label="Background hex"]');
  const editor = document.querySelector("#sandbox-code");
  if (!originalPalette || !palette || !hexInput || !editor || hexInput.matches(":disabled")) {
    throw new Error("Open Elements > Colour, activate Colour, and select HEX before running this audit.");
  }

  const expected = [
    ["Circuit Green Dark", "#33FF00"],
    ["Industrial Amber Dark", "#FF8C00"],
    ["Afterhours Magenta Dark", "#FF00E6"],
    ["Klein Shift Dark", "#0099FF"],
    ["Factory Signal Dark", "#FF1A00"],
    ["Acid Daffodil", "#E5FF00"],
  ];
  const failures = [];
  let checks = 0;
  const check = (condition, label) => {
    checks += 1;
    if (!condition) failures.push(label);
  };
  const waitForUpdate = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const waitForHex = async (value) => {
    const end = Date.now() + 5000;
    while (hexInput.value !== value && Date.now() < end) await waitForUpdate();
  };
  const originalCode = editor.value;
  const swatches = [...palette.querySelectorAll("button")];

  try {
    check(originalPalette.parentElement.nextElementSibling === palette.parentElement, "Signage palette follows Biennale palette");
    check(originalPalette.querySelectorAll("button").length === 9, "Existing palette retains nine swatches");
    check(swatches.length === expected.length, "Signage palette has six swatches");

    for (const [index, [name, hex]] of expected.entries()) {
      const swatch = swatches[index];
      if (!swatch) continue;
      check(swatch.getAttribute("aria-label") === `${name} ${hex} background`, `${name} accessible name`);
      check(swatch.title === `${name} ${hex}`, `${name} tooltip`);
      const rgb = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
      check(getComputedStyle(swatch).backgroundColor === `rgb(${rgb.join(", ")})`, `${name} swatch colour`);
      swatch.click();
      await waitForHex(hex.slice(1));
      check(hexInput.value === hex.slice(1), `${name} updates the background HEX control`);
      check(swatch.getAttribute("aria-pressed") === "true", `${name} is selected`);
    }

    const originalSwatch = originalPalette.querySelector("button");
    originalSwatch.click();
    await waitForHex("000000");
    check(hexInput.value === "000000" && originalSwatch.getAttribute("aria-pressed") === "true", "Existing palette remains selectable");
    check(swatches.every((swatch) => swatch.getAttribute("aria-pressed") === "false"), "Previous signage swatch is deselected");
  } finally {
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setValue.call(editor, originalCode);
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    await waitForUpdate();
    [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === "Apply code").click();
  }

  return { checks, failures };
}
