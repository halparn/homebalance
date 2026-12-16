import test from "node:test";
import assert from "node:assert/strict";
import { validSubject } from "../scripts/conventional.mjs";

test("accept scoped, unscoped and breaking change subjects", () => {
  for (const s of [
    "feat(ledger): support custom splits",
    "fix: preserve receipt links",
    "refactor(auth)!: replace access keys",
    "ci: verify pull requests",
  ])
    assert.equal(validSubject(s), true, s);
});
test("reject vague formats and malformed subjects", () => {
  for (const s of [
    "update",
    "Feat: change totals",
    "feat(): bad scope",
    "fix:  missing",
    "docs: ",
    "fix: trailing period.",
    "feat: " + "a".repeat(67),
    "docs: title\nbody",
  ])
    assert.equal(validSubject(s), false, s);
});
