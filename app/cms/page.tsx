import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { canManage } from "@/lib/opportunities/server";
import { modules, visibleModules } from "@/lib/cms/modules";

export const metadata = { title: "Centro editoriale | Veredoc", robots: { index: false, follow: false } };

export default async function EditorialHome() {
  const userId = (await auth())?.user?.id ?? "";
  const available = visibleModules(userId);
  if (!available.length && !canManage(userId)) notFound();
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <Link href="/dashboard" className="text-sm font-bold text-brand">
        ← Dashboard
      </Link>
      <p className="vd-kicker mt-8">Veredoc</p>
      <h1 className="mt-2 text-3xl font-bold">Centro editoriale</h1>
      <p className="mt-2 text-muted">Scegli quali contenuti gestire.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link href="/cms/avvisi" className="rounded-2xl border border-brand bg-white p-6">
          <h2 className="text-xl font-bold text-brand">Avvisi e rinnovi →</h2>
          <p className="mt-2 text-muted">Scadenze, fonti cambiate e storico delle verifiche.</p>
        </Link>
        {canManage(userId) && (
          <Link href="/cms/opportunita" className="rounded-2xl border border-line bg-white p-6 hover:border-brand">
            <h2 className="text-xl font-bold text-brand">Opportunità ed esiti →</h2>
            <p className="mt-2 text-muted">Gestisci le priorità e consulta gli esiti aggregati.</p>
          </Link>
        )}
        {!!available.length && (
          <Link
            href="/cms/qualita"
            className="rounded-2xl border border-teal-200 bg-teal-50 p-6 hover:border-brand"
          >
            <h2 className="text-xl font-bold text-brand">Qualità editoriale →</h2>
            <p className="mt-2 text-muted">
              Individua fonti cambiate, collegamenti interrotti e revisioni in scadenza.
            </p>
          </Link>
        )}
        {available.includes("guide") && (
          <Link
            href="/cms/guide/revisioni"
            className="rounded-2xl border border-line bg-white p-6 hover:border-brand"
          >
            <h2 className="text-xl font-bold text-brand">Revisione delle bozze →</h2>
            <p className="mt-2 text-muted">
              Confronta le versioni, controlla le fonti e approva più guide insieme.
            </p>
          </Link>
        )}
        {available.map((id) => (
          <Link
            key={id}
            href={"/cms/" + id}
            className="rounded-2xl border border-line bg-white p-6 hover:border-brand"
          >
            <h2 className="text-xl font-bold text-brand">{modules[id].title} →</h2>
            <p className="mt-2 text-muted">{modules[id].description}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
