export const outcomes = { pending: "Da approfondire", clear: "Chiarito", fixed: "Rettifica confermata" };
export type Outcome = keyof typeof outcomes;
export function isOutcome(value: unknown): value is Outcome {
  return typeof value === "string" && Object.hasOwn(outcomes, value);
}
export function splitAgenda(value: unknown) {
  const { outcome, tracking, ...dates } = (value ?? {}) as Record<string, unknown>;
  return { ...(tracking ? {tracking}:{}), outcome: isOutcome(outcome) ? outcome : null, dates: Object.keys(dates).length ? dates : null };
}
