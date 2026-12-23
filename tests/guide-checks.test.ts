import assert from "node:assert/strict";
import test from "node:test";
import { editorialGuideIds, practicalGuide } from "../lib/pratiche/guide-content.ts";
import { guideChecks } from "../lib/pratiche/guide-checks.ts";

test("ogni guida editoriale collega due indicazioni a fonti distinte", () => {
  assert.ok(editorialGuideIds.length >= 14);
  for (const id of editorialGuideIds) {
    const guide = practicalGuide(id);
    const notes = guideChecks(id);
    assert.ok(guide && notes, id);
    const sources = new Set<string>();
    for (const { href, title, detail, label } of notes) {
      const url = new URL(href);
      assert.equal(url.protocol, "https:", id);
      assert.ok(title.trim() && detail.trim() && label.trim(), id);
      url.hash = "";
      sources.add(url.href);
    }
    assert.equal(sources.size, 2, id);
    assert.ok([...sources].some((url) => url !== guide.link.href && url !== guide.source.href), id);
  }
});

test("una versione diversa non eredita riferimenti di un’altra edizione", () => {
  for (const id of ["pv_isee_2", "nuova-guida", "constructor", "__proto__"]) {
    assert.equal(guideChecks(id), undefined);
  }
});
