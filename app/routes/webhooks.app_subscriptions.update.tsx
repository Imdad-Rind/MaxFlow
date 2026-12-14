import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

// Plan changes: a cancelled, declined, expired or frozen subscription stops all sending for the store.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload } = await authenticate.webhook(request);
  const sub = (payload as { app_subscription?: { name?: string; status?: string } }).app_subscription;
  const plan = sub?.status?.toUpperCase() === "ACTIVE" ? (sub.name ?? "") : "";
  await db.shop.updateMany({ where: { shop }, data: { plan } });
  return new Response();
};
