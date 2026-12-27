import assert from "node:assert/strict";
import test from "node:test";
import { caseAdvice, focusedInstructions } from "../lib/pratiche/case-assistant.ts";
import type { Workflow } from "../lib/pratiche/engine.ts";

const workflow: Workflow = {
  questions: [
    { id: "extra", type: "boolean", title: "Serve un allegato?", required: true },
    { id: "limits", type: "multiple", title: "Situazioni particolari", required: false,
      options: [{ value: "stop", label: "Da controllare" }], blockedValues: ["stop"] },
  ],
  steps: [
    { id: "base", kind: "task", title: "Dati", description: "Controlla i dati.", required: true },
    { id: "allegato", kind: "document", title: "Allegato", description: "Prepara il file.", required: true,
      when: { questionId: "extra", equals: true } },
    { id: "portal", kind: "portal", title: "Portale", description: "Apri il servizio.", required: false,
      url: "https://www.inps.it/" },
  ],
};
const initial = { workflow, answers: {}, completed: [], status: "IN_PROGRESS" };
const withFile = { ...initial, answers: { extra: true }, dsuLinkedSteps: ["allegato"] };

test("chiede prima le risposte necessarie e non anticipa documenti condizionati", () => {
  assert.equal(caseAdvice(initial).target, "extra");
  assert.equal(caseAdvice(initial).documents, undefined);
  const no = caseAdvice({ ...withFile, answers: { extra: false } });
  assert.equal(no.target, "base");
  assert.deepEqual(no.documents, []);
});

test("distingue un documento collegato da uno completato, senza modificare lo stato", () => {
  const snapshot = { ...withFile, completed: ["base"] };
  const advice = caseAdvice(snapshot);
  assert.equal(advice.target, "allegato");
  assert.deepEqual(advice.documents, [{ id: "allegato", title: "Allegato", linked: true }]);
  assert.deepEqual(snapshot.completed, ["base"]);
  assert.equal(caseAdvice({ ...snapshot, completed: ["base", "allegato"] }).target, "portal");
});

test("un blocco prevale anche sui passaggi completati, senza suggerire l’invio", () => {
  const blocked = caseAdvice({ ...withFile, completed: ["base", "allegato"], answers: { extra: true, limits: ["stop"] } });
  assert.equal(blocked.target, "limits");
  assert.equal(blocked.documents, undefined);
  assert.doesNotMatch(JSON.stringify(blocked), /stop|portal/);
});

test("pratiche inviate, concluse e annullate non hanno azioni di preparazione", () => {
  for (const status of ["USER_REPORTED_SUBMITTED", "COMPLETED", "CANCELLED"]) {
    const advice = caseAdvice({ ...withFile, status });
    assert.equal(advice.target, undefined);
    assert.equal(advice.documents, undefined);
  }
});

test("l’approfondimento usa solo istruzioni esistenti, preservando l’ordine in assenza di corrispondenze", () => {
  const items = [{ title: "Persona", detail: "Dati" }, { title: "Contratto di affitto", detail: "Canone" }];
  assert.deepEqual(focusedInstructions("Per la casa in affitto", items), [items[1], items[0]]);
  assert.deepEqual(focusedInstructions("Altro", items), items);
  assert.equal(items[0].title, "Persona");
});
