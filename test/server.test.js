import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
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
  const replayEvents = [
    { id:"event-one", type:"comment", at:"2026-12-14T10:00:00.000Z", nickname:"İzleyici 1", comment:"Önceki yorum" },
    { id:"event-two", type:"gift", at:"2026-12-14T10:00:01.000Z", nickname:"İzleyici 2", giftName:"Gül", repeatCount:1, diamonds:1 },
    { id:"event-three", type:"follow", at:"2026-12-14T10:00:02.000Z", nickname:"İzleyici 3" }
  ];
  await writeFile(path.join(dataDir, "history.json"), JSON.stringify({
    lines:[], events:replayEvents, gifts:{}, dailyGifts:{}, viewers:{}, sessionStartedAt:null
  }));
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), OMEGA_ADMIN_TOKEN: token, OMEGA_DATA_DIR: dataDir, TIKTOK_AUTOCONNECT: "false", MEDIAMTX_PUBLISH_USER: "", MEDIAMTX_PUBLISH_PASSWORD: "" },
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
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");

  const readiness = await fetch(base + "/api/ready");
  const ready = await readiness.json();
  assert.equal(readiness.status, 200);
  assert.ok(Array.isArray(ready.checks));
  assert.ok(ready.checks.some(item => item.id === "storage" && item.state === "local"), "writable local storage is usable but is not durable Neon persistence");
  assert.ok(ready.checks.some(item => item.id === "security" && item.state === "ready"));
  assert.equal(ready.readyForLive, false, "LIVE is not ready without real platform/media connections");
  assert.equal(ready.readyForUnattended, false, "unattended mode must remain unavailable until cloud rendering exists");
  assert.equal(ready.checks.find(item => item.id === "cloud-render")?.state, "not-implemented");

  const locked = await fetch(base + "/api/status");
  assert.equal(locked.status, 401, "private APIs must reject anonymous requests");
  const lockedStream = await fetch(base + "/api/stream");
  assert.equal(lockedStream.status, 401, "the live event stream must reject anonymous requests");
  const lockedMediaCredentials = await fetch(base + "/api/media/credentials");
  assert.equal(lockedMediaCredentials.status, 401, "media publishing credentials must reject anonymous requests");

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
  assert.equal(unlocked.headers.get("cache-control"), "private, no-store");
  assert.equal((await unlocked.json()).connected, false);
  const unavailableMediaCredentials = await fetch(base + "/api/media/credentials", { headers: { Cookie: cookie } });
  assert.equal(unavailableMediaCredentials.status, 503, "media credentials must remain unavailable until configured");

  const replayAbort = new AbortController();
  const replayResponse = await fetch(base + "/api/stream", {
    headers: { Cookie: cookie, "Last-Event-ID": "event-one" },
    signal: replayAbort.signal
  });
  assert.equal(replayResponse.status, 200);
  assert.match(replayResponse.headers.get("content-type") || "", /text\/event-stream/);
  const replayReader = replayResponse.body.getReader();
  let replayText = "";
  try {
    while (!replayText.includes("event-three")) {
      const { value, done } = await replayReader.read();
      if (done) break;
      replayText += new TextDecoder().decode(value);
    }
  } finally {
    replayAbort.abort();
    try { await replayReader.cancel(); } catch {}
  }
  assert.ok(replayText.includes("id: event-two"), "SSE reconnect must replay events after the last received ID");
  assert.ok(replayText.includes("id: event-three"), "SSE reconnect must replay all later retained events");
  assert.ok(!replayText.includes("id: event-one"), "SSE reconnect must not replay the already received event");

  const missingCursorAbort = new AbortController();
  const missingCursorResponse = await fetch(base + "/api/stream", {
    headers: { Cookie: cookie, "Last-Event-ID": "expired-event-cursor" },
    signal: missingCursorAbort.signal
  });
  assert.equal(missingCursorResponse.status, 200);
  const missingCursorReader = missingCursorResponse.body.getReader();
  let fallbackText = "";
  try {
    while (!fallbackText.includes("event-three")) {
      const { value, done } = await missingCursorReader.read();
      if (done) break;
      fallbackText += new TextDecoder().decode(value);
    }
  } finally {
    missingCursorAbort.abort();
    try { await missingCursorReader.cancel(); } catch {}
  }
  assert.ok(fallbackText.includes("id: event-one"), "expired SSE cursor must fall back to a recent retained event window");
  assert.ok(fallbackText.includes("id: event-three"), "expired SSE cursor must recover the newest retained events");

  const logout = await fetch(base + "/api/logout", { method: "POST", headers: { Cookie: cookie } });
  assert.equal(logout.status, 200);
  const relocked = await fetch(base + "/api/status", { headers: { Cookie: cookie } });
  assert.equal(relocked.status, 401, "logout must revoke the session");
});
