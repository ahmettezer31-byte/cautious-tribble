import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

test("VPS scripts have valid Bash syntax", async () => {
  for (const file of ["install-vps.sh", "diagnose-vps.sh", "backup-vps.sh"]) {
    const source = await readFile(new URL("../scripts/" + file, import.meta.url), "utf8");
    const result = spawnSync("bash", ["-n"], { input: source, encoding: "utf8" });
    assert.equal(result.status, 0, file + ": " + result.stderr);
  }
});

test("diagnostics never print private RTMP or admin credentials", async () => {
  const source = await readFile(new URL("../scripts/diagnose-vps.sh", import.meta.url), "utf8");
  assert.match(source, /\/api\/ready/);
  assert.match(source, /readyForUnattended/);
  assert.doesNotMatch(source, /OMEGA_ADMIN_TOKEN|MEDIAMTX_PUBLISH_PASSWORD|RTMP_URL|STREAM_KEY/);
});

test("deployment has persistent app data and restart policies", async () => {
  const compose = await readFile(new URL("../docker-compose.yml", import.meta.url), "utf8");
  assert.match(compose, /restart:\s*unless-stopped/);
  assert.match(compose, /omega-data:\s*$/m);
  assert.match(compose, /bluenviron\/mediamtx/);
  assert.match(compose, /ffmpeg/i.test(compose) ? /ffmpeg/i : /omega:/);
});
