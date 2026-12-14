import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { access } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

test("studio page has clean section boundaries", () => {
  assert.doesNotMatch(html, /\\\\n<section/, "literal \\n text must not leak into the page");
  assert.match(html, /<section class="panel"><h3>3\. Görüntü ve ses kaynağı<\/h3>/);
});

test("studio page references files that exist", async () => {
  await access(new URL("../public/app.js", import.meta.url));
  await access(new URL("../public/3d-stage.js", import.meta.url));
  await access(new URL("../public/styles.css", import.meta.url));
});
