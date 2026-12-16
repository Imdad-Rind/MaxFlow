# Shipment tracking plan

How MaxFlow tells customers where their parcel is, what limits it today, and how to close the gaps.

## How it works today (built)

MaxFlow never talks to couriers or courier apps. It only listens to Shopify:

**courier → courier app → Shopify order → MaxFlow → WhatsApp to the customer**

| What Shopify receives | What the customer gets | Works for |
| --- | --- | --- |
| Order fulfilled with courier, tracking number and link (`orders/fulfilled`) | **Shipped**, with tracking | Every store: the courier app or the merchant marks it fulfilled |
| Delivery status on the fulfilment (`fulfillment_events/create`): out for delivery, delivered, attempted delivery | **Out for delivery**, **Delivered**, **Delivery attempted** | Only stores whose courier app reports these statuses to Shopify |

Each message is sent once per order, in the store's language, and never to customers who replied STOP. Other Shopify statuses, such as in transit, delayed and failed, are not messaged.

## The gap

If a courier app keeps delivery statuses in its own portal, or texts the customer itself, Shopify never gets them. Those customers only receive **Shipped**.

To do: test each major Pakistani courier app (PostEx, Leopards, TCS, Trax, M&P) on a store and record whether it updates the delivery status on the Shopify order.

## Options to close it

| Option | How | Effort | Cost | Notes |
| --- | --- | --- | --- | --- |
| 1. "Track" reply | Customer replies *track* or *kahan hai*, and MaxFlow answers with the tracking link from the order | Small | None | Works for every courier on day one. Not automatic: the customer has to ask |
| 2. Tracking aggregator | Send the tracking number to AfterShip, 17TRACK or TrackingMore. They report status changes back to MaxFlow | Medium (one integration) | Per shipment | Covers many couriers at once. Check coverage of Pakistani couriers first |
| 3. Direct courier APIs | Check each courier's own tracking API | Large (one integration per courier) | None | Only for the top couriers. Some may need each merchant's courier login |
| 4. Merchant updates Shopify | Merchant sets the delivery status on the order by hand, and MaxFlow messages as usual | None | None | Fine for small stores. Not something to rely on |

Also worth adding to the built messages: **Delayed** and **Failed delivery**. For COD, a failed delivery usually means the parcel is coming back, and a quick WhatsApp can save the sale.

## Recommended order

1. Launch Starter with what's built.
2. Add the "track" reply (option 1), plus Delayed and Failed delivery messages.
3. Run the courier app test above.
4. For couriers that don't report statuses: pick option 2 if a service covers them well and the cost fits the plan price, otherwise option 3 for the most-used ones. This could be a Premium feature.
