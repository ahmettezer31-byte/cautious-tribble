import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

test("server health and protected RTMP controls", async t => {
  const port = 43187;
  const dataDir = await mkdtemp(path.join(tmpdir(), "omega-sse-test-"));
  await writeFile(path.join(dataDir, "history.json"), JSON.stringify({
    lines: [], gifts: {}, dailyGifts: {}, viewers: {},
    events: [
      { id: "replay-anchor", type: "comment", at: new Date().toISOString(), nickname: "test", comment: "önceki olay" },
      { id: "missed-event", type: "gift", at: new Date().toISOString(), nickname: "test", giftName: "test hediyesi" }
    ]
  }));
  const child = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: String(port), OMEGA_DATA_DIR: dataDir, OMEGA_ADMIN_TOKEN: "test-only-secret-omega-key-32-chars-minimum", TIKTOK_AUTOCONNECT: "false", MEDIAMTX_PUBLIC_URL: "https://media.test", MEDIAMTX_PUBLISH_USER: "test-publisher", MEDIAMTX_PUBLISH_PASSWORD: "test-publish-secret" },
    stdio: ["ignore", "ignore", "pipe"]
  });
  let stderr = "";
  child.stderr.on("data", chunk => { stderr += String(chunk); });
  t.after(async () => { if (!child.killed) child.kill("SIGTERM"); await rm(dataDir, { recursive: true, force: true }); });
  const base = "http://127.0.0.1:" + port;
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw new Error("Server exited early: " + stderr);
    try {
      const response = await fetch(base + "/api/health");
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.equal(ready, true, "server should start and answer health checks");
  const health = await (await fetch(base + "/api/health")).json();
  assert.equal(health.ok, true);
  const readinessResponse = await fetch(base + "/api/ready");
  assert.equal(readinessResponse.status, 200);
  const readiness = await readinessResponse.json();
  assert.equal(readiness.ok, true);
  assert.equal(readiness.readyForLive, false, "LIVE must not be marked ready before TikTok connects");
  assert.deepEqual(readiness.checks.map(item => item.id), ["server", "security", "storage", "tiktok", "ai", "tts", "media", "rtmp", "cloud-render"]);
  assert.equal(readiness.readyForUnattended, false, "unattended mode must stay unavailable until cloud rendering exists");
  assert.equal(readiness.checks.find(item => item.id === "cloud-render").state, "not-implemented");
  assert.equal(readiness.checks.find(item => item.id === "tiktok").state, "waiting");
  assert.equal(readiness.checks.find(item => item.id === "ai").state, "needs-config");
  assert.equal(JSON.stringify(readiness).includes("test-only-secret-omega-key-32-chars-minimum"), false, "readiness response must never expose admin secrets");
  const lockedStatus = await fetch(base + "/api/status");
  assert.equal(lockedStatus.status, 401, "private API must reject unauthenticated access");
  const lockedMediaCredentials = await fetch(base + "/api/media/credentials");
  assert.equal(lockedMediaCredentials.status, 401, "publisher credentials must never be public");
  const badLogin = await fetch(base + "/api/session", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: "wrong-secret" })
  });
  assert.equal(badLogin.status, 401, "wrong studio secret must be rejected");
  const login = await fetch(base + "/api/session", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: "test-only-secret-omega-key-32-chars-minimum" })
  });
  assert.equal(login.status, 200, "correct studio secret should create a session");
  const cookie = String(login.headers.get("set-cookie") || "").split(";")[0];
  assert.match(cookie, /^omega_session=/, "session cookie should be issued");
  const privateHeaders = { Cookie: cookie };
  const viewerHistory = await (await fetch(base + "/api/viewers", { headers: privateHeaders })).json();
  assert.deepEqual(viewerHistory.viewers, [], "viewer history starts empty and must not invent viewers");

  const eventStreamController = new AbortController();
  const eventStreamResponse = await fetch(base + "/api/stream", { headers: privateHeaders, signal: eventStreamController.signal });
  assert.match(eventStreamResponse.headers.get("content-type") || "", /^text\/event-stream/, "private event stream should use SSE");
  const eventStreamReader = eventStreamResponse.body.getReader();
  const firstStreamChunk = await eventStreamReader.read();
  assert.match(new TextDecoder().decode(firstStreamChunk.value), /retry: 3000/, "event stream should send reconnect guidance immediately");
  const emittedLine = await fetch(base + "/api/line", {
    method: "POST", headers: { ...privateHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ host: "ali", text: "SSE olay çerçevesi için benzersiz test repliği." })
  });
  assert.equal(emittedLine.status, 200);
  const eventChunk = await eventStreamReader.read();
  const eventText = new TextDecoder().decode(eventChunk.value);
  assert.match(eventText, /data: \{/);
  assert.match(eventText, /\n\n$/, "SSE events must end with a real blank-line frame delimiter");
  eventStreamController.abort();
  await eventStreamReader.cancel().catch(() => {});

  const replayController = new AbortController();
  const replayResponse = await fetch(base + "/api/stream", {
    headers: { ...privateHeaders, "Last-Event-ID": "replay-anchor" },
    signal: replayController.signal
  });
  const replayReader = replayResponse.body.getReader();
  const decoder = new TextDecoder();
  let replayText = "";
  for (let i = 0; i < 3 && !replayText.includes("missed-event"); i++) {
    const chunk = await replayReader.read();
    if (chunk.done) break;
    replayText += decoder.decode(chunk.value);
  }
  assert.ok(replayText.includes("id: missed-event\ndata: {"), "replayed event must include its ID and SSE data frame");
  assert.match(replayText, /test hediyesi/, "persisted live events after the last seen ID must replay");
  replayController.abort();
  await replayReader.cancel().catch(() => {});

  const status = await (await fetch(base + "/api/broadcast/status", { headers: privateHeaders })).json();
  assert.equal(status.running, false);
  const denied = await fetch(base + "/api/broadcast/start", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ serverUrl: "rtmp://example.invalid/live", streamKey: "not-a-real-key" })
  });
  assert.equal(denied.status, 401, "RTMP start must require admin token");
  const invalid = await fetch(base + "/api/broadcast/start", {
    method: "POST",
    headers: { ...privateHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ serverUrl: "https://example.invalid/live", streamKey: "test" })
  });
  assert.equal(invalid.status, 400, "only RTMP/RTMPS destinations should be accepted");

  const connectAttempts = await Promise.all(Array.from({ length: 4 }, () => fetch(base + "/api/tiktok/connect", {
    method: "POST", headers: { ...privateHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ username: "x" })
  })));
  assert.deepEqual(connectAttempts.map(response => response.status), [400, 400, 400, 429], "TikTok connection attempts must be rate limited");

  const speechAttempts = await Promise.all(Array.from({ length: 30 }, (_, index) => fetch(base + "/api/line", {
    method: "POST", headers: { ...privateHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ host: "ali", text: "Otomatik güvenlik kontrolü benzersiz konuşma satırı numara " + index + " zaman " + Date.now() })
  })));
  assert.equal(speechAttempts.filter(response => response.status === 429).length, 1, "speech history endpoint must reject requests beyond its 30-per-minute limit");

  const ttsStatus = await (await fetch(base + "/api/tts/status", { headers: privateHeaders })).json();
  assert.equal(ttsStatus.ready, true, "server TTS endpoint should be available");
  const emptyTts = await fetch(base + "/api/tts", {
    method: "POST", headers: { ...privateHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ host: "ali", text: "" })
  });
  assert.equal(emptyTts.status, 400, "empty speech text must be rejected");
  const logout = await fetch(base + "/api/logout", { method: "POST", headers: privateHeaders });
  assert.equal(logout.status, 200, "admin must be able to close the private session");
  const afterLogout = await fetch(base + "/api/status", { headers: privateHeaders });
  assert.equal(afterLogout.status, 401, "logged-out session must immediately lose private API access");
  assert.equal(cookie.includes("test-only-secret-omega-key-32-chars-minimum"), false, "session cookie must not contain the admin password");
  const secondLogin = await fetch(base + "/api/session", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: "test-only-secret-omega-key-32-chars-minimum" })
  });
  assert.equal(secondLogin.status, 200);
  const oldSession = await fetch(base + "/api/status", { headers: privateHeaders });
  assert.equal(oldSession.status, 401, "a new owner login must invalidate the previous browser session");
  const newCookie = String(secondLogin.headers.get("set-cookie") || "").split(";")[0];
  const newSessionStatus = await fetch(base + "/api/status", { headers: { Cookie: newCookie } });
  assert.equal(newSessionStatus.status, 200, "the newest owner session must remain active");

});
