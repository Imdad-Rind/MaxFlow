import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { fill, isCod, isMuted, waPhone } from "../cod";
import { queue, tick } from "../maxflow.server";

type Address = { phone?: string | null; first_name?: string | null } | null;
type OrderPayload = {
  admin_graphql_api_id: string;
  name: string;
  phone?: string | null;
  currency: string;
  total_price: string;
  payment_gateway_names?: string[];
  checkout_token?: string | null;
  customer?: Address;
  shipping_address?: Address;
  billing_address?: Address;
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload, admin } = await authenticate.webhook(request);
  const o = payload as OrderPayload;
  if (o.checkout_token) {
    // the cart became an order: no recovery message, and count it as recovered if we had messaged it
    await db.cart.updateMany({ where: { token: o.checkout_token, shop, state: "WAITING" }, data: { state: "ORDERED" } });
    await db.cart.updateMany({ where: { token: o.checkout_token, shop, state: "SENT" }, data: { state: "RECOVERED" } });
  }
  const s = await db.shop.findUnique({ where: { shop } });
  if (!s?.waInstance || !s.plan) return new Response(); // not connected or not paying

  const phone = waPhone(o.phone || o.shipping_address?.phone || o.billing_address?.phone || o.customer?.phone, s.country);
  if (!phone) return new Response();

  const order = {
    name: o.name,
    customer: o.customer?.first_name || o.shipping_address?.first_name || "",
    total: `${o.currency} ${o.total_price}`,
  };

  let imageUrl: string | null = null;
  try {
    const res = await admin?.graphql(
      `#graphql
      query maxflowOrderImage($id: ID!) {
        order(id: $id) { lineItems(first: 1) { nodes { image { url } } } }
      }`,
      { variables: { id: o.admin_graphql_api_id } },
    );
    imageUrl = (await res?.json())?.data?.order?.lineItems?.nodes?.[0]?.image?.url ?? null;
  } catch (e) {
    console.error("MaxFlow order image", o.name, e); // the message still goes out as text
  }

  if (s.codEnabled && isCod(o.payment_gateway_names)) {
    await db.codOrder.upsert({
      where: { id: o.admin_graphql_api_id },
      update: {},
      create: { id: o.admin_graphql_api_id, shop, phone, ...order, imageUrl, state: "PENDING", nextAt: new Date() },
    });
  } else if (!isMuted(s.muted, "received")) {
    const body = fill(s.language, "received", { ...order, order: o.name, store: s.storeName }, s.texts);
    await queue(s, { phone, body, imageUrl, orderId: o.admin_graphql_api_id, key: `received:${o.admin_graphql_api_id}` });
  }
  void tick(); // send now instead of waiting for the next minute
  return new Response();
};
