import { useEffect } from "react";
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
  return { message: "Saved" };
};

const STATE = {
  reports: { tone: "success", badge: "Updates arrive from your courier app", text: "Nothing to set up." },
  tracked: { tone: "success", badge: "MaxFlow checks this courier", text: "Status updates go to your Shopify orders and your customers." },
  needsKeys: {
    tone: "warning",
    badge: "Recommended",
    text: "Your courier app adds tracking numbers but doesn’t update delivery status, so customers only get the shipped message. Add the same API key you use in its Shopify app and MaxFlow will send picked up, out for delivery and delivered updates.",
  },
  unknown: { tone: "neutral", badge: "Shipped message only", text: "Later updates arrive when its Shopify app updates delivery status on the order." },
} as const;

export default function Couriers() {
  const { couriers } = useLoaderData<typeof loader>();
  const save = useFetcher<typeof action>();
  const shopify = useAppBridge();

  useEffect(() => {
    if (save.data?.message) shopify.toast.show(save.data.message);
  }, [save.data, shopify]);

  return (
    <s-page heading="Couriers">
      <s-section heading="How it works">
        <s-paragraph>
          Keep booking parcels in your courier app. When it marks an order fulfilled with a tracking number, your customer
          gets the shipped message on WhatsApp. Later updates (picked up, in their city, out for delivery, missed delivery,
          delivered, coming back) come from the delivery status your courier app adds to the Shopify order.
        </s-paragraph>
      </s-section>

      <s-section heading="Your couriers">
        {couriers.length === 0 ? (
          <s-paragraph>
            No parcels yet. Book an order in your courier app as usual; the courier shows up here with what MaxFlow can do
            for it.
          </s-paragraph>
        ) : (
          <s-stack gap="base">
            {couriers.map((c) => {
              const st = STATE[c.state as keyof typeof STATE];
              return (
                <s-box key={c.id} padding="base" borderWidth="base" borderRadius="base">
                  <s-stack gap="small-200">
                    <s-heading>
                      {c.name} <s-badge tone={st.tone}>{st.badge}</s-badge>
                    </s-heading>
                    <s-text color="subdued">
                      {c.parcels} parcel{c.parcels === 1 ? "" : "s"}. {st.text}
                    </s-text>
                    {(c.state === "needsKeys" || (c.state === "tracked" && c.fields.length > 0)) && (
                      <save.Form method="post">
                        <s-stack gap="small-200">
                          {c.fields.map(([k, label]) => (
                            <s-password-field
                              key={k}
                              label={label}
                              name={`${c.id}.${k}`}
                              autocomplete="off"
                              placeholder={c.saved ? "Saved. Leave blank to keep" : ""}
                            />
                          ))}
                          {c.saved && <s-checkbox label="Remove saved keys" name={`${c.id}.remove`} />}
                          <s-button type="submit" {...(save.state !== "idle" ? { loading: true } : {})}>
                            Save
                          </s-button>
                        </s-stack>
                      </save.Form>
                    )}
                  </s-stack>
                </s-box>
              );
            })}
          </s-stack>
        )}
      </s-section>

      <s-section slot="aside" heading="Checked by MaxFlow when needed">
        <s-stack gap="base">
          <CourierMarquee />
          <s-text color="subdued">Any other courier works when its Shopify app updates delivery status on the order.</s-text>
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
