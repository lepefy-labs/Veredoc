import { euros, type ReportReview } from "@/lib/ai/report-review";

type Props = { data: Record<string, unknown>; review: ReportReview };

export default function ResultHeadline({ data, review }: Props) {
  const { primary, uncertain, issues, ambiguous } = review;
  const payroll = primary === "stipendio_netto";
  const amount = data[primary];
  const period = data[payroll ? "competenza" : "periodo"];
  const edited = Array.isArray(data.correzioni) ? data.correzioni : [];
  const available = typeof amount === "number" && Number.isFinite(amount) && !ambiguous.has(primary);
  const consumption = data.consumi as { valore: number; unita: string } | null;
  const deadline = typeof data.scadenza === "string" && !issues.scadenza &&
    (data.scadenza_verificata || edited.includes("scadenza")) ? data.scadenza : null;

  return (
    <header className="space-y-2 bg-brand-dark p-5 text-white sm:p-6">
      <h2 className="font-semibold">{payroll ? "Netto in busta" : "Totale bolletta"} · {typeof period === "string" && period || "Periodo da verificare"}</h2>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className={available ? "text-4xl font-bold tabular-nums" : "text-2xl font-bold"}>
          {available ? euros(amount) : ambiguous.has(primary) ? "Importo incerto" : "Importo non disponibile"}
        </p>
        {available && (uncertain || edited.includes(primary)) &&
          <span className={"rounded-md px-2 py-1 text-sm font-semibold " + (uncertain ? "bg-amber-100 text-amber-950" : "bg-white text-brand-dark")}>
            {uncertain ? "Da verificare" : "Modificato da te"}
          </span>}
      </div>
      {payroll ? (
        <p className="text-sm">Lordo {ambiguous.has("stipendio_lordo") ? "incerto" :
          typeof data.stipendio_lordo === "number" ? euros(data.stipendio_lordo) + (issues.stipendio_lordo ? " da verificare" : "") : "non disponibile"}
          {typeof data.datore_lavoro === "string" && data.datore_lavoro && <> · {data.datore_lavoro}</>}
        </p>
      ) : (
        <p className="text-sm">Scadenza {deadline?.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1") ||
          (edited.includes("scadenza") && !issues.scadenza ? "assente sul documento" : "da verificare sul documento")}
          {consumption && !issues["consumi.valore"] && <> · {consumption.valore} {consumption.unita}</>}
        </p>
      )}
    </header>
  );
}
