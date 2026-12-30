import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guideSearch, cafPath } from "../lib/pratiche/guide-navigation.ts";
import { suggestions } from "../lib/pratiche/search-intent.ts";

const seed = readFileSync(new URL("../supabase/seeds/editorial_26.sql", import.meta.url), "utf8");
const guides = JSON.parse(seed.split("$guides$")[1]).map(
  ({ slug, id, summary }: { slug: string; id: string; summary: object }) => ({
    ...summary,
    slug,
    versionId: id,
  }),
);
const bill = "/analisi?tipo=bolletta",
  pay = "/analisi?tipo=busta-paga",
  offers = "https://www.ilportaleofferte.it/portaleOfferte/",
  bonus = "/guide/bonus-sociale-luce-gas-acqua";
const audit = [
  ["Bolletta troppo alta", bill],
  ["Mi è scaduto il permesso", "/guide/permesso-soggiorno-motivi-familiari"],
  ["Ho cambiato casa", "/guide/cambio-residenza"],
  ["risparmiare", bill],
  ["bonus bollette", bonus],
  ["pagare meno luce", bill],
  ["busta paga più bassa", pay],
  ["ISEE CAF", cafPath],
  ["licenziato", "/guide/naspi"],
  ["non riesco a pagare la bolletta", bonus],
  ["cambio fornitore", offers],
  ["bonus nido", "/guide/bonus-asilo-nido"],
  ["voglio risparmiare sulla bolletta", bill],
  ["risparmio", bill],
  ["stipendio sbagliato", pay],
  ["mi hanno licenziato", "/guide/naspi"],
  ["voltura gas", "/guide/voltura-o-subentro-luce-gas"],
  ["ho avuto un figlio", "/guide/dichiarazione-nascita"],
  ["quanto spendo di gas", bill],
  ["cambiare tariffa", offers],
  ["rinnovo permesso", "/guide/permesso-soggiorno-motivi-familiari"],
  ["documenti isee", "/guide/preparazione-dsu-isee"],
  ["utenze", bill],
  ["gas caro", bill],
];
test("Le 24 frasi dell’audit hanno una prima destinazione pertinente nel catalogo originale", () => {
  assert.equal(audit.length, 24);
  for (const [phrase, href] of audit)
    assert.equal(guideSearch(guides, phrase).results[0]?.href, href, phrase);
});
test("Difficoltà economiche, ambiguità e negazioni", () => {
  for (const phrase of [
    "non posso pagare il gas",
    "bolletta insoluta",
    "luce a rate",
    "bolletta scaduta",
    "rateizzare la bolletta",
  ]) {
    const r = guideSearch(guides, phrase);
    assert.match(r.hint ?? "", /Contatta il fornitore/);
    assert.ok(!r.results.some((x) => x.href === offers || x.href === bill));
    assert.deepEqual(
      guideSearch([], phrase).results.map((x) => x.href),
      ["https://www.sportelloperilconsumatore.it/"],
    );
  }
  for (const phrase of [
    "non voglio cambiare tariffa",
    "bolletta telefono troppo alta",
    "pagare meno internet",
    "cambio fornitore fibra",
    "non posso cambiare fornitore luce",
    "gasolio caro",
  ])
    assert.deepEqual(guideSearch(guides, phrase).results, [], phrase);
  assert.match(guideSearch(guides, "risparmiare").prompt ?? "", /Su cosa/);
  assert.equal(guideSearch([], "GAS CÀRO!").results[0].href, bill);
});
test("Suggerimenti locali predefiniti e circoscritti", () => {
  assert.deepEqual(suggestions("ise"), ["ISEE al CAF"]);
  assert.deepEqual(suggestions("non riesco a pagare la bolletta"), ["Non riesco a pagare la bolletta"]);
  assert.deepEqual(suggestions("bonus"), ["Bonus bollette", "Bonus nido"]);
  assert.deepEqual(suggestions("non voglio cambiare casa"), []);
  assert.deepEqual(suggestions("Mario Rossi"), []);
});

test("40 formulazioni aggiuntive per intenzione, inclusi casi da non forzare", () => {
  const cases: [string, string[]][] = [
    [
      bill,
      [
        "Vorrei spendere meno per il gas",
        "Come riduco la bolletta?",
        "Luce troppo cara",
        "Costo energia aumentato",
        "Quanto consumo di luce?",
        "Spendo troppo in bollette",
        "La bolletta è raddoppiata",
        "Voglio pagare meno di gas",
        "Come risparmiare?",
        "Perché la luce costa tanto?",
      ],
    ],
    [
      offers,
      [
        "Cambiare fornitore luce",
        "Voglio confrontare le tariffe del gas",
        "Cambio tariffa",
        "Cerco un nuovo fornitore",
        "Quale offerta luce scegliere?",
        "Come confronto le offerte di energia",
      ],
    ],
    [
      bonus,
      [
        "Ho una bolletta scaduta",
        "Non posso saldare la bolletta",
        "Rateizzazione bollette",
        "Bollette arretrate",
        "Non ho i soldi per il gas",
        "Ho difficoltà con la bolletta della luce",
      ],
    ],
    [
      pay,
      [
        "Controllare la busta paga",
        "Errore sul cedolino",
        "Stipendio errato",
        "Busta paga sbagliata",
        "Conguaglio sullo stipendio",
        "Perché il mio stipendio è diminuito?",
      ],
    ],
    [cafPath, ["Devo andare al CAF per ISEE", "ISEE appuntamento", "Ho un appuntamento al CAF", "DSU CAF"]],
    [
      "/guide/cambio-residenza",
      ["cambio casa", "cambio residneza", "Mi sono trasferita", "Cambio residenza"],
    ],
    [
      "",
      [
        "Tariffa internet da cambiare",
        "Non voglio cambiare tariffa",
        "Bolletta del telefono cara",
        "Quanto spendo di benzina?",
      ],
    ],
  ];
  assert.equal(cases.flatMap(([, q]) => q).length, 40);
  const misses = cases.flatMap(([href, qs]) =>
    qs.filter((q) => (guideSearch(guides, q).results[0]?.href ?? "") !== href),
  );
  assert.deepEqual(misses, []);
});
