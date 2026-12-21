import { Accordion, AccordionItem, Button, Select, SelectItem, Slider, Tag, Tile } from "@carbon/react";
import { PROCESS_OPTIONS } from "../engine/constants";
import ElementsAccordion from "./ElementsAccordion";
import HierarchyControls from "./HierarchyControls";
import MonochromaticsControls from "./MonochromaticsControls";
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
                  <MonochromaticsControls value={state.monochromatics} onChange={onMonochromaticsChange} onDragStart={onMonochromaticsDragStart} disabled={disabled} />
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