# Shipment tracking

How MaxFlow tells customers where their parcel is. Shopify is the single source of truth: every message comes from Shopify's parcel data and delivery events, so it works with whichever courier app the merchant uses. Courier-specific code exists only to fill the gap for courier apps that never report delivery status. The status rules come from our WooCommerce plugin; the architecture doesn't.

```
Any courier app ──┐
                  ├──► Shopify (parcel + delivery events) ──webhooks──► MaxFlow ──► WhatsApp
MaxFlow gap-filler┘
```

Shopify doesn't track Pakistani couriers by itself: none of them is on its list of carriers with automatic shipment status. A parcel's status in Shopify only changes when an app writes a delivery event.

## How it works (built)

1. **A parcel is a Shopify fulfillment.** `fulfillments/create` and `fulfillments/update` create or refresh a `Shipment` row with the tracking company, number and link from Shopify. Orders shipped in parts get one row per parcel. A tracking number added later is picked up from the update.
2. **Shipped.** The scheduler sends "shipped" with the tracking company, number and link as Shopify has them, and the cash to pay the rider ("already paid" for prepaid orders). If the parcel has no tracking number yet, it waits 30 minutes for one and then sends "shipped" without it.
3. **Delivery events** (`fulfillment_events/create`, `webhooks.fulfillment_events.create.tsx`) send every later message, for every courier: picked up by carrier, out for delivery, attempted delivery, failure (a missed delivery, or "coming back" when the message says so) and delivered. An in-transit event is messaged only when its text says the parcel reached the customer's city. `classify()` in `app/stage.ts` reads the event's text with the plugin's rules.
4. **Gap-filler** (`app/courier.ts`, `trackShipments` in `maxflow.server.ts`). For parcels with a tracking number from one of 10 couriers (PostEx, TCS, Leopards, M&P, Trax, Call Courier, BlueEx, Rider, Daewoo Fastex, Tranzo) whose courier app hasn't posted any progress event, MaxFlow asks the courier's API every 2 hours, outside quiet hours, for up to 90 days. It writes a new status into Shopify with `fulfillmentEventCreate` (needs `write_fulfillments`), with the courier's text as the event message. It never messages the customer itself; the event's webhook does. If writing fails (for example the store hasn't approved the permission yet), the status is asked again next round. As soon as the courier app posts its own progress event, the parcel is marked `reported` and MaxFlow stops asking. Returned and cancelled have no Shopify status: they only close the parcel. The merchant enters API keys in the dashboard (optional section); Call Courier and Daewoo need none. Keys are stored encrypted (AES-256-GCM, key derived from the app secret).

Messages, in the store's language:

| Stage | Message |
| --- | --- |
| shipped | Shipped, with courier, tracking number, link and amount to pay |
| picked_up | Picked up by the courier, delivery in 2 to 6 days, with tracking |
| at_destination | Reached the customer's city |
| out_for_delivery | Out for delivery today, keep your phone on, amount to pay |
| attempted | The courier couldn't reach you, reply to arrange delivery |
| undelivered | Couldn't deliver, parcel is coming back, reply for redelivery or refund |
| delivered | Delivered, thank you |

Each stage is sent once per parcel. Stages only move forward, so a stray earlier status doesn't send an old message again. Out for delivery and attempted can alternate when the rider tries again, and each is sent at most once a day. After delivered, returned or cancelled, nothing more is sent.

Order messages (COD confirmation, order received, shipping) go to every customer who ordered and carry no "Reply STOP". STOP only stops offers: cart reminders and broadcasts.

## Known limits

- Courier APIs are called as the plugin calls them, but MaxFlow hasn't run them against live accounts yet. Test each courier with a real tracking number before telling merchants it works.
- The courier is recognised from the Shopify tracking company or link (`courierOf()`). A courier app that writes an unusual company name and no link isn't gap-filled; its own delivery events still apply.
- Messages show only the tracking company, number and link the courier app put on the Shopify parcel. A courier app that adds no link means no link in the message.
- Which Pakistani courier apps post delivery events to Shopify is untested. Some say they do (Kaarobar, Logistaan, Track My Parcel). Check one order per app.
- Writing events to parcels created by another app needs `write_fulfillments` and hasn't been tried on a real store yet.
- Daewoo's API is called with certificate checks on. The plugin turns them off, so if Daewoo's certificate is broken, its tracking fails quietly.
- The plugin's city-name normaliser (spelling variants such as "Sargodah") isn't ported: a hub named with another spelling of the customer's city doesn't count as "reached your city".
- Up to 10 parcels per store are checked per minute. A store with thousands of open parcels takes longer than 2 hours per round.
