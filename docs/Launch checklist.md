# Starter launch checklist

What's left before MaxFlow Starter goes on the Shopify App Store. The code side is done and tested (see "Tested" at the end).

## 1. MaxFlow's WhatsApp gateway (us, not merchants)

- MaxFlow runs its own Evolution API server (MaxFlow Gateway 2.39.0 from `gateway/`, with PostgreSQL and Redis). MaxFlow creates one instance per store, and the merchant only scans a QR code in the app.
- Set the same long random `EVOLUTION_API_KEY` for the gateway and for MaxFlow. Never commit it. Keep the gateway's port bound to `127.0.0.1`.
- **License:** Evolution API's license asks for a visible notice that it's in use. The merchant dashboard doesn't show one (owner's decision), so get a commercial license, or written confirmation that none is needed, before selling to other merchants, ask Evolution Foundation about a commercial license (suporte@evofoundation.com.br). Our build removes 2.4.0's license-server activation; the license's notice condition still applies.
- Update the gateway quickly when WhatsApp changes something: messages can stop arriving while the connection still looks healthy.
- Capacity: about 30–60 stores per 2 vCPU server (see `Analysis, gateway and hosting plan.md`). Load-test before going past 30.

## 2. Hosting

- One always-on server (for example Hostinger KVM 2 in Kuala Lumpur) running the gateway and MaxFlow, with a public HTTPS URL for MaxFlow. Use exactly **one MaxFlow instance**: the send scheduler runs inside the app every minute.
- Build the `Dockerfile` with `--build-arg SHOPIFY_APP_URL=<the public URL>`: React Router only accepts form posts from that host (`react-router.config.ts`). `npm run docker-start` runs migrations, then starts the app.
- The database is SQLite. Mount a persistent volume (for example `/data`) and set `DATABASE_URL=file:/data/maxflow.sqlite`. Without the volume, every deploy wipes all stores' data.
- Environment variables:

| Variable | Value |
| --- | --- |
| `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET` | the production app's client ID and secret |
| `SHOPIFY_APP_URL` | the public URL |
| `SCOPES` | `read_orders,write_orders,read_customers,write_customers,read_fulfillments,write_fulfillments,read_products` |
| `DATABASE_URL` | see above |
| `EVOLUTION_URL` | the gateway's address, e.g. `http://localhost:8080` (same server) |
| `EVOLUTION_API_KEY` | the gateway's `AUTHENTICATION_API_KEY` |
| `BILLING_TEST` | leave unset in production. `true` makes every charge a test charge. Development stores always get test charges. |
| `NODE_ENV` | `production` (the Dockerfile sets it) |
| `RESEND_API_KEY` | API key from a Resend account, for the email merchants get when their WhatsApp has been unlinked for 5 minutes. Without it, the alert is only logged. |
| `SUPPORT_WHATSAPP` | our support WhatsApp number in international format, e.g. `923001234567`, for the "Help on WhatsApp" button on every app page and in the disconnect email. Without it, the button emails hello@maxfloww.cloud. |
| `ALERT_FROM` | sender for those emails on a domain verified in Resend, e.g. `MaxFlow <alerts@maxfloww.cloud>` |
| `SKIP_BILLING` | leave unset in production. `true` turns billing off, for our own store's custom-distribution app only (custom apps can't use the Billing API). On the public app it would make MaxFlow free for everyone. |

## 3. Shopify app setup

- Create a separate production app ("MaxFlow") in the Dev Dashboard. Keep "MaxFlow dev" for testing.
- Add a `shopify.app.production.toml` with the production client ID and URLs, then run `shopify app deploy --config production`. Scopes and webhooks come from the toml.
- Distribution: **Public** (App Store). This choice can't be undone.
- Pricing: MaxFlow charges through the Billing API (Starter, $8.99 every 30 days, 10-day free trial), so pick that option in the listing's pricing, not Shopify's hosted ("managed") pricing.
- Protected customer data: request **name, phone, address** (no email) on the production app, and fill in the data-use reasons: COD confirmation, order updates, cart reminders. This is needed for `orders/*`, `checkouts/*` and customer phone numbers.
- Reinstall on the test store after deploying, because the scopes changed (`read_customers`, `read_fulfillments`, `read_products` were added, then `write_customers` and `write_fulfillments`). Installed stores approve the new permissions the next time they open the app.

## 4. App Store listing

Drafts and assets are in `docs/listing/` (Dec 18, 2026): `App Store listing.md` (name, texts, features, FAQ, reviewer test steps) and `app-icon-1200.png`. Privacy policy: https://maxfloww.cloud/privacy (`app/routes/privacy.tsx`). Still to do: screenshots and a 2-minute demo video. The landing page no longer asks for a myshopify.com address (App Store rule 2.3.1).

One server, one app: MaxFlow serves one Shopify app at a time. At launch, switch the server's `SHOPIFY_API_KEY` and `SHOPIFY_API_SECRET` to the public app, remove `SKIP_BILLING`, and reinstall MaxFlow on wearfits from the App Store (it then needs a plan like any store).


- App name, icon (1200×1200), short and long description, and 3–6 screenshots of the dashboard.
- Privacy policy URL. It must say what we store: customer phone and first name, order number and total, message text; kept until uninstall or redaction.
- Support email and an FAQ that covers: "Do I need a WhatsApp Business number?", "What if my phone is offline?" and "What does Reply STOP do?".
- Test instructions for Shopify reviewers: how to connect WhatsApp, and a store login if needed.

## 5. Before submitting: one real end-to-end run

These couldn't be done locally. Run them on a hosted URL with a store that can take orders (a Partner development store, or a paid store):

1. Install, then approve the $8.99 test charge, then the dashboard opens.
2. Connect WhatsApp by scanning the QR, then send a test message.
3. Place a COD order, then reply "1" from the customer's phone. The order should get the `MaxFlow confirmed` tag.
4. Abandon a checkout with a phone number and SMS marketing ticked. One hour later a WhatsApp message arrives.
5. Fulfil the order with tracking. The shipping update arrives.
6. Send the monthly broadcast to a customer who has marketing consent.
7. Uninstall. The WhatsApp session is deleted on our side.

## Tested (2026-12-14, locally)

- 9 unit tests: phone format, reply reading, COD detection, quiet hours, month start, cart link, Starter limits, and every message in English, Roman Urdu and Urdu.
- 21 end-to-end checks against the built server with signed Shopify webhooks and a mock gateway:
  - billing on and off
  - pause while WhatsApp is disconnected, and catch-up after reconnecting
  - COD confirm, cancel, re-ask, review, and voice-note handling
  - STOP and START
  - order received and shipping messages
  - cart reminder after the delay, recovered cart, no-consent skip, and the 100-a-month cap
  - read receipts, and fake or replayed WhatsApp events
  - privacy redaction
  - uninstall cleanup
  - every gateway call uses MaxFlow's token
- Every GraphQL query and mutation was checked against the live Admin API schema.
- Typecheck, lint and production build are clean.
