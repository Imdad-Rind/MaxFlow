import { test } from "node:test";
import assert from "node:assert/strict";
import { cartLink, fill, intent, isCod, isQuiet, monthStart, STARTER, waPhone } from "./cod.ts";

test("waPhone normalizes Pakistani numbers", () => {
  assert.equal(waPhone("0300 1234567"), "923001234567");
  assert.equal(waPhone("+92 300-1234567"), "923001234567");
  assert.equal(waPhone("00923001234567"), "923001234567");
  assert.equal(waPhone("3001234567"), "923001234567");
  assert.equal(waPhone("+44 7700 900123"), "447700900123");
  assert.equal(waPhone("12345"), null);
  assert.equal(waPhone(null), null);
});

test("intent reads English, Roman Urdu and Urdu replies", () => {
  for (const t of ["1", "Yes", "haan", "Ji theek hai", "ok 👍", "ہاں", "۱"]) assert.equal(intent(t), "yes", t);
  for (const t of ["2", "no", "Nahi chahiye", "cancel kar do", "نہیں", "۲"]) assert.equal(intent(t), "no", t);
  for (const t of ["STOP", "stop please"]) assert.equal(intent(t), "stop", t);
  assert.equal(intent("start"), "start");
  for (const t of ["", "kab milega?", "ji nahi", "10"]) assert.equal(intent(t), "unknown", t);
});

test("isCod matches COD gateway names", () => {
  assert.equal(isCod(["Cash on Delivery (COD)"]), true);
  assert.equal(isCod(["COD"]), true);
  assert.equal(isCod(["shopify_payments"]), false);
  assert.equal(isCod([]), false);
});

test("isQuiet uses Pakistan time and wraps midnight", () => {
  const pk = (h: number) => new Date(Date.UTC(2026, 0, 1, (h + 19) % 24)); // UTC = PKT - 5
  assert.equal(isQuiet(pk(23), 22, 9), true);
  assert.equal(isQuiet(pk(3), 22, 9), true);
  assert.equal(isQuiet(pk(9), 22, 9), false);
  assert.equal(isQuiet(pk(15), 22, 9), false);
  assert.equal(isQuiet(pk(15), 9, 9), false);
});

test("fill drops the gap when the customer name is missing", () => {
  assert.match(fill("en", "ask", { customer: "", order: "#1001", total: "PKR 2500", store: "Shop" }), /^Hi, thank you for your order #1001 \(PKR 2500\) from Shop/);
  assert.match(fill("xx", "confirmed", { order: "#1" }), /^Thank you/);
});

test("monthStart is the 1st of the month in Pakistan time", () => {
  // 30 Nov 20:00 UTC is already 1 Dec 01:00 in Karachi
  assert.equal(monthStart(new Date("2026-11-30T20:00:00Z")).toISOString(), "2026-11-30T19:00:00.000Z");
  assert.equal(monthStart(new Date("2026-12-14T12:00:00Z")).toISOString(), "2026-11-30T19:00:00.000Z");
  assert.equal(monthStart(new Date("2026-11-30T18:00:00Z")).toISOString(), "2026-10-31T19:00:00.000Z");
});

test("cartLink rebuilds the cart from variants", () => {
  const items = [{ variant_id: 11, quantity: 2 }, { variant_id: 22, quantity: null }, { variant_id: null, quantity: 1 }];
  assert.equal(cartLink("a.myshopify.com", items), "https://a.myshopify.com/cart/11:2,22:1");
  assert.equal(cartLink("a.myshopify.com", []), "https://a.myshopify.com/cart");
});

test("Starter limits match the plan", () => {
  assert.deepEqual([STARTER.name, STARTER.cartsPerMonth, STARTER.broadcastRecipients], ["Starter", 100, 250]);
});

test("every message exists in all three languages and fills its variables", () => {
  const vars = { customer: "Ali", order: "#1001", total: "PKR 2500", store: "Shop", url: "https://x/cart", tracking: "" };
  for (const key of ["ask", "cart", "outForDelivery", "delivered", "attempted", "shipped", "received"] as const) {
    for (const lang of ["en", "roman", "ur"]) {
      const text = fill(lang, key, vars);
      assert.ok(!/\{\w+\}/.test(text), `${key}/${lang} left a placeholder`);
      assert.ok(text.includes("Shop"), `${key}/${lang} names the store`);
    }
  }
  assert.match(fill("roman", "cart", vars), /https:\/\/x\/cart/);
  assert.match(fill("en", "stopFooter", {}), /STOP/);
});
