import { useEffect } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { requirePlan, shopRow, tick } from "../maxflow.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { language, returnFee, reminderHours, expireHours, autoCancel, quietStart, quietEnd, timezone, currency } = await shopRow(await authenticate.admin(request));
  return { language, returnFee, reminderHours, expireHours, autoCancel, quietStart, quietEnd, timezone, currency };
};

const int = (v: FormDataEntryValue | null, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? Math.min(max, Math.max(min, n)) : fallback;
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await requirePlan(request);
  const current = await db.shop.findUniqueOrThrow({ where: { shop: session.shop } });
  const f = await request.formData();
  const language = String(f.get("language"));
  await db.shop.update({
    where: { shop: session.shop },
    data: {
      language: ["en", "ur", "roman"].includes(language) ? language : "roman",
      autoCancel: f.has("autoCancel"),
      reminderHours: int(f.get("reminderHours"), 1, 72, current.reminderHours),
      returnFee: int(f.get("returnFee"), 0, 100_000, current.returnFee),
      expireHours: int(f.get("expireHours"), 1, 168, current.expireHours),
      quietStart: int(f.get("quietStart"), 0, 23, current.quietStart),
      quietEnd: int(f.get("quietEnd"), 0, 23, current.quietEnd),
    },
  });
  void tick();
  return { message: "Settings saved" };
};

const on = (flag: boolean) => (flag ? { checked: true } : {}); // web components read any present attribute as true

export default function Settings() {
  const s = useLoaderData<typeof loader>();
  const save = useFetcher<typeof action>();
  const shopify = useAppBridge();

  useEffect(() => {
    if (save.data?.message) shopify.toast.show(save.data.message);
  }, [save.data, shopify]);

  return (
    <s-page heading="Settings">
      <save.Form method="post">
        <s-section heading="Messages">
          <s-stack gap="base">
            <s-select label="Language" name="language" value={s.language}>
              <s-option value="en">English</s-option>
              <s-option value="ur">Urdu</s-option>
              <s-option value="roman">Roman Urdu</s-option>
            </s-select>
            <s-heading>Quiet hours ({s.timezone.replace(/_/g, " ")} time)</s-heading>
            <s-grid gridTemplateColumns="1fr 1fr" gap="base">
              <s-number-field label="From (0–23)" name="quietStart" value={String(s.quietStart)} min={0} max={23} />
              <s-number-field label="Until (0–23)" name="quietEnd" value={String(s.quietEnd)} min={0} max={23} />
            </s-grid>
            <s-text color="subdued">Order messages wait until quiet hours end. Replies to customers go out right away.</s-text>
          </s-stack>
        </s-section>

        <s-section heading="COD confirmation">
          <s-stack gap="base">
            <s-number-field
              label={`Your cost of a refused COD parcel (${s.currency})`}
              name="returnFee"
              value={String(s.returnFee)}
              min={0}
              details="Delivery and return charges you pay when a COD customer refuses the parcel. Home uses it to estimate what MaxFlow saved you."
            />
            <s-number-field label="Send a reminder after (hours)" name="reminderHours" value={String(s.reminderHours)} min={1} max={72} />
            <s-number-field label="Close unanswered orders after (hours)" name="expireHours" value={String(s.expireHours)} min={1} max={168} />
            <s-checkbox
              label="Cancel orders in Shopify when the customer cancels or never replies"
              details="When off, MaxFlow only tags the order so your team can decide."
              name="autoCancel"
              {...on(s.autoCancel)}
            />
            <s-button type="submit" variant="primary" {...(save.state !== "idle" ? { loading: true } : {})}>
              Save settings
            </s-button>
          </s-stack>
        </s-section>
      </save.Form>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
