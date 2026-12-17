import { useEffect, useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { customTexts, defaultText, fill, isMuted, type MessageKey } from "../cod";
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
const EDITABLE: MessageKey[] = ["ask", ...KEYS]; // "ask" is the COD confirmation question
const LANG: Record<string, string> = { en: "English", roman: "Roman Urdu", ur: "Urdu" };

// Sample values for the example under each message.
const sample = (lang: string, store: string) => ({
  customer: "Ayesha",
  order: "#1042",
  total: "PKR 2,450",
  store,
  city: "Lahore",
  url: "https://your-store.myshopify.com/cart/…",
  tracking: "\n\nCourier: PostEx\nTracking: 21435790001473",
  pay: fill(lang, "payCash", { amount: "PKR 2,450" }),
});

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const s = await shopRow(await authenticate.admin(request));
  const own = customTexts(s.texts);
  const messages = Object.fromEntries(
    EDITABLE.map((k) => {
      const base = defaultText(s.language, k);
      return [k, {
        text: own[`${k}:${s.language}`] || base,
        custom: !!own[`${k}:${s.language}`],
        fields: [...new Set([...base.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))],
        example: fill(s.language, k, sample(s.language, s.storeName), s.texts),
      }];
    }),
  );
  return {
    cod: s.codEnabled,
    gap: s.sendGap,
    lang: LANG[s.language] ?? s.language,
    on: Object.fromEntries(KEYS.map((k) => [k, !isMuted(s.muted, k)])),
    messages,
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await requirePlan(request);
  const f = await request.formData();
  const s = await db.shop.findUniqueOrThrow({ where: { shop: session.shop } });
  // Texts are saved for the store's current message language. Unopened editors send nothing and keep their text.
  const own = customTexts(s.texts);
  for (const k of EDITABLE) {
    const id = `${k}:${s.language}`;
    const text = String(f.get(`text.${k}`) ?? "").trim().slice(0, 1000);
    if (f.has(`reset.${k}`) || (f.has(`text.${k}`) && (!text || text === defaultText(s.language, k)))) delete own[id];
    else if (text) own[id] = text;
  }
  await db.shop.update({
    where: { shop: session.shop },
    data: {
      codEnabled: f.has("cod"),
      muted: KEYS.filter((k) => !f.has(k)).join(","),
      sendGap: Math.min(120, Math.max(5, Math.round(Number(f.get("gap")) || 10))),
      texts: JSON.stringify(own),
    },
  });
  return { message: "Notifications saved" };
};

const on = (flag: boolean) => (flag ? { checked: true } : {}); // web components read any present attribute as true

type Msg = { text: string; custom: boolean; fields: string[]; example: string };

// "Edit message" under a notification: the text in the store's language, its fields, and an example.
function Editor({ k, m, note }: { k: string; m: Msg; note?: string }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <s-stack direction="inline" gap="small-200" alignItems="center">
        <s-button variant="tertiary" icon="edit" onClick={() => setOpen(true)}>
          Edit message
        </s-button>
        {m.custom && <s-badge tone="info">Your text</s-badge>}
      </s-stack>
    );
  return (
    <s-box padding="base" background="subdued" borderRadius="base">
      <s-stack gap="small-200">
        <s-stack direction="inline" justifyContent="space-between" alignItems="center">
          <s-text type="strong">Edit message</s-text>
          {/* Closing drops unsaved changes: a closed editor sends nothing, so the saved text stays. */}
          <s-button variant="tertiary" icon="x" accessibilityLabel="Close editor" onClick={() => setOpen(false)}>
            Close
          </s-button>
        </s-stack>
        <s-text-area
          label="Message"
          name={`text.${k}`}
          value={m.text}
          rows={5}
          maxLength={1000}
          details={`Fields filled in for each customer: ${m.fields.map((f) => `{${f}}`).join(" ")}${note ? `. ${note}` : ""}`}
        />
        {m.custom && <s-checkbox label="Go back to MaxFlow’s message" name={`reset.${k}`} />}
        <s-text color="subdued">Example, as last saved:</s-text>
        <div style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{m.example}</div>
      </s-stack>
    </s-box>
  );
}

export default function Notifications() {
  const { cod, gap, lang, on: enabled, messages } = useLoaderData<typeof loader>();
  const save = useFetcher<typeof action>();
  const shopify = useAppBridge();

  useEffect(() => {
    if (save.data?.message) shopify.toast.show(save.data.message);
  }, [save.data, shopify]);

  return (
    <s-page heading="Notifications">
      <save.Form method="post">
        <s-stack gap="base">
          <s-paragraph>
            Choose which WhatsApp messages your customers get, and write them in your own words. Messages are in {lang}; change
            the language in Settings.
          </s-paragraph>
          {GROUPS.map((g) => (
            <s-section key={g.heading} heading={g.heading}>
              <s-stack gap="base">
                {g.heading === "Orders" && (
                  <s-stack gap="small-200">
                    <s-checkbox
                      label="COD confirmation"
                      details="Asks Cash on Delivery customers to reply 1 to confirm or 2 to cancel, and tags the order in Shopify."
                      name="cod"
                      {...on(cod)}
                    />
                    <Editor k="ask" m={messages.ask} note="Keep the reply 1 / reply 2 instructions so customers know how to answer" />
                  </s-stack>
                )}
                {g.items.map(([key, label, details]) => (
                  <s-stack key={key} gap="small-200">
                    <s-checkbox label={label} details={details} name={key} {...on(enabled[key])} />
                    <Editor k={key} m={messages[key]} note={key === "cart" ? "A line on how to stop these messages is added if yours has none" : undefined} />
                  </s-stack>
                ))}
              </s-stack>
            </s-section>
          ))}
          <s-section heading="Sending speed">
            <s-stack gap="base">
              <s-number-field
                label="Seconds between messages"
                name="gap"
                value={String(gap)}
                min={5}
                max={120}
                details="WhatsApp can ban numbers that send many messages at once. MaxFlow sends order and shipping messages one by one, about this many seconds apart, with a little randomness. When you book many parcels together, their messages go out spread over time. Replies to customers who message you go out right away."
              />
              <s-text color="subdued">10 seconds is a safe default. Use 20–30 for a new WhatsApp number in its first weeks.</s-text>
            </s-stack>
          </s-section>
          <s-button type="submit" variant="primary" {...(save.state !== "idle" ? { loading: true } : {})}>
            Save notifications
          </s-button>
        </s-stack>
      </save.Form>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
