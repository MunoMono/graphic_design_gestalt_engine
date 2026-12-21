// RGB approximations from the CMYK design references, not ICC-profile-matched print colours.
export const SIGNAGE_COLOUR_FAMILIES = [
  { value: "circuitGreen", label: "Circuit Green", deep: { color: "#28c700" }, dark: { cmyk: "C80 M0 Y100 K0", color: "#33ff00" }, light: { cmyk: "C60 M0 Y90 K0", color: "#66ff1a" } },
  { value: "industrialAmber", label: "Industrial Amber", deep: { color: "#cd7000" }, dark: { cmyk: "C0 M45 Y100 K0", color: "#ff8c00" }, light: { cmyk: "C0 M25 Y90 K0", color: "#ffbf1a" } },
  { value: "afterhoursMagenta", label: "Afterhours Magenta", deep: { color: "#d900c4" }, dark: { cmyk: "C0 M100 Y10 K0", color: "#ff00e6" }, light: { cmyk: "C0 M80 Y10 K0", color: "#ff33e6" } },
  { value: "kleinShift", label: "Klein Shift", deep: { color: "#006fb9" }, dark: { cmyk: "C100 M40 Y0 K0", color: "#0099ff" }, light: { cmyk: "C70 M30 Y0 K0", color: "#4db3ff" } },
  { value: "factorySignal", label: "Factory Signal", deep: { color: "#c61400" }, dark: { cmyk: "C0 M90 Y100 K0", color: "#ff1a00" }, light: { cmyk: "C0 M70 Y90 K0", color: "#ff4d1a" } },
];

export const ACID_DAFFODIL = { value: "acidDaffodil", label: "Acid Daffodil", cmyk: "C10 M0 Y100 K0", color: "#e5ff00" };

export const SIGNAGE_BASE_COLOURS = [
  ...SIGNAGE_COLOUR_FAMILIES.map((family) => ({ value: family.value, label: `${family.label} Dark`, ...family.dark })),
  ACID_DAFFODIL,
];
