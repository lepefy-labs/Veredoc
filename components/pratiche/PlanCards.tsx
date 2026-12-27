import Link from "next/link";
import { plans, type LifePlan } from "@/lib/pratiche/life-plans";
import GuideTopicIcon from "./GuideTopicIcon";

export default function PlanCards({ entries = plans }: { entries?: LifePlan[] }) {
  return <section aria-label="Percorsi per eventi della vita" className="mt-6">
    <p className="vd-kicker">Percorsi guidati</p>
    <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink">Cosa cambia nella tua vita?</h2>
    <div className="mt-4 grid gap-3 md:grid-cols-3">
      {entries.map(plan => <Link key={plan.slug} href={"/guide/" + plan.slug} className="vd-card flex items-start gap-3 p-4 md:flex-col">
        <GuideTopicIcon topic={plan.topic} />
        <span className="grow">
          <strong className="block text-lg text-ink">{plan.title}</strong>
          <span className="mt-1 block text-sm leading-6 text-muted">{plan.summary}</span>
          <span className="mt-2 block text-sm font-semibold text-brand">{plan.questions.length} domande · Crea il piano →</span>
        </span>
      </Link>)}
    </div>
  </section>;
}
