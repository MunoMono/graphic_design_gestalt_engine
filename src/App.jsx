import { useEffect, useMemo, useRef, useState } from "react";
import { InlineNotification, Theme } from "@carbon/react";
import AppHeader from "./components/AppHeader";
import BatchReview from "./components/BatchReview";
import CanvasStage from "./components/CanvasStage";
import ControlPanel from "./components/ControlPanel";
import ExportPanel from "./components/ExportPanel";
import SandboxPanel from "./components/SandboxPanel";
import { DEFAULT_MACHINE_STATE, PROCESS_OPTIONS, PRODUCT_NAME, createDefaultGestaltControls, getActiveGestaltItems, getActiveRenderableElementItems } from "./engine/constants";
import { buildExportFilename } from "./engine/exportNaming";
import { applyExportMetricsToState, getExportMetrics } from "./engine/exportSizing";
import { createGestaltEngine, normalizeMachineState } from "./engine/gestaltEngine";
import { formatSandboxOptions, parseSandboxCode, resolveSandboxOptions } from "./engine/sandboxParse";
import { MONOCHROMATICS_MAPPING_VERSION, normalizeMonochromaticsState } from "./engine/monochromatics";

function isEditableTarget(target) {
  const tagName = target?.tagName;
  return tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT" || target?.isContentEditable;
}

function hydrateMachineState(state) {
  return applyExportMetricsToState(normalizeMachineState(state));
}

function buildSandboxStateSnapshot(state) {
  return {
    element: state.element,
    principle: state.principle,
    chaos: state.chaos,
    proof: state.proof,
    backgroundColor: state.backgroundColor,
    backgroundOpacity: state.backgroundOpacity,
    colourPreset: state.colourPreset,
    colourHue: state.colourHue,
    colourSaturation: state.colourSaturation,
    colourBrightness: state.colourBrightness,
    process: state.process,
    processIntensity: state.processIntensity,
    processScale: state.processScale,
    monochromaticsMappingVersion: MONOCHROMATICS_MAPPING_VERSION,
    monochromaticsEnabled: state.monochromaticsEnabled,
    monochromaticsFamily: state.monochromaticsFamily,
    monochromaticsBass: state.monochromaticsBass,
    monochromaticsTreble: state.monochromaticsTreble,
    sizeHierarchy: state.sizeHierarchy,
    contrastHierarchy: state.contrastHierarchy,
    alignmentMode: state.alignmentMode,
    alignmentHierarchy: state.alignmentHierarchy,
    proximityHierarchy: state.proximityHierarchy,
    seed: state.seed,
    gestaltControls: state.gestaltControls,
  };
}

function serializeSandboxState(state) {
  return JSON.stringify(formatSandboxOptions(buildSandboxStateSnapshot(state)), null, 2);
}

function buildSandboxDownloadName(state) {
  const baseName = buildExportFilename(state, { includeExtension: false });
  return `${baseName}-state.json`;
}

function buildActiveSummary(state) {
  const activeElements = getActiveRenderableElementItems(state.gestaltControls);
  const activePrinciples = getActiveGestaltItems(state.gestaltControls, "principles");

  if (activeElements.length === 0) {
    return "Blank canvas";
  }

  const formatItems = (items, singularLabel, pluralLabel) => {
    if (items.length === 1) {
      return items[0].title;
    }

    if (items.length === 2) {
      return `${items[0].title} + ${items[1].title}`;
    }

    return `${items.length} ${pluralLabel}`;
  };

  const elementLabel = formatItems(activeElements, "Element", "Elements");

  if (activePrinciples.length === 0) {
    return activeElements.length === 1 ? `${elementLabel} active` : `${elementLabel} active`;
  }

  const principleLabel = formatItems(activePrinciples, "Principle", "Principles");
  return `${elementLabel} × ${principleLabel} active`;
}

export default function App() {
  const stageRef = useRef(null);
  const engineRef = useRef(null);
  const [engineReady, setEngineReady] = useState(false);
  const [engineState, setEngineState] = useState(() => hydrateMachineState(DEFAULT_MACHINE_STATE));
  const [seedInput, setSeedInput] = useState(String(DEFAULT_MACHINE_STATE.seed));
  const [batchCandidates, setBatchCandidates] = useState([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState("g100");
  const [sandboxCode, setSandboxCode] = useState(() => serializeSandboxState(hydrateMachineState(DEFAULT_MACHINE_STATE)));
  const [sandboxDirty, setSandboxDirty] = useState(false);
  const [sandboxStatus, setSandboxStatus] = useState(null);
  const [monochromaticsDragging, setMonochromaticsDragging] = useState(false);
  const previousPreviewStateRef = useRef(engineState);
  const previousPreviewDraggingRef = useRef(false);

  useEffect(() => {
    document.title = PRODUCT_NAME;
  }, []);

  useEffect(() => {
    if (!stageRef.current) {
      return undefined;
    }

    const controller = createGestaltEngine(stageRef.current, { initialState: engineState });

    engineRef.current = controller;

    controller.ready
      .then((initialState) => {
        setEngineReady(true);
        setEngineState(hydrateMachineState(initialState));
        setSeedInput(String(initialState.seed));
      })
      .catch((nextError) => {
        setError(nextError.message);
      });

    return () => {
      controller.destroy();
    };
  }, []);

  useEffect(() => {
    const finishDrag = () => setMonochromaticsDragging(false);
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    window.addEventListener("blur", finishDrag);
    return () => {
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
      window.removeEventListener("blur", finishDrag);
    };
  }, []);

  useEffect(() => {
    if (!engineReady || !engineRef.current) {
      return;
    }

    const previousState = previousPreviewStateRef.current;
    const wasDragging = previousPreviewDraggingRef.current;
    previousPreviewStateRef.current = engineState;
    previousPreviewDraggingRef.current = monochromaticsDragging;
    const tonalLimitsChanged = previousState.monochromaticsBass !== engineState.monochromaticsBass
      || previousState.monochromaticsTreble !== engineState.monochromaticsTreble;

    if (monochromaticsDragging) return;

    if (!tonalLimitsChanged && !wasDragging) {
      engineRef.current.updateGestaltEngine(engineState);
      return;
    }

    const timer = window.setTimeout(() => {
      engineRef.current?.updateGestaltEngine(engineState);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [engineReady, engineState, monochromaticsDragging]);

  useEffect(() => {
    setSeedInput(String(engineState.seed));
  }, [engineState.seed]);

  useEffect(() => {
    if (!sandboxDirty) {
      setSandboxCode(serializeSandboxState(engineState));
    }
  }, [engineState, sandboxDirty]);

  useEffect(() => {
    const handleKeyDown = async (event) => {
      if (!engineReady || !engineRef.current || isEditableTarget(event.target)) {
        return;
      }

      const keyValue = event.key.toLowerCase();

      if (keyValue === "r") {
        event.preventDefault();
        await handleRegenerateSeed();
        return;
      }

      if (keyValue === "b") {
        event.preventDefault();
        await handleGenerateBatch();
        return;
      }

      if (keyValue === "s") {
        event.preventDefault();
        await handleExport();
        return;
      }

      if (event.key === "1") {
        event.preventDefault();
        await handleFormatChange("wide");
        return;
      }

      if (event.key === "2") {
        event.preventDefault();
        await handleFormatChange("square");
        return;
      }

      if (event.key === "3") {
        event.preventDefault();
        await handleFormatChange("portrait");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [engineReady, engineState]);

  async function applyState(patchOrUpdater) {
    setError("");

    try {
      setEngineState((currentState) => {
        const nextState = typeof patchOrUpdater === "function"
          ? patchOrUpdater(currentState)
          : { ...currentState, ...patchOrUpdater };

        return hydrateMachineState(nextState);
      });
    } catch (nextError) {
      setError(nextError.message);
    }
  }

  async function handleElementChange(value) {
    setBatchCandidates([]);
    await applyState({ element: value });
  }

  async function handlePrincipleChange(value) {
    setBatchCandidates([]);
    await applyState({ principle: value });
  }

  async function handleChaosChange(value) {
    if (value === engineState.chaos) return;
    setBatchCandidates([]);
    await applyState({ chaos: value });
  }

  async function handleBackgroundChange(patch) {
    setBatchCandidates([]);
    await applyState(patch);
  }

  async function handleColourChange(patch) {
    if (Object.entries(patch).every(([key, value]) => engineState[key] === value)) return;
    setBatchCandidates([]);
    await applyState(patch);
  }

  async function handleProcessChange(value) {
    setBatchCandidates([]);
    await applyState({ process: value });
  }

  async function handleProcessIntensityChange(value) {
    if (value === engineState.processIntensity) return;
    setBatchCandidates([]);
    await applyState({ processIntensity: value });
  }

  async function handleProcessScaleChange(value) {
    if (value === engineState.processScale) return;
    setBatchCandidates([]);
    await applyState({ processScale: value });
  }

  async function handleMonochromaticsChange(patch) {
    if (Object.entries(patch).every(([key, value]) => engineState[key] === value)) return;
    setBatchCandidates([]);
    await applyState(patch);
  }

  async function handleHierarchyChange(patch) {
    if (Object.entries(patch).every(([key, value]) => engineState[key] === value)) return;
    setBatchCandidates([]);
    await applyState(patch);
  }

  async function handleGestaltControlChange(section, key, patch) {
    if (Object.entries(patch).every(([name, value]) => engineState.gestaltControls[section][key][name] === value)) return;
    setBatchCandidates([]);
    await applyState((currentState) => ({
      ...currentState,
      [section === "elements" ? "element" : "principle"]: key,
      gestaltControls: {
        ...currentState.gestaltControls,
        [section]: {
          ...currentState.gestaltControls[section],
          [key]: {
            ...currentState.gestaltControls[section][key],
            ...patch,
          },
        },
      },
    }));
  }

  async function handleLoadSeed() {
    if (!engineRef.current || !/^\d+$/.test(seedInput.trim())) {
      return;
    }

    setError("");

    try {
      setEngineState((currentState) => engineRef.current.loadSeed(Number.parseInt(seedInput.trim(), 10), currentState));
    } catch (nextError) {
      setError(nextError.message);
    }
  }

  async function handleRegenerateSeed() {
    if (!engineRef.current) {
      return;
    }

    setError("");

    try {
      setEngineState((currentState) => engineRef.current.randomizeSeed(currentState));
    } catch (nextError) {
      setError(nextError.message);
    }
  }

  async function handleGenerateBatch() {
    if (!engineRef.current) {
      return;
    }

    setBatchLoading(true);
    setError("");

    try {
      const result = await engineRef.current.generateBatchCandidates({ ...engineState, activated: true }, 12);
      setEngineState((currentState) => applyExportMetricsToState({ ...currentState, activated: true }));
      setBatchCandidates(result.candidates);
      requestAnimationFrame(() => document.querySelector(".app-panel--batch")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (nextError) {
      setError(nextError.message);
    } finally {
      setBatchLoading(false);
    }
  }

  async function handleCandidateSelect(candidate) {
    if (!engineRef.current) {
      return;
    }

    setError("");

    try {
      setEngineState(engineRef.current.loadSeed(candidate.seed, candidate.state));
      document.querySelector(".app-panel--canvas, canvas")?.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (nextError) {
      setError(nextError.message);
    }
  }

  async function handleFormatChange(format) {
    setBatchCandidates([]);
    await applyState({ format });
  }

  async function handleScaleChange(value) {
    await applyState({ scale: Number.parseInt(String(value).replace("x", ""), 10) || 1 });
  }

  async function handleDpiChange(value) {
    if (value === "custom") {
      await applyState({ dpiMode: "custom", dpi: engineState.customDpi || engineState.dpi });
      return;
    }

    await applyState({ dpiMode: "preset", dpi: Number.parseInt(value, 10) || engineState.dpi });
  }

  async function handleCustomDpiChange(value) {
    const nextDpi = Number.parseInt(String(value), 10);
    await applyState({
      dpiMode: "custom",
      customDpi: Number.isFinite(nextDpi) && nextDpi > 0 ? nextDpi : engineState.customDpi,
      dpi: Number.isFinite(nextDpi) && nextDpi > 0 ? nextDpi : engineState.dpi,
    });
  }

  async function handleCustomWidthChange(value) {
    setBatchCandidates([]);
    const nextWidth = Number.parseInt(String(value), 10);
    await applyState({ customWidth: Number.isFinite(nextWidth) && nextWidth > 0 ? nextWidth : engineState.customWidth });
  }

  async function handleCustomHeightChange(value) {
    setBatchCandidates([]);
    const nextHeight = Number.parseInt(String(value), 10);
    await applyState({ customHeight: Number.isFinite(nextHeight) && nextHeight > 0 ? nextHeight : engineState.customHeight });
  }

  async function handleExport() {
    setError("");

    try {
      await engineRef.current.exportPng(engineState);
    } catch (nextError) {
      setError(nextError.message);
    }
  }

  function handleSandboxCodeChange(value) {
    setSandboxDirty(true);
    setSandboxCode(value);

    try {
      const nextState = buildSandboxEngineState(JSON.parse(value));
      setBatchCandidates([]);
      setEngineState(nextState);
      setSandboxStatus({
        kind: "success",
        title: "Changes live",
        subtitle: "The composition has been updated.",
      });
    } catch (nextError) {
      setSandboxStatus({
        kind: "warning",
        title: "Live update paused",
        subtitle: `Your text is preserved; the last valid composition remains visible. ${nextError.message}`,
      });
    }
  }

  function buildSandboxEngineState(parsedValue) {
    if (!parsedValue || typeof parsedValue !== "object" || Array.isArray(parsedValue)) {
      throw new Error("Sandbox input must be a JSON object.");
    }

    const parsedConfig = resolveSandboxOptions(parsedValue);
    return hydrateMachineState({
      ...engineState,
      ...parsedConfig,
      ...normalizeMonochromaticsState(parsedConfig),
      ...(parsedConfig.proof && parsedConfig.backgroundColor === undefined
        ? { backgroundColor: undefined }
        : {}),
      gestaltControls: parsedConfig.gestaltControls ?? engineState.gestaltControls,
    });
  }

  function applySandboxSource(source, successStatus) {
    const { value: parsedValue, repaired } = parseSandboxCode(source);
    const nextState = buildSandboxEngineState(parsedValue);
    const hasLegacyTonalRange = ["tonalRangeEnabled", "tonalRangeFamily", "tonalRangeDarker", "tonalRangeLighter"]
      .some((key) => Object.hasOwn(parsedValue, key));
    const hasOlderMonochromatics = !Object.hasOwn(parsedValue, "monochromaticsMappingVersion")
      && ["monochromaticsEnabled", "monochromaticsFamily", "monochromaticsBass", "monochromaticsTreble"]
        .some((key) => Object.hasOwn(parsedValue, key));
    const compatibilityWarning = hasLegacyTonalRange || hasOlderMonochromatics;

    setBatchCandidates([]);
    setEngineState(nextState);
    setSandboxCode(serializeSandboxState(nextState));
    setSandboxDirty(false);
    setSandboxStatus({
      ...successStatus,
      kind: compatibilityWarning ? "warning" : successStatus.kind,
      subtitle: `${repaired ? successStatus.repairedSubtitle : successStatus.subtitle}${compatibilityWarning
        ? " Earlier Monochromatics or Tonal Range settings use the expanded mapping, so the appearance may change."
        : ""}`,
    });
  }

  async function handleSandboxApply() {
    setError("");

    try {
      applySandboxSource(sandboxCode, {
        kind: "success",
        title: "Code applied",
        subtitle: "The composition state was updated from the sandbox JSON.",
        repairedSubtitle: "Small JSON slips (missing or trailing commas, comments, unquoted keys) were fixed and the composition was updated.",
      });
    } catch (nextError) {
      setSandboxStatus({
        kind: "error",
        title: "Code error",
        subtitle: nextError.message,
      });
    }
  }

  function handleSandboxReset() {
    setSandboxCode(serializeSandboxState(engineState));
    setSandboxDirty(false);
    setSandboxStatus({
      kind: "info",
      title: "Sandbox reset",
      subtitle: "The editor was restored from the current React machine state.",
    });
  }

  function handleSandboxDownload() {
    setError("");

    try {
      const fileName = buildSandboxDownloadName(engineState);
      const blob = new Blob([serializeSandboxState(engineState)], { type: "application/json" });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);

      setSandboxStatus({
        kind: "success",
        title: "Code downloaded",
        subtitle: `Saved the current machine state as ${fileName}.`,
      });
    } catch (nextError) {
      setSandboxStatus({
        kind: "error",
        title: "Download failed",
        subtitle: nextError.message,
      });
    }
  }

  async function handleSandboxImport(file) {
    if (!file) {
      return;
    }

    setError("");

    try {
      const source = await file.text();
      applySandboxSource(source, {
        kind: "success",
        title: "Code imported",
        subtitle: `Loaded ${file.name} and restored the composition state.`,
        repairedSubtitle: `Loaded ${file.name}, repaired minor JSON issues, and restored the composition state.`,
      });
    } catch (nextError) {
      setSandboxStatus({
        kind: "error",
        title: "Import failed",
        subtitle: nextError.message,
      });
    }
  }

  async function handleClearCanvas() {
    setBatchCandidates([]);
    setSandboxStatus({
      kind: "info",
      title: "Canvas cleared",
      subtitle: "All elements and principles were deactivated and their sliders were reset.",
    });
    setSandboxDirty(false);

    await applyState((currentState) => ({
      ...currentState,
      element: DEFAULT_MACHINE_STATE.element,
      principle: DEFAULT_MACHINE_STATE.principle,
      gestaltControls: createDefaultGestaltControls(),
    }));
  }

  const filenamePreview = useMemo(() => buildExportFilename(engineState, { includeExtension: true }), [engineState]);
  const exportMetrics = useMemo(() => getExportMetrics(engineState), [engineState]);
  const processLabel = PROCESS_OPTIONS.find((option) => option.value === engineState.process)?.label ?? engineState.process;
  const matrixSummary = buildActiveSummary(engineState);

  return (
    <Theme theme={theme} className={`app-shell app-shell--${theme}`}>
      <AppHeader theme={theme} onToggleTheme={() => setTheme((currentTheme) => (currentTheme === "g100" ? "white" : "g100"))} />
      <main className="app-shell__content">
        <section className="app-shell__grid">
          <div className="app-shell__editor">
            <div className="app-shell__left">
              <ControlPanel
                state={engineState}
                seedInput={seedInput}
                summaryLabel={matrixSummary}
                onChaosChange={handleChaosChange}
                onBackgroundChange={handleBackgroundChange}
                onColourChange={handleColourChange}
                onProcessChange={handleProcessChange}
                onProcessIntensityChange={handleProcessIntensityChange}
                onProcessScaleChange={handleProcessScaleChange}
                onMonochromaticsChange={handleMonochromaticsChange}
                onMonochromaticsDragStart={() => setMonochromaticsDragging(true)}
                onHierarchyChange={handleHierarchyChange}
                onElementChange={handleElementChange}
                onPrincipleChange={handlePrincipleChange}
                onElementControlChange={(key, patch) => handleGestaltControlChange("elements", key, patch)}
                onPrincipleControlChange={(key, patch) => handleGestaltControlChange("principles", key, patch)}
                onSeedInputChange={setSeedInput}
                onLoadSeed={handleLoadSeed}
                onGenerateBatch={handleGenerateBatch}
                onRegenerateSeed={handleRegenerateSeed}
                onClearCanvas={handleClearCanvas}
                disabled={!engineReady}
              />
            </div>

            <div className="app-shell__centre">
              {error ? <InlineNotification className="app-shell__error" kind="error" lowContrast hideCloseButton title="Engine error" subtitle={error} /> : null}
              <CanvasStage
                stageRef={stageRef}
                state={engineState}
                metrics={exportMetrics}
                onFormatChange={handleFormatChange}
                onCustomWidthChange={handleCustomWidthChange}
                onCustomHeightChange={handleCustomHeightChange}
                disabled={!engineReady}
              />
            </div>
          </div>

          <div className="app-shell__right">
            <SandboxPanel
              code={sandboxCode}
              dirty={sandboxDirty}
              status={sandboxStatus}
              onCodeChange={handleSandboxCodeChange}
              onApply={handleSandboxApply}
              onDownload={handleSandboxDownload}
              onImport={handleSandboxImport}
              onReset={handleSandboxReset}
              disabled={!engineReady}
            />
            <ExportPanel
              filename={filenamePreview}
              state={engineState}
              metrics={exportMetrics}
              onScaleChange={handleScaleChange}
              onDpiChange={handleDpiChange}
              onCustomDpiChange={handleCustomDpiChange}
              onExport={handleExport}
              disabled={!engineReady}
            />
            <BatchReview candidates={batchCandidates} state={{ ...engineState, process: processLabel, matrixSummary }} onCandidateSelect={handleCandidateSelect} loading={batchLoading} />
          </div>
        </section>
      </main>
    </Theme>
  );
}