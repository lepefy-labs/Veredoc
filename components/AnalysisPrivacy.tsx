import Link from "next/link";

export default function AnalysisPrivacy() {
  return (
    <details className="text-sm leading-6 text-ink">
      <summary className="cursor-pointer py-3 font-semibold text-brand">Chi elabora il file e come posso eliminarlo?</summary>
      <p>Veredoc usa fornitori esterni, anche fuori dall’UE, per elaborare i documenti. Il file resta nel tuo account finché lo elimini.</p>
      <p className="mt-2">In Documenti, «Elimina» rimuove il file e i dati estratti. Restano metadati anonimi per statistiche. <Link href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand underline">Informativa privacy ↗</Link></p>
    </details>
  );
}
