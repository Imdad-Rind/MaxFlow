// MaxFlow server logic: WAWP calls, COD state machine, outbox scheduler and WAWP webhook handling.
import crypto from "node:crypto";
import type { Cart, CodOrder, Shop } from "@prisma/client";
import db from "./db.server";
import { authenticate, unauthenticated } from "./shopify.server";
import { fill, intent, isQuiet, monthStart, STARTER, waPhone, type MessageKey } from "./cod";

const WAWP = process.env.WAWP_URL || "https://api.wawp.net/v2"; // tests point this at a local mock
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

// All stores run under MaxFlow's own WAWP account (WAWP_ACCESS_TOKEN). Merchants never see WAWP or its credentials.
async function wawp(s: Shop | null, path: string, body: Record<string, unknown> = {}, method = "POST") {
  try {
    const res = await fetch(WAWP + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ access_token: process.env.WAWP_ACCESS_TOKEN, ...(s && { instance_id: s.wawpInstanceId }), ...body }),
      signal: AbortSignal.timeout(15_000),
    });
    return { status: res.status, json: await res.json().catch(() => ({})) };
  } catch (e) {
    return { status: 0, json: { message: String(e) } };
  }
}

const ok = (r: { status: number }) => r.status >= 200 && r.status < 300;

// --- The store's WhatsApp connection (one WAWP session per store) ---
type WhatsApp = { status: string; phone: string; qr: string };

// Live status for the dashboard. While WhatsApp waits for a scan, includes the QR code as a data URI.
export async function whatsappStatus(s: Shop): Promise<WhatsApp> {
  if (!s.wawpInstanceId) return { status: "NONE", phone: "", qr: "" };
  const info = await wawp(s, "/session/info");
  if (info.status === 404) {
    // the session was removed on WAWP's side: start over
    await db.shop.update({ where: { shop: s.shop }, data: { wawpInstanceId: "", wawpWebhookUrl: "" } });
    return { status: "NONE", phone: "", qr: "" };
  }
  if (!ok(info)) console.error("MaxFlow session/info", s.shop, info.status, info.json);
  const status: string = info.json?.status ?? "UNKNOWN";
  const phone = String(info.json?.me?.id ?? "").split("@")[0] || s.whatsappPhone;
  let qr = "";
  if (status === "SCAN_QR_CODE") {
    const r = await wawp(s, "/auth/qr-image", { phone_number: s.whatsappPhone });
    qr = typeof r.json?.qr === "string" ? r.json.qr : ""; // 422 while the engine restarts: the next refresh gets it
  }
  return { status, phone, qr };
}

// Creates the store's session on first connect, (re)starts it and registers our webhook. Returns an error message or null.
export async function connectWhatsapp(s: Shop, phone: string) {
  if (!s.wawpInstanceId) {
    const r = await wawp(null, "/session/create", { phone_number: phone });
    if (!r.json?.instance_id) {
      console.error("MaxFlow session/create", s.shop, r.status, r.json);
      return "WhatsApp couldn't be connected right now. Please try again in a few minutes.";
    }
    s = await db.shop.update({ where: { shop: s.shop }, data: { wawpInstanceId: r.json.instance_id, whatsappPhone: phone } });
  } else {
    s = await db.shop.update({ where: { shop: s.shop }, data: { whatsappPhone: phone } });
  }
  const info = await wawp(s, "/session/info");
  if (["STOPPED", "FAILED"].includes(info.json?.status)) await wawp(s, "/session/start");
  await syncWebhook(s, true);
  return null;
}

// Unlinks the merchant's phone; the session stays so they can scan again.
export const disconnectWhatsapp = (s: Shop) => wawp(s, "/session/logout");

// On uninstall: free the session so it doesn't count against our WAWP instance limit.
export async function deleteWhatsapp(s: Shop) {
  if (!s.wawpInstanceId) return;
  const r = await wawp(s, "/session/delete", {}, "DELETE");
  if (!ok(r) && r.status !== 404) console.error("MaxFlow session/delete", s.shop, r.status, r.json);
}

// --- Sending ---
type Out = { phone: string; body: string; imageUrl?: string | null; orderId?: string | null };

// Sends now and logs the result. On a WAWP rate limit the message is left "queued" for the scheduler.
export async function send(s: Shop, m: Out, rowId?: string): Promise<"sent" | "failed" | "queued"> {
  const chatId = `${m.phone}@c.us`;
  const r = m.imageUrl
    ? await wawp(s, "/send/image", {
        chatId,
        caption: m.body,
        file: { url: m.imageUrl, filename: "product.jpg", mimetype: /\.png(\?|$)/i.test(m.imageUrl) ? "image/png" : "image/jpeg" },
        message_type: "transactional",
      })
    : await wawp(s, "/send/text", { chatId, message: m.body, message_type: "transactional" });

  const sent = ok(r);
  const data =
    r.status === 429
      ? { status: "queued" }
      : {
          status: sent ? "sent" : "failed",
          waId: sent ? (r.json?.id?._serialized ?? null) : null,
          error: sent ? null : `${r.status} ${r.json?.message ?? ""}`.trim(), // for us; the dashboard doesn't show it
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

export const optedOut = async (shop: string, phone: string) =>
  !!(await db.optOut.findUnique({ where: { shop_phone: { shop, phone } } }));

const say = (s: Shop, key: MessageKey, o: { name: string; customer?: string; total?: string }, extra = {}) =>
  fill(s.language, key, { store: s.storeName, order: o.name, customer: o.customer, total: o.total, ...extra });

// --- Shopify ---
async function shopifyAdmin(shop: string) {
  return (await unauthenticated.admin(shop)).admin;
}

// Billing gate for every app page and action: without an active Starter subscription, Shopify's approval page opens.
// Development stores (and BILLING_TEST=true) get test charges, which Shopify never bills.
export async function requirePlan(request: Request) {
  const ctx = await authenticate.admin(request);
  const res = await ctx.admin.graphql(`#graphql
    query maxflowShopPlan { shop { plan { partnerDevelopment } } }`);
  const isTest = process.env.BILLING_TEST === "true" || !!(await res.json()).data?.shop?.plan?.partnerDevelopment;
  const { appSubscriptions } = await ctx.billing.require({
    plans: [STARTER.name],
    isTest,
    onFailure: () => ctx.billing.request({ plan: STARTER.name, isTest }),
  });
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
let running = false;

export async function tick() {
  if (running) return;
  running = true;
  try {
    const shops = await db.shop.findMany({ where: { wawpInstanceId: { not: "" }, plan: { not: "" } } });
    for (const s of shops) await tickShop(s).catch((e) => console.error("MaxFlow tick", s.shop, e));
  } finally {
    running = false;
  }
}

async function tickShop(s: Shop) {
  if (isQuiet(new Date(), s.quietStart, s.quietEnd)) return;

  const due = await db.codOrder.findMany({
    where: { shop: s.shop, state: { in: ["PENDING", "AWAITING"] }, nextAt: { lte: new Date() } },
    orderBy: { nextAt: "asc" },
    take: 20,
  });
  const carts = await db.cart.findMany({ where: { shop: s.shop, state: "WAITING", sendAt: { lte: new Date() } }, take: 20 });
  const queuedCount = await db.message.count({ where: { shop: s.shop, status: "queued" } });
  if (!due.length && !carts.length && !queuedCount) return;
  // Disconnected phone: keep everything waiting instead of failing it; it goes out once the merchant reconnects.
  if ((await wawp(s, "/session/info")).json?.status !== "WORKING") return;

  for (const o of due) {
    if (await optedOut(s.shop, o.phone)) {
      await finish(s, o, "REVIEW");
    } else if (o.state === "PENDING") {
      const r = await send(s, { phone: o.phone, body: say(s, "ask", o), imageUrl: o.imageUrl, orderId: o.id });
      await db.codOrder.update({
        where: { id: o.id },
        data: r === "failed" ? { state: "FAILED", nextAt: null } : { state: "AWAITING", nextAt: hoursFromNow(s.reminderHours) },
      });
      if (r === "queued") return; // rate-limited: try again next tick
    } else if (!o.reminded) {
      const r = await send(s, { phone: o.phone, body: say(s, "reminder", o), orderId: o.id });
      await db.codOrder.update({ where: { id: o.id }, data: { reminded: true, nextAt: hoursFromNow(s.expireHours) } });
      if (r === "queued") return;
    } else if (s.autoCancel) {
      await finish(s, o, "CANCELLED", "expired");
    } else {
      await finish(s, o, "NO_REPLY");
    }
  }

  for (const c of carts) await recoverCart(s, c);

  // Order updates go before broadcast messages.
  const where = { shop: s.shop, status: "queued" };
  const queued = [
    ...(await db.message.findMany({ where: { ...where, orderId: { not: null } }, orderBy: { createdAt: "asc" }, take: 20 })),
    ...(await db.message.findMany({ where: { ...where, orderId: null }, orderBy: { createdAt: "asc" }, take: 20 })),
  ];
  for (const m of queued) if ((await send(s, m, m.id)) === "queued") return;
}

// --- Cart recovery and broadcasts: marketing, so only for customers who opted in ---
const subscribed = (p?: { whatsAppMarketingConsent?: { state?: string }; smsMarketingConsent?: { state?: string } } | null) =>
  p?.whatsAppMarketingConsent?.state === "SUBSCRIBED" || p?.smsMarketingConsent?.state === "SUBSCRIBED";

async function customerConsent(shop: string, id?: string | null) {
  if (!id) return false;
  try {
    const res = await (await shopifyAdmin(shop)).graphql(
      `#graphql
      query maxflowConsent($id: ID!) {
        customer(id: $id) { defaultPhoneNumber { whatsAppMarketingConsent { state } smsMarketingConsent { state } } }
      }`,
      { variables: { id } },
    );
    return subscribed((await res.json()).data?.customer?.defaultPhoneNumber);
  } catch (e) {
    console.error("MaxFlow consent", shop, e);
    return false;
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

async function recoverCart(s: Shop, c: Cart) {
  const used = await db.message.count({ where: { shop: s.shop, key: { startsWith: "cart:" }, createdAt: { gte: monthStart() } } });
  const allowed = used < STARTER.cartsPerMonth && !(await optedOut(s.shop, c.phone)) && (c.smsConsent || (await customerConsent(s.shop, c.customerId)));
  if (!allowed) return db.cart.update({ where: { token: c.token }, data: { state: "SKIPPED" } });
  const body = fill(s.language, "cart", { customer: c.customer, store: s.storeName, total: c.total, url: c.url });
  await queue(s, { phone: c.phone, body, imageUrl: await productImage(s.shop, c.productId), key: `cart:${c.token}` });
  await db.cart.update({ where: { token: c.token }, data: { state: "SENT" } });
}

type Consent = Parameters<typeof subscribed>[0];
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
      const phone = waPhone(c.defaultPhoneNumber?.phoneNumber);
      if (phone && subscribed(c.defaultPhoneNumber)) people.add(phone);
    }
    if (!data?.pageInfo?.hasNextPage) break;
    after = data.pageInfo.endCursor;
  }
  for (const o of await db.optOut.findMany({ where: { shop: s.shop, phone: { in: [...people] } } })) people.delete(o.phone);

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

// --- WAWP webhook registration and handling ---
function webhookUrl(s: Shop) {
  return `${process.env.SHOPIFY_APP_URL}/webhooks/wawp/${s.shop}?secret=${s.webhookSecret}`;
}

// Registers our webhook with WAWP when the app URL or the session changed. Failures are logged for us, not shown to merchants.
export async function syncWebhook(s: Shop, force = false) {
  const url = webhookUrl(s);
  if (!s.wawpInstanceId || (!force && s.wawpWebhookUrl === url)) return;
  const r = await wawp(s, "/webhook/set", { url, events: ["message", "message.ack"], name: "MaxFlow" });
  if (!ok(r)) return console.error("MaxFlow webhook/set", s.shop, r.status, r.json);
  await db.shop.update({ where: { shop: s.shop }, data: { wawpWebhookUrl: url } });
}

type WawpEvent = {
  event?: string;
  session?: string;
  payload?: {
    id?: string;
    from?: string;
    fromMe?: boolean;
    body?: string;
    hasMedia?: boolean;
    media?: { mimetype?: string };
    ack?: number;
  };
};

const ACK = ["sent", "delivered", "read"]; // WhatsApp ack 1, 2, 3

export async function handleWawp(s: Shop, e: WawpEvent) {
  const p = e.payload ?? {};
  if (e.event === "message.ack") {
    const status = ACK[(p.ack ?? 0) - 1];
    // acks can arrive out of order: only move forward (sent -> delivered -> read)
    const before = { in: ACK.slice(0, ACK.indexOf(status)) };
    if (p.id && status) await db.message.updateMany({ where: { shop: s.shop, waId: p.id, status: before }, data: { status } });
    return;
  }
  // shortcut: only plain @c.us chats; WhatsApp privacy ids (@lid) have no phone number to match an order.
  if (e.event !== "message" || p.fromMe || !p.id || !p.from?.endsWith("@c.us")) return;

  const phone = p.from.split("@")[0];
  const voice = !!p.hasMedia && (p.media?.mimetype ?? "").startsWith("audio/");
  const text = p.body ?? "";
  try {
    await db.message.create({ data: { shop: s.shop, phone, direction: "in", body: voice ? "[voice note]" : text, waId: p.id, status: "received" } });
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") return; // WAWP retry of a message we already handled
    throw err;
  }

  const order = await db.codOrder.findFirst({ where: { shop: s.shop, phone, state: "AWAITING" }, orderBy: { createdAt: "desc" } });
  const i = voice ? "voice" : intent(text);

  if (i === "stop") {
    await db.optOut.upsert({ where: { shop_phone: { shop: s.shop, phone } }, update: {}, create: { shop: s.shop, phone } });
    await send(s, { phone, body: say(s, "stopped", { name: "" }) });
    if (order) await finish(s, order, "REVIEW");
    return;
  }
  if (i === "start") {
    await db.optOut.deleteMany({ where: { shop: s.shop, phone } });
    await send(s, { phone, body: say(s, "started", { name: "" }) });
    return;
  }
  if (!order) return; // not in a COD conversation: leave the chat to the merchant

  if (i === "yes") return finish(s, order, "CONFIRMED", "confirmed");
  if (i === "no") return finish(s, order, "CANCELLED", "cancelled");
  if (order.unclear >= 1) return finish(s, order, "REVIEW", "review"); // second miss: hand off to a person
  await db.codOrder.update({ where: { id: order.id }, data: { unclear: { increment: 1 } } });
  await send(s, { phone, body: say(s, i === "voice" ? "voice" : "unclear", order), orderId: order.id });
}
