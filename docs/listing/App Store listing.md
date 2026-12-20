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

## Listing form, ready to paste

Checked against Shopify's listing rules: no prices outside Pricing details (4.2.3), no numbers or statistics (4.3.3), a subtitle without keyword stuffing (4.4.1), and only the languages the app's own screens use (4.3.2).

**Basic app information**
- **App name:** MaxFlow: Automate & Track
- **App category:** Orders and shipping. Pick the closest subcategory the form offers (order notifications or order tracking); add a messaging or marketing category as secondary if offered.
- **Languages:** English (the app's screens are in English; customer messages in other languages are described in App details).

**App card subtitle** (55 characters)
> Automate COD confirmation and order updates on WhatsApp

**App introduction** (90 of 100 characters)
> Automate your order operations: confirm COD orders and keep customers updated on WhatsApp.

**App details** (488 of 500 characters)
> MaxFlow automates the work between an order and its delivery. It confirms Cash on Delivery orders on WhatsApp from your store's own number, so fake orders are stopped before you pay for shipping, and tags each order in Shopify so your team packs only confirmed ones. Every parcel is followed from booking to delivery, with updates sent to the customer through the courier or tracking app you already use. Messages can be written in any language, edited in your own words, or switched off.

**Features** (each under 80 characters)
1. Automated COD confirmation on WhatsApp: customers reply 1 or 2
2. Orders tagged in Shopify so your team packs only confirmed ones
3. Automatic shipping updates from booking to delivery, with your courier app
4. Abandoned cart reminders for customers who agreed to marketing
5. Operations at a glance: setup checklist, monthly results and message logs

**How the long-term positioning shows:** the name ("Automate & Track"), the subtitle, introduction and first line of the details all frame MaxFlow as order-operations automation; the tagline "Smarter Operations. Stronger Growth." goes on the feature image. The texts name only what the app does today (Shopify reviews the listing against the app). As each new module ships, add it here and the listing grows into the platform.

**Search terms:** COD confirmation · WhatsApp · order tracking · fake orders · delivery updates

**Install requirements → Sales channel:** "My app doesn't require the Shopify Online Store or Shopify POS" (MaxFlow adds nothing to the theme). Geographic requirements: none.

**Integrations** (max 6, 30 characters each): WhatsApp · PostEx · TCS · Leopards · M&P · Trax. These are the couriers MaxFlow can connect to directly (`app/courier.ts`); only PostEx has been tested live so far, so test the others or drop them before submitting.

**Support:** preferred channel email, hello@maxfloww.cloud. Support phone: the support WhatsApp number. No support portal.

**Resources:** privacy policy https://maxfloww.cloud/privacy · developer website https://maxfloww.cloud · FAQ https://maxfloww.cloud/#faq. No changelog or tutorial yet.

**Web search content**
- Title tag (53 of 60): MaxFlow: COD Confirmation & Order Updates on WhatsApp
- Meta description (144 of 160): Automate your Shopify order operations: confirm Cash on Delivery orders on WhatsApp, stop fake orders and keep customers updated until delivery.

**Pricing plans**
- **Plan name:** Starter
- **Price:** $8.99, recurring every 30 days
- **Free trial:** 10 days
- **What's included:**
  - Unlimited order and shipping messages, no per-message fees
  - 100 abandoned cart reminders a month
  - 1 broadcast a month to up to 250 customers who agreed to marketing
  - Messages sent from your own WhatsApp number

**Media**
- **Feature media:** a 2–3 minute promotional video, or one 1600×900 image with the tagline "Smarter Operations. Stronger Growth." over the app's Home screen. No prices, numbers, reviews or Shopify logos in it.
- **Screenshots:** 3–6, 1600×900, from the public app on the development store, browser bars cropped, with alt text. No customer data, prices or numbers in the images.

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
- **Protections:** see `docs/Security and data protection policy.md`, which backs each answer in the Dev Dashboard's data protection form. Answer **No** to anything listed under its "Open items" until it's done.

## Contact and testing (App testing information)

- **Merchant review email** and **App submission email:** hello@maxfloww.cloud (or the email you read daily: Shopify sends review results and merchant reviews there).
- **Test account:** none needed. MaxFlow has no separate login: it opens inside the Shopify admin. Paste:
  > No separate account is needed: MaxFlow opens inside the Shopify admin after install. To test messages, link any WhatsApp number you can scan with (WhatsApp → Linked devices → Link a device). The screencast shows the full flow for reviewers without a WhatsApp number.
- **Screencast URL:** an unlisted YouTube or Loom link to a 2–3 minute recording of steps 2–6 below, made on the development store with the public app (app.maxfloww.cloud).

**Testing instructions** (paste):
> 1. Install MaxFlow and approve the Starter test charge (development stores are never billed). The app opens on Home.
> 2. Connect WhatsApp: on Home, enter a WhatsApp number you can scan with, press Connect WhatsApp, and scan the QR code from WhatsApp → Linked devices → Link a device.
> 3. Test message: on Home, send a test message to your own number.
> 4. COD confirmation: place an order with Cash on Delivery and that phone number. Within about a minute WhatsApp asks the customer to confirm. Reply 1: the order gets the tag "MaxFlow confirmed" in Shopify.
> 5. Shipping update: fulfil the order with a tracking number. The shipped message arrives, and the parcel appears under Logs.
> 6. Notifications: switch a message off, open Edit message on another, change the text and save.
> 7. Uninstall: the WhatsApp link is removed at once; the store's data is deleted when Shopify sends the shop redaction request.
