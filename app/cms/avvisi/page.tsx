import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sections } from "@/lib/cms/alerts";
import { inventory } from "@/lib/cms/alert-server";
import { calendarDate, todayInRome, beforeDeadline } from "@/lib/pratiche/checklist-schedule";
import Renewal from "./Renewal";

export const metadata = { title: "Avvisi editoriali", robots: { index: false, follow: false } };
export default async function Alerts({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const actor = (await auth())?.user?.id ?? "";
  const allowed = sections(actor);
  if (!allowed.length) notFound();
  const [rows, history, state, last] = await Promise.all([
    inventory(allowed),
    prisma.$queryRaw<
      { actor: string; module: string; slug: string; created: Date; deadline: string; note: string }[]
    >`SELECT actor,module,slug,created,deadline::text,note FROM "EditorialRenewal" WHERE module=ANY(${allowed}::text[]) ORDER BY id DESC LIMIT 50`,
    prisma.accountState.findUnique({ where: { userId: actor }, select: { emailVerifiedAt: true } }),
    prisma.$queryRaw<
      { state: string; updated: Date }[]
    >`SELECT state,updated FROM "EditorialDispatch" WHERE recipient=${actor} ORDER BY updated DESC LIMIT 1`,
  ]);
  const filter = (await searchParams).filter;
  const groups = [
    ["all", "Tutti", rows],
    ["due", "Entro 30 giorni", rows.filter((r) => r.days >= 0 && r.days <= 30)],
    ["expired", "Scaduti", rows.filter((r) => r.days < 0)],
    ["changed", "Fonti modificate", rows.filter((r) => r.changed)],
    ["blocked", "Da controllare", rows.filter((r) => !r.ready)],
  ] as const;
  const visible = groups.find((g) => g[0] === filter)?.[2] ?? rows;
  const next = beforeDeadline(todayInRome(), -90);
  const status: Record<string, string> = {
    sending: "Invio in corso",
    retry: "Nuovo tentativo previsto",
    sent: "Accettata da Brevo",
    unknown: "Esito incerto, controlla Brevo",
    failed: "Invio fallito",
  };
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-32 pt-5 text-ink">
      <Link href="/cms" className="font-bold text-brand">
        ← Centro editoriale
      </Link>
      <h1 className="text-3xl font-bold">Avvisi e rinnovi</h1>
      <section className="space-y-2 rounded-2xl bg-white border border-line p-4 text-sm">
        <strong>
          {!state?.emailVerifiedAt
            ? "Conferma la tua email per ricevere gli avvisi"
            : !process.env.BREVO_API_KEY?.trim() || process.env.CMS_ALERTS_ENABLED === "false"
              ? "Invio email disattivato"
              : "Promemoria email attivi"}
        </strong>
        <p>
          Avvisi a 30, 7 e 1 giorno, dopo la scadenza e quando cambia una fonte. Le guide restano online. Per i
          bonus si sospendono le valutazioni.
        </p>
        {last[0] && (
          <p>
            Ultima email · {calendarDate(todayInRome(last[0].updated))} · {status[last[0].state]}
          </p>
        )}
      </section>
      <nav className="flex flex-wrap gap-2">
        {groups.map(([id, label, list]) => (
          <Link
            className={
              "inline-flex items-center min-h-11 rounded-xl border px-3 text-sm font-bold " +
              (visible === list ? "bg-brand text-white" : "bg-white text-brand")
            }
            key={id}
            href={"/cms/avvisi?filter=" + id}
          >
            {label} · {list.length}
          </Link>
        ))}
      </nav>
      {!visible.length && <p>Nessun contenuto in questa sezione.</p>}
      {visible.map((r) => {
        const until = r.module === "bonus" && next > "2027-12-31" ? "2027-12-31" : next;
        return (
          <article key={r.module + r.slug} className="rounded-2xl border border-line bg-white p-4 space-y-2">
            <p
              className={
                "text-sm font-bold " +
                (r.days < 0 ? "text-red-800" : r.changed || r.days <= 7 ? "text-amber-900" : "text-brand")
              }
            >
              {r.label} · {calendarDate(r.deadline)}
            </p>
            <h2 className="text-lg font-bold">{r.title}</h2>
            <p className="text-sm text-muted">
              {r.module === "bonus" ? "Bonus" : "Guida"} · {r.links.length} fonti{" "}
              {r.changed > 0 && " · " + r.changed + " modificate"}
            </p>
            <details>
              <summary className="min-h-11 cursor-pointer py-3 font-bold text-brand">Controlla e rinnova</summary>
              {r.links.map((l) => (
                <div key={l.id} className="py-2 text-sm [overflow-wrap:anywhere]">
                  {l.url.startsWith("https://") && (
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="underline">
                      {l.label} ↗
                    </a>
                  )}{" "}
                  · {!l.ready ? "Lettura mancante o oltre 48 ore" : l.changed ? "Modificata" : "Letta"}
                </div>
              ))}
              <Link
                className="inline-flex min-h-11 items-center font-bold text-brand"
                href={
                  r.module === "bonus"
                    ? "/bonus?misura=" + r.slug
                    : "/cms/guide?slug=" + encodeURIComponent(r.slug)
                }
              >
                Apri {r.module === "bonus" ? "scheda" : "editor"} →
              </Link>
              <Renewal
                key={r.token}
                section={r.module}
                slug={r.slug}
                token={r.token}
                revision={r.revision}
                changed={!!r.changed}
                until={until}
                ready={r.ready}
                extend={until >= todayInRome() && (until > r.deadline || (until === r.deadline && !!r.changed))}
              />
            </details>
          </article>
        );
      })}
      <details>
        <summary className="cursor-pointer font-bold">Ultimi 50 rinnovi</summary>
        {history.map((h, i) => (
          <p key={i} className="py-3 text-sm [overflow-wrap:anywhere]">
            {h.module} · {h.slug} · {calendarDate(todayInRome(h.created))} · Editor {h.actor} · Fino al{" "}
            {calendarDate(h.deadline)}
            <br />
            {h.note}
          </p>
        ))}
      </details>
    </main>
  );
}
