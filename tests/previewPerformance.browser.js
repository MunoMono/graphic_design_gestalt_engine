import p5 from "p5";
import { DEFAULT_MACHINE_STATE, createDefaultGestaltControls } from "../src/engine/constants.js";
import { createGestaltEngine, renderCompositionToTarget } from "../src/engine/gestaltRuntime.js";

export async function runPreviewPerformanceAudit() {
  const mount = document.createElement("div");
  document.body.appendChild(mount);
  const originalRedraw = p5.prototype.redraw;
  const originalToBlob = HTMLCanvasElement.prototype.toBlob;
  const originalClick = HTMLAnchorElement.prototype.click;
  let redraws = 0;
  let exportedBlob;
  p5.prototype.redraw = function (...args) {
    if (this.canvas?.parentElement === mount) redraws += 1;
    return originalRedraw.apply(this, args);
  };
  const failures = [];
  let checks = 0;
  const check = (condition, label) => {
    checks += 1;
    if (!condition) failures.push(label);
  };
  const matchesRender = async (bitmap, state) => {
    let expected;
    await new Promise((resolve) => {
      expected = new p5((instance) => {
        instance.setup = () => {
          instance.createCanvas(bitmap.width, bitmap.height);
          instance.pixelDensity(1);
          instance.noLoop();
          renderCompositionToTarget(instance, instance, state, bitmap.width, bitmap.height);
          resolve();
        };
      });
    });
    try {
      const actual = document.createElement("canvas");
      actual.width = bitmap.width;
      actual.height = bitmap.height;
      const context = actual.getContext("2d");
      context.drawImage(bitmap, 0, 0);
      const actualPixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const expectedPixels = expected.drawingContext.getImageData(0, 0, bitmap.width, bitmap.height).data;
      let totalDifference = 0;
      let alphaMismatch = false;
      for (let index = 0; index < actualPixels.length; index += 1) {
        totalDifference += Math.abs(actualPixels[index] - expectedPixels[index]);
        if (index % 4 === 3 && actualPixels[index] !== expectedPixels[index]) alphaMismatch = true;
      }
      return !alphaMismatch && totalDifference / actualPixels.length < 1;
    } finally {
      expected.remove();
    }
  };
  let engine;
  try {
    engine = createGestaltEngine(mount, { initialState: DEFAULT_MACHINE_STATE });
    const state = await engine.ready;
    const canvas = mount.querySelector("canvas");
    check(canvas.width === state.width && canvas.height === state.height, "Preview uses density 1");

    redraws = 0;
    const exportState = engine.updateGestaltEngine({ ...state, scale: 2, dpi: 300 });
    check(redraws === 0, "Export settings do not redraw the preview");
    check(exportState.exportWidth === state.baseWidth * 2 && exportState.dpi === 300, "Export settings remain updated");

    const controls = createDefaultGestaltControls();
    controls.elements.shape.active = true;
    const activeState = engine.updateGestaltEngine({ ...exportState, gestaltControls: controls });
    check(redraws === 1, "Artwork changes redraw once");

    redraws = 0;
    const resizedState = engine.updateGestaltEngine({ ...activeState, format: "square" });
    check(redraws === 1, "Canvas resize redraws once");
    check(canvas.width === resizedState.width && canvas.height === resizedState.height, "Resized preview keeps density 1");

    redraws = 0;
    engine.renderGestaltComposition();
    check(redraws === 1, "Explicit rendering still redraws");

    HTMLAnchorElement.prototype.click = function () {};
    HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
      return originalToBlob.call(this, (blob) => {
        exportedBlob = blob;
        callback(blob);
      }, ...args);
    };
    await engine.exportPng({ ...resizedState, format: "custom", customWidth: 120, customHeight: 80, scale: 2 });
    const image = await createImageBitmap(exportedBlob);
    check(image.width === 240 && image.height === 160, "PNG retains selected export dimensions");
    image.close();

    const processState = {
      ...resizedState,
      format: "custom",
      customWidth: 120,
      customHeight: 80,
      backgroundOpacity: 0,
      process: "halftone",
    };
    for (const enabled of [false, true]) {
      for (const scale of [1, 2, 3, 5]) {
        const state = engine.updateGestaltEngine({
          ...processState, scale,
          monochromatics: { ...processState.monochromatics, enabled, base: "kleinShift", hue: -20, tint: 70, tone: 30, shade: 80 },
        });
        if (scale === 1) {
          const preview = await createImageBitmap(canvas);
          check(await matchesRender(preview, state), `${enabled}: preview matches rendering`);
          preview.close();
        }
        await engine.exportPng(state);
        const bitmap = await createImageBitmap(exportedBlob);
        check(bitmap.width === 120 * scale && bitmap.height === 80 * scale, `${enabled}: PNG dimensions at ${scale}x`);
        check(await matchesRender(bitmap, state), `${enabled}: PNG matches rendering at ${scale}x`);
        bitmap.close();
      }
    }
    const untreated = engine.updateGestaltEngine({ ...processState, scale: 1 });
    redraws = 0;
    const oldSettings = engine.updateGestaltEngine({
      ...processState, scale: 1, monochromaticsEnabled: true, monochromaticsFamily: "kleinShift",
      monochromaticsBass: 200, monochromaticsTreble: 200, tonalRangeEnabled: true,
    });
    check(JSON.stringify(oldSettings) === JSON.stringify(untreated), "Removed treatment settings do not enter engine state");
    check(redraws === 0, "Removed treatment settings do not alter the preview");
    const treatedState = { ...processState, monochromatics: { ...processState.monochromatics, enabled: true, base: "acidDaffodil", tint: 60, tone: 40, shade: 80 } };
    const { candidates } = engine.generateBatchCandidates(treatedState, 2);
    check(candidates.every(({ state }) => JSON.stringify(state.monochromatics) === JSON.stringify(treatedState.monochromatics)), "Batch retains treatment settings");
    const candidateImage = await createImageBitmap(await (await fetch(candidates[0].imageUrl)).blob());
    check(await matchesRender(candidateImage, candidates[0].state), "Batch thumbnail matches rendering");
    candidateImage.close();
  } finally {
    engine?.destroy();
    p5.prototype.redraw = originalRedraw;
    HTMLCanvasElement.prototype.toBlob = originalToBlob;
    HTMLAnchorElement.prototype.click = originalClick;
    mount.remove();
  }
  return { checks, failures };
}
