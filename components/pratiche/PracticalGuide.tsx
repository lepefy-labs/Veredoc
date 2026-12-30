import type { PracticalGuide as Guide } from "@/lib/pratiche/guide-content";
import PublicPreparationChecklist from "./PublicPreparationChecklist";
import OfficialGuideLink from "./OfficialGuideLink";

export default function PracticalGuide({ guide, checklistEdition, guideSlug, hasChecks, beforeDestination }: {
  guide: Guide;
  checklistEdition?: string;
  guideSlug?: string;
  hasChecks?: boolean;
  beforeDestination?: React.ReactNode;
}) {
  const references = new Map(guide.references?.map(({ href, label }) => [href, label]));
  for (const { source } of [...guide.documents, ...guide.steps]) {
    if (source && source.href !== guide.source.href) references.set(source.href, source.label);
  }
  const officialSource = (
    <a href={guide.source.href} data-guide-print-url={guide.source.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">
      {guide.source.label}
    </a>
  );
  const destination = (
    <section id="dove" aria-labelledby="guide-destination" className="scroll-mt-24 rounded-xl border border-brand/20 bg-brand-soft p-5 sm:p-6">
      <h2 id="guide-destination" className="text-lg font-semibold text-ink">{guide.destinationHeading ?? "Dove presentare la richiesta"}</h2>
      <p className="mt-2 text-sm leading-6 text-ink">{guide.destination}</p>
      <OfficialGuideLink href={guide.link.href} subject={guideSlug} printable
        className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
        {guide.link.label}
      </OfficialGuideLink>
      <p className="mt-4 text-sm leading-6 text-muted">{guide.alternative}</p>
    </section>
  );

  return (
    <div className="mt-6 space-y-5">
      {!checklistEdition && destination}
      <section id="documenti" aria-labelledby="guide-documents" className="scroll-mt-24 rounded-xl border border-line bg-white p-5 sm:p-6">
        <h2 id="guide-documents" className="text-lg font-semibold text-ink">Documenti e dati da preparare</h2>
        {checklistEdition ? (
          <PublicPreparationChecklist key={checklistEdition} edition={checklistEdition} guideSlug={guideSlug} documents={guide.documents} />
        ) : <dl className="mt-4 space-y-4">
          {guide.documents.map(({ title, detail }) => (
            <div key={title}>
              <dt className="text-sm font-semibold text-ink">{title}</dt>
              <dd className="mt-1 text-sm leading-6 text-muted">{detail}</dd>
            </div>
          ))}
        </dl>}
        {checklistEdition && guide.supportingList && (
          <aside className="mt-4 rounded-xl border border-line bg-white p-4 text-sm">
            <h3 className="font-semibold">Promemoria per l’appuntamento</h3>
            <p className="mt-1 text-muted">È la lista di una sede di assistenza. Conferma gli allegati con il tuo sportello e segui le istruzioni dell’ente competente.</p>
            <a href={guide.supportingList.href} data-guide-print-url={guide.supportingList.href} className="inline-flex min-h-11 items-center font-semibold text-brand underline">{guide.supportingList.label}</a>
          </aside>
        )}
      </section>

      {beforeDestination}
      {checklistEdition && destination}
      <section id="passaggi" aria-labelledby="guide-steps" className="scroll-mt-24 rounded-xl border border-line bg-white p-5 sm:p-6">
        <h2 id="guide-steps" className="text-lg font-semibold text-ink">{guide.stepsHeading ?? "Passaggi sul portale ufficiale"}</h2>
        <ol className="mt-4 space-y-5">
          {guide.steps.map(({ title, detail }, index) => (
            <li key={title} className="flex items-start gap-3 print:break-inside-avoid">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-dark">{index + 1}</span>
              <div>
                <p className="pt-1 font-semibold text-ink">{title}</p>
                <p className="mt-1 text-sm leading-6 text-ink">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
        {checklistEdition && beforeDestination && <div className="mt-4 flex flex-wrap items-center gap-x-5 border-t border-line pt-2 text-sm font-bold text-brand print:hidden">
          <a className="inline-flex min-h-11 items-center underline" href="#dove">Rivedi dove proseguire</a>
          <a className="inline-flex min-h-11 items-center underline" href="#esito">Registra come è andata</a>
        </div>}
        {!checklistEdition && officialSource}
      </section>
      {guide.example && (
        <section id="esempio" aria-labelledby="guide-example" className="scroll-mt-24 rounded-xl border border-line bg-white p-5 sm:p-6">
          <h2 id="guide-example" className="text-lg font-semibold text-ink">{guide.example.title}</h2>
          <p id="guide-example-details" className="mt-2 text-sm leading-6 text-muted">{guide.example.detail}</p>
          <table aria-labelledby="guide-example" aria-describedby="guide-example-details" className="mt-4 w-full text-left text-sm text-ink">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-2">Voce</th>
                <th scope="col" className="py-2 pr-2">Calcolo</th>
                <th scope="col" className="py-2 text-right">Importo</th>
              </tr>
            </thead>
            <tbody>
              {guide.example.rows.map(({ label, calculation, amount }) => (
                <tr key={label} className="border-b border-line last:border-0 last:bg-brand-soft print:break-inside-avoid">
                  <th scope="row" className="py-2 pr-2 font-semibold">{label}</th>
                  <td className="py-2 pr-2">{calculation}</td>
                  <td className="whitespace-nowrap py-2 text-right font-semibold">{amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {checklistEdition && (
        <section id="fonti" aria-labelledby="guide-sources" className="scroll-mt-24 border-t border-line pt-4">
          <h2 id="guide-sources" className="text-lg font-semibold text-ink">Fonti ufficiali</h2>
          {hasChecks && (
            <p className="text-sm text-muted print:hidden">
              Trovi altri riferimenti accanto ai consigli in <a className="inline-flex min-h-11 items-center font-semibold text-brand underline" href="#prima">Prima di iniziare</a>.
            </p>
          )}
          {officialSource}
          {references.size > 0 && (
            <ul>
              {Array.from(references, ([href, label]) => (
                <li key={href}>
                  <a href={href} data-guide-print-url={href} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">{label}</a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
