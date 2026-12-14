import type { ActionFunctionArgs } from "react-router";
import db from "../db.server";
import { handleWhatsapp, safeEqual, WEBHOOK_SECRET_HEADER } from "../maxflow.server";

// WhatsApp gateway (Evolution API) events for one store. The gateway doesn't sign webhooks, so it sends the store's
// own secret in a header, and the event's instance must be that store's.
export const action = async ({ request, params }: ActionFunctionArgs) => {
  const s = await db.shop.findUnique({ where: { shop: params.shop ?? "" } });
  const secret = request.headers.get(WEBHOOK_SECRET_HEADER) ?? "";
  if (!s || !safeEqual(secret, s.webhookSecret)) return new Response("Unauthorized", { status: 401 });

  const event = await request.json().catch(() => null);
  if (!event) return new Response("Bad request", { status: 400 });
  if (!s.waInstance || event.instance !== s.waInstance) {
    console.warn("MaxFlow: WhatsApp event for another instance", s.shop, event.instance);
    return new Response("Forbidden", { status: 403 });
  }
  await handleWhatsapp(s, event);
  return new Response();
};
