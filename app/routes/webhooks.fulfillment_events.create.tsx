import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { fill, waPhone, type MessageKey } from "../cod";
import { optedOut, queue, tick } from "../maxflow.server";

// Courier status updates. Courier apps (PostEx, Leopards, TCS, Trax...) and tracking services post these events
// to the Shopify fulfillment; we message the customer on the three that matter for COD.
const MESSAGE: Record<string, MessageKey> = { out_for_delivery: "outForDelivery", delivered: "delivered", attempted_delivery: "attempted" };

type EventPayload = { id: number; status?: string; order_id?: number };

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload, admin } = await authenticate.webhook(request);
  const e = payload as EventPayload;
  const key = MESSAGE[String(e.status).toLowerCase()];
  const s = await db.shop.findUnique({ where: { shop } });
  if (!key || !e.order_id || !admin || !s?.wawpInstanceId || !s.plan) return new Response();

  const id = `gid://shopify/Order/${e.order_id}`;
  const res = await admin.graphql(
    `#graphql
    query maxflowOrderContact($id: ID!) {
      order(id: $id) {
        name
        phone
        totalPriceSet { shopMoney { amount currencyCode } }
        shippingAddress { phone }
        billingAddress { phone }
        customer { defaultPhoneNumber { phoneNumber } }
      }
    }`,
    { variables: { id } },
  );
  const o = (await res.json()).data?.order;
  const phone = waPhone(o?.phone || o?.shippingAddress?.phone || o?.billingAddress?.phone || o?.customer?.defaultPhoneNumber?.phoneNumber);
  if (!o || !phone || (await optedOut(shop, phone))) return new Response();

  const money = o.totalPriceSet?.shopMoney;
  const body = fill(s.language, key, { order: o.name, store: s.storeName, total: money ? `${money.currencyCode} ${money.amount}` : "" });
  await queue(s, { phone, body, orderId: id, key: `${e.status}:${id}` }); // one message per status per order
  void tick();
  return new Response();
};
