import { Accordion, AccordionItem, Button, Select, SelectItem, Slider, Tag, Tile, Toggle } from "@carbon/react";
import { PROCESS_OPTIONS } from "../engine/constants";
import { SIGNAGE_COLOUR_FAMILIES } from "../engine/signagePalette";
import { getMonochromaticsEndpoints } from "../engine/monochromatics";
import ElementsAccordion from "./ElementsAccordion";
import HierarchyControls from "./HierarchyControls";
import PrinciplesAccordion from "./PrinciplesAccordion";
import SeedControls from "./SeedControls";

export default function ControlPanel({
  state,
  seedInput,
  summaryLabel,
  onChaosChange,
  onBackgroundChange,
  onColourChange,
  onProcessChange,
  onProcessIntensityChange,
  onProcessScaleChange,
  onMonochromaticsChange,
  onMonochromaticsDragStart,
  onHierarchyChange,
  onElementControlChange,
  onPrincipleControlChange,
  onClearCanvas,
  onSeedInputChange,
  onLoadSeed,
  onGenerateBatch,
  onRegenerateSeed,
  disabled,
}) {
  const processControlsDisabled = disabled || state.process === "clean";
  const endpoints = getMonochromaticsEndpoints(state);

  return (
    <Tile className="app-panel app-panel--controls">
      <div className="panel-heading panel-heading--row">
        <div>
          <p className="panel-eyebrow">Graphic design learning instrument</p>
          <h2>Controls</h2>
        </div>
        <Tag type={state.activated ? "blue" : "cool-gray"}>{summaryLabel}</Tag>
      </div>

      <div className="panel-stack">
        <SeedControls value={seedInput} onChange={onSeedInputChange} onLoad={onLoadSeed} onRegenerate={onRegenerateSeed} onGenerateBatch={onGenerateBatch} disabled={disabled} />

        <div className="panel-note-block">
          <p className="panel-note">Start with a new seed or a blank canvas, add visual language parts deliberately, and adjust only the studies you have activated.</p>
        </div>

        <Accordion align="start" className="gestalt-accordion gestalt-accordion--root">
          <AccordionItem title="Elements">
            <div className="accordion-group">
              <p className="panel-eyebrow">Add visual building blocks</p>
              <ElementsAccordion
                values={state.gestaltControls.elements}
                colourState={state}
                disabled={disabled}
                onBackgroundChange={onBackgroundChange}
                onColourChange={onColourChange}
                onToggleChange={(key, active) => onElementControlChange(key, { active })}
                onControlChange={onElementControlChange}
              />
            </div>
          </AccordionItem>

          <AccordionItem title="Principles">
            <div className="accordion-group">
              <p className="panel-eyebrow">Modify how active elements organise themselves</p>
              <PrinciplesAccordion
                values={state.gestaltControls.principles}
                disabled={disabled}
                onToggleChange={(key, active) => onPrincipleControlChange(key, { active })}
                onControlChange={onPrincipleControlChange}
              />
            </div>
          </AccordionItem>

          <AccordionItem title="Process">
            <div className="accordion-group">
              <p className="panel-eyebrow">Apply output treatment after the base composition is generated</p>

              <Accordion align="start" className="gestalt-accordion gestalt-accordion--nested">
                <AccordionItem title="Output treatment">
                  <div className="accordion-item__content">
                    <Select id="process-select" labelText="Process" value={state.process} onChange={(event) => onProcessChange(event.target.value)}>
                      {PROCESS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value} text={option.label} />
                      ))}
                    </Select>

                    <Slider
                      id="process-intensity-slider"
                      labelText="Process Intensity"
                      min={0}
                      max={100}
                      step={1}
                      value={state.processIntensity}
                      hideTextInput={false}
                      disabled={processControlsDisabled}
                      onChange={({ value }) => onProcessIntensityChange(Number(value))}
                    />

                    <Slider
                      id="process-scale-slider"
                      labelText="Process Scale"
                      min={0}
                      max={100}
                      step={1}
                      value={state.processScale}
                      hideTextInput={false}
                      disabled={processControlsDisabled}
                      onChange={({ value }) => onProcessScaleChange(Number(value))}
                    />
                  </div>
                </AccordionItem>

                <AccordionItem title="Monochromatics">
                  <div className="accordion-item__content">
                    <Toggle
                      id="monochromatics-toggle"
                      labelText="Monochromatics"
                      labelA="Off"
                      labelB="On"
                      toggled={state.monochromaticsEnabled}
                      disabled={disabled}
                      onToggle={(value) => onMonochromaticsChange({ monochromaticsEnabled: value })}
                    />
                    <p className="panel-note">Applied after Process to the artwork, without changing the surface. Colours are RGB approximations of the signage palette, not ICC-matched print colours.</p>
                    <Select id="monochromatics-family" labelText="Monochromatics colour family" value={state.monochromaticsFamily} disabled={disabled || !state.monochromaticsEnabled} onChange={(event) => onMonochromaticsChange({ monochromaticsFamily: event.target.value })}>
                      {SIGNAGE_COLOUR_FAMILIES.map((family) => (
                        <SelectItem key={family.value} value={family.value} text={family.label} />
                      ))}
                    </Select>
                    <Slider
                      id="monochromatics-bass"
                      labelText="Bass"
                      min={0}
                      max={200}
                      step={1}
                      value={state.monochromaticsBass}
                      hideTextInput={false}
                      disabled={disabled || !state.monochromaticsEnabled}
                      onPointerDownCapture={disabled || !state.monochromaticsEnabled ? undefined : onMonochromaticsDragStart}
                      onChange={({ value }) => onMonochromaticsChange({ monochromaticsBass: Number(value) })}
                    />
                    <Slider
                      id="monochromatics-treble"
                      labelText="Treble"
                      min={0}
                      max={200}
                      step={1}
                      value={state.monochromaticsTreble}
                      hideTextInput={false}
                      disabled={disabled || !state.monochromaticsEnabled}
                      onPointerDownCapture={disabled || !state.monochromaticsEnabled ? undefined : onMonochromaticsDragStart}
                      onChange={({ value }) => onMonochromaticsChange({ monochromaticsTreble: Number(value) })}
                    />
                    <div className="monochromatics-colours" role="group" aria-label="Effective Monochromatics colours">
                      {[["Deep", endpoints.bass], ["Base", endpoints.base], ["Light", endpoints.treble]].map(([label, color]) => (
                        <div className="monochromatics-colours__item" key={label}>
                          <span className="monochromatics-colours__swatch" style={{ backgroundColor: color }} aria-hidden="true" />
                          <span>{label}: {color.toUpperCase()}</span>
                        </div>
                      ))}
                    </div>
                    <p className="panel-note">Bass reaches toward black; Treble reaches toward white. At 0 the endpoint is the fixed Dark base; 100 uses the Deep or Light reference; 200 reaches black or white. The artwork updates after releasing the slider. Matching the sign background may make parts of the artwork disappear.</p>
                    <p className="panel-note">Saved Monochromatics settings use the new range and stronger midtone contrast, so their appearance can change.</p>
                  </div>
                </AccordionItem>

                <AccordionItem title="Chaos">
                  <div className="accordion-item__content">
                    <Slider
                      id="chaos-slider"
                      labelText="Chaos"
                      min={0}
                      max={100}
                      step={1}
                      value={state.chaos}
                      hideTextInput={false}
                      onChange={({ value }) => onChaosChange(Number(value))}
                    />
                  </div>
                </AccordionItem>
              </Accordion>

              <HierarchyControls state={state} onChange={onHierarchyChange} disabled={disabled} />
            </div>
          </AccordionItem>
        </Accordion>

        <div className="panel-actions panel-actions--split">
          <Button kind="secondary" size="lg" onClick={onClearCanvas} disabled={disabled}>
            Clear canvas
          </Button>
        </div>
      </div>
    </Tile>
  );
}