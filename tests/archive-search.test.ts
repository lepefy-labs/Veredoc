import test from "node:test";
import assert from "node:assert/strict";
import { emptySearch, parseSearch } from "../lib/dashboard/search.ts";

test("ricerca archivio con date inclusive e testo letterale", () => {
  assert.deepEqual(parseSearch({}), emptySearch);
  const fields = { text: "gas 10% _", agenda: "late", type: "BOLLETTA_GAS", sort: "old",
    from: "2028-02-29", to: "2028-02-29", review: "verifica", status: "DONE" };
  assert.deepEqual(parseSearch({ ...fields, text: "  gas 10% _  " }), { ...emptySearch, ...fields });
});

test("rifiuta date impossibili, filtri non previsti e parametri di account", () => {
  for (const invalid of [null, [], { from: "2027-02-29" }, { from: "2026-03-01", to: "2026-02-01" },
    { text: "x".repeat(121) }, { text: ["gas"] }, { agenda: "constructor" }, { sort: "desc" },
    { userId: "altro" }, { status: "DELETED" }, { review: "all" }, { type: "toString" }])
    assert.equal(parseSearch(invalid), null);
});
