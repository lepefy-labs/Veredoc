import Agenda from "@/components/Agenda";
import { agendaDocuments } from "@/lib/dashboard/agenda-documents";
import Link from "next/link";
import { visibleModules } from "@/lib/cms/modules";
import { redirect } from "next/navigation";
import GuideSearchForm from "@/components/pratiche/GuideSearchForm";
import { DashboardChecklists } from "@/components/pratiche/ChecklistAccount";
import { dashboardChecklists } from "@/lib/pratiche/saved-checklists";
import { todayInRome } from "@/lib/pratiche/checklist-schedule";
import PwaInstallCard from "@/components/pwa/PwaInstallCard";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readReviewIndex } from "@/lib/dashboard/documents";
import { DOCUMENTO_LABEL } from "@/lib/config/constants";
import { parseWorkflow, progress, type Answer } from "@/lib/pratiche/engine";
import { plainTitle } from "@/lib/pratiche/plain-language";
import { praticheEnabled, praticheSchemaReady } from "@/lib/pratiche/service";
import { OPEN_PRACTICE_STATUSES, PRACTICE_STATUS_LABELS } from "@/lib/pratiche/status";

const textLink = "inline-flex min-h-11 items-center font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

async function recentCases(userId: string) {
  const items = await prisma.userCase.findMany({
    where: { userId, status: { in: OPEN_PRACTICE_STATUSES } },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take: 3,
    select: {
      id: true, title: true, procedureVersionId: true, status: true, updatedAt: true,
      profile: { select: { label: true } },
      procedureVersion: { select: { definition: true } },
      answers: { select: { questionId: true, value: true } },
      steps: { where: { status: "DONE" }, select: { stepId: true } },
    },
  });

  return items.map((item) => {
    const workflow = parseWorkflow(item.procedureVersion.definition);
    const answers = Object.fromEntries(item.answers.map(({ questionId, value }) => [questionId, value])) as Record<string, Answer>;
    const completed = new Set(item.steps.map(({ stepId }) => stepId));
    const state = progress(workflow, answers, completed);
    return {
      id: item.id,
      title: plainTitle(item.procedureVersionId, item.title),
      status: item.status,
      profile: item.profile?.label,
      updatedAt: item.updatedAt,
      questions: state.missingQuestions.length,
      documents: state.missingSteps.filter(({ kind }) => kind === "document").length,
      done: state.done,
      required: state.required,
    };
  });
}

function nextAction(item: Awaited<ReturnType<typeof recentCases>>[number]) {
  switch (item.status) {
    case "BLOCKED": return "Rivedi la risposta che blocca il percorso.";
    case "READY_TO_SUBMIT": return "Vai al servizio ufficiale per presentare la pratica.";
    case "USER_REPORTED_SUBMITTED": return "Controlla l’esito sul servizio ufficiale.";
    default: return item.questions ? "Completa le domande sul tuo caso." : "Continua con la checklist.";
  }
}

function ReviewQueue({ index }: { index: Awaited<ReturnType<typeof readReviewIndex>> }) {
  const checks = index.filter((item) => item.review?.kind === "verifica");
  const missing = index.filter((item) => item.review?.kind === "incompleti");
  if (!checks.length && !missing.length) return null;
  const priority = checks.length ? checks : missing;
  const rows = [...priority.filter((item) => item.review?.uncertainAmount),
    ...priority.filter((item) => !item.review?.uncertainAmount)].slice(0, 3);
  return (
    <section id="controlli" aria-label="Analisi da controllare" className="scroll-mt-24 rounded-2xl border border-line bg-white text-ink">
      <div className="flex flex-wrap items-center justify-between gap-x-4 px-4 pt-4 sm:px-5">
        <h2 className="text-xl font-bold">{checks.length ? "Analisi da verificare" : "Analisi con dati incompleti"}</h2>
        <Link prefetch={false} href={"/dashboard/documenti?filtro=" + (checks.length ? "verifica" : "incompleti")} className={textLink}>
          {checks.length ? "Da verificare" : "Dati incompleti"} ({priority.length}) →
        </Link>
      </div>
      <ul className="divide-y divide-line px-4 sm:px-5">
        {rows.map((item) => {
          const data = item.analysis as Record<string, unknown>;
          const period = item.type === "BUSTA_PAGA" ? data.competenza : data.periodo;
          return <li key={item.id}>
            <Link prefetch={false} href={"/analyze?id=" + encodeURIComponent(item.id)}
              className="flex items-center gap-3 rounded-lg py-3 text-sm wrap-anywhere hover:bg-page focus-visible:outline-2 focus-visible:outline-brand">
              <span aria-hidden="true" className={"grid size-7 shrink-0 place-items-center rounded-full font-bold " +
                (checks.length ? "bg-amber-100 text-amber-950" : "bg-brand-soft text-brand")}>{checks.length ? "!" : "i"}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{DOCUMENTO_LABEL[item.type]} · {typeof period === "string" && period.trim()
                  ? period.slice(0, 120) : "Caricato il " + item.createdAt.toLocaleDateString("it-IT", { timeZone: "Europe/Rome" })}</span>
                <span className="block text-muted">{item.profileLabel}</span>
                <span className="mt-1 block">{item.review?.reason}</span>
              </span>
              <span className="font-semibold text-brand">Apri →</span>
            </Link>
          </li>;
        })}
      </ul>
      {!!checks.length && !!missing.length && <div className="border-t border-line px-4 py-1 text-sm sm:px-5">
        <Link prefetch={false} href="/dashboard/documenti?filtro=incompleti" className={textLink}>Dati incompleti ({missing.length}) →</Link>
      </div>}
    </section>
  );
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const hasGuides = praticheEnabled();
  const userId = session.user.id;
  const [index, documents, cases, lists] = await Promise.all([
    readReviewIndex(userId),
    agendaDocuments(userId),
    hasGuides ? praticheSchemaReady().then((ready) => ready ? recentCases(userId) : []) : [],
    hasGuides ? dashboardChecklists(userId) : [],
  ]);
  const date = new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeZone: "Europe/Rome" });
  const empty = !index.length && !documents.length && !cases.length && !lists.length;
  const guideSearch = hasGuides && (
    <section aria-labelledby="start-guide">
      <h2 id="start-guide" className="mb-3 text-xl font-bold text-ink">Inizia un percorso</h2>
      <GuideSearchForm id="dashboard-search" />
      <Link href="/guide" className={textLink}>Sfoglia tutte le guide</Link>
    </section>
  );
  const reviews = index.filter(row => row.review).length;
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-4 sm:space-y-7 sm:px-6 sm:py-8">
      <section aria-labelledby="document-area" className="vd-hero rounded-3xl border border-line p-4 sm:p-6">
        <p id="document-area" className="vd-kicker">Il tuo spazio</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-4xl">Cosa devi risolvere?</h1>
        <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
          <Link href="/analyze" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 text-white hover:bg-brand-dark max-sm:grow">Analizza un documento</Link>
          <Link href="/dashboard/documenti" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-white px-4 text-brand hover:border-brand max-sm:grow">Apri l’archivio</Link>
          {lists.length > 0 && <a href="#checklist" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-white px-4 text-brand hover:border-brand max-sm:grow">Checklist ({lists.length})</a>}
        </div>
        {reviews > 0 && <a href="#controlli" className="mt-3 flex min-h-11 items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-3 text-sm font-semibold text-amber-950 hover:underline">
          {reviews} analisi da controllare <span aria-hidden="true">↓</span>
        </a>}
      </section>
      {empty && guideSearch}
      {visibleModules(userId).length > 0 && <Link href="/cms" prefetch={false} className={textLink}>Centro editoriale →</Link>}
      <Agenda userId={userId} lists={lists.map(({ key, title, revision, schedule }) => ({ key, title, revision, schedule }))}
        documents={documents} initialDay={todayInRome()} />
      <ReviewQueue index={index} />
      {lists.length > 0 && <DashboardChecklists userId={userId} lists={lists} initialDay={todayInRome()} />}
      {hasGuides && <section aria-label="Attività in corso">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 className="text-xl font-bold text-ink">Attività in corso</h2>
          <Link href="/pratiche/mie" className={textLink}>Le mie attività</Link>
        </div>
        {cases.length === 0 ? <p className="mt-2 rounded-xl border border-line bg-white p-4 text-sm text-muted">Qui ritrovi le pratiche che avvii da una guida.</p> :
          <ul className="mt-3 space-y-3">
            {cases.map((item) => <li key={item.id}>
              <article aria-label="Pratica da riprendere" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-white p-4 sm:p-5">
                <div>
                  <h3 className="text-lg font-semibold text-ink">{item.title}</h3>
                  <p className="mt-1 text-sm text-muted">{item.profile ? `${item.profile} · ` : ""}{PRACTICE_STATUS_LABELS[item.status]}</p>
                  <p className="mt-2 text-sm font-medium text-ink">{nextAction(item)}</p>
                  <p className="mt-1 text-sm text-muted">
                    {item.done} di {item.required} requisiti completati
                    {item.documents > 0 && ` · ${item.documents === 1 ? "1 documento da preparare" : `${item.documents} documenti da preparare`}`}
                  </p>
                  <p className="mt-1 text-sm text-muted">Ultimo aggiornamento <time dateTime={item.updatedAt.toISOString()}>{date.format(item.updatedAt)}</time></p>
                </div>
                <Link href={`/pratiche/caso/${item.id}?from=dashboard`} prefetch={false} className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Riprendi pratica</Link>
              </article>
            </li>)}
          </ul>}
      </section>}
      {!empty && guideSearch}
      <PwaInstallCard />
    </main>
  );
}
