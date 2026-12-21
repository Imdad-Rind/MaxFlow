// MaxFlow server logic: WhatsApp gateway calls (Evolution API), COD state machine, outbox scheduler and gateway webhooks.
import crypto from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import type { Cart, CodOrder, Shipment, Shop } from "@prisma/client";
import db from "./db.server";
import { authenticate, unauthenticated } from "./shopify.server";
import { alertDue, fill, inbound, intent, isMuted, isQuiet, monthStart, offerConsent, oldBackups, sendsPerTick, STARTER, waPhone, type MessageKey } from "./cod";
import { canTrack, COURIERS, courierOf } from "./courier";
import { classify, type Stage } from "./stage";

const EVOLUTION = process.env.EVOLUTION_URL || "http://localhost:8080";
const TAGS: Record<string, string> = {
  CONFIRMED: "MaxFlow confirmed",
  CANCELLED: "MaxFlow cancelled",
  NO_REPLY: "MaxFlow no reply",
  REVIEW: "MaxFlow needs review",
};

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Every store's WhatsApp session runs in MaxFlow's own Evolution API server (EVOLUTION_URL, EVOLUTION_API_KEY).
// Merchants only scan a QR code and never see instance names or keys.
async function evo(path: string, body?: Record<string, unknown>, method = body ? "POST" : "GET") {
  try {
    const res = await fetch(EVOLUTION + path, {
      method,
      headers: { "Content-Type": "application/json", apikey: process.env.EVOLUTION_API_KEY ?? "" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20_000), // creating an instance waits ~5 s for its first QR code
    });
    return { status: res.status, json: await res.json().catch(() => ({})) };
  } catch (e) {
    return { status: 0, json: { message: String(e) } };
  }
}

const ok = (r: { status: number }) => r.status >= 200 && r.status < 300;
const inst = (s: Shop) => encodeURIComponent(s.waInstance);
const gatewayState = async (s: Shop) => (await evo(`/instance/connectionState/${inst(s)}`)).json?.instance?.state as string | undefined;

// --- The store's WhatsApp connection (one Evolution instance per store) ---
type WhatsApp = { status: string; phone: string; qr: string };

// Live status for the dashboard. Evolution's states: open = linked, connecting = waiting for the scan, close = not linked.
// While waiting for the scan, includes the QR code as a data URI.
export async function whatsappStatus(s: Shop): Promise<WhatsApp> {
  if (!s.waInstance) return { status: "NONE", phone: "", qr: "" };
  const r = await evo(`/instance/connectionState/${inst(s)}`);
  if (r.status === 404) {
    // the instance is gone from the gateway: start over
    await db.shop.update({ where: { shop: s.shop }, data: { waInstance: "", waWebhookUrl: "" } });
    return { status: "NONE", phone: "", qr: "" };
  }
  if (!ok(r)) console.error("MaxFlow connectionState", s.shop, r.status, r.json);
  const state = r.json?.instance?.state;
  if (state === "open") {
    const info = await evo(`/instance/fetchInstances?instanceName=${inst(s)}`);
    return { status: "WORKING", phone: String(info.json?.[0]?.ownerJid ?? "").split("@")[0] || s.whatsappPhone, qr: "" };
  }
  if (state === "connecting") {
    const q = (await evo(`/instance/connect/${inst(s)}`)).json?.base64;
    return { status: "SCAN_QR_CODE", phone: s.whatsappPhone, qr: typeof q === "string" && q.startsWith("data:image/") ? q : "" };
  }
  return { status: state ? "DISCONNECTED" : "UNKNOWN", phone: s.whatsappPhone, qr: "" };
}

// Creates the store's instance on first connect, asks for a new QR code when it's unlinked, and registers our webhook.
// Returns an error message or null.
export async function connectWhatsapp(s: Shop, phone: string) {
  s = await db.shop.update({ where: { shop: s.shop }, data: { whatsappPhone: phone } });
  if (!s.waInstance) {
    const name = `maxflow-${crypto.randomBytes(6).toString("hex")}`;
    const r = await evo("/instance/create", {
      instanceName: name,
      integration: "WHATSAPP-BAILEYS",
      qrcode: true,
      groupsIgnore: true, // the merchant's group chats never reach MaxFlow
      syncFullHistory: false,
      readMessages: false,
      alwaysOnline: false,
      rejectCall: false,
    });
    if (r.json?.instance?.instanceName !== name) {
      console.error("MaxFlow instance/create", s.shop, r.status, r.json);
      return "WhatsApp couldn't be connected right now. Please try again in a few minutes.";
    }
    s = await db.shop.update({ where: { shop: s.shop }, data: { waInstance: name } });
  } else if ((await gatewayState(s)) === "close") {
    await evo(`/instance/connect/${inst(s)}`); // starts a new QR code
  }
  await syncWebhook(s, true);
  return null;
}

// Unlinks the merchant's phone; the instance stays so they can scan again.
export const disconnectWhatsapp = (s: Shop) => evo(`/instance/logout/${inst(s)}`, undefined, "DELETE");

// On uninstall: remove the store's instance from the gateway.
export async function deleteWhatsapp(s: Shop) {
  if (!s.waInstance) return;
  const r = await evo(`/instance/delete/${inst(s)}`, undefined, "DELETE");
  if (!ok(r) && r.status !== 404) console.error("MaxFlow instance/delete", s.shop, r.status, r.json);
}

// --- Sending ---
type Out = { phone: string; body: string; imageUrl?: string | null; orderId?: string | null };

// Sends now and logs the result. If the gateway can't be reached, the message stays "queued" for the scheduler.
export async function send(s: Shop, m: Out, rowId?: string): Promise<"sent" | "failed" | "queued"> {
  const r = m.imageUrl
    ? await evo(`/message/sendMedia/${inst(s)}`, {
        number: m.phone,
        mediatype: "image",
        mimetype: /\.png(\?|$)/i.test(m.imageUrl) ? "image/png" : "image/jpeg",
        media: m.imageUrl,
        fileName: "product.jpg",
        caption: m.body,
      })
    : await evo(`/message/sendText/${inst(s)}`, { number: m.phone, text: m.body });

  const sent = ok(r);
  const data =
    r.status === 0
      ? { status: "queued" }
      : {
          status: sent ? "sent" : "failed",
          waId: sent ? (r.json?.key?.id ?? null) : null,
          // for us; the dashboard doesn't show it
          error: sent ? null : `${r.status} ${JSON.stringify(r.json?.response?.message ?? r.json?.message ?? "")}`.slice(0, 300),
        };
  if (rowId) await db.message.update({ where: { id: rowId }, data });
  else await db.message.create({ data: { shop: s.shop, phone: m.phone, direction: "out", body: m.body, imageUrl: m.imageUrl, orderId: m.orderId, ...data } });
  return data.status as "sent" | "failed" | "queued";
}

// Queues a proactive message (sent by the scheduler outside quiet hours). `key` makes Shopify webhook retries harmless.
export async function queue(s: Shop, m: Out & { key: string }) {
  try {
    await db.message.create({ data: { shop: s.shop, direction: "out", status: "queued", ...m } });
  } catch (e) {
    if ((e as { code?: string }).code !== "P2002") throw e; // P2002 = already queued
  }
}

const say = (s: Shop, key: MessageKey, o: { name: string; customer?: string; total?: string }, extra = {}) =>
  fill(s.language, key, { store: s.storeName, order: o.name, customer: o.customer, total: o.total, ...extra }, s.texts);

// --- Shopify ---
async function shopifyAdmin(shop: string) {
  return (await unauthenticated.admin(shop)).admin;
}

// Billing gate for every app page and action. The public app uses Shopify's managed pricing: Shopify shows the plans,
// runs the trial and charges, so without an active subscription MaxFlow opens Shopify's plan page. Development stores
// are free (the plan is set "free for partners and developers"). SKIP_BILLING=true: our own custom-distribution app,
// which can't bill through Shopify. Never set it on the public app.
// The store's row, created on first open. App pages load in parallel, so a racing request may create it first.
type Admin = Awaited<ReturnType<typeof authenticate.admin>>["admin"];

// The store's name, time zone, currency and country, as Shopify has them now.
type StoreDetails = { storeName?: string; timezone?: string; currency?: string; country?: string };
async function storeDetails(admin: Admin): Promise<{ details: StoreDetails; partnerDevelopment: boolean; appHandle?: string }> {
  const res = await admin.graphql(`#graphql
    query maxflowShop {
      shop { name ianaTimezone currencyCode shopAddress { countryCodeV2 } plan { partnerDevelopment } }
      currentAppInstallation { app { handle } }
    }`);
  const data = (await res.json()).data;
  const shop = data?.shop;
  if (!shop) return { details: {}, partnerDevelopment: false };
  const details = { storeName: shop.name, timezone: shop.ianaTimezone, currency: shop.currencyCode, country: shop.shopAddress?.countryCodeV2 ?? "PK" };
  return { details, partnerDevelopment: !!shop.plan?.partnerDevelopment, appHandle: data?.currentAppInstallation?.app?.handle };
}

export async function shopRow({ admin, session }: Awaited<ReturnType<typeof authenticate.admin>>) {
  const found = await db.shop.findUnique({ where: { shop: session.shop } });
  if (found) return found;
  const { details } = await storeDetails(admin);
  const language = !details.country || details.country === "PK" ? "roman" : "en"; // Roman Urdu suits Pakistan; elsewhere English
  await db.shop.create({ data: { shop: session.shop, ...details, language, webhookSecret: crypto.randomBytes(24).toString("hex") } }).catch(() => null);
  return db.shop.findUniqueOrThrow({ where: { shop: session.shop } });
}

// The gate for every app page and action: checks the subscription, and keeps the store's details current.
export async function requirePlan(request: Request) {
  const ctx = await authenticate.admin(request);
  await shopRow(ctx);
  const { details, partnerDevelopment, appHandle } = await storeDetails(ctx.admin);
  await db.shop.updateMany({ where: { shop: ctx.session.shop }, data: details });
  if (process.env.SKIP_BILLING === "true") {
    await db.shop.updateMany({ where: { shop: ctx.session.shop }, data: { plan: STARTER.name } });
    return ctx;
  }
  const { hasActivePayment, appSubscriptions } = await ctx.billing.check();
  if (!hasActivePayment && !partnerDevelopment) {
    const store = ctx.session.shop.replace(".myshopify.com", "");
    throw ctx.redirect(`https://admin.shopify.com/store/${store}/charges/${appHandle}/pricing_plans`, { target: "_top" });
  }
  await db.shop.updateMany({ where: { shop: ctx.session.shop }, data: { plan: appSubscriptions[0]?.name ?? STARTER.name } });
  return ctx;
}

async function finish(s: Shop, o: CodOrder, state: "CONFIRMED" | "CANCELLED" | "NO_REPLY" | "REVIEW", reply?: MessageKey) {
  // Only from the state we read: a second quick reply ("1" then "2") or the scheduler can't close the order twice.
  const { count } = await db.codOrder.updateMany({ where: { id: o.id, state: o.state }, data: { state, nextAt: null } });
  if (!count) return;
  if (reply) await send(s, { phone: o.phone, body: say(s, reply, o), orderId: o.id });
  try {
    const admin = await shopifyAdmin(s.shop);
    if (state === "CANCELLED" && s.autoCancel) {
      const res = await admin.graphql(
        `#graphql
        mutation maxflowCancel($id: ID!) {
          orderCancel(orderId: $id, reason: CUSTOMER, restock: true, notifyCustomer: false, staffNote: "Cancelled via WhatsApp (MaxFlow)") {
            orderCancelUserErrors { message }
          }
        }`,
        { variables: { id: o.id } },
      );
      const errors = (await res.json()).data?.orderCancel?.orderCancelUserErrors;
      if (errors?.length) console.error("MaxFlow cancel", o.name, errors);
    }
    const res = await admin.graphql(
      `#graphql
      mutation maxflowTag($id: ID!, $tags: [String!]!) {
        tagsAdd(id: $id, tags: $tags) { userErrors { message } }
      }`,
      { variables: { id: o.id, tags: [TAGS[state]] } },
    );
    const errors = (await res.json()).data?.tagsAdd?.userErrors;
    if (errors?.length) console.error("MaxFlow tag", o.name, errors);
  } catch (e) {
    console.error("MaxFlow Shopify update failed", o.name, e);
  }
}

// --- Scheduler: COD asks, reminders, expiry, and the outbox ---
const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000);
// Bursts from a QR-linked number get it banned, so proactive messages go out one at a time, `sendGap` seconds apart
// (the merchant's setting) with ±30% randomness. Replies to a customer who just wrote go out right away.
const pause = (s: Shop) => new Promise((r) => setTimeout(r, s.sendGap * (700 + Math.random() * 600)));
let running = false;

export async function tick() {
  if (running) return;
  running = true;
  try {
    const shops = await db.shop.findMany({ where: { waInstance: { not: "" }, plan: { not: "" } } });
    // Each store sends from its own WhatsApp number, so their pauses run side by side.
    await Promise.all(
      shops.map((s) =>
        syncWebhook(s) // no gateway call unless our webhook URL changed
          .then(() => alertIfDown(s))
          .then(() => tickShop(s))
          .catch((e) => console.error("MaxFlow tick", s.shop, e)),
      ),
    );
    if (Date.now() - purgedAt > DAY_MS) {
      purgedAt = Date.now();
      await purge().catch((e) => console.error("MaxFlow purge", e));
    }
  } finally {
    running = false;
  }
}

// Retention, as promised in the privacy policy and docs/Security and data protection policy.md: the message log,
// COD orders, parcels and carts are deleted after 90 days, pre-deploy database copies after 30. Runs once a day.
let purgedAt = 0;
const KEEP_DAYS = 90;
const BACKUP_DAYS = 30;
async function purge() {
  const before = new Date(Date.now() - KEEP_DAYS * DAY_MS);
  const counts = await db.$transaction([
    db.message.deleteMany({ where: { createdAt: { lt: before } } }),
    db.codOrder.deleteMany({ where: { updatedAt: { lt: before } } }),
    db.shipment.deleteMany({ where: { updatedAt: { lt: before } } }),
    db.cart.deleteMany({ where: { updatedAt: { lt: before } } }),
  ]);
  const dir = path.dirname((process.env.DATABASE_URL ?? "").replace(/^file:/, ""));
  const backups = oldBackups(await readdir(dir).catch(() => []), new Date(), BACKUP_DAYS);
  for (const f of backups) await rm(path.join(dir, f));
  console.log("MaxFlow purge: deleted", counts.map((c) => c.count).join("/"), "messages/orders/parcels/carts,", backups.length, "backups");
}

// How a merchant reaches us: WhatsApp (SUPPORT_WHATSAPP, e.g. 923001234567) with a message naming their store, or
// email until that's set.
export function supportLink(shop: string) {
  const number = (process.env.SUPPORT_WHATSAPP ?? "").replace(/\D/g, "");
  return number
    ? `https://wa.me/${number}?text=${encodeURIComponent(`Hi MaxFlow support, I need help with my store ${shop}.`)}`
    : `mailto:hello@maxfloww.cloud?subject=${encodeURIComponent(`MaxFlow help: ${shop}`)}`;
}

// Emails the merchant once their WhatsApp has been unlinked for 5 minutes, so they re-link before customers notice.
// The gateway tells us about the disconnect (connection.update in handleWhatsapp), so this only reads our database.
// Messages wait meanwhile and go out after re-linking. Needs RESEND_API_KEY and ALERT_FROM; without them it only logs.
async function alertIfDown(s: Shop) {
  if (!alertDue(s.waDownAt, s.waAlerted)) return;
  await db.shop.update({ where: { shop: s.shop }, data: { waAlerted: true } }); // once, even if sending fails
  const res = await (await shopifyAdmin(s.shop)).graphql(`#graphql
    query maxflowShopEmail { shop { email name } }`);
  const shop = (await res.json()).data?.shop;
  const { RESEND_API_KEY: key, ALERT_FROM: from } = process.env;
  if (!shop?.email || !key || !from) return console.warn("MaxFlow: WhatsApp unlinked, no alert email sent", s.shop);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: shop.email,
      subject: `${shop.name}: your WhatsApp is disconnected from MaxFlow`,
      text:
        `Your store's WhatsApp number was unlinked from MaxFlow, so order and shipping messages are waiting.\n\n` +
        `Nothing is lost. Open MaxFlow in your Shopify admin and scan the QR code again, and the waiting messages go out:\n` +
        `https://admin.shopify.com/store/${s.shop.replace(".myshopify.com", "")}/apps\n\n` +
        `On your phone, check that WhatsApp is open and online, and that MaxFlow is still listed under Linked devices.\n\n` +
        `Need help? Contact MaxFlow support: ${supportLink(s.shop)}`,
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch((e: unknown) => new Response(String(e), { status: 599 }));
  if (!r.ok) console.error("MaxFlow disconnect email", s.shop, r.status, await r.text());
}

async function tickShop(s: Shop) {
  if (isQuiet(new Date(), s.quietStart, s.quietEnd, s.timezone)) return;

  const budget = sendsPerTick(s.sendGap);
  let sent = 0;
  const paced = async (m: Out, rowId?: string) => {
    if (sent++) await pause(s);
    return send(s, m, rowId);
  };
  const due = await db.codOrder.findMany({
    where: { shop: s.shop, state: { in: ["PENDING", "AWAITING"] }, nextAt: { lte: new Date() } },
    orderBy: { nextAt: "asc" },
    take: budget,
  });
  const carts = await db.cart.findMany({ where: { shop: s.shop, state: "WAITING", sendAt: { lte: new Date() } }, take: 20 });
  await trackShipments(s).catch((e) => console.error("MaxFlow tracking", s.shop, e)); // queues stage messages
  const queuedCount = await db.message.count({ where: { shop: s.shop, status: "queued" } });
  if (!due.length && !carts.length && !queuedCount) return;
  // Disconnected phone: keep everything waiting instead of failing it; it goes out once the merchant reconnects.
  if ((await gatewayState(s)) !== "open") return;

  // Order messages go to every customer who ordered; STOP only stops offers (carts, broadcasts).
  for (const o of due) {
    if (o.state === "PENDING") {
      const r = await paced({ phone: o.phone, body: say(s, "ask", o), imageUrl: o.imageUrl, orderId: o.id });
      await db.codOrder.update({
        where: { id: o.id },
        data: r === "failed" ? { state: "FAILED", nextAt: null } : { state: "AWAITING", nextAt: hoursFromNow(s.reminderHours) },
      });
      if (r === "queued") return; // gateway unreachable: try again next tick
    } else if (!o.reminded) {
      const r = await paced({ phone: o.phone, body: say(s, "reminder", o), orderId: o.id });
      await db.codOrder.update({ where: { id: o.id }, data: { reminded: true, nextAt: hoursFromNow(s.expireHours) } });
      if (r === "queued") return;
    } else if (s.autoCancel) {
      await finish(s, o, "CANCELLED", "expired");
    } else {
      await finish(s, o, "NO_REPLY");
    }
  }

  for (const c of carts) await recoverCart(s, c);

  // Order updates go before broadcast messages, within this minute's pace.
  const left = budget - sent;
  if (left <= 0) return;
  const where = { shop: s.shop, status: "queued" };
  const queued = [
    ...(await db.message.findMany({ where: { ...where, orderId: { not: null } }, orderBy: { createdAt: "asc" }, take: left })),
    ...(await db.message.findMany({ where: { ...where, orderId: null }, orderBy: { createdAt: "asc" }, take: left })),
  ].slice(0, left);
  for (const m of queued) if ((await paced(m, m.id)) === "queued") return;
}

// --- Shipments: shipped, then each delivery stage, as in our WooCommerce plugin ---
// The merchant's courier API keys, encrypted with a key derived from the app secret.
const KEYS_KEY = crypto.createHash("sha256").update(`maxflow-couriers:${process.env.SHOPIFY_API_SECRET ?? ""}`).digest();
type CourierKeys = Record<string, Record<string, string>>;

export function sealKeys(keys: CourierKeys) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", KEYS_KEY, iv);
  const data = Buffer.concat([c.update(JSON.stringify(keys)), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

export function courierKeys(s: Shop): CourierKeys {
  if (!s.courierKeys) return {};
  try {
    const [iv, tag, data] = s.courierKeys.split(".").map((p) => Buffer.from(p, "base64"));
    const d = crypto.createDecipheriv("aes-256-gcm", KEYS_KEY, iv);
    d.setAuthTag(tag);
    return JSON.parse(Buffer.concat([d.update(data), d.final()]).toString());
  } catch {
    return {}; // the app secret changed: the merchant enters the keys again
  }
}

const TRACK_EVERY_HOURS = 2; // ponytail: one pace for every courier; make it a setting if a courier rate-limits us
const TRACK_DAYS = 90; // the plugin's default: stop asking the courier after this
const WAIT_FOR_TRACKING_MS = 30 * 60_000; // a fulfillment without a tracking number usually gets one within minutes
const DAY_MS = 86_400_000;
const STAGE_MESSAGE: Partial<Record<Stage | "shipped", MessageKey>> = {
  shipped: "shipped",
  picked_up: "pickedUp",
  at_destination: "atDestination",
  out_for_delivery: "outForDelivery",
  attempted: "attempted",
  undelivered: "undelivered",
  delivered: "delivered",
};
const RANK: Record<string, number> = { "": -1, shipped: 0, picked_up: 1, at_destination: 2, out_for_delivery: 3, attempted: 3, undelivered: 4, delivered: 5, returned: 5, cancelled: 5 };
const FINAL = ["delivered", "returned", "cancelled"];

// Creates or refreshes a parcel from Shopify, which has its courier, tracking number and link. Null = nothing to message.
export async function syncShipment(shop: string, id: string): Promise<Shipment | null> {
  const res = await (await shopifyAdmin(shop)).graphql(
    `#graphql
    query maxflowFulfillment($id: ID!) {
      fulfillment(id: $id) {
        status
        trackingInfo(first: 1) { company number url }
        order {
          id
          name
          phone
          totalOutstandingSet { shopMoney { amount currencyCode } }
          shippingAddress { phone city }
          billingAddress { phone }
          customer { defaultPhoneNumber { phoneNumber } }
        }
      }
    }`,
    { variables: { id } },
  );
  const f = (await res.json()).data?.fulfillment;
  if (!f?.order) return null;
  if (["CANCELLED", "ERROR", "FAILURE"].includes(f.status)) {
    await db.shipment.updateMany({ where: { id }, data: { done: true, checkAt: null } });
    return null;
  }
  const o = f.order;
  const phone = waPhone(o.phone || o.shippingAddress?.phone || o.billingAddress?.phone || o.customer?.defaultPhoneNumber?.phoneNumber, (await db.shop.findUnique({ where: { shop } }))?.country);
  if (!phone) return null;
  const t = f.trackingInfo?.[0] ?? {};
  const owed = o.totalOutstandingSet?.shopMoney;
  const tracking = { company: t.company ?? "", courier: courierOf(t.company, t.url), cn: t.number ?? "", url: t.url ?? "", checkAt: new Date() };
  return db.shipment.upsert({
    where: { id },
    update: tracking, // the courier app may add or change the tracking number later
    create: {
      id,
      shop,
      orderId: o.id,
      order: o.name,
      phone,
      city: o.shippingAddress?.city ?? "",
      pay: owed && Number(owed.amount) > 0 ? `${owed.currencyCode} ${owed.amount}` : "",
      ...tracking,
    },
  });
}

function shipmentText(s: Shop, sh: Shipment, key: MessageKey) {
  // Only what the courier app put on the Shopify parcel: works the same for every courier.
  const lines = [sh.company && `Courier: ${sh.company}`, sh.cn && `Tracking: ${sh.cn}`, sh.url].filter(Boolean);
  return fill(s.language, key, {
    order: sh.order,
    store: s.storeName,
    city: sh.city || fill(s.language, "yourCity", {}),
    tracking: lines.length ? `\n\n${lines.join("\n")}` : "",
    pay: fill(s.language, sh.pay ? "payCash" : "payPaid", { amount: sh.pay }),
  }, s.texts);
}

// Stages only move forward, except out for delivery and attempted, which can alternate (the rider tries again).
const repeats = (stage: string) => stage === "out_for_delivery" || stage === "attempted";
const moves = (from: string, to: string) => !!to && !FINAL.includes(from) && (RANK[to] > RANK[from] || (repeats(to) && to !== from));

// Moves a parcel forward and queues the stage's message. Each stage is messaged once; out for delivery and attempted
// at most once a day each.
export async function advance(s: Shop, sh: Shipment, stage: Stage | "shipped" | "") {
  if (!stage || !moves(sh.stage, stage)) return;
  const again = repeats(stage);
  const { count } = await db.shipment.updateMany({ where: { id: sh.id, stage: sh.stage }, data: { stage, done: FINAL.includes(stage) } });
  if (!count) return; // another update moved it first
  const key = STAGE_MESSAGE[stage];
  if (!key || isMuted(s.muted, key)) return; // returned and cancelled: the customer already knows; or turned off
  const day = again ? `:${new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10)}` : "";
  await queue(s, { phone: sh.phone, body: shipmentText(s, sh, key), orderId: sh.orderId, key: `${stage}:${sh.id}${day}` });
}

// The gap-filler writes what it finds to Shopify as a delivery event, as a courier app would: the merchant sees it on
// the order, the customer on Shopify's order status page, and the WhatsApp message goes out from the event's webhook
// (webhooks.fulfillment_events.create.tsx), the same as for every courier app. The courier's status text goes in the
// event's message.
const EVENT_STATUS: Partial<Record<Stage, string>> = {
  picked_up: "CARRIER_PICKED_UP",
  at_destination: "IN_TRANSIT", // Shopify has no "reached your city"; the webhook reads it back from the message
  out_for_delivery: "OUT_FOR_DELIVERY",
  attempted: "ATTEMPTED_DELIVERY",
  undelivered: "FAILURE", // read back from the message as "coming back"
  delivered: "DELIVERED",
};

async function postEvent(shop: string, sh: Shipment, stage: Stage, message: string) {
  const status = EVENT_STATUS[stage];
  if (!status) return false; // returned and cancelled have no Shopify event
  try {
    const res = await (await shopifyAdmin(shop)).graphql(
      `#graphql
      mutation maxflowTrackingEvent($event: FulfillmentEventInput!) {
        fulfillmentEventCreate(fulfillmentEvent: $event) {
          fulfillmentEvent { id }
          userErrors { message }
        }
      }`,
      { variables: { event: { fulfillmentId: sh.id, status, message: message.slice(0, 255) } } },
    );
    const r = (await res.json()).data?.fulfillmentEventCreate;
    if (r?.fulfillmentEvent?.id) return true;
    console.error("MaxFlow fulfillment event", sh.order, r?.userErrors);
  } catch (e) {
    console.error("MaxFlow fulfillment event", sh.order, e); // e.g. the store hasn't approved write_fulfillments yet
  }
  return false;
}

// Sends the shipped message from Shopify's parcel data. Then, only for parcels whose courier app never reports
// delivery statuses to Shopify, the gap-filler asks the courier every few hours (courier.ts) and writes the answer
// into Shopify. It never messages the customer itself.
async function trackShipments(s: Shop) {
  const keys = courierKeys(s);
  const due = await db.shipment.findMany({ where: { shop: s.shop, done: false, checkAt: { lte: new Date() } }, orderBy: { checkAt: "asc" }, take: 10 });
  for (let sh of due) {
    const age = Date.now() - sh.createdAt.getTime();
    if (sh.stage === "" && !sh.cn && age < WAIT_FOR_TRACKING_MS) {
      await db.shipment.update({ where: { id: sh.id }, data: { checkAt: new Date(sh.createdAt.getTime() + WAIT_FOR_TRACKING_MS) } });
      continue;
    }
    if (sh.stage === "") {
      await advance(s, sh, "shipped");
      sh = await db.shipment.findUniqueOrThrow({ where: { id: sh.id } });
    }
    const trackable = !!sh.cn && !sh.reported && canTrack(sh.courier, keys) && age < TRACK_DAYS * DAY_MS;
    if (trackable) {
      const status = await COURIERS[sh.courier].track(sh.cn, keys[sh.courier] ?? {});
      if (status && status !== sh.status) {
        await db.shipment.update({ where: { id: sh.id }, data: { status } }); // before posting: the webhook matches it
        const stage = classify(status, sh.city);
        if (stage && moves(sh.stage, stage)) {
          if (!EVENT_STATUS[stage]) await advance(s, sh, stage); // returned or cancelled: no Shopify status, no message
          else if (!(await postEvent(s.shop, sh, stage, status)))
            await db.shipment.update({ where: { id: sh.id }, data: { status: sh.status } }); // not written: ask again next round
        }
      }
    }
    await db.shipment.update({
      where: { id: sh.id },
      data: trackable ? { checkAt: hoursFromNow(TRACK_EVERY_HOURS) } : { checkAt: null, ...(age >= TRACK_DAYS * DAY_MS ? { done: true } : {}) },
    });
  }
}

// --- Cart recovery and broadcasts: marketing, so only with the customer's consent in Shopify ---
async function customerConsent(shop: string, id?: string | null): Promise<ReturnType<typeof offerConsent>> {
  if (!id) return "none";
  try {
    const res = await (await shopifyAdmin(shop)).graphql(
      `#graphql
      query maxflowConsent($id: ID!) {
        customer(id: $id) { defaultPhoneNumber { whatsAppMarketingConsent { state } smsMarketingConsent { state } } }
      }`,
      { variables: { id } },
    );
    return offerConsent((await res.json()).data?.customer?.defaultPhoneNumber);
  } catch (e) {
    console.error("MaxFlow consent", shop, e);
    return "out"; // unknown: don't send an offer
  }
}

// STOP and START replies are saved as the customer's WhatsApp marketing consent in Shopify, the one record of who
// wants offers. A number with no Shopify customer has nothing to save; it only gets offers after opting in at checkout.
async function saveConsent(shop: string, phone: string, state: "SUBSCRIBED" | "UNSUBSCRIBED") {
  try {
    const admin = await shopifyAdmin(shop);
    const found = await admin.graphql(
      `#graphql
      query maxflowCustomerByPhone($q: String!) { customers(first: 1, query: $q) { nodes { id } } }`,
      { variables: { q: `phone:+${phone}` } },
    );
    const customerId = (await found.json()).data?.customers?.nodes?.[0]?.id;
    if (!customerId) return;
    const res = await admin.graphql(
      `#graphql
      mutation maxflowWhatsAppConsent($input: CustomerWhatsAppMarketingConsentUpdateInput!) {
        customerWhatsAppMarketingConsentUpdate(input: $input) { userErrors { message } }
      }`,
      { variables: { input: { customerId, whatsAppMarketingConsent: { state, ...(state === "SUBSCRIBED" ? { optInLevel: "SINGLE_OPT_IN" } : {}) } } } },
    );
    const errors = (await res.json()).data?.customerWhatsAppMarketingConsentUpdate?.userErrors;
    if (errors?.length) console.error("MaxFlow consent update", shop, errors);
  } catch (e) {
    console.error("MaxFlow consent update", shop, e); // e.g. the store hasn't approved write_customers yet
  }
}

async function productImage(shop: string, id?: string | null): Promise<string | null> {
  if (!id) return null;
  try {
    const res = await (await shopifyAdmin(shop)).graphql(
      `#graphql
      query maxflowProductImage($id: ID!) { product(id: $id) { featuredMedia { preview { image { url } } } } }`,
      { variables: { id } },
    );
    return (await res.json()).data?.product?.featuredMedia?.preview?.image?.url ?? null;
  } catch (e) {
    console.error("MaxFlow product image", shop, e);
    return null;
  }
}

// Cart reminders that count toward the monthly limit: queued or sent this month. A failed send doesn't use one up.
export const cartsUsed = (shop: string, since: Date) =>
  db.message.count({ where: { shop, key: { startsWith: "cart:" }, status: { not: "failed" }, createdAt: { gte: since } } });

async function recoverCart(s: Shop, c: Cart) {
  if (isMuted(s.muted, "cart")) return db.cart.update({ where: { token: c.token }, data: { state: "SKIPPED" } });
  // Over the limit: LIMIT (not SKIPPED), so Home can tell the merchant how many carts went without a reminder.
  if ((await cartsUsed(s.shop, monthStart(new Date(), s.timezone))) >= STARTER.cartsPerMonth)
    return db.cart.update({ where: { token: c.token }, data: { state: "LIMIT" } });
  const consent = await customerConsent(s.shop, c.customerId);
  const allowed = consent === "in" || (consent === "none" && c.smsConsent); // ticked "text me" at checkout, never said STOP
  if (!allowed) return db.cart.update({ where: { token: c.token }, data: { state: "SKIPPED" } });
  const body = fill(s.language, "cart", { customer: c.customer, store: s.storeName, total: c.total, url: c.url }, s.texts);
  await queue(s, { phone: c.phone, body, imageUrl: await productImage(s.shop, c.productId), key: `cart:${c.token}` });
  await db.cart.update({ where: { token: c.token }, data: { state: "SENT" } });
}

type Consent = Parameters<typeof offerConsent>[0];
type Audience = { nodes?: { defaultPhoneNumber?: (Consent & { phoneNumber?: string }) | null }[]; pageInfo?: { hasNextPage: boolean; endCursor: string | null } };

// Queues this month's broadcast for opted-in customers (Starter: once a month, capped). Returns the recipient count.
export async function broadcast(s: Shop, text: string) {
  const admin = await shopifyAdmin(s.shop);
  const people = new Set<string>();
  let after: string | null = null;
  for (let page = 0; page < 20 && people.size < STARTER.broadcastRecipients * 2; page++) {
    const res: Response = await admin.graphql(
      `#graphql
      query maxflowAudience($after: String) {
        customers(first: 250, after: $after, query: "phone:*") {
          nodes { defaultPhoneNumber { phoneNumber whatsAppMarketingConsent { state } smsMarketingConsent { state } } }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { variables: { after } },
    );
    const data: Audience | undefined = (await res.json()).data?.customers;
    for (const c of data?.nodes ?? []) {
      const phone = waPhone(c.defaultPhoneNumber?.phoneNumber, s.country);
      if (phone && offerConsent(c.defaultPhoneNumber) === "in") people.add(phone);
    }
    if (!data?.pageInfo?.hasNextPage) break;
    after = data.pageInfo.endCursor;
  }

  const recipients = [...people].slice(0, STARTER.broadcastRecipients);
  const month = new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 7); // Pakistan month, e.g. 2026-12
  const body = text.trim() + fill(s.language, "stopFooter", {});
  for (const phone of recipients) await queue(s, { phone, body, key: `broadcast:${s.shop}:${month}:${phone}` });
  await db.shop.update({ where: { shop: s.shop }, data: { broadcastAt: new Date(), broadcastCount: recipients.length } });
  void tick();
  return recipients.length;
}

// shortcut: in-process timer, fine for one long-running server; move to a cron or queue before running several instances.
const g = globalThis as { maxflowTimer?: ReturnType<typeof setInterval> };
clearInterval(g.maxflowTimer); // dev reloads replace the timer instead of stacking them
g.maxflowTimer = setInterval(() => tick().catch(console.error), 60_000);

// --- Gateway webhook registration and handling ---
// The gateway posts each store's events to its own URL, with the store's secret in a header.
export const WEBHOOK_SECRET_HEADER = "x-maxflow-secret";

// Registers our webhook with the gateway when the app URL, the instance or the event list changed. Failures are logged
// for us, not shown to merchants. Bump `v` when changing `events`, so every store re-registers on the next tick.
export async function syncWebhook(s: Shop, force = false) {
  const url = `${process.env.SHOPIFY_APP_URL}/webhooks/whatsapp/${s.shop}?v=2`;
  if (!s.waInstance || (!force && s.waWebhookUrl === url)) return;
  const r = await evo(`/webhook/set/${inst(s)}`, {
    webhook: {
      enabled: true,
      url,
      headers: { [WEBHOOK_SECRET_HEADER]: s.webhookSecret },
      byEvents: false,
      base64: false,
      events: ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "CONNECTION_UPDATE"],
    },
  });
  if (!ok(r)) return console.error("MaxFlow webhook/set", s.shop, r.status, r.json);
  await db.shop.update({ where: { shop: s.shop }, data: { waWebhookUrl: url } });
}

const ACK = ["sent", "delivered", "read"];

export async function handleWhatsapp(s: Shop, e: Parameters<typeof inbound>[0]) {
  // Linked again: clear the disconnect. Unlinked: start the 5-minute clock for the alert (alertIfDown).
  if (e.event === "connection.update") {
    const state = e.data?.state;
    if (state === "open" && (s.waDownAt || s.waAlerted)) await db.shop.update({ where: { shop: s.shop }, data: { waDownAt: null, waAlerted: false } });
    if (state === "close" && !s.waDownAt) await db.shop.update({ where: { shop: s.shop }, data: { waDownAt: new Date() } });
    return;
  }
  const m = inbound(e);
  if (!m) return;
  if ("ack" in m) {
    // receipts can arrive out of order: only move forward (sent -> delivered -> read)
    const before = { in: ACK.slice(0, ACK.indexOf(m.ack)) };
    await db.message.updateMany({ where: { shop: s.shop, waId: m.id, status: before }, data: { status: m.ack } });
    return;
  }

  const { phone, text, voice } = m;
  try {
    await db.message.create({ data: { shop: s.shop, phone, direction: "in", body: voice ? "[voice note]" : text, waId: m.id, status: "received" } });
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") return; // gateway retry of a message we already handled
    throw err;
  }

  const order = await db.codOrder.findFirst({ where: { shop: s.shop, phone, state: "AWAITING" }, orderBy: { createdAt: "desc" } });
  const i = voice ? "voice" : intent(text);

  if (i === "stop" || i === "start") {
    await saveConsent(s.shop, phone, i === "stop" ? "UNSUBSCRIBED" : "SUBSCRIBED");
    await send(s, { phone, body: say(s, i === "stop" ? "stopped" : "started", { name: "" }) });
    if (i === "stop" && order) await finish(s, order, "REVIEW"); // a person checks what they meant for this order
    return;
  }
  if (!order) return; // not in a COD conversation: leave the chat to the merchant

  if (i === "yes") return finish(s, order, "CONFIRMED", "confirmed");
  if (i === "no") return finish(s, order, "CANCELLED", "cancelled");
  if (order.unclear >= 1) return finish(s, order, "REVIEW", "review"); // second miss: hand off to a person
  await db.codOrder.update({ where: { id: order.id }, data: { unclear: { increment: 1 } } });
  await send(s, { phone, body: say(s, i === "voice" ? "voice" : "unclear", order), orderId: order.id });
}
