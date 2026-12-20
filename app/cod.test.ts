import { test } from "node:test";
import assert from "node:assert/strict";
import { alertDue, cartLink, customTexts, fill, inbound, intent, isCod, isMuted, isQuiet, monthStart, offerConsent, oldBackups, sendsPerTick, STARTER, waPhone } from "./cod.ts";

test("inbound reads Evolution API messages and read receipts", () => {
  const upsert = (key: object, message: object | null = { conversation: "haan" }) => ({ event: "messages.upsert", data: { key, message } });
  const pk = "923001234567@s.whatsapp.net";
  assert.deepEqual(inbound(upsert({ id: "A1", fromMe: false, remoteJid: pk })), { id: "A1", phone: "923001234567", text: "haan", voice: false });
  assert.deepEqual(inbound(upsert({ id: "A2", remoteJid: pk }, { extendedTextMessage: { text: "1" } })), { id: "A2", phone: "923001234567", text: "1", voice: false });
  assert.deepEqual(inbound(upsert({ id: "A3", remoteJid: pk }, { audioMessage: {} })), { id: "A3", phone: "923001234567", text: "", voice: true });
  // privacy id with the phone number alongside, and without it
  assert.equal((inbound(upsert({ id: "A4", remoteJid: "1234@lid", remoteJidAlt: pk })) as { phone: string }).phone, "923001234567");
  assert.equal(inbound(upsert({ id: "A5", remoteJid: "1234@lid" })), null);
  // our own messages, groups and statuses are ignored
  assert.equal(inbound(upsert({ id: "A6", fromMe: true, remoteJid: pk })), null);
  assert.equal(inbound(upsert({ id: "A7", remoteJid: "1203630@g.us" })), null);
  assert.equal(inbound(upsert({ id: "A8", remoteJid: "status@broadcast" })), null);
  assert.equal(inbound(upsert({ id: "A9", remoteJid: pk }, null))?.id, "A9");

  const update = (status: string, fromMe = true) => ({ event: "messages.update", data: { keyId: "B1", fromMe, status } });
  assert.deepEqual(inbound(update("SERVER_ACK")), { id: "B1", ack: "sent" });
  assert.deepEqual(inbound(update("DELIVERY_ACK")), { id: "B1", ack: "delivered" });
  assert.deepEqual(inbound(update("READ")), { id: "B1", ack: "read" });
  assert.equal(inbound(update("READ", false)), null);
  assert.equal(inbound(update("ERROR")), null);
  assert.equal(inbound({ event: "connection.update", data: {} }), null);
});

test("waPhone normalizes Pakistani numbers", () => {
  assert.equal(waPhone("0300 1234567"), "923001234567");
  assert.equal(waPhone("+92 300-1234567"), "923001234567");
  assert.equal(waPhone("00923001234567"), "923001234567");
  assert.equal(waPhone("3001234567"), "923001234567");
  assert.equal(waPhone("98765 43210", "IN"), "919876543210");
  assert.equal(waPhone("098765 43210", "IN"), "919876543210");
  assert.equal(waPhone("01712-345678", "BD"), "8801712345678");
  assert.equal(waPhone("+880 1712 345678", "PK"), "8801712345678"); // has its country code: the store's country doesn't matter
  assert.equal(waPhone("+44 7700 900123", "XX"), "447700900123");
  assert.equal(waPhone("07700 900123", "XX"), null); // local number from a country we don't know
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

test("isQuiet uses the store's time zone and wraps midnight", () => {
  const pk = (h: number) => new Date(Date.UTC(2026, 0, 1, (h + 19) % 24)); // UTC = PKT - 5
  assert.equal(isQuiet(pk(23), 22, 9), true);
  assert.equal(isQuiet(pk(3), 22, 9), true);
  assert.equal(isQuiet(pk(9), 22, 9), false);
  assert.equal(isQuiet(pk(15), 22, 9), false);
  assert.equal(isQuiet(pk(15), 9, 9), false);
  // 21:00 in Karachi is 21:30 in Kolkata and 22:00 in Dhaka
  assert.equal(isQuiet(pk(21), 22, 9, "Asia/Kolkata"), false);
  assert.equal(isQuiet(pk(21), 22, 9, "Asia/Dhaka"), true);
});

test("fill drops the gap when the customer name is missing", () => {
  assert.match(fill("en", "ask", { customer: "", order: "#1001", total: "PKR 2500", store: "Shop" }), /^Hi, thank you for your order #1001 \(PKR 2500\) from Shop/);
  assert.match(fill("xx", "confirmed", { order: "#1" }), /^Thank you/);
});

test("monthStart is the 1st of the month in the store's time zone", () => {
  // 30 Nov 20:00 UTC is already 1 Dec 01:00 in Karachi
  assert.equal(monthStart(new Date("2026-11-30T20:00:00Z")).toISOString(), "2026-11-30T19:00:00.000Z");
  assert.equal(monthStart(new Date("2026-12-14T12:00:00Z")).toISOString(), "2026-11-30T19:00:00.000Z");
  assert.equal(monthStart(new Date("2026-11-30T18:00:00Z")).toISOString(), "2026-10-31T19:00:00.000Z");
  assert.equal(monthStart(new Date("2026-12-14T12:00:00Z"), "Asia/Kolkata").toISOString(), "2026-11-30T18:30:00.000Z");
  assert.equal(monthStart(new Date("2026-12-14T12:00:00Z"), "Asia/Dhaka").toISOString(), "2026-11-30T18:00:00.000Z");
  assert.equal(monthStart(new Date("2026-07-14T12:00:00Z"), "Europe/London").toISOString(), "2026-06-30T23:00:00.000Z"); // summer time
});

test("oldBackups picks only pre-deploy copies past the cutoff", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const day = 86_400_000;
  const old = `backup-predeploy-${now.getTime() - 31 * day}.sqlite`;
  const recent = `backup-predeploy-${now.getTime() - 2 * day}.sqlite`;
  assert.deepEqual(oldBackups([old, recent, "maxflow.sqlite", "backup-predeploy-x.sqlite"], now, 30), [old]);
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
  const vars = { customer: "Ali", order: "#1001", total: "PKR 2500", store: "Shop", url: "https://x/cart", tracking: "", pay: "", city: "Lahore" };
  const keys = ["ask", "cart", "received", "shipped", "pickedUp", "atDestination", "outForDelivery", "attempted", "undelivered", "delivered"] as const;
  for (const key of keys) {
    for (const lang of ["en", "roman", "ur"]) {
      const text = fill(lang, key, vars);
      assert.ok(!/\{\w+\}/.test(text), `${key}/${lang} left a placeholder`);
      assert.ok(text.includes("Shop"), `${key}/${lang} names the store`);
    }
  }
  assert.match(fill("roman", "cart", vars), /https:\/\/x\/cart/);
  assert.match(fill("en", "stopFooter", {}), /STOP/);
  // order messages never carry STOP: it only stops offers
  for (const key of keys.filter((k) => k !== "cart")) for (const lang of ["en", "roman", "ur"]) assert.ok(!fill(lang, key, vars).includes("STOP"), `${key}/${lang}`);
});

test("a WhatsApp STOP (unsubscribed in Shopify) wins over SMS consent", () => {
  const c = (w?: string, sms?: string) => ({ whatsAppMarketingConsent: w ? { state: w } : null, smsMarketingConsent: sms ? { state: sms } : null });
  assert.equal(offerConsent(c("SUBSCRIBED")), "in");
  assert.equal(offerConsent(c(undefined, "SUBSCRIBED")), "in");
  assert.equal(offerConsent(c("UNSUBSCRIBED", "SUBSCRIBED")), "out");
  assert.equal(offerConsent(c("NOT_SUBSCRIBED", "NOT_SUBSCRIBED")), "none");
  assert.equal(offerConsent(null), "none");
});

test("a turned-off notification is muted, and only that one", () => {
  assert.equal(isMuted("pickedUp,cart", "pickedUp"), true);
  assert.equal(isMuted("pickedUp,cart", "shipped"), false);
  assert.equal(isMuted("", "shipped"), false); // default: everything on
});

test("messages per minute follow the gap and never burst", () => {
  assert.equal(sendsPerTick(10), 4); // default: one every ~10 seconds
  assert.equal(sendsPerTick(5), 9);
  assert.equal(sendsPerTick(60), 1); // a gap over a minute still sends one a minute
  assert.equal(sendsPerTick(0), 45); // a bad value can't divide by zero
});

test("the merchant's own text replaces ours, per language, and a cart reminder keeps STOP", () => {
  const texts = JSON.stringify({ "shipped:en": "Hey {customer}, {order} is on its way!", "cart:en": "Come back: {url}" });
  assert.equal(fill("en", "shipped", { customer: "Ali", order: "#7" }, texts), "Hey Ali, #7 is on its way!");
  assert.match(fill("roman", "shipped", { order: "#7", store: "S" }, texts), /Khushkhabri/); // no roman text: ours
  assert.match(fill("en", "cart", { url: "https://x" }, texts), /^Come back: https:\/\/x\n\nReply STOP/);
  assert.deepEqual(customTexts("not json"), {});
});

test("a disconnect alert is due once, only after 5 minutes unlinked", () => {
  const now = new Date("2026-12-18T10:00:00Z");
  const ago = (m: number) => new Date(now.getTime() - m * 60_000);
  assert.equal(alertDue(null, false, now), false); // linked
  assert.equal(alertDue(ago(2), false, now), false); // a short blip
  assert.equal(alertDue(ago(5), false, now), true);
  assert.equal(alertDue(ago(30), true, now), false); // already emailed, or disconnected on purpose
});
