import {canManage, opportunities} from "@/lib/opportunities/server";
import FamilySwitch from "@/components/FamilySwitch";
import { familyScope } from "@/lib/dashboard/family";
import {energyBills} from "@/lib/dashboard/savings-history";
import {history} from "@/lib/insights/realized";
import GoalBoard from "@/components/GoalBoard";
import {activeAnalyses, personalGoals, savingsGoals} from "@/lib/dashboard/goal-data";
import type {Goal} from "@/lib/dashboard/goals";
import Agenda from "@/components/Agenda";
import { agendaDocuments } from "@/lib/dashboard/agenda-documents";
import Link from "next/link";
import { visibleModules } from "@/lib/cms/modules";
import { redirect } from "next/navigation";
import { publicGuides } from "@/lib/pratiche/public-guides";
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

async function recentCases(userId: string, profileId?: string) {
  const items = await prisma.userCase.findMany({
    where: { userId, profileId, status: { in: OPEN_PRACTICE_STATUSES } },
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
    default: return item.questions ? "Completa le domande sul tuo caso." : "Riprendi i passaggi della pratica online.";
  }
}

function ReviewQueue({ index, suffix }: { suffix: string; index: Awaited<ReturnType<typeof readReviewIndex>> }) {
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
        <Link prefetch={false} href={"/dashboard/documenti?filtro=" + (checks.length ? "verifica" : "incompleti") + suffix} className={textLink}>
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
        <Link prefetch={false} href={"/dashboard/documenti?filtro=incompleti" + suffix} className={textLink}>Dati incompleti ({missing.length}) →</Link>
      </div>}
    </section>
  );
}

export default async function DashboardPage({searchParams}: {searchParams: Promise<{profilo?:string}>}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const hasGuides = praticheEnabled();
  const userId = session.user.id;
  const { profiles, profileId, query, selected } = await familyScope(userId, (await searchParams).profilo);
  const [index, documents, cases, lists, active] = await Promise.all([
    readReviewIndex(userId, undefined, false, profileId),
    agendaDocuments(userId, profileId),
    hasGuides ? praticheSchemaReady().then((ready) => ready ? recentCases(userId, profileId) : []) : [],
    hasGuides ? dashboardChecklists(userId, profileId, profiles.length > 1) : [],
    activeAnalyses(userId, profileId),
  ]);
  const groups = await opportunities(userId, profiles, profileId, index, lists);
  const picks = groups?.flatMap(group => group.items.map(item => ({ ...item, profile: group.profile })))
    .sort((a,b) => a.rank-b.rank) ?? [];
  const first = picks[0];
  const date = new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeZone: "Europe/Rome" });
  const today = todayInRome();
  const {count,net,refunds,suspended}=history(energyBills(index),today);
  const goals: Goal[] = [
    ...cases.map((item): Goal => ({
      key: "case-" + item.id,
      category: "practices",
      title: item.title + (item.profile ? " · " + item.profile : ""),
      label: "Pratica online · " + PRACTICE_STATUS_LABELS[item.status],
      detail: nextAction(item),
      priority: item.status === "BLOCKED" ? 21 : item.status === "READY_TO_SUBMIT" ? 26 : 34,
      action: "Continua la pratica",
      href: "/pratiche/caso/" + encodeURIComponent(item.id) + "?from=dashboard",
    })),
    ...active,
    ...personalGoals(index, documents, lists),
    ...await savingsGoals(userId, index),
  ];
  const empty = !active.length && !index.length && !documents.length && !cases.length && !lists.length;
  const guideSearch = hasGuides && (
    <section aria-labelledby="start-guide">
      <h2 id="start-guide" className="scroll-mt-24 mb-3 text-xl font-bold text-ink">Inizia un percorso</h2>
      {selected ? <div className="rounded-xl border border-line bg-white p-3">
        <p className="mb-1 text-sm font-bold wrap-anywhere">Per {selected.label}</p>
        <details><summary className={textLink + " cursor-pointer"}>Scegli una guida →</summary>
          <ul className="divide-y divide-line">{(await publicGuides()).map(g => <li key={g.slug}>
            <Link prefetch={false} href={"/guide/" + g.slug + query} className={textLink}>{g.title}</Link>
          </li>)}</ul>
        </details>
      </div> : <GuideSearchForm id="dashboard-search" />}
      <Link href="/guide" className={textLink}>Sfoglia tutte le guide</Link>
    </section>
  );
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-4 sm:space-y-7 sm:px-6 sm:py-8">
      <header className="text-ink">
        <p className="vd-kicker">Il tuo spazio</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-4xl">{empty?"Cosa devi risolvere?":"I tuoi obiettivi"}</h1>
        {empty&&<p className="mt-2 leading-6">Inizia da una pratica o da un documento. Qui ritroverai i prossimi passi e le date da ricordare.</p>}
        <FamilySwitch profiles={profiles} profileId={profileId} />
      </header>
      {!empty&&<GoalBoard key={"goals" + query} query={query} tracking={{count,net,refunds,suspended}} goals={goals} guides={hasGuides} initialDay={today}/>}
      <nav aria-label="Accessi rapidi" className="flex flex-wrap items-center gap-2 text-sm font-semibold text-brand [&>a]:inline-flex [&>a]:min-h-11 [&>a]:grow [&>a]:items-center [&>a]:justify-center [&>a]:rounded-xl [&>a]:border [&>a]:border-line [&>a]:px-3">
        <Link href={profileId ? "/analyze?profile=" + encodeURIComponent(profileId) : "/analyze"} className={empty?"bg-brand text-white":"bg-white"}>Analizza un documento</Link>
        <Link href={"/dashboard/documenti" + query} className="bg-white">Apri l’archivio</Link>
        {hasGuides&&<a href="#start-guide" className="bg-white">Nuova pratica</a>}
        {lists.length>0&&<a href="#checklist" className="bg-white">Checklist ({lists.length})</a>}
        <a href="#scadenzario" className="bg-white">Calendario</a>
      </nav>
      {!!groups?.length && <section aria-label="Per te oggi" className="rounded-2xl border border-teal-200 bg-teal-50 p-4 text-ink wrap-anywhere sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="vd-kicker">Per te oggi</h2>
          <Link className={textLink} href={"/bonus"+query}>Bonus e agevolazioni →</Link>
        </div>
        {first ? <>
          <h3 className="mt-1 text-lg font-bold">{first.title} · {first.profile.label}</h3>
          <p className="mt-1 text-sm leading-6">{first.why}</p>
          <Link className={textLink + " mr-5"} href={first.href} prefetch={false}>{first.action} →</Link>
        </> : <p className="mt-1 text-sm">{groups.some(g=>g.revision) ? "Rivedi gli esiti o aggiorna le tue scelte." : "Scegli quali pratiche e spese seguire per te e la tua famiglia."}</p>}
        <Link className={textLink} href={"/dashboard/opportunita"+query}>{first ? "Opportunità ed esiti ("+picks.length+")" : "Check-up personale e familiare"} →</Link>
      </section>}
      {empty && guideSearch}
      {(visibleModules(userId).length > 0 || canManage(userId)) && <Link href="/cms" prefetch={false} className={textLink}>Centro editoriale →</Link>}
      <Agenda key={"agenda" + query} profileId={profileId} userId={userId} lists={lists.map(({ key, title, revision, schedule }) => ({ key, title, revision, schedule }))}
        documents={documents} initialDay={today} />
      <ReviewQueue suffix={query.replace("?", "&")} index={index} />
      {lists.length > 0 && <DashboardChecklists key={"lists" + query} profiles={profiles} userId={userId} lists={lists} initialDay={today} />}
      {hasGuides && <section aria-label="Attività in corso">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 className="text-xl font-bold text-ink">Attività in corso</h2>
          <Link href={"/pratiche/mie" + query} className={textLink}>Le mie attività</Link>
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
