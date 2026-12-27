"use client";

import { useState } from "react";
import { caseAdvice } from "@/lib/pratiche/case-assistant";
import type { AssistantTopic } from "@/lib/pratiche/guide-assistant";
import GuideAssistant from "./GuideAssistant";

type Props = {
  current: Parameters<typeof caseAdvice>[0] & {
    procedure: { slug: string };
    sources: { title: string; url: string; authority: string }[];
  };
  context?: { edition: string; focus: string; topic: AssistantTopic; title: string };
  onJump: (id: string) => void;
  busy: boolean;
  conflict: boolean;
  unsaved: boolean;
};

const link = "inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4 disabled:opacity-60";

export default function CaseAssistant({ current, context, onJump, busy, conflict, unsaved }: Props) {
  const [open, setOpen] = useState(false);
  const advice = caseAdvice(current);
  const target = advice.target;
  const documents = advice.documents;
  const source = current.sources[0];
  function jump(id: string) {
    setOpen(false);
    onJump(id);
  }

  return <aside aria-label="Assistente pratica" className="mt-4 rounded-xl border border-brand/20 bg-brand-soft text-ink print:hidden">
    <button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-brand-dark focus-visible:outline-2"
      aria-expanded={open} aria-controls="case-guidance" onClick={() => setOpen(!open)}>
      <span>Assistente pratica · Cosa mi manca?</span>
      <span aria-hidden="true" className="text-xl">{open ? "−" : "+"}</span>
    </button>
    <div id="case-guidance" hidden={!open}>
      {open && <div className="mx-2 mb-2 rounded-lg bg-white p-4 text-sm leading-6 wrap-anywhere">
        {conflict || unsaved ? <p role="status">{conflict
          ? "La pratica è cambiata altrove. Carica la versione aggiornata per vedere i suggerimenti."
          : "Hai una risposta da salvare. Premi Avanti per aggiornare i suggerimenti."}</p> : <>
          <div aria-live="polite">
            <h2 className="font-bold text-brand-dark">{advice.title}</h2>
            <p className="mt-1">{advice.detail}</p>
          </div>
          {target && <button type="button" className="mt-3 min-h-11 rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
            disabled={busy} onClick={() => jump(target)}>Vai al passaggio</button>}
          {documents && documents.length > 0 && <div className="mt-4 border-t border-line pt-3">
            <h3 className="font-bold">Documenti da controllare ({documents.length})</h3>
            <ul className="divide-y divide-line">{documents.map(doc => <li key={doc.id}>
              <button type="button" className={link + " text-left"} disabled={busy} onClick={() => jump(doc.id)}>{doc.title}</button>
              {doc.linked && <p className="mb-2 text-muted">File collegato. Verifica il contenuto prima di spuntare la voce.</p>}
            </li>)}</ul>
          </div>}
          {context && <div key={context.focus}>
            <p className="mt-4 text-muted">Passaggio aperto · {context.title}</p>
            <GuideAssistant slug={current.procedure.slug} context={context} />
          </div>}
          {source && <a className={link + " mt-2 block"} href={source.url} target="_blank" rel="noopener noreferrer">
            Fonte della pratica · {source.authority} · {source.title} ↗
          </a>}
        </>}
      </div>}
    </div>
  </aside>;
}
