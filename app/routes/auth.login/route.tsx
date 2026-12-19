import { redirect, type LoaderFunctionArgs } from "react-router";

import { login } from "../../shopify.server";

// Installs start in the Shopify App Store or admin, never from a shop-domain form (App Store requirement 2.3.1).
// A request carrying ?shop= continues to Shopify's OAuth; anything else goes to the website.
export const loader = async ({ request }: LoaderFunctionArgs) => {
  if (new URL(request.url).searchParams.get("shop")) await login(request); // throws the OAuth redirect for a valid shop
  throw redirect("/");
};
