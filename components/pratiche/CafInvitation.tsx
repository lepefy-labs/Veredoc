"use client";

import { useState } from "react";

const invitation = "Per il tuo appuntamento ISEE, prepara i documenti e le domande per il CAF. Apri la lista gratuita, senza account o caricamento di file. Segui anche le indicazioni della sede. https://www.veredoc.it/guide/preparazione-dsu-isee?da=caf";

export default function CafInvitation() {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(invitation);
      setMessage("Invito copiato.");
    } catch {
      setMessage("Seleziona il testo dell’invito e copialo manualmente.");
    }
  }

  return (
    <section className="mt-6 rounded-xl bg-brand-soft p-5">
      <h2 className="text-lg font-semibold">Testo per la conferma di prenotazione</h2>
      <p className="mt-2 text-sm leading-6 wrap-anywhere select-all">{invitation}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">Copia invito</button>
        <p role="status" className="text-sm">{message}</p>
      </div>
    </section>
  );
}
