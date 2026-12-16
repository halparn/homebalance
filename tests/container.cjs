// Run inside the release image with a fresh anonymous volume.
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const assert = require("node:assert/strict");
const origin = "https://house.test";
const keys = [crypto.randomUUID(), crypto.randomUUID()];
async function check(i) {
  const server = spawn("node", ["server.js"], {
    env: { ...process.env, KEY_A: keys[0], KEY_B: keys[1], ORIGIN: origin },
    stdio: ["ignore", "pipe", "inherit"],
  });
  try {
    await Promise.race([
      once(server.stdout, "data"),
      once(server, "exit").then(() => {
        throw Error("Failed to start");
      }),
    ]);
    const root = "http://127.0.0.1:3000";
    let cookie = "";
    const req = (path, body) =>
      fetch(root + path, {
        method: body ? "POST" : "GET",
        headers: { origin, cookie, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    assert.equal((await req("/")).status, 200);
    assert.equal((await req("/api/home")).status, 401);
    const auth = await req("/api/login", { key: keys[i] });
    const value = auth.headers.get("set-cookie");
    assert.match(value, /Secure/);
    cookie = value.split(";")[0];
    const home = await (await req("/api/home")).json();
    if (i === 0) {
      home.state.budget = 4210;
      assert.equal((await req("/api/home", home)).status, 200);
    } else assert.equal(home.state.budget, 4210);
  } finally {
    if (server.exitCode === null) {
      server.kill();
      await once(server, "exit");
    }
  }
}
check(0)
  .then(() => check(1))
  .then(() => console.log("Production restart passed"));
