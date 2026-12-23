import Link from "next/link";
import DocumentList from "@/components/DocumentList";
import HistoricalInsights from "@/components/HistoricalInsights";
import type { LongitudinalInsight } from "@/lib/insights/history";
import type { TrendInsight } from "@/lib/insights/trends";
import type { DashboardDocumentPage, ReviewCounts, ReviewFilter } from "@/lib/dashboard/summary";
import { ProfileKind } from "@prisma/client";

interface DashboardProfile {
  id: string;
  label: string;
  kind: ProfileKind;
  isDefault: boolean;
  documentPage: DashboardDocumentPage;
  documentCount: number;
  counts: ReviewCounts;
  insights: LongitudinalInsight[];
  trends: TrendInsight[];
}

interface ProfileOption {
  id: string;
  label: string;
  kind: ProfileKind;
  isDefault: boolean;
}

function archiveUrl(filter: ReviewFilter | null, profileId?: string) {
  const query = new URLSearchParams();
  if (filter) query.set("filtro", filter);
  if (profileId) query.set("profilo", profileId);
  return "/dashboard/documenti" + (query.size ? "?" + query : "");
}

export default function ProfileDashboard({ profiles, profileOptions, filter, selectedProfileId }: {
  profiles: DashboardProfile[]; profileOptions: ProfileOption[]; filter: ReviewFilter | null; selectedProfileId?: string;
}) {
  const visibleProfiles = !selectedProfileId
    ? profiles
    : profiles.filter((profile) => profile.id === selectedProfileId);
  const options = [
    { key: null, label: "Tutti", count: visibleProfiles.reduce((sum, p) => sum + p.documentCount, 0) },
    { key: "verifica", label: "Da verificare", count: visibleProfiles.reduce((sum, p) => sum + p.counts.verifica, 0) },
    { key: "incompleti", label: "Dati incompleti", count: visibleProfiles.reduce((sum, p) => sum + p.counts.incompleti, 0) },
  ] as const;
  const matching = visibleProfiles.filter((p) => !filter || p.counts[filter] > 0);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <nav aria-label="Filtra documenti" className="grid grid-cols-3 gap-2">
          {options.map(({ key, label, count }) => <Link key={key ?? "all"} prefetch={false}
            href={archiveUrl(key, selectedProfileId)} aria-current={filter === key ? "page" : undefined}
            className={"rounded-xl border p-2 text-center text-sm font-semibold hover:border-brand focus-visible:outline-2 focus-visible:outline-brand sm:p-4 " +
              (filter === key ? "border-brand bg-brand text-white" : key === "verifica" && count
                ? "border-amber-300 bg-amber-50 text-amber-950" : "border-line bg-white text-ink")}>
            <span className="block text-2xl font-bold tabular-nums">{count}</span>{label}
          </Link>)}
        </nav>
        {profiles.length > 1 && <nav aria-label="Filtra per profilo" className="flex flex-wrap gap-2">
          {[{ id: undefined, label: "Tutti i profili" }, ...profiles].map(({ id, label }) => (
            <Link key={id ?? "all"} href={archiveUrl(filter, id)} prefetch={false}
              aria-current={selectedProfileId === id ? "page" : undefined}
              className={"inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold wrap-anywhere " +
                (selectedProfileId === id ? "border-brand bg-brand-soft text-brand" : "border-line bg-white text-ink hover:border-brand")}>
              {label}
            </Link>
          ))}
        </nav>}
        {filter && <p className="text-sm leading-6 text-ink">{filter === "verifica"
          ? "Controlla le voci segnalate sull’originale. Una differenza può dipendere dalla lettura del file."
          : "Mancano alcuni dati o righe di dettaglio. Le analisi con segnalazioni sono già tra quelle da verificare."}</p>}
      </div>
      {!matching.length && <div className="rounded-xl border border-line bg-white p-5 text-sm">
        <p role="status">{filter === "verifica" ? "Nessuna analisi da verificare" : "Nessuna analisi con dati incompleti"}{selectedProfileId ? " in questo profilo." : "."}</p>
        <Link prefetch={false} href={archiveUrl(null, selectedProfileId)} className="inline-flex min-h-11 items-center font-semibold text-brand underline">Mostra tutti i documenti</Link>
      </div>}

      {matching.map((profile) => {
        const count = filter ? profile.counts[filter] : profile.documentCount;
        return (
          <section key={profile.id} className="rounded-2xl border border-line bg-white p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-ink wrap-anywhere">{profile.label}</h2>
                  {profile.isDefault && <span className="text-[11px] rounded-full bg-brand-soft text-brand px-2 py-0.5 font-semibold">predefinito</span>}
                </div>
                <p className="text-xs text-muted mt-1">
                  {count === 1 ? "1 documento" : `${count} documenti`}{filter ? " su " + profile.documentCount : " · storico di questo profilo"}
                </p>
              </div>
              {!filter && <Link
                href={`/analyze?profile=${encodeURIComponent(profile.id)}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand text-white px-4 py-2 text-sm font-semibold wrap-anywhere hover:bg-brand-dark"
              >
                Carica per {profile.label}
              </Link>}
            </div>

            {!filter && <HistoricalInsights insights={profile.insights} trends={profile.trends} />}
            <DocumentList
              key={JSON.stringify([filter, count, profile.documentPage.documents.map((document) => document.id)])}
              filter={filter}
              initialPage={profile.documentPage}
              documentCount={count}
              profiles={profileOptions}
              currentProfileId={profile.id}
            />
          </section>
        );
      })}
    </div>
  );
}
