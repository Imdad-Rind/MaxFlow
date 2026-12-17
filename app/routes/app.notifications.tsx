import { useEffect } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { isMuted } from "../cod";
import { requirePlan, shopRow } from "../maxflow.server";

// Every automatic message the merchant can turn off. Keys are message keys in cod.ts; turned-off ones are saved in
// Shop.muted. COD confirmation has its own switch (codEnabled) because turning it off sends "order received" instead.
const GROUPS = [
  {
    heading: "Orders",
    items: [
      ["received", "Order received", "Thanks the customer with the order details. Goes to prepaid orders, and to COD orders when confirmation is off."],
    ],
  },
  {
    heading: "Shipping",
    items: [
      ["shipped", "Shipped", "When your courier app books the parcel: courier, tracking number and the amount to pay."],
      ["pickedUp", "Picked up", "The courier collected the parcel."],
      ["atDestination", "Reached their city", "The parcel arrived at the courier’s office in the customer’s city."],
      ["outForDelivery", "Out for delivery", "The rider is bringing it today; reminds them to keep their phone on and the cash ready."],
      ["attempted", "Missed delivery", "The rider couldn’t reach the customer; asks them to reply to arrange delivery."],
      ["undelivered", "Coming back", "The parcel is being returned; asks them to reply for another try."],
      ["delivered", "Delivered", "Thanks the customer once the parcel is delivered."],
    ],
  },
  {
    heading: "Marketing",
    items: [["cart", "Abandoned cart reminder", "One reminder, only to customers who agreed to marketing."]],
  },
] as const;
const KEYS = GROUPS.flatMap((g) => g.items.map(([key]) => key));

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const s = await shopRow(await authenticate.admin(request));
  return { cod: s.codEnabled, on: Object.fromEntries(KEYS.map((k) => [k, !isMuted(s.muted, k)])) };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await requirePlan(request);
  const f = await request.formData();
  await db.shop.update({
    where: { shop: session.shop },
    data: { codEnabled: f.has("cod"), muted: KEYS.filter((k) => !f.has(k)).join(",") },
  });
  return { message: "Notifications saved" };
};

const on = (flag: boolean) => (flag ? { checked: true } : {}); // web components read any present attribute as true

export default function Notifications() {
  const { cod, on: enabled } = useLoaderData<typeof loader>();
  const save = useFetcher<typeof action>();
  const shopify = useAppBridge();

  useEffect(() => {
    if (save.data?.message) shopify.toast.show(save.data.message);
  }, [save.data, shopify]);

  return (
    <s-page heading="Notifications">
      <save.Form method="post">
        <s-stack gap="base">
          <s-paragraph>Choose which WhatsApp messages your customers get. Turned-off messages are skipped; everything else keeps working.</s-paragraph>
          {GROUPS.map((g) => (
            <s-section key={g.heading} heading={g.heading}>
              <s-stack gap="base">
                {g.heading === "Orders" && (
                  <s-checkbox
                    label="COD confirmation"
                    details="Asks Cash on Delivery customers to reply 1 to confirm or 2 to cancel, and tags the order in Shopify."
                    name="cod"
                    {...on(cod)}
                  />
                )}
                {g.items.map(([key, label, details]) => (
                  <s-checkbox key={key} label={label} details={details} name={key} {...on(enabled[key])} />
                ))}
              </s-stack>
            </s-section>
          ))}
          <s-button type="submit" variant="primary" {...(save.state !== "idle" ? { loading: true } : {})}>
            Save notifications
          </s-button>
        </s-stack>
      </save.Form>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
