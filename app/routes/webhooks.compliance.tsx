import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { waPhone } from "../cod";

// Mandatory privacy webhooks for public apps.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic, payload } = await authenticate.webhook(request);
  const t = topic.toUpperCase().replace("/", "_");

  if (t === "CUSTOMERS_REDACT") {
    const p = payload as { customer?: { id?: number; phone?: string | null }; orders_to_redact?: number[] };
    const phone = waPhone(p.customer?.phone, (await db.shop.findUnique({ where: { shop } }))?.country);
    const orderIds = (p.orders_to_redact ?? []).map((id) => `gid://shopify/Order/${id}`);
    const codPhones = (await db.codOrder.findMany({ where: { shop, id: { in: orderIds } } })).map((o) => o.phone);
    const phones = [...new Set([...(phone ? [phone] : []), ...codPhones])];
    await db.$transaction([
      db.codOrder.deleteMany({ where: { shop, OR: [{ id: { in: orderIds } }, { phone: { in: phones } }] } }),
      db.message.deleteMany({ where: { shop, OR: [{ orderId: { in: orderIds } }, { phone: { in: phones } }] } }),
      db.shipment.deleteMany({ where: { shop, OR: [{ orderId: { in: orderIds } }, { phone: { in: phones } }] } }),
      db.cart.deleteMany({ where: { shop, OR: [{ phone: { in: phones } }, { customerId: p.customer?.id ? `gid://shopify/Customer/${p.customer.id}` : "-" }] } }),
    ]);
  } else if (t === "SHOP_REDACT") {
    await db.$transaction([
      db.codOrder.deleteMany({ where: { shop } }),
      db.message.deleteMany({ where: { shop } }),
      db.cart.deleteMany({ where: { shop } }),
      db.shipment.deleteMany({ where: { shop } }),
      db.shop.deleteMany({ where: { shop } }),
    ]);
  }
  // CUSTOMERS_DATA_REQUEST: the merchant gets the data from the message log; nothing to send automatically.
  return new Response();
};
