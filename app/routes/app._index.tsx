import { useEffect } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useRevalidator } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { monthStart, phoneExample, STARTER, waPhone } from "../cod";
import { broadcast, cartsUsed, connectWhatsapp, disconnectWhatsapp, requirePlan, send, shopRow, supportLink, syncWebhook, whatsappStatus } from "../maxflow.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const s = await shopRow(await authenticate.admin(request));
  const shop = s.shop;
  await syncWebhook(s); // re-registers when the app URL changed

  const since = monthStart(new Date(), s.timezone);
  const month = { shop, updatedAt: { gte: since } };
  const [whatsapp, orders, confirmed, caught, awaiting, tested, firstOrder, parcels, liveCourier, sent, delivered, cartsSent, recovered, cartsMissed] = await Promise.all([
    whatsappStatus(s),
    db.codOrder.findMany({ where: { shop }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.codOrder.count({ where: { ...month, state: "CONFIRMED" } }),
    db.codOrder.count({ where: { ...month, state: { in: ["CANCELLED", "NO_REPLY"] } } }),
    db.codOrder.count({ where: { shop, state: "AWAITING" } }),
    // setup checklist, from what has happened
    db.message.count({ where: { shop, body: { startsWith: "✅ MaxFlow test" } } }),
    db.message.count({ where: { shop, direction: "out", orderId: { not: null } } }),
    db.shipment.count({ where: { shop } }),
    db.shipment.count({ where: { shop, reported: true } }),
    db.message.count({ where: { shop, direction: "out", status: { in: ["sent", "delivered", "read"] }, createdAt: { gte: since } } }),
    db.message.count({ where: { shop, direction: "out", status: { in: ["delivered", "read"] }, createdAt: { gte: since } } }),
    cartsUsed(shop, since),
    db.cart.count({ where: { shop, state: "RECOVERED", updatedAt: { gte: since } } }),
    db.cart.count({ where: { shop, state: "LIMIT", updatedAt: { gte: since } } }),
  ]);

  const broadcastSent = s.broadcastAt && s.broadcastAt >= since ? { at: s.broadcastAt, count: s.broadcastCount } : null;
  const steps = [
    { label: "Connect your WhatsApp number", done: whatsapp.status === "WORKING" },
    { label: "Send yourself a test message", done: tested > 0 },
    { label: "Get your first order message out", done: firstOrder > 0, href: "/app/notifications", link: "Check your messages" },
    { label: "Turn on live delivery updates", done: liveCourier > 0 || s.courierKeys !== "", href: "/app/couriers", link: "Open Couriers", hint: parcels ? "" : "after your first parcel" },
  ];
  const saved = { confirmed, caught, amount: money(caught * s.returnFee, s.currency) };
  const local = { timeZone: s.timezone, locale: `en-${s.country}`, example: phoneExample(s.country) };
  // Cart reminder usage, shown from 80% of the monthly limit. resets = the 1st of next month, in the store's time zone.
  const resets = monthStart(new Date(since.getTime() + 32 * 86_400_000), s.timezone);
  const cartLimit = { used: cartsSent, limit: STARTER.cartsPerMonth, missed: cartsMissed, resets: resets.toISOString() };

  // Ask for an App Store review only after real value: enough COD orders confirmed this month, WhatsApp working.
  const askReview = confirmed >= 20 && whatsapp.status === "WORKING";
  return { support: supportLink(shop), whatsappPhone: s.whatsappPhone, local, askReview, cartLimit, whatsapp, orders, awaiting, saved, steps, sent, delivered, cartsSent, recovered, broadcastSent };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await requirePlan(request);
  const current = await db.shop.findUniqueOrThrow({ where: { shop: session.shop } });
  const f = await request.formData();
  const intent = f.get("intent");

  if (intent === "broadcast") {
    const text = String(f.get("text") ?? "").trim();
    if (!text || text.length > 1000) return { error: "Write a message of up to 1000 characters" };
    if (current.broadcastAt && current.broadcastAt >= monthStart(new Date(), current.timezone)) return { error: "This month's broadcast is already sent" };
    if (!current.waInstance) return { error: "Connect WhatsApp first" };
    const count = await broadcast(current, text);
    return count ? { message: `Broadcast queued for ${count} customers` } : { error: "No customers have agreed to WhatsApp or SMS marketing yet" };
  }

  if (intent === "connect") {
    const phone = waPhone(String(f.get("phone") ?? ""), current.country);
    if (!phone) return { error: `Enter your WhatsApp number, e.g. ${phoneExample(current.country)}` };
    const error = await connectWhatsapp(current, phone);
    return error ? { error } : { message: "Getting your QR code ready" };
  }
  if (intent === "disconnect") {
    await disconnectWhatsapp(current);
    await db.shop.update({ where: { shop: current.shop }, data: { waDownAt: new Date(), waAlerted: true } }); // their choice: no alert
    return { message: "WhatsApp disconnected" };
  }
  if (intent === "test") {
    const phone = waPhone(String(f.get("phone") ?? ""), current.country);
    if (!phone) return { error: `Enter a valid WhatsApp number, e.g. ${phoneExample(current.country)}` };
    if (!current.waInstance) return { error: "Connect WhatsApp first" };
    const r = await send(current, { phone, body: `✅ MaxFlow test message from ${current.storeName}` });
    if (r === "sent") return { message: "Test message sent" };
    return { error: r === "queued" ? "Sending is busy. The message is queued and goes out shortly." : "The message couldn't be sent. Check the number and your WhatsApp connection." };
  }

  return { error: "Unknown action" };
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
// An amount in the store's currency: Rs 3,000, ₹3,000, ৳3,000.
const money = (amount: number, currency: string) =>
  amount.toLocaleString("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 });
const day = (d: Date | string, l: { timeZone: string; locale: string }) =>
  new Date(d).toLocaleDateString(l.locale, { timeZone: l.timeZone, day: "numeric", month: "long" });
const when = (d: Date | string, l: { timeZone: string; locale: string }) =>
  new Date(d).toLocaleString(l.locale, { timeZone: l.timeZone, dateStyle: "medium", timeStyle: "short" });

export default function Index() {
  const { support, whatsappPhone, local, askReview, cartLimit, whatsapp: wa, orders, awaiting, saved, steps, sent, delivered, cartsSent, recovered, broadcastSent } =
    useLoaderData<typeof loader>();
  const left = steps.filter((st) => !st.done).length;
  const test = useFetcher<typeof action>();
  const link = useFetcher<typeof action>();
  const cast = useFetcher<typeof action>();
  const shopify = useAppBridge();
  const { revalidate } = useRevalidator();

  useEffect(() => {
    for (const d of [test.data, link.data, cast.data]) {
      if (d && "message" in d && d.message) shopify.toast.show(d.message);
      if (d && "error" in d && d.error) shopify.toast.show(d.error, { isError: true });
    }
  }, [test.data, link.data, cast.data, shopify]);

  // Shopify's own review modal. Shopify decides whether it shows: at most once per 60 days and 3 times a year,
  // never in a store's first 24 hours or after it reviewed. Not tied to a button, as Shopify advises, so a
  // rate-limited request never looks like a broken button.
  useEffect(() => {
    if (!askReview) return;
    const t = setTimeout(() => shopify.reviews.request().catch(() => {}), 3000);
    return () => clearTimeout(t);
  }, [askReview, shopify]);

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
          Messages are paused and nothing is lost. Connect WhatsApp again to resume. Stuck?{" "}
          <s-link href={support} target="_blank">
            Contact MaxFlow support
          </s-link>
        </s-banner>
      )}

      {cartLimit.used >= cartLimit.limit ? (
        <s-banner tone="warning" heading={`Cart reminders paused until ${day(cartLimit.resets, local)}`}>
          You’ve used all {cartLimit.limit} cart reminders included this month.
          {cartLimit.missed > 0 &&
            ` Since then, ${cartLimit.missed} abandoned ${cartLimit.missed === 1 ? "cart hasn’t" : "carts haven’t"} received a reminder.`}{" "}
          Order messages aren’t affected: COD confirmations and shipping updates keep going.
        </s-banner>
      ) : (
        cartLimit.used >= cartLimit.limit * 0.8 && (
          <s-banner tone="info" heading={`${cartLimit.used} of ${cartLimit.limit} cart reminders used this month`}>
            Reminders pause when all {cartLimit.limit} are used, and start again on {day(cartLimit.resets, local)}. Order
            messages aren’t affected.
          </s-banner>
        )
      )}

      {left > 0 && (
        <s-section heading={`Get set up: ${steps.length - left} of ${steps.length} done`}>
          <s-stack gap="small-200">
            {steps.map((st) => (
              <s-stack key={st.label} direction="inline" gap="small-200" alignItems="center">
                <s-icon type={st.done ? "check-circle" : "circle"} tone={st.done ? "success" : "neutral"} />
                <s-text>{st.label}</s-text>
                {!st.done && st.hint && <s-text color="subdued">({st.hint})</s-text>}
                {!st.done && st.href && <s-link href={st.href}>{st.link}</s-link>}
              </s-stack>
            ))}
          </s-stack>
        </s-section>
      )}

      <s-section heading="What MaxFlow did for you this month">
        <s-grid gridTemplateColumns="repeat(auto-fit, minmax(180px, 1fr))" gap="base">
          {[
            ["COD orders confirmed", String(saved.confirmed)],
            ["Fake or unanswered orders caught", String(saved.caught)],
            ["Return costs saved", `about ${saved.amount}`],
          ].map(([label, value]) => (
            <s-box key={label} padding="base" background="subdued" borderRadius="base">
              <s-text color="subdued">{label}</s-text>
              <s-heading>{value}</s-heading>
            </s-box>
          ))}
        </s-grid>
        <s-paragraph>
          <s-text color="subdued">
            Caught orders were cancelled or never confirmed before you shipped them. The saving counts your return cost per
            parcel, which you can change in Settings.
          </s-text>
        </s-paragraph>
      </s-section>

      <s-section heading="This month">
        <s-grid gridTemplateColumns="repeat(auto-fit, minmax(140px, 1fr))" gap="base">
          {[
            ["Messages sent", sent],
            ["Delivered or read", delivered],
            ["Awaiting COD reply", awaiting],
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
            No per-message fees: messages go out from your own WhatsApp number.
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
                  <s-table-cell>{when(o.updatedAt, local)}</s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        )}
      </s-section>

      <s-section heading="Monthly broadcast">
        {broadcastSent ? (
          <s-paragraph>
            This month’s broadcast was sent on {when(broadcastSent.at, local)} to {broadcastSent.count} customers. Your next one is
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
              <s-text-field label="Your store's WhatsApp number" name="phone" value={whatsappPhone} placeholder={local.example} />
              <s-button type="submit" variant="primary" {...busy(link)}>
                Connect WhatsApp
              </s-button>
            </s-stack>
          </link.Form>
        )}
      </s-section>

      <s-section slot="aside" heading="Send a test message">
        <test.Form method="post">
          <input type="hidden" name="intent" value="test" />
          <s-stack gap="base">
            <s-text-field label="WhatsApp number" name="phone" placeholder={local.example} />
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
