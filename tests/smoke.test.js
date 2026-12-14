import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createProviderEventDeduper } from "../lib/provider-events.js";

test("aynı sağlayıcı olayı tekrar işlendiğinde engellenir", () => {
  const isDuplicate = createProviderEventDeduper();
  const event = { msgId: "event-123" };
  assert.equal(isDuplicate(event, "gift", 1_000), false);
  assert.equal(isDuplicate(event, "gift", 1_500), true);
});

test("farklı olay türleri aynı sağlayıcı kimliğini paylaşabilir", () => {
  const isDuplicate = createProviderEventDeduper();
  const event = { msgId: "event-123" };
  assert.equal(isDuplicate(event, "like", 1_000), false);
  assert.equal(isDuplicate(event, "gift", 1_001), false);
});

test("sağlayıcı kimliği yoksa olay adı üzerinden sahte tekilleştirme yapılmaz", () => {
  const isDuplicate = createProviderEventDeduper();
  assert.equal(isDuplicate({ comment: "Merhaba" }, "comment", 1_000), false);
  assert.equal(isDuplicate({ comment: "Merhaba" }, "comment", 1_001), false);
});

test("süre aşımından sonra aynı olay yeniden kabul edilir", () => {
  const isDuplicate = createProviderEventDeduper({ ttlMs: 1_000 });
  const event = { msgId: "event-ttl" };
  assert.equal(isDuplicate(event, "gift", 1_000), false);
  assert.equal(isDuplicate(event, "gift", 2_001), false);
});

test("yayın sahnesi GLB yüklenmese de gerçek zamanlı Three.js tuvalini kullanır", async () => {
  const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  assert.match(app, /if\s*\(omega3d\?\.getCanvas\)/);
  assert.match(app, /ctx\.drawImage\(omega3d\.getCanvas\(\),0,0,w,h\)/);
  assert.match(app, /window\.Omega3D\?\.setCamera\?\.\(cameraMode\)/);
  assert.doesNotMatch(app, /omega3d\?\.getCanvas&&Object\.values\(omega3d\.slots\|\|\{\}\)\.some\(Boolean\)/);
});

test("Three.js yayın tuvali kare yakalama için çizim tamponunu korur", async () => {
  const stage = await readFile(new URL("../public/3d-stage.js", import.meta.url), "utf8");
  assert.match(stage, /preserveDrawingBuffer\s*:\s*true/);
  assert.match(stage, /window\.Omega3D\s*=\s*\{/);
});

test("ücretsiz prosedürel sunucular göz kırpma ve duygu ifadesi animasyonu içerir", async () => {
  const stage = await readFile(new URL("../public/3d-stage.js", import.meta.url), "utf8");
  assert.match(stage, /const eyeLidss*=/);
  assert.match(stage, /blinkCycle/);
  assert.match(stage, /window\.__omegaEmotion/);
  assert.match(stage, /browLift/);
});

test("iki sunucu karşılıklı bakış, baş hareketi ve konuşma jestleri yapar", async () => {
  const stage = await readFile(new URL("../public/3d-stage.js", import.meta.url), "utf8");
  assert.match(stage, /Eye contact/);
  assert.match(stage, /const headTurn/);
  assert.match(stage, /const emphasis=/);
  assert.match(stage, /pivot\.rotation\.y/);
});

test("otopilot iki sunucunun sıra almasını ve gerçek yorumlara bağlamsal yanıtı ister", async () => {
  const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  assert.match(app, /iki sunuculu karşılıklı sohbeti sürdür/);
  assert.match(app, /Diğer sunucu/);
  assert.match(app, /Gerçek TikTok yorumu\/olayı/);
  assert.match(app, /Standart Türkiye Türkçesi kullan; Ege şivesi kullanma/);
  assert.match(app, /1-3 kısa/);
});

test("Ara 3D Gen Oculus visemeleri GLB yuz hedeflerine eslenir", async () => {
  const stage = await readFile(new URL("../public/3d-stage.js", import.meta.url), "utf8");
  for (const key of ["visemepp", "visemeff", "visemeth", "visemedd", "visemekk", "visemech", "visemess", "visemenn", "visemerr", "visemeaa", "visemee"]) {
    assert.ok(stage.includes(key), `missing Ara viseme mapping: ${key}`);
  }
  assert.match(stage, /ch==="r"\)shape="visemeRR"/);
  assert.match(stage, /ch==="viseme/);
});
