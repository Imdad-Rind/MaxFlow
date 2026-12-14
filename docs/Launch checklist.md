# Starter launch checklist

What's left before MaxFlow Starter goes on the Shopify App Store. The code side is done and tested (see "Tested" at the end).

## 1. MaxFlow's WhatsApp account (us, not merchants)

- Merchants never see the gateway. MaxFlow owns one WAWP account. The server creates one WhatsApp session per store, and the merchant only scans a QR code in the app.
- Put the account token in the host's environment as `WAWP_ACCESS_TOKEN`. Never commit it.
- Check the WAWP plan's number quota: each installed store uses one session. `session/create` returns 403 `quota_reached` when it's full, and the merchant sees "WhatsApp couldn't be connected right now".
- Still to ask WAWP: whether running many merchants under one account is allowed (questions in `WAWP Integration and Gap Fixes.md`).

## 2. Hosting

- One always-on Node 22 server with a public HTTPS URL. Use exactly **one instance**: the send scheduler runs inside the app every minute.
- The `Dockerfile` works as is. `npm run docker-start` runs migrations, then starts the app.
- The database is SQLite. Mount a persistent volume (for example `/data`) and set `DATABASE_URL=file:/data/maxflow.sqlite`. Without the volume, every deploy wipes all stores' data.
- Environment variables:

| Variable | Value |
| --- | --- |
| `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET` | the production app's client ID and secret |
| `SHOPIFY_APP_URL` | the public URL |
| `SCOPES` | `read_orders,write_orders,read_customers,read_fulfillments,read_products` |
| `DATABASE_URL` | see above |
| `WAWP_ACCESS_TOKEN` | MaxFlow's WAWP token |
| `BILLING_TEST` | leave unset in production. `true` makes every charge a test charge. Development stores always get test charges. |
| `NODE_ENV` | `production` (the Dockerfile sets it) |

## 3. Shopify app setup

- Create a separate production app ("MaxFlow") in the Dev Dashboard. Keep "MaxFlow dev" for testing.
- Add a `shopify.app.production.toml` with the production client ID and URLs, then run `shopify app deploy --config production`. Scopes and webhooks come from the toml.
- Distribution: **Public** (App Store). This choice can't be undone.
- Pricing: MaxFlow charges through the Billing API (Starter, $9.99 every 30 days, no trial), so pick that option in the listing's pricing, not Shopify's hosted ("managed") pricing.
- Protected customer data: request **name, phone, address** (no email) on the production app, and fill in the data-use reasons: COD confirmation, order updates, cart reminders. This is needed for `orders/*`, `checkouts/*` and customer phone numbers.
- Reinstall on the test store after deploying, because the scopes changed (`read_customers`, `read_fulfillments`, `read_products` were added).

## 4. App Store listing

- App name, icon (1200×1200), short and long description, and 3–6 screenshots of the dashboard.
- Privacy policy URL. It must say what we store: customer phone and first name, order number and total, message text; kept until uninstall or redaction.
- Support email and an FAQ that covers: "Do I need a WhatsApp Business number?", "What if my phone is offline?" and "What does Reply STOP do?".
- Test instructions for Shopify reviewers: how to connect WhatsApp, and a store login if needed.

## 5. Before submitting: one real end-to-end run

These couldn't be done locally. Run them on a hosted URL with a store that can take orders (a Partner development store, or a paid store):

1. Install, then approve the $9.99 test charge, then the dashboard opens.
2. Connect WhatsApp by scanning the QR, then send a test message.
3. Place a COD order, then reply "1" from the customer's phone. The order should get the `COD confirmed` tag.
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
