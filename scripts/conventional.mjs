import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const types = new Set([
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
]);
export function validSubject(subject) {
  const match = /^([a-z]+)(?:\([a-z0-9][a-z0-9./_-]*\))?!?: (\S.*)$/.exec(
    subject,
  );
  return (
    !!match &&
    types.has(match[1]) &&
    subject.length <= 72 &&
    subject.trim() === subject &&
    !subject.endsWith(".")
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = (subject, label) => {
    if (!validSubject(subject)) {
      console.error(
        label +
          " must use type(scope): summary, at most 72 characters, with no final period.",
      );
      process.exitCode = 1;
    }
  };
  if (process.argv[2] !== "--ci") check(process.argv[2] ?? "", "Subject");
  else {
    const { BASE, HEAD_SHA, PR_TITLE } = process.env;
    if (PR_TITLE !== undefined && PR_TITLE !== "") check(PR_TITLE, "PR title");
    if (![BASE, HEAD_SHA].every((x) => /^[a-f0-9]{40}$/.test(x)))
      throw Error("Expected two commit IDs");
    const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
    const range = /^0+$/.test(BASE) ? HEAD_SHA : BASE + ".." + HEAD_SHA;
    for (const sha of git("rev-list", range).split("\n").filter(Boolean)) {
      // Keep the published dev sync merge without exempting future merges.
      if (sha === "26b06ba600820e6fcad4149756a06b948b3fb7cf") continue;
      // Existing commits predate this convention, including their rebased copies.
      if (
        !git("ls-tree", "--name-only", sha, "scripts/conventional.mjs").trim()
      )
        continue;
      check(
        git("show", "-s", "--format=%s", sha).trimEnd(),
        "Commit " + sha.slice(0, 8),
      );
    }
  }
}
