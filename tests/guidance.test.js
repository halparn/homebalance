import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve, relative } from "node:path";

const read = (path) => readFileSync(path, "utf8");
const skillRoot = ".agents/skills";
const skills = readdirSync(skillRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
test("each project skill has a discoverable name, invocation and handbook entry", () => {
  const guide = read("docs/engineering/codex.md");
  assert.ok(skills.length);
  for (const name of skills) {
    const path = join(skillRoot, name);
    const body = read(join(path, "SKILL.md"));
    const metadata = body.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)?.[1];
    assert.ok(metadata, name);
    assert.equal(metadata.match(/^name: (.+)$/m)?.[1], name);
    assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.match(metadata, /^description: \S.+/m);
    const prompt = read(join(path, "agents/openai.yaml")).match(
      /^\s*default_prompt: (.+)$/m,
    )?.[1];
    assert.ok(prompt?.includes("$" + name), name);
    assert.ok(guide.includes(path + "/SKILL.md"), name);
  }
});

test("relative document links and screenshots resolve inside the repository", () => {
  const roots = ["docs", ".github", ".agents/skills", "app", "src", "supabase"];
  const files = [
    ...readdirSync(".").filter(
      (f) =>
        f.endsWith(".md") && !["PRD.md", "IMPLEMENTATION_PLAN.md"].includes(f),
    ),
    ...roots.flatMap((dir) =>
      readdirSync(dir, { recursive: true })
        .filter((f) => f.endsWith(".md"))
        .map((f) => join(dir, f)),
    ),
  ];
  for (const file of files) {
    const body = read(file);
    for (const match of body.matchAll(
      /\]\(([^)]+)\)|<img\s+[^>]*src="([^"]+)"/g,
    )) {
      const link = (match[1] ?? match[2]).split("#")[0];
      if (!link || /^[a-z]+:/i.test(link)) continue;
      const target = resolve(dirname(file), decodeURIComponent(link));
      assert.ok(
        !relative(".", target).startsWith(".."),
        file + " links outside the project",
      );
      assert.ok(
        statSync(target, { throwIfNoEntry: false })?.isFile(),
        file + " → " + link,
      );
    }
  }
});
