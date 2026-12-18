import { useEffect, useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { canTrack, COURIERS } from "../courier";
import { CourierMarquee } from "../couriers";
import { courierKeys, requirePlan, sealKeys, shopRow, tick } from "../maxflow.server";

// The couriers this store actually ships with, read from the parcels its courier apps created in Shopify. Keys are only
// asked for when a courier's app adds tracking numbers but never updates delivery status.
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const s = await shopRow(await authenticate.admin(request));
  const keys = courierKeys(s); // never sent to the browser: only whether each courier has keys saved
  const groups = await db.shipment.groupBy({
    by: ["courier", "company", "reported"],
    where: { shop: s.shop, company: { not: "" } },
    _count: { _all: true },
  });
  const seen = new Map<string, { id: string; name: string; parcels: number; reports: boolean }>();
  for (const g of groups) {
    const id = g.courier || `other:${g.company.toLowerCase()}`;
    const c = seen.get(id) ?? { id, name: COURIERS[g.courier]?.name ?? g.company, parcels: 0, reports: false };
    c.parcels += g._count._all;
    c.reports ||= g.reported;
    seen.set(id, c);
  }
  const couriers = [...seen.values()]
    .sort((a, b) => b.parcels - a.parcels)
    .map((c) => {
      const known = COURIERS[c.id];
      const state = c.reports ? "reports" : !known ? "unknown" : canTrack(c.id, keys) ? "tracked" : "needsKeys";
      return { ...c, state, fields: known ? Object.entries(known.fields) : [], saved: !!keys[c.id] };
    });
  return { couriers };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await requirePlan(request);
  const current = await db.shop.findUniqueOrThrow({ where: { shop: session.shop } });
  const f = await request.formData();
  const keys = courierKeys(current);
  for (const [id, c] of Object.entries(COURIERS)) {
    if (f.has(`${id}.remove`)) {
      delete keys[id];
      continue;
    }
    // a blank field keeps the saved value
    const entered = Object.keys(c.fields).map((k) => [k, String(f.get(`${id}.${k}`) ?? "").trim().slice(0, 500)]).filter(([, v]) => v);
    if (entered.length) keys[id] = { ...keys[id], ...Object.fromEntries(entered) };
  }
  await db.shop.update({ where: { shop: session.shop }, data: { courierKeys: sealKeys(keys) } });
  // check open parcels now, with the new keys
  await db.shipment.updateMany({ where: { shop: session.shop, done: false, cn: { not: "" } }, data: { checkAt: new Date() } });
  void tick();
  return { message: "Courier connection saved" };
};

// What each courier gets: the shipped message always comes from the parcel its app books; live updates need either
// its app to post delivery status to Shopify, or MaxFlow connected to the courier.
const BADGE = {
  reports: { tone: "success", label: "Live tracking on" },
  tracked: { tone: "success", label: "Connected" },
  needsKeys: { tone: "warning", label: "Live tracking off" },
  unknown: { tone: "neutral", label: "Shipped message only" },
} as const;

export default function Couriers() {
  const { couriers } = useLoaderData<typeof loader>();
  const save = useFetcher<typeof action>();
  const shopify = useAppBridge();
  const [open, setOpen] = useState("");

  useEffect(() => {
    if (save.data?.message) shopify.toast.show(save.data.message);
  }, [save.data, shopify]);

  return (
    <s-page heading="Couriers">
      <s-section heading="Your couriers">
        {couriers.length === 0 ? (
          <s-paragraph>
            No parcels yet. Keep booking in your courier app as usual. Each courier shows up here after its first parcel.
          </s-paragraph>
        ) : (
          <s-stack gap="base">
            {couriers.map((c) => {
              const live = c.state === "reports" || c.state === "tracked";
              const canConnect = c.fields.length > 0 && (c.state === "needsKeys" || c.state === "tracked");
              return (
                <s-box key={c.id} padding="base" borderWidth="base" borderRadius="base">
                  <s-stack gap="base">
                    <s-stack direction="inline" justifyContent="space-between" alignItems="center">
                      <s-heading>{c.name}</s-heading>
                      <s-badge tone={BADGE[c.state as keyof typeof BADGE].tone}>{BADGE[c.state as keyof typeof BADGE].label}</s-badge>
                    </s-stack>
                    <s-text color="subdued">
                      {c.parcels} parcel{c.parcels === 1 ? "" : "s"} booked through your {c.name} app
                    </s-text>

                    <s-stack gap="small-200">
                      <s-stack direction="inline" gap="small-200" alignItems="center">
                        <s-icon type="check-circle" tone="success" />
                        <s-text>Shipped message with tracking number</s-text>
                      </s-stack>
                      <s-stack direction="inline" gap="small-200" alignItems="center">
                        <s-icon type={live ? "check-circle" : "alert-circle"} tone={live ? "success" : "warning"} />
                        <s-text>Picked up, out for delivery and delivered updates</s-text>
                      </s-stack>
                    </s-stack>

                    {c.state === "needsKeys" && open !== c.id && (
                      <s-stack gap="small-200">
                        <s-text color="subdued">
                          The {c.name} app books your parcels but doesn’t send their delivery status to Shopify. Connect{" "}
                          {c.name} once and MaxFlow follows every parcel for you.
                        </s-text>
                        <s-button variant="primary" onClick={() => setOpen(c.id)}>
                          Connect {c.name}
                        </s-button>
                      </s-stack>
                    )}
                    {c.state === "unknown" && (
                      <s-text color="subdued">
                        Live updates arrive when its Shopify app shares delivery status with Shopify. If it doesn’t, a
                        tracking app from the Shopify App Store that updates delivery status turns them on.
                      </s-text>
                    )}
                    {c.state === "tracked" && canConnect && open !== c.id && (
                      <s-button variant="tertiary" onClick={() => setOpen(c.id)}>
                        Manage connection
                      </s-button>
                    )}

                    {canConnect && open === c.id && (
                      <save.Form method="post" onSubmit={() => setOpen("")}>
                        <s-box padding="base" background="subdued" borderRadius="base">
                          <s-stack gap="base">
                            <s-paragraph>
                              Shopify keeps each app’s keys private, so MaxFlow can’t read the one saved in your {c.name} app.
                              Copy it from your {c.name} merchant portal (API settings) and paste it here. It’s stored
                              encrypted and used only to check your parcels’ status.
                            </s-paragraph>
                            {c.fields.map(([k, label]) => (
                              <s-password-field
                                key={k}
                                label={label}
                                name={`${c.id}.${k}`}
                                autocomplete="off"
                                placeholder={c.saved ? "Saved. Leave blank to keep" : ""}
                              />
                            ))}
                            {c.saved && <s-checkbox label={`Disconnect ${c.name}`} name={`${c.id}.remove`} />}
                            <s-stack direction="inline" gap="small-200">
                              <s-button type="submit" variant="primary" {...(save.state !== "idle" ? { loading: true } : {})}>
                                {c.saved ? "Save" : "Connect"}
                              </s-button>
                              <s-button variant="tertiary" onClick={() => setOpen("")}>
                                Cancel
                              </s-button>
                            </s-stack>
                          </s-stack>
                        </s-box>
                      </save.Form>
                    )}
                  </s-stack>
                </s-box>
              );
            })}
          </s-stack>
        )}
      </s-section>

      <s-section slot="aside" heading="How it works">
        <s-stack gap="base">
          <s-paragraph>
            Book parcels in your courier app as usual. The moment it adds a tracking number, your customer gets the shipped
            message. Live updates follow the delivery status in Shopify.
          </s-paragraph>
          <CourierMarquee />
          <s-text color="subdued">
            Works with 1,000+ couriers worldwide through their Shopify app or a tracking app. For some couriers whose app
            doesn’t share delivery status, MaxFlow can also connect directly.
          </s-text>
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
