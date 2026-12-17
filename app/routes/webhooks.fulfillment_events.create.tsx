import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { classify, type Stage } from "../stage";
import { advance, syncShipment, tick } from "../maxflow.server";

// Every delivery message comes from here: Shopify's delivery events, posted by the courier's Shopify app or by our own
// courier tracking (postEvent in maxflow.server.ts). Delayed and other in-transit events are not messaged.
const STAGE: Record<string, Stage | ""> = {
  carrier_picked_up: "picked_up",
  in_transit: "", // "reached your city" only, read from the event's message below
  out_for_delivery: "out_for_delivery",
  attempted_delivery: "attempted",
  failure: "attempted", // delivery failed: ask the customer, as for a missed attempt
  delivered: "delivered",
};
// Progress a courier app only posts if it reports to Shopify by itself.
const PROGRESS = ["carrier_picked_up", "in_transit", "out_for_delivery", "attempted_delivery"];

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload } = await authenticate.webhook(request);
  const e = payload as { fulfillment_id?: number; status?: string; message?: string | null };
  const status = String(e.status).toLowerCase();
  const s = await db.shop.findUnique({ where: { shop } });
  if (!(status in STAGE) || !e.fulfillment_id || !s?.waInstance || !s.plan) return new Response();

  const sh = await syncShipment(shop, `gid://shopify/Fulfillment/${e.fulfillment_id}`);
  if (!sh) return new Response();

  // Our own events carry the courier's status text we last saved. Any other progress event means the courier's
  // Shopify app reports by itself, so we stop asking the courier for this parcel.
  const ours = !!e.message && e.message === sh.status;
  if (!ours && !sh.reported && PROGRESS.includes(status)) await db.shipment.update({ where: { id: sh.id }, data: { reported: true } });

  const told = classify(e.message ?? "", sh.city);
  const stage =
    status === "in_transit" ? (told === "at_destination" ? told : "") : status === "failure" && told === "undelivered" ? told : STAGE[status];
  await advance(s, sh, stage);
  void tick();
  return new Response();
};
