import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cafPath, guideSearch, searchGuideDirectory } from "../lib/pratiche/guide-navigation.ts";

const guides = [
  { slug: "preparazione-dsu-isee", title: "Prepara i dati per l’ISEE", description: "Documenti e informazioni per la DSU." },
  { slug: "isee-corrente", title: "ISEE corrente", description: "Aggiorna l’ISEE se il tuo reddito cambia." },
  { slug: "cambio-residenza", title: "Cambio di residenza", description: "Come dichiarare il nuovo indirizzo." },
];

test("ricerca per titolo, frase e refuso", () => {
  for (const query of ["cambio di residenza", "Devo cambiare residenza", "cambio resdienza", "Mi sono trasferito"]) {
    assert.equal(searchGuideDirectory(guides, query)[0]?.href, "/guide/cambio-residenza");
  }
});

test("ISEE corrente emerge quando cambia il lavoro e la guida è pubblicata", () => {
  assert.ok(searchGuideDirectory(guides, "Devo richiedere l’ISEE").some(({ href }) => href === "/guide/preparazione-dsu-isee"));
  const query = "Ho perso il lavoro e devo aggiornare l’ISEE";
  assert.equal(searchGuideDirectory(guides, query)[0]?.href, "/guide/isee-corrente");
  assert.deepEqual(searchGuideDirectory(guides.filter(({ slug }) => slug !== "isee-corrente"), query), []);
});

test("rinnovo del permesso e lettura del cedolino rimandano ai servizi disponibili", () => {
  const permits = searchGuideDirectory([], "Mi è scaduto il permesso");
  assert.ok(permits.length > 0);
  assert.ok(permits.every(({ authority }) => authority === "Portale Immigrazione"));
  assert.equal(searchGuideDirectory([], "Non capisco questa voce sullo stipendio")[0]?.href, "/analisi?tipo=busta-paga");
});

test("una richiesta ambigua o senza corrispondenze non suggerisce una pratica", () => {
  assert.deepEqual(searchGuideDirectory(guides, "Devo rifare i documenti per mia moglie"), []);
  assert.deepEqual(searchGuideDirectory(guides, "rinnovo patente nautica"), []);
  assert.deepEqual(searchGuideDirectory(guides, "i"), []);
});

const catalog = [
  { ...guides[0], versionId: "pv_isee_1" },
  ...guides.slice(1),
  { slug: "voltura-o-subentro-luce-gas", title: "Voltura o subentro di luce e gas", description: "" },
  { slug: "come-leggere-bolletta-luce-gas", title: "Come leggere la bolletta di luce e gas", description: "" },
  { slug: "assegno-unico", title: "Assegno unico per i figli", description: "" },
];
const paths = (query: string) => searchGuideDirectory(catalog, query).map((item) => item.href);

test("le quindici ricerche dell’audit trovano destinazioni pertinenti", () => {
  for (const query of ["Mi sono trasferito", "mi sono trasferita", "ho cambiato casa", "cambio residenZa", "cambio residneza"]) {
    assert.equal(paths(query)[0], "/guide/cambio-residenza");
  }
  assert.ok(paths("ho cambiato casa").includes("/guide/voltura-o-subentro-luce-gas"));
  assert.deepEqual(paths("ho cambiato casa, devo attivare la luce"), ["/guide/voltura-o-subentro-luce-gas"]);
  assert.deepEqual(paths("Devo richiedere l’ISEE"), ["/guide/preparazione-dsu-isee", cafPath]);
  assert.equal(paths("è nato mio figlio")[0], "/guide/assegno-unico");
  for (const query of ["Mi è scaduto il permesso", "rinnovo permesso di soggiorno"]) {
    const response = guideSearch(catalog, query);
    assert.ok(response.permitStatus?.authority);
    assert.ok(response.results.length >= 3);
    assert.equal(Boolean(response.hint), query.includes("scaduto"));
  }
  for (const query of ["bolletta", "bolletta troppo alta", "perché pago così tanto di luce"]) {
    assert.ok(paths(query).includes("/guide/come-leggere-bolletta-luce-gas"));
    assert.ok(paths(query).includes("/analisi?tipo=bolletta"));
  }
  for (const query of ["busta paga", "stipendio più basso"]) assert.equal(paths(query)[0], "/analisi?tipo=busta-paga");
  assert.deepEqual(paths("non ho più un lavoro"), ["/guide/isee-corrente"]);
});

test("l’accesso spontaneo al CAF è distinto dagli inviti e richiede la guida supportata", () => {
  for (const query of ["Ho un appuntamento al CAF", "cosa devo portare al caf per l'isee", "isee caf", "Non so cosa portare al CAF per ISEE 2027"]) {
    assert.equal(paths(query)[0], "/guide/preparazione-dsu-isee?modalita=caf");
    assert.ok(!searchGuideDirectory(guides, query).some((item) => item.href === cafPath));
    assert.deepEqual(searchGuideDirectory([], query), []);
  }
  assert.deepEqual(paths("non voglio cambiare residenza"), []);
  assert.deepEqual(paths("non ho perso il lavoro"), []);
  assert.deepEqual(paths("non mi sono trasferita"), []);
  assert.deepEqual(paths("appuntamento al caf per il 730"), []);
  assert.deepEqual(paths("permesso di parcheggio scaduto"), []);
  assert.ok(!paths("isee corrente").includes(cafPath));
});
