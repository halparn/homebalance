import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual, parseEnv } from "node:util";
import { join, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { initial, validate } from "./src/model.js";
const token = () => randomBytes(24).toString("base64url");
const hash = (t) => createHash("sha256").update(t).digest();
export function app(dir, keys, origin) {
  if (
    !keys ||
    keys.length !== 2 ||
    keys.some((k) => !k || k.length < 24) ||
    keys[0] === keys[1]
  )
    throw Error("Two distinct private keys required");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, "home.sqlite"));
  db.exec(
    "PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS home(id INTEGER PRIMARY KEY, version INTEGER, body TEXT);CREATE TABLE IF NOT EXISTS sessions(id BLOB PRIMARY KEY, who INTEGER, expires INTEGER, fingerprint BLOB)",
  );
  db.prepare("INSERT OR IGNORE INTO home VALUES(1,0,?)").run(
    JSON.stringify(initial()),
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS receipts(ref TEXT PRIMARY KEY, data TEXT NOT NULL)",
  );
  const readReceipt = db.prepare("SELECT data FROM receipts WHERE ref=?");
  function commit(input, me) {
    const { state, version } = input;
    const refs = new Set();
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const row of state.rows) {
        if (row.receipt) {
          row.receiptRef = hash(row.receipt).toString("hex");
          db.prepare("INSERT OR IGNORE INTO receipts VALUES(?,?)").run(
            row.receiptRef,
            row.receipt,
          );
          delete row.receipt;
        }
        if (row.receiptRef) refs.add(row.receiptRef);
      }
      const current = db
        .prepare("SELECT body FROM home WHERE id=1 AND version=?")
        .get(version);
      if (!current) {
        db.exec("ROLLBACK");
        return 0;
      }
      const before = JSON.parse(current.body);
      const partnerRows = (snapshot) =>
        new Map(
          snapshot.rows.filter((r) => r.who !== me).map((r) => [r.id, r]),
        );
      if (
        !isDeepStrictEqual(before.people[1 - me], state.people[1 - me]) ||
        !isDeepStrictEqual(partnerRows(before), partnerRows(state))
      ) {
        db.exec("ROLLBACK");
        return -2;
      }
      const sizes = new Map(
        db
          .prepare("SELECT ref,length(data) AS size FROM receipts")
          .all()
          .map((r) => [r.ref, r.size]),
      );
      const known = new Set(sizes.keys());
      const length = state.rows.reduce(
        (total, r) => total + (sizes.get(r.receiptRef) || 0),
        JSON.stringify(state).length,
      );
      if (length > 120000000) {
        db.exec("ROLLBACK");
        return -1;
      }
      for (const ref of refs)
        if (!known.has(ref)) throw Error("Missing receipt");
      for (const ref of known)
        if (!refs.has(ref))
          db.prepare("DELETE FROM receipts WHERE ref=?").run(ref);
      const result = db
        .prepare(
          "UPDATE home SET body=?,version=version+1 WHERE id=1 AND version=?",
        )
        .run(JSON.stringify(state), version);
      db.exec(result.changes ? "COMMIT" : "ROLLBACK");
      return result.changes;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const server = createServer(async (req, res) => {
    const url = req.url.split("?")[0];
    const send = (code, data) => {
      res.statusCode = code;
      res.end(JSON.stringify(data));
    };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    );
    try {
      if (!url.startsWith("/api/")) {
        const path = url === "/" ? "/index.html" : url;
        if (!/^\/[a-zA-Z0-9_./-]+$/.test(path) || path.includes(".."))
          return send(404);
        const mime = {
          ".html": "text/html; charset=utf-8",
          ".js": "text/javascript",
          ".css": "text/css",
          ".woff2": "font/woff2",
          ".svg": "image/svg+xml",
          ".png": "image/png",
          ".webmanifest": "application/manifest+json",
        }[extname(path)];
        if (!mime || !existsSync("dist" + path)) return send(404);
        res.setHeader("Content-Type", mime);
        return res.end(readFileSync("dist" + path));
      }
      res.setHeader("Content-Type", "application/json");
      const post = req.method === "POST";
      if (!post && req.method !== "GET") return send(405);
      if (
        post &&
        (req.headers.origin !== origin ||
          req.headers["content-type"] !== "application/json")
      )
        return send(403);
      const sid = hash(
        req.headers.cookie?.match(/(?:^|; *)home=([\w-]+)/)?.[1] || "",
      );
      const cookie = (v, age) =>
        res.setHeader(
          "Set-Cookie",
          "home=" +
            v +
            "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
            age +
            (origin.startsWith("https:") ? "; Secure" : ""),
        );
      if (url === "/api/logout" && post) {
        db.prepare("DELETE FROM sessions WHERE id=?").run(sid);
        cookie("", 0);
        return send(200, {});
      }
      const login = url === "/api/login" && post;
      const session = db
        .prepare("SELECT * FROM sessions WHERE id=? AND expires>?")
        .get(sid, Date.now());
      if (
        !login &&
        (!session ||
          !timingSafeEqual(hash(keys[session.who]), session.fingerprint))
      )
        return send(401);
      if (post) {
        let raw = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > (login ? 512 : 128000000)) return send(413);
        }
        let input;
        try {
          input = JSON.parse(raw);
        } catch {
          return send(400);
        }
        if (login) {
          const who = keys.findIndex((k) =>
            timingSafeEqual(hash(k), hash(String(input?.key))),
          );
          if (who < 0) return send(401);
          const key = token();
          db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
          db.prepare("INSERT INTO sessions VALUES(?,?,?,?)").run(
            hash(key),
            who,
            Date.now() + 2592000000,
            hash(keys[who]),
          );
          cookie(key, 2592000);
          return send(200, { who });
        }
        if (url !== "/api/home") return send(404);
        try {
          validate(input.state);
          if (!Number.isSafeInteger(input.version)) return send(400);
          const result = commit(input, session.who);
          if (result === -2) return send(403);
          if (result === -1) return send(413);
          if (!result) return send(409);
        } catch {
          return send(400);
        }
        return send(200, { version: input.version + 1, state: input.state });
      }
      if (url.startsWith("/api/receipt/")) {
        const attachment = readReceipt.get(url.slice("/api/receipt/".length));
        if (!attachment) return send(404);
        const [header, b64] = attachment.data.split(",");
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="receipt.' +
            header.split("/")[1].split(";")[0] +
            '"',
        );
        return res.end(Buffer.from(b64, "base64"));
      }
      if (url === "/api/backup") {
        const state = JSON.parse(
          db.prepare("SELECT body FROM home").get().body,
        );
        for (const r of state.rows)
          if (r.receiptRef) {
            r.receipt = readReceipt.get(r.receiptRef).data;
            delete r.receiptRef;
          }
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="household-backup.json"',
        );
        return send(200, state);
      }
      if (url !== "/api/home") return send(404);
      const version = db.prepare("SELECT version FROM home").get().version;
      if (req.headers["if-none-match"] === '"' + version + '"')
        return send(304);
      res.setHeader("ETag", '"' + version + '"');
      send(200, {
        version,
        who: session.who,
        state: JSON.parse(db.prepare("SELECT body FROM home").get().body),
      });
    } catch {
      send(500);
    }
  });
  server.on("close", () => db.close());
  return server;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3000),
    dir = process.env.DATA_DIR || "data";
  const origin = process.env.ORIGIN || "http://127.0.0.1:" + port;
  const prod = process.env.NODE_ENV === "production";
  let keys = [process.env.KEY_A, process.env.KEY_B];
  if (
    prod &&
    (!origin.startsWith("https://") || new URL(origin).origin !== origin)
  )
    throw Error("Set canonical HTTPS ORIGIN");
  if (!prod && !keys.some(Boolean)) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const file = join(dir, ".env.local");
    const legacy = join(dir, "access.txt");
    if (!existsSync(file) && existsSync(legacy)) {
      // Existing private installations can still sign in with their original keys.
      keys = readFileSync(legacy, "utf8").trim().split("\n");
    } else {
      if (!existsSync(file)) {
        writeFileSync(file, `KEY_A=${token()}\nKEY_B=${token()}\n`, {
          mode: 0o600,
          flag: "wx",
        });
      }
      const local = parseEnv(readFileSync(file, "utf8"));
      keys = [local.KEY_A, local.KEY_B];
    }
  }
  app(dir, keys, origin).listen(port, prod ? "0.0.0.0" : "127.0.0.1", () =>
    console.log(origin),
  );
}
