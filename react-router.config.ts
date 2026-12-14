import type { Config } from "@react-router/dev/config";

// Form posts reach the app through a proxy (the CLI tunnel in development, Caddy in production), so the browser's
// Origin never matches the URL the server sees and React Router rejects them as cross-site. Allow the app's own host.
// Shopify session tokens still authenticate every action.
const appUrl = process.env.SHOPIFY_APP_URL || process.env.HOST; // the Shopify CLI passes HOST in development
const dev = process.env.NODE_ENV !== "production";

export default {
  allowedActionOrigins: [...(appUrl ? [new URL(appUrl).host] : []), ...(dev ? ["*.trycloudflare.com"] : [])],
} satisfies Config;
