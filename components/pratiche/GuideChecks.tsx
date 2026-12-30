import { YearReminder } from "./GuideJourney";
import type { GuideCheck } from "@/lib/pratiche/guide-checks";

export default function GuideChecks({ checks }: { checks?: readonly GuideCheck[] }) {
  if (!checks) return null;
  return (
    <section id="prima" aria-labelledby="guide-checks" className="mt-6 scroll-mt-24 rounded-2xl border border-teal-200 bg-teal-50/70 p-5 text-ink sm:p-6 print:bg-white">
      <h2 id="guide-checks" className="flex items-center gap-2 text-lg font-bold">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-6 text-teal-800">
          <circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" />
        </svg>
        Prima di iniziare
      </h2>
      <YearReminder />
      <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:gap-6 print:block">
        {checks.map(({ title, detail, label, href }) => (
          <div key={href} className="flex min-w-0 flex-col border-t border-teal-200 pt-3 print:break-inside-avoid">
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-1 flex-1 text-sm leading-6">{detail}</p>
            <a href={href} data-guide-print-url={href}
              className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-teal-900 underline decoration-teal-600/50 underline-offset-4 hover:decoration-current">
              {label}<span aria-hidden="true" className="print:hidden">↗</span>
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}
