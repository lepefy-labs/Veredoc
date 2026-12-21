// Only for pv_residenza_1. Checked titles from the original flat list remain readable.
export const housingOptions = [
  "Casa di proprietà",
  "Affitto o comodato registrato",
  "Ospitalità o altro titolo",
] as const;
export type Housing = typeof housingOptions[number];
export type ResidenceState = { housing: Housing | null; extras: "unknown" | "needed" | "none"; checked: string[] };

export function readResidence(value: string): ResidenceState {
  const empty: ResidenceState = { housing: null, extras: "unknown", checked: [] };
  try {
    const saved = JSON.parse(value);
    const checked = Array.isArray(saved) ? saved : saved.checked;
    return {
      housing: housingOptions.find((label) => label === saved.housing) ?? null,
      extras: saved.extras === "needed" || saved.extras === "none" ? saved.extras : "unknown",
      checked: Array.isArray(checked) ? checked.filter((s): s is string => typeof s === "string") : [],
    };
  } catch {
    return empty;
  }
}

export function residenceList<T extends { title: string }>(documents: readonly T[], state: ResidenceState) {
  const titleIndex = state.housing ? housingOptions.indexOf(state.housing) + 1 : 0;
  const items = documents.filter((_, i) => i === 0 || i === titleIndex || (i === 4 && state.extras === "needed"));
  const missing = items.filter(({ title }) => !state.checked.includes(title));
  const pending = [
    ...(!state.housing ? ["Con quale titolo abiti nella nuova casa"] : []),
    ...(state.extras === "unknown" ? ["Quali allegati e altri dati servono"] : []),
  ];
  return { items, missing, pending, complete: !missing.length && !pending.length };
}
