"use client";
import { useState } from "react";
import { type Content, exercises, outcomes, schema } from "@/lib/pratiche/cms-schema";
import { guideTopics } from "@/lib/pratiche/guide-navigation";
import { labs, type Lab } from "@/lib/pratiche/guide-labs";
import { preparationList } from "@/lib/pratiche/preparation-list";
import GuideSimulation from "@/components/pratiche/GuideSimulation";
import PracticalGuide from "@/components/pratiche/PracticalGuide";
import GuideChecks from "@/components/pratiche/GuideChecks";

const field =
  "mt-1 block w-full min-w-0 rounded-lg border border-line bg-white p-2.5 font-normal disabled:bg-slate-100";
const button = "min-h-11 px-2 text-sm font-bold text-brand underline underline-offset-4";
const group =
  "mt-4 min-w-0 space-y-3 rounded-xl border border-line bg-white p-4 [&>summary]:cursor-pointer [&>summary]:font-bold";
function input(label: string, value: string, set: (v: string) => void, long = false, locked = false) {
  return (
    <label className="block min-w-0 text-sm font-semibold">
      {label}
      {long ? (
        <textarea className={field} rows={3} value={value} onChange={(e) => set(e.target.value)} />
      ) : (
        <input className={field} value={value} disabled={locked} onChange={(e) => set(e.target.value)} />
      )}
    </label>
  );
}
function Preview({ content: c }: { content: Content }) {
  const [index, setIndex] = useState(0);
  const choices = outcomes(c.path);
  const current = choices[index];
  if (!schema.safeParse(c).success) return <p>Controlla i campi e gli indirizzi delle fonti.</p>;
  return (
    <section className="mt-4 rounded-xl bg-slate-50 p-4">
      <strong className="text-sm text-brand">Anteprima privata · {c.reviewedOn}</strong>
      <p>{c.description}</p>
      <GuideChecks checks={c.checks} />
      <div className={group}>
        <h2 className="font-bold">{c.path.question}</h2>
        {choices.map((o, i) => (
          <button
            key={i}
            className={button + " aria-pressed:bg-brand-soft"}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          >
            {o.choice}
          </button>
        ))}
        <p>{current.next}</p>
        <p>{current.mistake}</p>
        <ul>
          {preparationList(c.guide.documents, current.preparation).items.map((d, i) => (
            <li key={i}>✓ {d.title}</li>
          ))}
        </ul>
      </div>
      <GuideSimulation
        cases={exercises(c).map((s) => ({
          ...s,
          source: s.outcome.source === "guide" ? c.guide.source : c.checks[s.outcome.source],
        }))}
      />
      <PracticalGuide guide={c.guide} />
    </section>
  );
}
export default function ContentEditor({
  value,
  original,
  preview,
  change,
}: {
  value: Content;
  original?: Content;
  preview: boolean;
  change: (c: Content) => void;
}) {
  if (preview) return <Preview content={value} />;
  const c = value;
  const g = c.guide;
  const cases = outcomes(c.path);
  function update<T extends object>(target: T, edit: (copy: T) => void) {
    const copy = structuredClone(target);
    edit(copy);
    change(JSON.parse(JSON.stringify(c, (_, v) => (v === target ? copy : v))));
  }
  function assign<T extends object>(target: T, set: (copy: T, v: string) => void) {
    return (v: string) => update(target, (copy) => set(copy, v));
  }
  const link = (l: typeof g.source) => (
    <div className="grid gap-3 sm:grid-cols-2">
      {input(
        "Nome della fonte",
        l.label,
        assign(l, (l, v) => (l.label = v)),
      )}
      {input(
        "Indirizzo HTTPS",
        l.href,
        assign(l, (l, v) => (l.href = v)),
      )}
    </div>
  );
  const emptyLink = () => ({ label: "", href: g.source.href });
  return (
    <>
      <section className={group}>
        {input(
          "Titolo",
          c.title,
          assign(c, (c, v) => (c.title = v)),
        )}
        {input(
          "Descrizione e anteprima nei motori di ricerca",
          c.description,
          assign(c, (c, v) => (c.description = v)),
          true,
        )}
        <label className="block text-sm font-semibold">
          Argomento
          <select
            className={field}
            value={c.navigation.topic}
            onChange={(e) =>
              update(c, (c) => {
                c.navigation.topic = e.target.value as Content["navigation"]["topic"];
              })
            }
          >
            {guideTopics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        {input(
          "A chi serve",
          c.navigation.audience,
          assign(c, (c, v) => (c.navigation.audience = v)),
        )}
        {input(
          "Parole chiave per la ricerca",
          c.navigation.keywords,
          assign(c, (c, v) => (c.navigation.keywords = v)),
        )}
        <label className="block text-sm font-semibold">
          Data dell’ultima verifica
          <input
            className={field}
            type="date"
            value={c.reviewedOn}
            onChange={(e) =>
              update(c, (c) => {
                c.reviewedOn = e.target.value;
              })
            }
          />
        </label>
      </section>
      <details className={group}>
        <summary>Prima di iniziare e fonti</summary>
        <h3>Fonte principale</h3>
        {link(g.source)}
        {c.checks.map((x, i) => (
          <section key={i} className={group}>
            {input(
              "Controllo " + (i + 1),
              x.title,
              assign(x, (x, v) => (x.title = v)),
            )}
            {input(
              "Indicazioni",
              x.detail,
              assign(x, (x, v) => (x.detail = v)),
              true,
            )}
            {link(x)}
          </section>
        ))}
        {g.references?.map((r, i) => (
          <div key={i}>
            {link(r)}
            <button
              className={button}
              onClick={() =>
                update(g, (g) => {
                  g.references?.splice(i, 1);
                })
              }
            >
              Rimuovi riferimento
            </button>
          </div>
        ))}
        <button
          className={button}
          onClick={() =>
            update(g, (g) => {
              (g.references ??= []).push(emptyLink());
            })
          }
        >
          + Riferimento
        </button>
        {g.supportingList && link(g.supportingList)}
        <button
          className={button}
          onClick={() =>
            update(g, (g) => {
              if (g.supportingList) delete g.supportingList;
              else g.supportingList = { label: "", href: "" };
            })
          }
        >
          {g.supportingList ? "Rimuovi" : "Aggiungi"} promemoria del patronato
        </button>
      </details>
      {(["documents", "steps"] as const).map((key) => (
        <details key={key} className={group}>
          <summary>
            {key === "documents" ? "Checklist dei documenti" : "Passaggi"} · {g[key].length}
          </summary>
          {key === "documents" && (
            <p className="text-sm text-muted">
              I titoli già pubblicati identificano le spunte salvate. Modifica le istruzioni o aggiungi nuove voci.
            </p>
          )}
          {g[key].map((r, i) => {
            const locked = key === "documents" && original?.guide.documents.some((d) => d.title === r.title);
            return (
              <section className={group} key={i}>
                {input(
                  "Voce " + (i + 1),
                  r.title,
                  assign(c, (c, v) => {
                    const r = c.guide[key][i],
                      cases = outcomes(c.path);
                    if (key === "documents" && r.title)
                      for (const { preparation: p } of cases) {
                        if (p.first === r.title) p.first = v;
                        if (p.other) p.other = p.other.map((x) => (x === r.title ? v : x));
                      }
                    r.title = v;
                  }),
                  false,
                  locked,
                )}
                {input(
                  "Istruzioni",
                  r.detail,
                  assign(r, (r, v) => (r.detail = v)),
                  true,
                )}
                {r.source && link(r.source)}
                <button
                  className={button}
                  onClick={() =>
                    update(r, (r) => {
                      if (r.source) delete r.source;
                      else r.source = emptyLink();
                    })
                  }
                >
                  {r.source ? "Rimuovi" : "+ Aggiungi"} fonte specifica
                </button>
                {i > 0 && (
                  <button
                    className={button}
                    onClick={() =>
                      update(g, (g) => {
                        g[key].splice(i, 1);
                        g[key].splice(i - 1, 0, r);
                      })
                    }
                  >
                    Sposta su
                  </button>
                )}
                {!locked && g[key].length > 1 && (
                  <button
                    className={button}
                    onClick={() =>
                      update(c, (c) => {
                        const cases = outcomes(c.path),
                          g = c.guide;
                        if (key === "documents")
                          for (const { preparation: p } of cases) {
                            if (p.first === r.title) delete p.first;
                            if (p.other) p.other = p.other.filter((t) => t !== r.title);
                          }
                        g[key].splice(i, 1);
                      })
                    }
                  >
                    Elimina voce
                  </button>
                )}
              </section>
            );
          })}
          <button
            className={button}
            onClick={() =>
              update(g, (g) => {
                g[key].push({ title: "", detail: "" });
              })
            }
          >
            + Aggiungi voce
          </button>
        </details>
      ))}
      <details className={group}>
        <summary>Portale e modalità alternative</summary>
        {input(
          "Dove presentare la richiesta",
          g.destination,
          assign(g, (g, v) => (g.destination = v)),
          true,
        )}
        {link(g.link)}
        {input(
          "Alternativa",
          g.alternative,
          assign(g, (g, v) => (g.alternative = v)),
          true,
        )}
        {input(
          "Titolo della sezione portale",
          g.destinationHeading ?? "",
          assign(g, (g, v) => (g.destinationHeading = v || undefined)),
        )}
        {input(
          "Titolo dei passaggi",
          g.stepsHeading ?? "",
          assign(g, (g, v) => (g.stepsHeading = v || undefined)),
        )}
      </details>
      <details className={group}>
        <summary>Percorso e simulazioni · 3 casi</summary>
        {input(
          "Domanda iniziale",
          c.path.question,
          assign(c, (c, v) => (c.path.question = v)),
        )}
        {c.path.options.map((o, i) => (
          <div key={i}>
            {input(
              "Risposta " + (i + 1),
              o.choice,
              assign(o, (o, v) => (o.choice = v)),
              false,
              !!original,
            )}
            {"options" in o &&
              input(
                "Domanda successiva",
                o.question,
                assign(o, (o, v) => (o.question = v)),
              )}
          </div>
        ))}
        {cases.map((o, i) => {
          const s = c.simulations[i],
            p = o.preparation;
          return (
            <details key={i} className={group}>
              <summary>
                {i + 1} · {o.choice}
              </summary>
              {!c.path.options.some((option) => option === o) &&
                input(
                  "Risposta al secondo passaggio",
                  o.choice,
                  assign(o, (o, v) => (o.choice = v)),
                  false,
                  !!original,
                )}
              {input(
                "Esempio",
                o.title,
                assign(o, (o, v) => (o.title = v)),
              )}
              {input(
                "Prossimo passo",
                o.next,
                assign(o, (o, v) => (o.next = v)),
                true,
              )}
              {input(
                "Errore frequente",
                o.mistake,
                assign(o, (o, v) => (o.mistake = v)),
                true,
              )}
              <label className="block text-sm">
                Fonte del caso
                <select
                  className={field}
                  value={o.source}
                  onChange={(e) =>
                    update(o, (o) => {
                      o.source = e.target.value === "guide" ? "guide" : e.target.value === "0" ? 0 : 1;
                    })
                  }
                >
                  <option value="guide">Principale</option>
                  <option value="0">Controllo 1</option>
                  <option value="1">Controllo 2</option>
                </select>
              </label>
              {input(
                "Prima voce personalizzata",
                p.title,
                assign(p, (p, v) => (p.title = v)),
              )}
              {input(
                "Come prepararla",
                p.detail,
                assign(p, (p, v) => (p.detail = v)),
                true,
              )}
              {p.caf &&
                input(
                  "Domanda per il CAF",
                  p.caf.question,
                  assign(p, (p, v) => {
                    if (p.caf) p.caf.question = v;
                  }),
                )}
              <fieldset>
                <legend className="text-sm font-bold">Documenti da includere</legend>
                {g.documents.map(({ title }, j) => (
                  <label key={j} className="flex items-center gap-2 py-2 text-sm">
                    <input
                      type="checkbox"
                      checked={!p.other?.includes(title)}
                      onChange={(e) =>
                        update(p, (p) => {
                          p.other = e.target.checked
                            ? p.other?.filter((t) => t !== title)
                            : [...(p.other ?? []), title];
                          if (p.first === title) delete p.first;
                        })
                      }
                    />
                    {title}
                  </label>
                ))}
              </fieldset>
              <label className="block text-sm">
                Documento prioritario
                <select
                  className={field}
                  value={p.first ?? ""}
                  onChange={(e) =>
                    update(p, (p) => {
                      p.first = e.target.value || undefined;
                    })
                  }
                >
                  <option value="">Ordine normale</option>
                  {g.documents
                    .filter((d) => !p.other?.includes(d.title))
                    .map((d, j) => (
                      <option key={j}>{d.title}</option>
                    ))}
                </select>
              </label>
              <h3 className="font-bold">Simulazione</h3>
              {input(
                "Nome della simulazione",
                s.caseName,
                assign(s, (s, v) => (s.caseName = v)),
              )}
              {input(
                "Situazione e domanda",
                s.context,
                assign(s, (s, v) => (s.context = v)),
                true,
              )}
              {o.fields.map((f, j) => (
                <div key={j} className="grid gap-2 sm:grid-cols-2">
                  {input(
                    "Campo " + (j + 1),
                    f[0],
                    assign(f, (f, v) => (f[0] = v)),
                  )}
                  {input(
                    "Valore compilato",
                    f[1],
                    assign(f, (f, v) => (f[1] = v)),
                  )}
                </div>
              ))}
              <button
                className={button}
                onClick={() =>
                  update(o, (o) => {
                    o.fields.push(["", ""]);
                  })
                }
              >
                + Campo
              </button>
              {o.fields.length > 2 && (
                <button
                  className={button}
                  onClick={() =>
                    update(c, (c) => {
                      const o = outcomes(c.path)[i],
                        s = c.simulations[i];
                      o.fields.pop();
                      s.field = Math.min(s.field, o.fields.length - 1);
                    })
                  }
                >
                  Rimuovi ultimo campo
                </button>
              )}
              <label className="block text-sm">
                Campo da completare
                <select
                  className={field}
                  value={s.field}
                  onChange={(e) =>
                    update(s, (s) => {
                      s.field = Number(e.target.value);
                    })
                  }
                >
                  {o.fields.map(([label], j) => (
                    <option key={j} value={j}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {input(
                "Risposta errata",
                s.alternative,
                assign(s, (s, v) => (s.alternative = v)),
              )}
              <label className="block text-sm">
                Calcolatore
                <select
                  className={field}
                  value={s.lab ?? ""}
                  onChange={(e) =>
                    update(s, (s) => {
                      s.lab = (e.target.value || undefined) as Lab | undefined;
                    })
                  }
                >
                  <option value="">Nessuno</option>
                  {Object.entries(labs).map(([id, l]) => (
                    <option key={id} value={id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </label>
            </details>
          );
        })}
      </details>
      <details className={group}>
        <summary>Tabella di esempio</summary>
        {g.example && (
          <>
            {input(
              "Titolo esempio",
              g.example.title,
              assign(g, (g, v) => (g.example!.title = v)),
            )}
            {input(
              "Spiegazione",
              g.example.detail,
              assign(g, (g, v) => (g.example!.detail = v)),
            )}
            {g.example.rows.map((r, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-3">
                {input(
                  "Voce",
                  r.label,
                  assign(r, (r, v) => (r.label = v)),
                )}
                {input(
                  "Calcolo",
                  r.calculation,
                  assign(r, (r, v) => (r.calculation = v)),
                )}
                {input(
                  "Importo",
                  r.amount,
                  assign(r, (r, v) => (r.amount = v)),
                )}
              </div>
            ))}
            <button
              className={button}
              onClick={() =>
                update(g, (g) => {
                  g.example?.rows.pop();
                  if (!g.example?.rows.length) delete g.example;
                })
              }
            >
              Rimuovi ultima riga
            </button>
          </>
        )}
        <button
          className={button}
          onClick={() =>
            update(g, (g) => {
              (g.example ??= { title: "", detail: "", rows: [] }).rows.push({
                label: "",
                calculation: "",
                amount: "",
              });
            })
          }
        >
          + Riga
        </button>
      </details>
    </>
  );
}
