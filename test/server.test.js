import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

test("Caddy exposes WHIP CORS headers on authenticated media responses", async () => {
  const config = await readFile(new URL("../Caddyfile", import.meta.url), "utf8");
  const whip = config.split("handle @whip {")[1]?.split("\n  }")[0] || "";
  assert.match(whip, /header Access-Control-Allow-Origin "https:\/\/\{\$OMEGA_HOST\}"/);
  assert.match(whip, /header Access-Control-Expose-Headers "Location, ETag, Link"/);
  const preflight = config.split("handle @whip_preflight {")[1]?.split("\\n  }")[0] || "";
  assert.match(preflight, /header Access-Control-Allow-Methods "POST, PATCH, DELETE, OPTIONS"/);
  assert.match(preflight, /header Access-Control-Allow-Headers "Authorization, Content-Type, If-Match, Link"/);
  assert.match(whip, /basic_auth/);
  assert.match(whip, /reverse_proxy mediamtx:8889/);
});

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test("private studio health, readiness, login, and logout", { timeout: 20000 }, async t => {
  const port = await freePort();
  const dataDir = await mkdtemp(path.join(tmpdir(), "omega-test-"));
  const token = "omega-test-secret-".repeat(4);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), OMEGA_ADMIN_TOKEN: token, OMEGA_DATA_DIR: dataDir },
    stdio: ["ignore", "ignore", "pipe"]
  });
  let stderr = "";
  child.stderr.on("data", chunk => { stderr += String(chunk).slice(-2000); });
  const base = "http://127.0.0.1:" + port;
  async function waitForServer() {
    for (let i = 0; i < 80; i++) {
      if (child.exitCode !== null) throw new Error("Server exited early: " + stderr);
      try { const r = await fetch(base + "/api/health"); if (r.ok) return; } catch {}
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    throw new Error("Server did not become healthy: " + stderr);
  }
  t.after(async () => {
    child.kill("SIGTERM");
    await new Promise(resolve => {
      if (child.exitCode !== null) return resolve();
      child.once("exit", resolve);
      setTimeout(resolve, 1500).unref();
    });
    await rm(dataDir, { recursive: true, force: true });
  });

  await waitForServer();
  const health = await fetch(base + "/api/health");
  assert.equal(health.status, 200);
  assert.equal((await health.json()).ok, true);

  const readiness = await fetch(base + "/api/ready");
  const ready = await readiness.json();
  assert.equal(readiness.status, 200);
  assert.ok(Array.isArray(ready.checks));
  assert.ok(ready.checks.some(item => item.id === "storage" && item.state === "ready"));
  assert.ok(ready.checks.some(item => item.id === "security" && item.state === "ready"));
  assert.equal(ready.readyForLive, false, "LIVE is not ready without real platform/media connections");
  assert.equal(ready.readyForUnattended, false, "unattended mode must remain unavailable until cloud rendering exists");
  assert.equal(ready.checks.find(item => item.id === "cloud-render")?.state, "not-implemented");

  const locked = await fetch(base + "/api/status");
  assert.equal(locked.status, 401, "private APIs must reject anonymous requests");

  const login = await fetch(base + "/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token })
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie?.startsWith("omega_session="), "login must issue an HttpOnly session cookie");

  const unlocked = await fetch(base + "/api/status", { headers: { Cookie: cookie } });
  assert.equal(unlocked.status, 200);
  assert.equal((await unlocked.json()).connected, false);

  const logout = await fetch(base + "/api/logout", { method: "POST", headers: { Cookie: cookie } });
  assert.equal(logout.status, 200);
  const relocked = await fetch(base + "/api/status", { headers: { Cookie: cookie } });
  assert.equal(relocked.status, 401, "logout must revoke the session");
});
