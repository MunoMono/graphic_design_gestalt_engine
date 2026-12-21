import { Button, Select, SelectItem, Slider, Toggle } from "@carbon/react";
import { DEFAULT_MONOCHROMATICS, getMonochromaticsColours } from "../engine/monochromatics";
import { SIGNAGE_BASE_COLOURS } from "../engine/signagePalette";

export default function MonochromaticsControls({ value, onChange, onDragStart, disabled }) {
  const colours = getMonochromaticsColours(value);
  const controlsDisabled = disabled || !value.enabled;
  const sliders = [
    { key: "hue", label: "Hue (°)", min: -180, max: 180 },
    { key: "tint", label: "Tint (%)", min: 0, max: 100 },
    { key: "tone", label: "Tone (%)", min: 0, max: 100 },
    { key: "shade", label: "Shade (%)", min: 0, max: 100 },
  ];

  return (
    <div className="accordion-item__content">
      <Toggle id="monochromatics-toggle" labelText="Monochromatics" labelA="Off" labelB="On" toggled={value.enabled} disabled={disabled} onToggle={(enabled) => onChange({ enabled })} />
      <p className="panel-note">Applied after the selected Process. Signage colours are RGB approximations, not ICC-matched print colours.</p>
      <Select id="monochromatics-base" labelText="Monochromatics base colour" value={value.base} disabled={controlsDisabled} onChange={(event) => onChange({ base: event.target.value })}>
        {SIGNAGE_BASE_COLOURS.map((colour) => <SelectItem key={colour.value} value={colour.value} text={colour.label} />)}
      </Select>
      {sliders.map(({ key, label, min, max }) => (
        <Slider
          key={key}
          id={`monochromatics-${key}`}
          labelText={label}
          min={min}
          max={max}
          step={1}
          value={value[key]}
          hideTextInput={false}
          disabled={controlsDisabled}
          onPointerDownCapture={controlsDisabled ? undefined : onDragStart}
          onChange={({ value: next }) => onChange({ [key]: Number(next) })}
        />
      ))}
      <div className="monochromatics-colours" role="group" aria-label="Monochromatics colour range">
        {[["Base", colours.original], ["Shifted hue", colours.shifted], ["Shade", colours.shade], ["Tone", colours.tone], ["Tint", colours.tint]].map(([label, colour]) => (
          <div className="monochromatics-colours__item" key={label}>
            <span className="monochromatics-colours__swatch" style={{ backgroundColor: colour }} aria-hidden="true" />
            <span>{label}: {colour.toUpperCase()}</span>
          </div>
        ))}
      </div>
      <p className="panel-note">Hue wraps around the colour wheel. Tint and Shade extend toward white and black; Tone mixes midtones toward a brightness-matched neutral grey. Preview updates after releasing a dragged slider.</p>
      <Button kind="secondary" size="sm" disabled={disabled} onClick={() => onChange({ ...DEFAULT_MONOCHROMATICS })}>Reset Monochromatics</Button>
    </div>
  );
}
