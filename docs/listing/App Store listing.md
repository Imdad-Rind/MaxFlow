# MaxFlow App Store listing (draft)

*Dec 18, 2026. Paste into the listing form in the Partner Dashboard. The form shows each field's length limit; shorten there if it complains. Positioning and pricing come from `../Growth and pricing plan.md`.*

## Assets in this folder

- `app-icon-1200.png`: the app icon, 1200×1200, square (Shopify rounds the corners).
- Screenshots: still to take, 1600×900, from the live app. Take these, in this order:
  1. Home: setup checklist and "What MaxFlow did for you this month".
  2. A real WhatsApp chat in Roman Urdu: COD question, customer replies 1, confirmation.
  3. A WhatsApp chat with the shipping updates: shipped, out for delivery, delivered.
  4. Notifications: the on/off list with one message open in the editor.
  5. Couriers: a courier card with live tracking on.
  6. Logs: parcels with their stages.

## App name

MaxFlow: COD Confirm & Tracking

## App introduction

Stop fake COD orders and keep every customer updated until delivery, on WhatsApp, in Urdu.

## App details

MaxFlow sends WhatsApp messages from your store's own WhatsApp number. Cash on Delivery customers confirm or cancel with one reply, so fake orders never reach your courier. Every parcel is followed from booking to delivery, with updates in Roman Urdu, Urdu or English. Works with the courier apps you already use. Every message can be switched off or rewritten in your own words. 10-day free trial, then $8.99 a month with no per-message fees.

## Features

- COD confirmation on WhatsApp: customers reply 1 to confirm or 2 to cancel; orders are tagged in Shopify.
- Shipping updates from booking to delivery: shipped, picked up, out for delivery, missed delivery, delivered.
- Works with your courier app; connect PostEx, TCS, Leopards and more for live status.
- Messages in Roman Urdu, Urdu or English, each one editable and switchable.
- Abandoned cart reminders and a monthly broadcast to customers who agreed to marketing.
- Safe sending: messages spaced out, quiet hours, and an email if WhatsApp disconnects.
- See what MaxFlow saved you: confirmed orders, fake orders caught, return costs avoided.

Don't write "partnered with" or "official" about any courier; MaxFlow works with them, nothing more (App Store rule 1.1.4).

## Pricing

- Plan: Starter, $8.99 every 30 days, 10-day free trial.
- Includes: unlimited order and shipping messages, 100 cart reminders a month, 1 broadcast a month (up to 250 customers who agreed to marketing).
- No per-message fees: messages go out from the store's own WhatsApp number.

## Search terms

COD confirmation, WhatsApp, order tracking, Pakistan, fake orders, courier, Urdu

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
- **Which couriers work?** Any courier whose Shopify app adds a tracking number. For live updates, connect PostEx, TCS, Leopards, M&P, Trax, Call Courier, BlueEx, Rider, Daewoo Fastex or Tranzo.

## Testing instructions for Shopify's reviewer

1. Install MaxFlow on the review store and approve the $8.99 test charge (development stores are never billed). The app opens on Home.
2. **Connect WhatsApp:** on Home, enter any WhatsApp number you can scan with, press Connect WhatsApp, and scan the QR code from WhatsApp → Linked devices → Link a device. The setup checklist ticks off "Connect your WhatsApp number".
3. **Test message:** on Home, send a test message to your own number.
4. **COD confirmation:** place an order with Cash on Delivery and the same phone number. Within a minute WhatsApp asks to confirm; reply 1. The order gets the tag "MaxFlow confirmed" in Shopify.
5. **Shipping update:** fulfil that order with a tracking number. The "shipped" message arrives, and the parcel appears in Logs.
6. **Notifications:** switch a message off, open Edit message on another, change the text, and save.
7. **Uninstall:** the WhatsApp link is removed at once; the store's data is deleted when Shopify sends the shop redaction request.

Demo video: record steps 2–5 (about 2 minutes) and add the link here, for reviewers who can't scan a QR code.
