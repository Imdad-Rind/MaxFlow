import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const [s, messages, parcels] = await Promise.all([
    db.shop.findUnique({ where: { shop: session.shop } }),
    db.message.findMany({ where: { shop: session.shop }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.shipment.findMany({ where: { shop: session.shop }, orderBy: { updatedAt: "desc" }, take: 30 }),
  ]);
  return { messages, parcels, local: { timeZone: s?.timezone ?? "Asia/Karachi", locale: `en-${s?.country ?? "PK"}` } };
};

const STAGE: Record<string, string> = {
  "": "waiting for tracking",
  shipped: "shipped",
  picked_up: "picked up",
  at_destination: "in customer’s city",
  out_for_delivery: "out for delivery",
  attempted: "missed delivery",
  undelivered: "coming back",
  delivered: "delivered",
  returned: "returned",
  cancelled: "cancelled",
};
const when = (d: Date | string, l: { timeZone: string; locale: string }) =>
  new Date(d).toLocaleString(l.locale, { timeZone: l.timeZone, dateStyle: "medium", timeStyle: "short" });

export default function Logs() {
  const { messages, parcels, local } = useLoaderData<typeof loader>();
  return (
    <s-page heading="Logs">
      <s-section heading="Parcels" padding="none">
        {parcels.length === 0 ? (
          <s-box padding="base">
            <s-paragraph>No parcels yet. They appear when your courier app marks an order fulfilled.</s-paragraph>
          </s-box>
        ) : (
          <s-table>
            <s-table-header-row>
              <s-table-header>Order</s-table-header>
              <s-table-header>Courier</s-table-header>
              <s-table-header>Tracking</s-table-header>
              <s-table-header>Stage</s-table-header>
              <s-table-header>Courier status</s-table-header>
              <s-table-header>Updated</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {parcels.map((p) => (
                <s-table-row key={p.id}>
                  <s-table-cell>{p.order}</s-table-cell>
                  <s-table-cell>{p.company || "—"}</s-table-cell>
                  <s-table-cell>{p.url ? <s-link href={p.url} target="_blank">{p.cn || "link"}</s-link> : p.cn || "—"}</s-table-cell>
                  <s-table-cell>
                    <s-badge tone={p.stage === "delivered" ? "success" : p.stage === "attempted" || p.stage === "undelivered" ? "warning" : "neutral"}>
                      {STAGE[p.stage] ?? p.stage}
                    </s-badge>
                  </s-table-cell>
                  <s-table-cell>{p.status || "—"}</s-table-cell>
                  <s-table-cell>{when(p.updatedAt, local)}</s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        )}
      </s-section>

      <s-section heading="Messages" padding="none">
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
                  <s-table-cell>{when(m.createdAt, local)}</s-table-cell>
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
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
