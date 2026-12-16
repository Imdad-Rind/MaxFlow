import crypto from "node:crypto";
import { useEffect } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useRevalidator } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { monthStart, STARTER, waPhone } from "../cod";
import { CourierCards, MORE_COURIERS } from "../couriers";
import { broadcast, connectWhatsapp, disconnectWhatsapp, requirePlan, send, syncWebhook, tick, whatsappStatus } from "../maxflow.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const shop = session.shop;

  let s = await db.shop.findUnique({ where: { shop } });
  if (!s) {
    const res = await admin.graphql(`#graphql
      query maxflowShopName { shop { name } }`);
    const storeName = (await res.json()).data?.shop?.name ?? "";
    s = await db.shop.create({ data: { shop, storeName, webhookSecret: crypto.randomBytes(24).toString("hex") } });
  }
  await syncWebhook(s); // re-registers when the app URL changed

  const since = monthStart();
  const [whatsapp, orders, messages, sent, delivered, cartsSent, recovered] = await Promise.all([
    whatsappStatus(s),
    db.codOrder.findMany({ where: { shop }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.message.findMany({ where: { shop }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.message.count({ where: { shop, direction: "out", status: { in: ["sent", "delivered", "read"] }, createdAt: { gte: since } } }),
    db.message.count({ where: { shop, direction: "out", status: { in: ["delivered", "read"] }, createdAt: { gte: since } } }),
    db.message.count({ where: { shop, key: { startsWith: "cart:" }, createdAt: { gte: since } } }),
    db.cart.count({ where: { shop, state: "RECOVERED", updatedAt: { gte: since } } }),
  ]);

  const { whatsappPhone, language, codEnabled, reminderHours, expireHours, autoCancel, quietStart, quietEnd } = s;
  const settings = { whatsappPhone, language, codEnabled, reminderHours, expireHours, autoCancel, quietStart, quietEnd };
  const broadcastSent = s.broadcastAt && s.broadcastAt >= since ? { at: s.broadcastAt, count: s.broadcastCount } : null;
  return { settings, whatsapp, orders, messages, sent, delivered, cartsSent, recovered, broadcastSent };
};

const int = (v: FormDataEntryValue | null, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? Math.min(max, Math.max(min, n)) : fallback;
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await requirePlan(request);
  const current = await db.shop.findUniqueOrThrow({ where: { shop: session.shop } });
  const f = await request.formData();
  const intent = f.get("intent");

  if (intent === "broadcast") {
    const text = String(f.get("text") ?? "").trim();
    if (!text || text.length > 1000) return { error: "Write a message of up to 1000 characters" };
    if (current.broadcastAt && current.broadcastAt >= monthStart()) return { error: "This month's broadcast is already sent" };
    if (!current.waInstance) return { error: "Connect WhatsApp first" };
    const count = await broadcast(current, text);
    return count ? { message: `Broadcast queued for ${count} customers` } : { error: "No customers have agreed to WhatsApp or SMS marketing yet" };
  }

  if (intent === "connect") {
    const phone = waPhone(String(f.get("phone") ?? ""));
    if (!phone) return { error: "Enter your WhatsApp number, e.g. 0300 1234567" };
    const error = await connectWhatsapp(current, phone);
    return error ? { error } : { message: "Getting your QR code ready" };
  }
  if (intent === "disconnect") {
    await disconnectWhatsapp(current);
    return { message: "WhatsApp disconnected" };
  }
  if (intent === "test") {
    const phone = waPhone(String(f.get("phone") ?? ""));
    if (!phone) return { error: "Enter a valid WhatsApp number, e.g. 0300 1234567" };
    if (!current.waInstance) return { error: "Connect WhatsApp first" };
    const r = await send(current, { phone, body: `✅ MaxFlow test message from ${current.storeName}` });
    if (r === "sent") return { message: "Test message sent" };
    return { error: r === "queued" ? "Sending is busy. The message is queued and goes out shortly." : "The message couldn't be sent. Check the number and your WhatsApp connection." };
  }

  const language = String(f.get("language"));
  await db.shop.update({
    where: { shop: session.shop },
    data: {
      language: ["en", "ur", "roman"].includes(language) ? language : "roman",
      codEnabled: f.has("codEnabled"),
      autoCancel: f.has("autoCancel"),
      reminderHours: int(f.get("reminderHours"), 1, 72, current.reminderHours),
      expireHours: int(f.get("expireHours"), 1, 168, current.expireHours),
      quietStart: int(f.get("quietStart"), 0, 23, current.quietStart),
      quietEnd: int(f.get("quietEnd"), 0, 23, current.quietEnd),
    },
  });
  void tick();
  return { message: "Settings saved" };
};

const STATE_TONE: Record<string, "info" | "success" | "critical" | "warning" | "neutral"> = {
  PENDING: "neutral",
  AWAITING: "info",
  CONFIRMED: "success",
  CANCELLED: "critical",
  NO_REPLY: "warning",
  REVIEW: "warning",
  FAILED: "critical",
};
const when = (d: Date | string) =>
  new Date(d).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" });
const on = (flag: boolean) => (flag ? { checked: true } : {}); // web components read any present attribute as true

export default function Index() {
  const { settings: s, whatsapp: wa, orders, messages, sent, delivered, cartsSent, recovered, broadcastSent } =
    useLoaderData<typeof loader>();
  const save = useFetcher<typeof action>();
  const test = useFetcher<typeof action>();
  const link = useFetcher<typeof action>();
  const cast = useFetcher<typeof action>();
  const shopify = useAppBridge();
  const { revalidate } = useRevalidator();

  useEffect(() => {
    for (const d of [save.data, test.data, link.data, cast.data]) {
      if (d && "message" in d && d.message) shopify.toast.show(d.message);
      if (d && "error" in d && d.error) shopify.toast.show(d.error, { isError: true });
    }
  }, [save.data, test.data, link.data, cast.data, shopify]);

  // While WhatsApp starts or waits for a scan, refresh: the QR code expires every 20–30 seconds.
  const waiting = wa.status === "STARTING" || wa.status === "SCAN_QR_CODE";
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(revalidate, 10_000);
    return () => clearInterval(t);
  }, [waiting, revalidate]);

  const connected = wa.status === "WORKING";
  const busy = (f: { state: string }) => (f.state !== "idle" ? { loading: true } : {});

  return (
    <s-page heading="MaxFlow">
      {wa.status === "NONE" && (
        <s-banner tone="warning" heading="Connect WhatsApp to start">
          Link your store’s WhatsApp number under WhatsApp. MaxFlow then confirms COD orders and sends order and
          shipping updates automatically.
        </s-banner>
      )}
      {!connected && wa.status !== "NONE" && !waiting && (
        <s-banner tone="critical" heading="WhatsApp is disconnected">
          Messages are paused and nothing is lost. Connect WhatsApp again to resume.
        </s-banner>
      )}

      <s-section heading="This month">
        <s-grid gridTemplateColumns="repeat(auto-fit, minmax(140px, 1fr))" gap="base">
          {[
            ["Messages sent", sent],
            ["Delivered or read", delivered],
            ["Awaiting COD reply", orders.filter((o) => o.state === "AWAITING").length],
            ["COD confirmed", orders.filter((o) => o.state === "CONFIRMED").length],
            [`Cart messages (of ${STARTER.cartsPerMonth})`, cartsSent],
            ["Carts recovered", recovered],
          ].map(([label, value]) => (
            <s-box key={label} padding="base" borderWidth="base" borderRadius="base">
              <s-text color="subdued">{label}</s-text>
              <s-heading>{value}</s-heading>
            </s-box>
          ))}
        </s-grid>
        <s-paragraph>
          <s-text color="subdued">
            No per-message fees: messages go out from your own WhatsApp number. COD counts cover the 20 most recent
            orders.
          </s-text>
        </s-paragraph>
      </s-section>

      <s-section heading="COD orders" padding="none">
        {orders.length === 0 ? (
          <s-box padding="base">
            <s-paragraph>No COD orders yet. New Cash on Delivery orders appear here with their confirmation status.</s-paragraph>
          </s-box>
        ) : (
          <s-table>
            <s-table-header-row>
              <s-table-header>Order</s-table-header>
              <s-table-header>Customer</s-table-header>
              <s-table-header>Total</s-table-header>
              <s-table-header>Status</s-table-header>
              <s-table-header>Updated</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {orders.map((o) => (
                <s-table-row key={o.id}>
                  <s-table-cell>{o.name}</s-table-cell>
                  <s-table-cell>
                    {o.customer} +{o.phone}
                  </s-table-cell>
                  <s-table-cell>{o.total}</s-table-cell>
                  <s-table-cell>
                    <s-badge tone={STATE_TONE[o.state] ?? "neutral"}>{o.state.replace("_", " ").toLowerCase()}</s-badge>
                  </s-table-cell>
                  <s-table-cell>{when(o.updatedAt)}</s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        )}
      </s-section>

      <s-section heading="Monthly broadcast">
        {broadcastSent ? (
          <s-paragraph>
            This month’s broadcast was sent on {when(broadcastSent.at)} to {broadcastSent.count} customers. Your next one is
            available on the 1st.
          </s-paragraph>
        ) : (
          <cast.Form method="post">
            <input type="hidden" name="intent" value="broadcast" />
            <s-stack gap="base">
              <s-text-area label="Message" name="text" rows={4} maxLength={1000} placeholder="Eid sale: 20% off everything this week! Shop now: https://..." />
              <s-text color="subdued">
                Goes to up to {STARTER.broadcastRecipients} customers who agreed to WhatsApp or SMS marketing, once a month.
                “Reply STOP” is added automatically. Abandoned cart messages follow the same rule.
              </s-text>
              <s-button type="submit" {...busy(cast)} {...(connected ? {} : { disabled: true })}>
                Send broadcast
              </s-button>
            </s-stack>
          </cast.Form>
        )}
      </s-section>

      <s-section heading="Message log" padding="none">
        {messages.length === 0 ? (
          <s-box padding="base">
            <s-paragraph>No messages yet.</s-paragraph>
          </s-box>
        ) : (
          <s-table>
            <s-table-header-row>
              <s-table-header>Time</s-table-header>
              <s-table-header>Number</s-table-header>
              <s-table-header>Message</s-table-header>
              <s-table-header>Status</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {messages.map((m) => (
                <s-table-row key={m.id}>
                  <s-table-cell>{when(m.createdAt)}</s-table-cell>
                  <s-table-cell>
                    {m.direction === "in" ? "From" : "To"} +{m.phone}
                  </s-table-cell>
                  <s-table-cell>{m.body.length > 90 ? m.body.slice(0, 90) + "…" : m.body}</s-table-cell>
                  <s-table-cell>
                    <s-badge tone={m.status === "failed" ? "critical" : m.status === "queued" ? "neutral" : "success"}>
                      {m.status === "failed" ? "not sent" : m.status}
                    </s-badge>
                  </s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        )}
      </s-section>

      <s-section slot="aside" heading="WhatsApp">
        {connected ? (
          <link.Form method="post">
            <input type="hidden" name="intent" value="disconnect" />
            <s-stack gap="base">
              <s-paragraph>
                <s-badge tone="success">Connected</s-badge> +{wa.phone}
              </s-paragraph>
              <s-button type="submit" tone="critical" {...busy(link)}>
                Disconnect
              </s-button>
            </s-stack>
          </link.Form>
        ) : waiting ? (
          <s-stack gap="base">
            {wa.qr ? (
              <>
                <s-paragraph>
                  On your phone, open WhatsApp, go to Settings, then Linked devices, then Link a device, and scan this
                  code.
                </s-paragraph>
                <s-image src={wa.qr} alt="WhatsApp QR code" inlineSize="fill" />
                <s-text color="subdued">The code refreshes by itself.</s-text>
              </>
            ) : (
              <s-paragraph>
                <s-spinner accessibilityLabel="Loading" size="base" /> Getting your QR code ready…
              </s-paragraph>
            )}
          </s-stack>
        ) : (
          <link.Form method="post">
            <input type="hidden" name="intent" value="connect" />
            <s-stack gap="base">
              <s-text-field label="Your store's WhatsApp number" name="phone" value={s.whatsappPhone} placeholder="0300 1234567" />
              <s-button type="submit" variant="primary" {...busy(link)}>
                Connect WhatsApp
              </s-button>
            </s-stack>
          </link.Form>
        )}
      </s-section>

      <s-section slot="aside" heading="Settings">
        <save.Form method="post">
          <s-stack gap="base">
            <s-select label="Language" name="language" value={s.language}>
              <s-option value="roman">Roman Urdu</s-option>
              <s-option value="ur">Urdu</s-option>
              <s-option value="en">English</s-option>
            </s-select>
            <s-checkbox label="Ask COD customers to confirm their order" name="codEnabled" {...on(s.codEnabled)} />
            <s-number-field label="Send a reminder after (hours)" name="reminderHours" value={String(s.reminderHours)} min={1} max={72} />
            <s-number-field label="Close unanswered orders after (hours)" name="expireHours" value={String(s.expireHours)} min={1} max={168} />
            <s-checkbox
              label="Cancel orders in Shopify when the customer cancels or never replies"
              details="When off, MaxFlow only tags the order so your team can decide."
              name="autoCancel"
              {...on(s.autoCancel)}
            />

            <s-divider />
            <s-heading>Quiet hours (Pakistan time)</s-heading>
            <s-grid gridTemplateColumns="1fr 1fr" gap="base">
              <s-number-field label="From (0–23)" name="quietStart" value={String(s.quietStart)} min={0} max={23} />
              <s-number-field label="Until (0–23)" name="quietEnd" value={String(s.quietEnd)} min={0} max={23} />
            </s-grid>
            <s-text color="subdued">Order messages wait until quiet hours end. Replies to customers go out right away.</s-text>

            <s-button type="submit" variant="primary" {...busy(save)}>
              Save settings
            </s-button>
          </s-stack>
        </save.Form>
      </s-section>

      <s-section slot="aside" heading="Courier apps">
        <s-stack gap="base">
          <s-paragraph>
            Customers get a WhatsApp message when an order ships. If your courier app also adds out for delivery,
            delivered or missed delivery to the Shopify order, they get those too. These courier apps are on the Shopify
            App Store. Pick yours to install it:
          </s-paragraph>
          <CourierCards />
          <s-text color="subdued">
            Using a different courier?{" "}
            <s-link href={MORE_COURIERS} target="_blank">
              Universal Courier Pakistan
            </s-link>{" "}
            books with 50+ couriers.
          </s-text>
        </s-stack>
      </s-section>

      <s-section slot="aside" heading="Send a test message">
        <test.Form method="post">
          <input type="hidden" name="intent" value="test" />
          <s-stack gap="base">
            <s-text-field label="WhatsApp number" name="phone" placeholder="0300 1234567" />
            <s-button type="submit" {...busy(test)} {...(connected ? {} : { disabled: true })}>
              Send test
            </s-button>
          </s-stack>
        </test.Form>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
