import test from "node:test";
import assert from "node:assert/strict";
import { initial, cents, stats, validate, today } from "../src/model.js";
import { app } from "../server.js";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { once } from "node:events";
const a = {
  id: "a",
  type: "expense",
  who: 0,
  split: 50,
  amount: cents("20000"),
  cat: "Kira",
  personal: false,
  date: today(),
  note: "",
};
const b = { ...a, id: "b", who: 1, amount: 1400000 };
test("ledger, cents, custom splits, transfers and personal exclusions", () => {
  assert.equal(stats([a, b]).net, 300000);
  const x = stats([
    a,
    b,
    { ...b, type: "transfer", amount: 300000 },
    { ...b, personal: true },
  ]);
  assert.equal(x.net, 0);
  assert.equal(x.total, 3400000);
  assert.equal(stats([{ ...a, split: 25 }]).net, 1500000);
  assert.deepEqual(stats([{ ...a, amount: cents("1,01") }]).due, [51, 50]);
  assert.ok(Number.isNaN(cents("2.333")));
});
test("active minutes and weighted effort stay separate", () => {
  const r = { ...a, type: "work", minutes: 45, factor: 1.5, wait: 100 };
  const x = stats([r, { ...r, personal: true }]);
  assert.equal(x.minutes, 45);
  assert.equal(x.points, 67.5);
  assert.throws(() => validate({ ...initial(), rows: [a, a] }));
});
test("two members, authorization, stale writes, restart, editing and deletion", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/house-"),
    keys = [crypto.randomUUID(), crypto.randomUUID()],
    origin = "https://house.test";
  let url, server;
  async function start() {
    server = app(dir, keys, origin);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    url = "http://127.0.0.1:" + server.address().port + "/api/";
  }
  await start();
  t.after(() => server.close());
  const req = (cookie = "", body, path = "home", site = origin) =>
    fetch(url + path, {
      headers: { cookie, origin: site, "Content-Type": "application/json" },
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
    });
  assert.equal((await req()).status, 401);
  assert.equal((await req("", { key: "bad" }, "login")).status, 401);
  const [one, two] = await Promise.all(
    keys.map(
      async (key) =>
        (await req("", { key }, "login")).headers
          .get("set-cookie")
          .split(";")[0],
    ),
  );
  const state = { ...initial(), rows: [a, b] };
  assert.equal(
    (await req(one, { version: 0, state }, "home", "https://other.test"))
      .status,
    403,
  );
  assert.equal((await req(one, { version: 0, state })).status, 403);
  state.rows = [a];
  assert.equal((await req(one, { version: 0, state })).status, 200);
  assert.equal((await req(two, { version: 0, state })).status, 409);
  await new Promise((resolve) => server.close(resolve));
  await start();
  assert.deepEqual((await (await req(two)).json()).state, state);
  state.rows[0].amount = 100;
  assert.equal((await req(two, { version: 1, state })).status, 403);
  assert.equal((await req(one, { version: 1, state })).status, 200);
  assert.equal((await (await req(one)).json()).state.rows[0].amount, 100);
  state.rows = [];
  assert.equal((await req(two, { version: 2, state })).status, 403);
  assert.equal((await req(one, { version: 2, state })).status, 200);
  state.people[0].name = "Alex";
  assert.equal((await req(two, { version: 3, state })).status, 403);
  state.people = initial().people;
  state.rows = [b];
  assert.equal((await req(two, { version: 3, state })).status, 200);
  assert.deepEqual((await (await req(one)).json()).state.rows, [b]);
});
test("receipts require membership, survive backup and follow deletion", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/attachments-"),
    keys = [crypto.randomUUID(), crypto.randomUUID()],
    origin = "https://home.test";
  const server = app(dir, keys, origin);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api/";
  let cookie = "";
  const req = (endpoint, body) =>
    fetch(url + endpoint, {
      headers: { origin, cookie, "Content-Type": "application/json" },
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
    });
  cookie = (await req("login", { key: keys[0] })).headers
    .get("set-cookie")
    .split(";")[0];
  const receipt = "data:application/pdf;base64,dGVzdA==";
  const state = { ...initial(), rows: [{ ...a, receipt }] };
  const stored = await (await req("home", { state, version: 0 })).json();
  const path = "receipt/" + stored.state.rows[0].receiptRef;
  assert.equal(stored.state.rows[0].receipt, undefined);
  assert.equal(await (await req(path)).text(), "test");
  assert.equal((await fetch(url + path)).status, 401);
  const backup = await (await req("backup")).json();
  assert.deepEqual(backup, state);
  assert.equal(
    (await req("home", { state: initial(), version: 1 })).status,
    200,
  );
  assert.equal((await req(path)).status, 404);
  assert.equal((await req("home", { state: backup, version: 2 })).status, 200);
  assert.equal(await (await req(path)).text(), "test");
  await req("logout", {});
  assert.equal((await req("backup")).status, 401);
});
