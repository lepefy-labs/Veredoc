import { progress, type Answer, type Workflow } from "./engine.ts";
import type { AssistantInstruction } from "./guide-assistant.ts";

type Snapshot = {
  status: string;
  workflow: Workflow;
  answers: Record<string, Answer>;
  completed: string[];
  dsuLinkedSteps?: string[] | null;
};

type Advice = {
  title: string;
  detail: string;
  target?: string;
  documents?: { id: string; title: string; linked: boolean }[];
};

// This helper runs on the device. A linked file is not proof of completion.
export function caseAdvice(current: Snapshot): Advice {
  switch (current.status) {
    case "CANCELLED": return { title: "Pratica annullata", detail: "Non ci sono passaggi da completare in questa pratica." };
    case "COMPLETED": return { title: "Percorso concluso", detail: "Puoi conservare il riepilogo delle risposte. Per l’esito fa fede la comunicazione dell’ente." };
    case "USER_REPORTED_SUBMITTED": return {
      title: "Controlla l’esito presso l’ente",
      detail: "Hai registrato l’invio in Veredoc. Conserva la ricevuta e verifica se l’ente ha richiesto integrazioni.",
    };
  }
  const state = progress(current.workflow, current.answers, new Set(current.completed));
  if (state.blocked) {
    const blocker = state.questions.find(q => q.blockedValues?.some(value => {
      const answer = current.answers[q.id];
      return Array.isArray(answer) ? answer.includes(String(value)) : answer === value;
    }));
    return {
      title: "Serve un chiarimento",
      detail: "Controlla la risposta a «" + blocker?.title + "». Se è corretta, chiedi all’ente come procedere per il tuo caso.",
      target: blocker?.id,
    };
  }
  const question = state.missingQuestions[0];
  if (question) return {
    title: question.title, target: question.id,
    detail: "Rispondi e premi Avanti. Le risposte determinano quali passaggi e documenti ti riguardano.",
  };
  const next = state.missingSteps[0];
  if (next) return {
    title: next.title, target: next.id, detail: next.description,
    documents: state.missingSteps.filter(step => step.kind === "document").map(step => ({
      id: step.id, title: step.title, linked: current.dsuLinkedSteps?.includes(step.id) ?? false,
    })),
  };
  const portal = state.steps.find(step => step.kind === "portal");
  return {
    title: "Preparazione completata",
    detail: portal ? "Controlla il riepilogo e prosegui sul sito dell’ente. L’invio resta a tuo carico."
      : "Controlla il riepilogo e verifica con l’ente come presentare la richiesta.",
    target: portal?.id, documents: [],
  };
}

// The question and candidates are public editorial content. No case data here.
export function focusedInstructions(title: string, candidates: AssistantInstruction[]) {
  const tokens = (s: string) => s.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? [];
  const words = new Set(tokens(title).filter(word => !["per","del","dei","della","delle","gli","che","con","una","nel","alla","dati"].includes(word)));
  const score = (text: string) => [...new Set(tokens(text))].filter(word => words.has(word)).length;
  return candidates.map(item => ({ item, score: 3 * score(item.title) + score(item.detail) }))
    .sort((a, b) => b.score - a.score).map(entry => entry.item);
}
