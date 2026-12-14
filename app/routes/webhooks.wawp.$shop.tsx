import type { ActionFunctionArgs } from "react-router";
import db from "../db.server";
import { handleWawp, safeEqual } from "../maxflow.server";

// WAWP does not sign webhooks, so each store's URL carries its own secret,
// and the event's session must match that store's WAWP instance.
export const action = async ({ request, params }: ActionFunctionArgs) => {
  const s = await db.shop.findUnique({ where: { shop: params.shop ?? "" } });
  const secret = new URL(request.url).searchParams.get("secret") ?? "";
  if (!s || !safeEqual(secret, s.webhookSecret)) return new Response("Unauthorized", { status: 401 });

  const event = await request.json().catch(() => null);
  if (!event) return new Response("Bad request", { status: 400 });
  if (event.session !== s.wawpInstanceId) {
    console.warn("MaxFlow: WAWP event for another instance", s.shop, event.session);
    return new Response("Forbidden", { status: 403 });
  }
  await handleWawp(s, event);
  return new Response();
};
