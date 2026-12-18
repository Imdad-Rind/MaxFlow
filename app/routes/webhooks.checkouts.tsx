import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { cartLink, STARTER, waPhone } from "../cod";

type Address = { phone?: string | null; first_name?: string | null } | null;
type CheckoutPayload = {
  token: string;
  phone?: string | null;
  sms_marketing_phone?: string | null;
  buyer_accepts_sms_marketing?: boolean;
  abandoned_checkout_url?: string | null; // left out unless the app can read customer emails
  completed_at?: string | null;
  total_price: string;
  currency: string;
  customer?: (Address & { id?: number }) | null;
  shipping_address?: Address;
  billing_address?: Address;
  line_items?: { product_id?: number | null; variant_id?: number | null; quantity?: number | null }[];
};

// checkouts/create and checkouts/update: remember the cart; the scheduler messages it an hour after the last change.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload } = await authenticate.webhook(request);
  const c = payload as CheckoutPayload;
  const s = await db.shop.findUnique({ where: { shop } });
  if (!s?.waInstance || !s.plan || !c.token || c.completed_at) return new Response();

  const phone = waPhone(c.phone || c.sms_marketing_phone || c.shipping_address?.phone || c.billing_address?.phone || c.customer?.phone, s.country);
  if (!phone) return new Response();

  const firstProduct = c.line_items?.find((i) => i.product_id)?.product_id;
  const data = {
    phone,
    customer: c.customer?.first_name || c.shipping_address?.first_name || "",
    customerId: c.customer?.id ? `gid://shopify/Customer/${c.customer.id}` : null,
    smsConsent: !!c.buyer_accepts_sms_marketing,
    url: c.abandoned_checkout_url || cartLink(shop, c.line_items),
    total: `${c.currency} ${c.total_price}`,
    productId: firstProduct ? `gid://shopify/Product/${firstProduct}` : null,
    sendAt: new Date(Date.now() + STARTER.cartDelayMinutes * 60_000),
  };
  const existing = await db.cart.findUnique({ where: { token: c.token } });
  if (!existing) await db.cart.create({ data: { token: c.token, shop, state: "WAITING", ...data } });
  else if (existing.shop === shop && existing.state === "WAITING") await db.cart.update({ where: { token: c.token }, data });
  return new Response();
};
