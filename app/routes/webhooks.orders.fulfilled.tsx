import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { fill, waPhone } from "../cod";
import { optedOut, queue, tick } from "../maxflow.server";

type Fulfillment = { tracking_company?: string | null; tracking_number?: string | null; tracking_url?: string | null };
type OrderPayload = {
  admin_graphql_api_id: string;
  name: string;
  phone?: string | null;
  fulfillments?: Fulfillment[];
  customer?: { phone?: string | null } | null;
  shipping_address?: { phone?: string | null } | null;
  billing_address?: { phone?: string | null } | null;
};

// Shipping update with the courier and tracking link the merchant entered in Shopify.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload } = await authenticate.webhook(request);
  const s = await db.shop.findUnique({ where: { shop } });
  if (!s?.wawpInstanceId || !s.plan) return new Response(); // not connected or not paying

  const o = payload as OrderPayload;
  const phone = waPhone(o.phone || o.shipping_address?.phone || o.billing_address?.phone || o.customer?.phone);
  if (!phone || (await optedOut(shop, phone))) return new Response();

  const f = o.fulfillments?.at(-1);
  const tracking = [f?.tracking_company, f?.tracking_number, f?.tracking_url].filter(Boolean).join("\n");
  const body = fill(s.language, "shipped", { order: o.name, store: s.storeName, tracking: tracking && `\n\n${tracking}` });
  await queue(s, { phone, body, orderId: o.admin_graphql_api_id, key: `shipped:${o.admin_graphql_api_id}` });
  void tick();
  return new Response();
};
