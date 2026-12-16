import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, lstatSync } from "node:fs";
import { parseEnv } from "node:util";

// Only inspect local files and objects. Do not read account settings or contact a remote.
const git = (...args) =>
  execFileSync(
    "git",
    ["-c", "credential.helper=", "-c", "core.hooksPath=/dev/null", ...args],
    {
      env: {
        PATH: process.env.PATH,
        HOME: "/var/empty",
        XDG_CONFIG_HOME: "/var/empty",
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_TERMINAL_PROMPT: "0",
        GIT_ALLOW_PROTOCOL: "none",
        GIT_NO_LAZY_FETCH: "1",
        GIT_OPTIONAL_LOCKS: "0",
      },
      maxBuffer: 32 * 1024 * 1024,
    },
  );
const known = new Set();
if (existsSync("data/access.txt")) {
  for (const v of readFileSync("data/access.txt", "utf8").split(/\s+/))
    if (v.length >= 16) known.add(v);
}
for (const path of [".env", ".env.local", "data/.env.local"]) {
  if (!existsSync(path)) continue;
  for (const [key, value] of Object.entries(
    parseEnv(readFileSync(path, "utf8")),
  )) {
    if (
      /KEY|PASSWORD|SECRET|TOKEN|DATABASE_URL/i.test(key) &&
      value.length >= 12
    )
      known.add(value);
  }
}
const forbidden =
  /(^|\/)(?:data|secrets?|\.aws|\.ssh|\.vercel)(?:\/|$)|(^|\/)(?:\.env(?:\..*)?|\.npmrc|\.netrc|access\.txt|credentials(?:\.json)?|id_rsa|id_ed25519|household-backup.*\.json|household-.*\.csv)$|\.(?:p12|pfx|pem|key|sqlite.*|db|jks)$/i;
const patterns = [
  /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/,
  /(?:gh[pousr]_|github_pat_|sb_secret_|sb_publishable_|sbp_|vercel_|sk_live_|sk-proj-|npm_)[a-zA-Z0-9_-]{16,}/,
  /(?:AKIA|ASIA)[A-Z0-9]{16}/,
  /eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/,
  /(?:postgres(?:ql)?|https?|mysql|redis):\/\/[^/\s:@]+:[^/\s@]+@/i,
  /(?:^|[\s"'])(?:[\w-]*(?:password|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|service_role_key)|key_[ab])["']?\s*[:=]\s*["'][^"'\n]{10,}["']/i,
];
let failed = false,
  checked = 0;
function scan(path, body) {
  checked++;
  if (
    forbidden.test(path) ||
    patterns.some((r) => r.test(body.toString())) ||
    [...known].some((value) => body.includes(value))
  ) {
    console.error("Review required:", path);
    failed = true;
  }
}
const records = (...args) =>
  git(...args)
    .toString()
    .split("\0")
    .filter(Boolean);
const history = process.argv.includes("--history");
const commits = history
  ? git("rev-list", "--all").toString().trim().split("\n").filter(Boolean)
  : [];
const seen = new Set();
for (const commit of commits) {
  scan("commit " + commit, git("cat-file", "commit", commit));
  for (const line of records("ls-tree", "-rz", commit)) {
    const [meta, path] = line.split("\t");
    const oid = meta.split(" ")[2];
    if (seen.has(path + oid)) continue;
    seen.add(path + oid);
    scan(path, git("cat-file", "blob", oid));
  }
}
for (const path of records(
  "ls-files",
  "--cached",
  "--others",
  "--exclude-standard",
  "-z",
)) {
  if (!existsSync(path)) continue;
  if (lstatSync(path).isSymbolicLink()) {
    console.error("Review symlink:", path);
    failed = true;
    continue;
  }
  scan(path, readFileSync(path));
}
for (const line of records("ls-files", "--stage", "-z")) {
  const [meta, path] = line.split("\t");
  scan(path, git("cat-file", "blob", meta.split(" ")[1]));
}
if (failed) process.exitCode = 1;
else
  console.log(
    "No matches in",
    checked,
    "checks across working files, index and",
    commits.length,
    "commits.",
  );
