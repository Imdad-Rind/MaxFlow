import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { deleteWhatsapp } from "../maxflow.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, session, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // Webhook requests can trigger multiple times and after an app has already been uninstalled.
  // If this webhook already ran, the session may have been deleted previously.
  if (session) {
    await db.session.deleteMany({ where: { shop } });
  }
  // Stop sending and free the WhatsApp session; the store's data is deleted by the shop/redact webhook.
  const s = await db.shop.findUnique({ where: { shop } });
  if (s) await deleteWhatsapp(s);
  await db.shop.updateMany({ where: { shop }, data: { wawpInstanceId: "", wawpWebhookUrl: "", plan: "" } }); // Shopify cancels the subscription on uninstall

  return new Response();
};
