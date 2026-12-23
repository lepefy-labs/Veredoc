import assert from "node:assert/strict";
import test from "node:test";
import { guideChecks } from "../lib/pratiche/guide-checks.ts";
import { editorialGuideIds, practicalGuide } from "../lib/pratiche/guide-content.ts";
import { guidePath } from "../lib/pratiche/guide-paths.ts";

test("ogni percorso editoriale offre tre casi con un esempio, un errore e una fonte", () => {
  for (const id of editorialGuideIds) {
    const path = guidePath(id);
    const checks = guideChecks(id);
    const guide = practicalGuide(id);
    assert.ok(path && checks && guide, id);
    assert.ok(path.question.trim(), id);
    assert.equal(new Set(path.options.map((o) => o.choice)).size, 2, id);
    const results = path.options.flatMap((o) => {
      if ("fields" in o) return [o];
      assert.ok(o.question.trim(), id);
      assert.notEqual(o.options[0].choice, o.options[1].choice, id);
      return o.options;
    });
    assert.equal(new Set(results.map((o) => o.title)).size, 3, id);
    for (const { source, next, choice, mistake, fields } of results) {
      const citation: { href: string } = source === "guide" ? guide.source : checks[source];
      assert.equal(new URL(citation.href).protocol, "https:", id);
      assert.ok(next.trim() && choice.trim() && mistake.trim(), id);
      assert.ok(fields.length >= 2 && fields.every(([key, value]) => key.trim() && value.trim()), id);
      assert.equal(new Set(fields.map(([label]) => label)).size, fields.length, id);
    }
  }
});

test("le versioni nuove o generate non ereditano i percorsi editoriali", () => {
  for (const id of ["pv_isee_2", "altra-versione", "__proto__", "constructor"]) {
    assert.equal(guidePath(id), undefined);
  }
});
