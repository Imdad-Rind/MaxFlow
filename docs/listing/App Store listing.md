# MaxFlow App Store listing (draft)

*Updated Dec 18, 2026. Paste into the listing form in the Partner Dashboard. The form shows each field's length limit; shorten there if it complains. Positioning and pricing come from `../Growth and pricing plan.md`; the launch steps are in `../Launch checklist.md`.*

## Where we are (continue from here)

**Done**
- Shopify's pre-submission code check: 27 of 31 pass, 3 to review (courier logos and "works with" wording, billing switched on for the public app, the template `/auth/login` page), the 1 failure fixed (no myshopify.com form on the website).
- Live pages: https://maxfloww.cloud, https://maxfloww.cloud/privacy, https://maxfloww.cloud/terms. Neither names our hosting or email providers.
- App icon (`app-icon-1200.png`), the texts below, the FAQ and the reviewer test steps.
- In the app: Home (setup checklist, monthly savings), Notifications (on/off, editable texts, sending speed), Couriers, Logs, Settings, WhatsApp support button, disconnect alert emails.
- Billing: Starter, $8.99 every 30 days, 10-day free trial (Billing API).

**Still to do, in order**
1. Take the 6 screenshots and record the 2-minute demo video (lists below).
2. Create the public app in the Partner Dashboard (public distribution; this can't be changed later), and link its config with `shopify app config link`.
3. Request protected customer data access for it (answers below).
4. Switch the server to the public app: its `SHOPIFY_API_KEY` and `SHOPIFY_API_SECRET`, remove `SKIP_BILLING`, deploy, and `shopify app deploy` the public app's config. Then reinstall MaxFlow on wearfits from the App Store.
5. Run the reviewer test steps yourself on a development store.
6. Settle the Evolution API commercial licence (see the launch checklist).
7. Fill in the listing with this file and submit for review.

**Website vs listing:** the website shows Premium and Advance as "coming soon". The App Store listing describes only what's live today (Starter): Shopify reviews the listing against the app, so add Premium and Advance to the listing, pricing and screenshots only once they work and can be billed. Never use Meta's or WhatsApp's logos, or "official partner", until MaxFlow is an approved Meta Tech Provider.

## Assets in this folder

- `app-icon-1200.png`: the app icon, 1200×1200, square (Shopify rounds the corners).
- Screenshots: still to take, 1600×900, from the live app. Take these, in this order:
  1. Home: setup checklist and "What MaxFlow did for you this month".
  2. A real WhatsApp chat in English: COD question, customer replies 1, confirmation.
  3. A WhatsApp chat with the shipping updates: shipped, out for delivery, delivered.
  4. Notifications: the on/off list with one message open in the editor.
  5. Couriers: a courier card with live tracking on.
  6. Logs: parcels with their stages.

## Brand

- **Brand:** MaxFlow
- **Developer and store name** (Partner profile): MaxFlow
- **Tagline:** Smarter Operations. Stronger Growth.
- **Long-term positioning:** Business Operations Automation Platform. The brand and tagline cover where MaxFlow is going; the listing texts below describe only what the app does today (WhatsApp COD confirmation and order updates), because Shopify reviews the listing against the app.

## App name

MaxFlow: Automate & Track

(25 characters; Shopify allows 30.) The name doesn't say "COD" or "WhatsApp", so the introduction, details and search terms below must carry those words: they're what COD merchants search for.

## App introduction

Stop fake COD orders and keep every customer updated until delivery, on WhatsApp, in their language.

## App details

MaxFlow sends WhatsApp messages from your store's own WhatsApp number. Cash on Delivery customers confirm or cancel with one reply, so fake orders never reach your courier. Every parcel is followed from booking to delivery. Works with 1,000+ couriers worldwide through the courier and tracking apps you already use. Every message can be switched off or rewritten in your own words. 10-day free trial, then $8.99 a month with unlimited order messages and no per-message fees.

## Features

- Unlimited order messages: COD confirmations and shipping updates have no monthly cap and no per-message fees.
- COD confirmation on WhatsApp: customers reply 1 to confirm or 2 to cancel; orders are tagged in Shopify.
- Shipping updates from booking to delivery: shipped, picked up, out for delivery, missed delivery, delivered.
- Works with 1,000+ couriers worldwide: any courier whose Shopify app or a tracking app updates delivery status.
- Ready-made messages, each one editable in any language and switchable.
- Abandoned cart reminders and a monthly broadcast to customers who agreed to marketing.
- Safe sending: messages spaced out, quiet hours, and an email if WhatsApp disconnects.
- See what MaxFlow saved you: confirmed orders, fake orders caught, return costs avoided.

Don't write "partnered with" or "official" about any courier; MaxFlow works with them, nothing more (App Store rule 1.1.4).

Say "unlimited" only about order messages (COD confirmations, reminders and shipping updates). Cart reminders and broadcasts have monthly limits. Don't compare MaxFlow with other apps in the listing; the website can make the general point that many apps cap or charge per message.

## Category and tags

Pick the closest category in the form (order notifications / shipping and delivery tracking). Tags or search terms are below.

## Pricing (listing: Starter only)

- Plan: Starter, $8.99 every 30 days, 10-day free trial.
- Includes: unlimited order and shipping messages, 100 cart reminders a month, 1 broadcast a month (up to 250 customers who agreed to marketing).
- No per-message fees: messages go out from the store's own WhatsApp number.

## Search terms

COD confirmation, WhatsApp, order tracking, delivery updates, fake orders, courier

## Links and contact

- Privacy policy: https://maxfloww.cloud/privacy
- Terms and conditions: https://maxfloww.cloud/terms
- Website: https://maxfloww.cloud
- Support email: hello@maxfloww.cloud
- Support WhatsApp: the number in `SUPPORT_WHATSAPP` on the server, as a wa.me link

## FAQ (website and listing support section)

- **Do I need a WhatsApp Business number?** No. Any WhatsApp number works, normal or Business. Use the number your customers already know.
- **What if my phone is offline?** Messages wait and go out when WhatsApp is back. If it stays disconnected for 5 minutes, you get an email.
- **Can my WhatsApp number get banned?** MaxFlow links your number like WhatsApp Web, not through WhatsApp's official Business API. It spaces messages out and respects quiet hours to keep the risk low, but it can't be ruled out. Use 20–30 seconds between messages for a new number.
- **What does Reply STOP do?** It stops offers only (cart reminders and broadcasts). Order and shipping messages still arrive.
- **Which couriers work?** Any courier whose Shopify app adds a tracking number. Live updates arrive when its Shopify app, or a tracking app, updates delivery status. For some couriers whose app doesn't, MaxFlow can connect directly.

## Protected customer data request

In the Partner Dashboard (API access → Protected customer data), for the public app:

- **Data:** name, phone, address (city). Not email.
- **Why:** to send each customer's own order confirmation, shipping and delivery updates on WhatsApp, to confirm Cash on Delivery orders, and to send cart reminders only to customers who agreed to marketing.
- **Protections to confirm:** data used only for these features; encrypted in transit (HTTPS); access limited to the MaxFlow team; deleted on Shopify's customer and shop redaction requests; customers' marketing consent read from and saved to Shopify; privacy policy at https://maxfloww.cloud/privacy.

## Testing instructions for Shopify's reviewer

1. Install MaxFlow on the review store and approve the $8.99 test charge (development stores are never billed). The app opens on Home.
2. **Connect WhatsApp:** on Home, enter any WhatsApp number you can scan with, press Connect WhatsApp, and scan the QR code from WhatsApp → Linked devices → Link a device. The setup checklist ticks off "Connect your WhatsApp number".
3. **Test message:** on Home, send a test message to your own number.
4. **COD confirmation:** place an order with Cash on Delivery and the same phone number. Within a minute WhatsApp asks to confirm; reply 1. The order gets the tag "MaxFlow confirmed" in Shopify.
5. **Shipping update:** fulfil that order with a tracking number. The "shipped" message arrives, and the parcel appears in Logs.
6. **Notifications:** switch a message off, open Edit message on another, change the text, and save.
7. **Uninstall:** the WhatsApp link is removed at once; the store's data is deleted when Shopify sends the shop redaction request.

Demo video: record steps 2–5 (about 2 minutes) and add the link here, for reviewers who can't scan a QR code.
