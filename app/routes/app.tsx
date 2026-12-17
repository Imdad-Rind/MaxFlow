import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { NavLink, Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";

import { requirePlan } from "../maxflow.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await requirePlan(request);

  // eslint-disable-next-line no-undef
  return { apiKey: process.env.SHOPIFY_API_KEY || "" };
};

// The app's sections as a tab bar at the top of every page, like courier apps' menus.
const TABS = [
  ["/app", "Home"],
  ["/app/notifications", "Notifications"],
  ["/app/couriers", "Couriers"],
  ["/app/logs", "Logs"],
  ["/app/settings", "Settings"],
] as const;

export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();

  return (
    <AppProvider apiKey={apiKey}>
      <s-app-nav>
        <s-link href="/app">Home</s-link>
        <s-link href="/app/notifications">Notifications</s-link>
        <s-link href="/app/couriers">Couriers</s-link>
        <s-link href="/app/logs">Logs</s-link>
        <s-link href="/app/settings">Settings</s-link>
      </s-app-nav>
      <nav style={{ display: "flex", flexWrap: "wrap", gap: "8px 40px", padding: "16px 32px", background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,.08)" }}>
        {TABS.map(([to, label]) => (
          <NavLink
            key={to}
            to={to}
            end
            style={({ isActive }) => ({ fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", fontSize: 15, textDecoration: "none", color: isActive ? "#000" : "#6d7175", fontWeight: isActive ? 700 : 500 })}
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </AppProvider>
  );
}

// Shopify needs React Router to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
