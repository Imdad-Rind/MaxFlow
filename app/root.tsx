import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteError } from "react-router";

// Catches what the routes' own boundaries pass up (Shopify's only handles its login redirects), so a dropped
// connection or a request made while MaxFlow restarts shows a plain message instead of React Router's code trace.
export function ErrorBoundary() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  if (!notFound) console.error(error);
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>{notFound ? "Page not found" : "MaxFlow couldn’t load"}</title>
        <Meta />
        <Links />
      </head>
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "48px 24px", textAlign: "center", color: "#303030" }}>
        <h1 style={{ fontSize: 20 }}>{notFound ? "Page not found" : "MaxFlow couldn’t load this page"}</h1>
        <p>{notFound ? "This page doesn’t exist." : "Your connection may have dropped, or MaxFlow was updating for a moment. Your messages are safe."}</p>
        {!notFound && (
          <button type="button" onClick={() => window.location.reload()} style={{ padding: "8px 16px", fontSize: 14, cursor: "pointer" }}>
            Reload
          </button>
        )}
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <link rel="icon" href="/logo.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://cdn.shopify.com/" />
        <link
          rel="stylesheet"
          href="https://cdn.shopify.com/static/fonts/inter/v4/styles.css"
        />
        <Meta />
        <Links />
      </head>
      <body>
        <Outlet />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
