import test from "node:test";
import assert from "node:assert/strict";
import { createProviderEventDeduper } from "../lib/provider-events.js";

test("provider event deduper ignores only repeated stable IDs of the same event type", () => {
  const isDuplicate = createProviderEventDeduper();
  assert.equal(isDuplicate({ msgId: "abc" }, "follow", 1000), false);
  assert.equal(isDuplicate({ msgId: "abc" }, "follow", 1001), true);
  assert.equal(isDuplicate({ msgId: "abc" }, "share", 1002), false);
  assert.equal(isDuplicate({ msgId: "def" }, "follow", 1003), false);
  assert.equal(isDuplicate({ nickname: "viewer" }, "follow", 1004), false);
  assert.equal(isDuplicate({ nickname: "viewer" }, "follow", 1005), false);
});

test("provider event deduper expires IDs and bounds retained state", () => {
  const isDuplicate = createProviderEventDeduper({ ttlMs: 100, maxEntries: 2 });
  assert.equal(isDuplicate({ eventId: "one" }, "gift", 1000), false);
  assert.equal(isDuplicate({ eventId: "two" }, "gift", 1010), false);
  assert.equal(isDuplicate({ eventId: "three" }, "gift", 1020), false);
  assert.equal(isDuplicate({ eventId: "one" }, "gift", 1030), false, "oldest key is evicted when the map reaches its bound");
  assert.equal(isDuplicate({ eventId: "three" }, "gift", 1031), true);
  assert.equal(isDuplicate({ eventId: "three" }, "gift", 1200), false, "expired IDs can be accepted again");
});
