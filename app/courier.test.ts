import { test } from "node:test";
import assert from "node:assert/strict";
import { canTrack, courierOf } from "./courier.ts";

test("Shopify tracking company or link picks the courier", () => {
  assert.equal(courierOf("PostEx", null), "postex");
  assert.equal(courierOf("TCS Express", null), "tcs");
  assert.equal(courierOf("Leopards Courier", null), "leopards");
  assert.equal(courierOf("M&P", null), "mnp");
  assert.equal(courierOf("Other", "https://www.sonic.pk/tracking?track=1"), "trax");
  assert.equal(courierOf("Blue-Ex", null), "blueex");
  assert.equal(courierOf("Daewoo Fastex", null), "daewoo");
  assert.equal(courierOf("DHL", null), "");
  assert.equal(canTrack("callcourier", {}), true); // needs no keys
  assert.equal(canTrack("postex", {}), false);
  assert.equal(canTrack("postex", { postex: { token: "x" } }), true);
});
