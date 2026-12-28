import { z } from "zod";
import type { GuidePath, GuideOutcome } from "./guide-paths.ts";
import type { PracticalGuide } from "./guide-content.ts";
import type { GuideCheck } from "./guide-checks.ts";
import type { Exercise } from "./guide-exercises.ts";
import { guideTopics } from "./guide-navigation.ts";
import { isOfficialUrl } from "./engine.ts";
import { labs } from "./guide-labs.ts";

export type Content = {
  title: string;
  description: string;
  reviewedOn: string;
  navigation: { topic: (typeof guideTopics)[number]["id"]; audience: string; keywords: string };
  guide: PracticalGuide;
  checks: [GuideCheck, GuideCheck];
  path: GuidePath;
  simulations: Omit<Exercise, "outcome">[];
};
export const outcomes = (path: GuidePath) => path.options.flatMap((o) => ("fields" in o ? [o] : o.options));
export const exercises = (c: Content) => c.simulations.map((s, i) => ({ ...s, outcome: outcomes(c.path)[i] }));
export function summary(c: Content) {
  return {
    title: c.title,
    description: c.description,
    reviewedOn: c.reviewedOn,
    navigation: c.navigation,
    documentCount: c.guide.documents.length,
    stepCount: c.guide.steps.length,
  };
}
export type Summary = ReturnType<typeof summary>;
const t = z.string().max(2500);
const url = t.refine((v) => {
  if (!v) return true; // An incomplete draft cannot be published.
  try {
    const u = new URL(v);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      (isOfficialUrl(v) ||
        v === "https://www.caafemiliaromagna.it/wp-content/uploads/2025/12/DOCUMENTI-ISEE-2026.pdf#page=1" ||
        u.hostname.endsWith(".gov.it") ||
        [
          "www.gazzettaufficiale.it",
          "www.comune.milano.it",
          "public-anpr.github.io",
          "www.italgas.it",
          "www.poste.it",
        ].includes(u.hostname))
    );
  } catch {
    return false;
  }
}, "Usa un indirizzo HTTPS istituzionale autorizzato");
const link = z.strictObject({ label: t, href: url });
const row = z.strictObject({ title: t, detail: t, source: link.optional() });
const pair = z.tuple([t, t]);
const outcome = z.strictObject({
  choice: t,
  source: z.union([z.literal(0), z.literal(1), z.literal("guide")]),
  title: t,
  next: t,
  mistake: t,
  fields: z
    .tuple([pair, pair])
    .rest(pair)
    .refine((rows) => rows.length <= 15),
  preparation: z.strictObject({
    title: t,
    detail: t,
    first: t.optional(),
    other: z.array(t).max(60).optional(),
    caf: z
      .strictObject({
        first: z.array(z.enum(["family", "income", "balance", "average", "lease", "assets", "extra"])),
        question: t,
      })
      .optional(),
  }),
});
const branch = z.strictObject({ choice: t, question: t, options: z.tuple([outcome, outcome]) });
export const schema = z.strictObject({
  title: t.max(180),
  description: t.max(600),
  reviewedOn: z.iso.date(),
  navigation: z.strictObject({ topic: z.enum(guideTopics.map((g) => g.id)), audience: t, keywords: t }),
  guide: z.strictObject({
    destination: t,
    destinationHeading: t.optional(),
    stepsHeading: t.optional(),
    link,
    alternative: t,
    documents: z.array(row).min(1).max(60),
    steps: z.array(row).min(1).max(60),
    source: link,
    supportingList: z
      .strictObject({
        label: t,
        href: t.refine((v) => {
          if (!v) return true;
          try {
            const u = new URL(v);
            return (
              u.protocol === "https:" &&
              !u.username &&
              !u.password &&
              !u.port &&
              [
                "www.cgiltreviso.it",
                "aclitorino.it",
                "www.inca.it",
                "www.caafemiliaromagna.it",
                "www.cafcisl.it",
                "aclimilano.it",
              ].includes(u.hostname)
            );
          } catch {
            return false;
          }
        }),
      })
      .optional(),
    references: z.array(link).max(40).optional(),
    example: z
      .strictObject({
        title: t,
        detail: t,
        rows: z
          .array(z.strictObject({ label: t, calculation: t, amount: t }))
          .min(1)
          .max(30),
      })
      .optional(),
  }),
  checks: z.tuple([link.extend({ title: t, detail: t }), link.extend({ title: t, detail: t })]),
  path: z.strictObject({
    question: t,
    options: z.union([z.tuple([outcome, branch]), z.tuple([branch, outcome])]),
  }),
  simulations: z
    .array(
      z.strictObject({
        caseName: t,
        context: t,
        field: z.int().min(0),
        alternative: t,
        lab: z.enum(Object.keys(labs) as (keyof typeof labs)[]).optional(),
      }),
    )
    .length(3),
});

export function validatePublication(c: Content, previous?: Content) {
  const titles = c.guide.documents.map((d) => d.title);
  const old = previous && outcomes(previous.path);
  const choices = outcomes(c.path);
  if (c.reviewedOn > new Date().toISOString().slice(0, 10)) return "La data della verifica è futura.";
  if (
    new Set(titles).size !== titles.length ||
    new Set(choices.map((o) => o.choice)).size !== 3 ||
    c.path.options[0].choice === c.path.options[1].choice
  )
    return "Distingui i titoli dei documenti e le risposte.";
  if (
    previous &&
    (previous.guide.documents.some((d) => !titles.includes(d.title)) ||
      previous.path.options.some((o, i) => o.choice !== c.path.options[i].choice) ||
      old?.some(
        (o, i) =>
          o.choice !== choices[i].choice || (o.preparation.other?.length && !choices[i].preparation.other?.length),
      ))
  )
    return "Mantieni titoli, ordine delle risposte e compatibilità con le liste salvate.";
  for (const [i, o] of choices.entries()) {
    const { first, other = [] } = o.preparation;
    if (
      (first && (!titles.includes(first) || other.includes(first))) ||
      other.some((x) => !titles.includes(x)) ||
      titles.every((x) => other.includes(x))
    )
      return "Controlla i documenti del caso " + (i + 1);
    const s = c.simulations[i];
    if (!o.fields[s.field] || o.fields[s.field][1].trim() === s.alternative.trim())
      return "Controlla soluzione e alternativa della simulazione " + (i + 1);
  }
  let empty = false;
  JSON.stringify(c, (k, v) => {
    if (typeof v === "string" && !v.trim() && k !== "keywords") empty = true;
    return v;
  });
  if (empty) return "Completa i campi vuoti prima di pubblicare.";
}

export function newContent(): Content {
  const link = { label: "", href: "" };
  const item = { title: "", detail: "" };
  const example = (choice: string): GuideOutcome => ({
    choice,
    title: "",
    source: "guide",
    next: "",
    mistake: "",
    fields: [
      ["Situazione", ""],
      ["Da preparare", ""],
    ],
    preparation: { ...item },
  });
  return {
    title: "",
    description: "",
    reviewedOn: new Date().toISOString().slice(0, 10),
    navigation: { topic: "famiglia", audience: "", keywords: "" },
    guide: {
      destination: "",
      link: { ...link },
      alternative: "",
      source: { ...link },
      documents: [{ ...item }],
      steps: [{ ...item }],
    },
    checks: [
      { ...item, ...link },
      { ...item, ...link },
    ],
    path: {
      question: "",
      options: [
        example("Primo caso"),
        { choice: "Altre situazioni", question: "", options: [example("Secondo caso"), example("Terzo caso")] },
      ],
    },
    simulations: [1, 2, 3].map(() => ({ caseName: "", context: "", field: 1, alternative: "" })),
  };
}
