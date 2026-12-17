import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { syncShipment, tick } from "../maxflow.server";

// fulfillments/create and fulfillments/update: each parcel, also when an order ships in parts or the courier app
// adds the tracking number later. The scheduler sends the shipped message and follows the courier from there.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload } = await authenticate.webhook(request);
  const id = (payload as { admin_graphql_api_id?: string }).admin_graphql_api_id;
  const s = await db.shop.findUnique({ where: { shop } });
  if (!id || !s?.waInstance || !s.plan) return new Response(); // not connected or not paying
  if (await syncShipment(shop, id)) void tick();
  return new Response();
};
