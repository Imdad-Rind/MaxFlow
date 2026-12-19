# MaxFlow growth and pricing plan

*Dec 18, 2026. Goal: more stores that pay every month. Items marked **proposed** still need the owner's decision.*

## Status (Dec 18, 2026)

| Item | Status |
| --- | --- |
| 10-day free trial | **Built** (`trialDays: 10` in `app/shopify.server.ts`), on the current Billing API |
| Notifications on/off for every message | **Built** (Notifications tab, deployed) |
| Sending speed: seconds between messages, default 10, randomised | **Built** (Notifications tab), not deployed yet |
| Unlimited order messages; 100 cart reminders and 1 broadcast a month | **Built** (`STARTER` in `app/cod.ts`) |
| Live courier updates, ready-made messages editable in any language | **Built** |
| Price $8.99/month (decided Dec 18, 2026) | **Built** (`app/shopify.server.ts`, landing page) |
| Yearly plan ($89) | Not built (set up with Shopify App Pricing) |
| Founding price lock | Not built |
| Editable messages | **Built** (Notifications tab: Edit message on each notification, in the store's language) |
| Disconnect alerts by email | **Built** with Resend (decided Dec 18, 2026): email after 5 minutes unlinked, from WhatsApp's own connection events. Needs a Resend account, `RESEND_API_KEY` and `ALERT_FROM` on the server |
| Savings counter on Home | **Built** (confirmed, caught and return costs saved this month, in the store's currency; return cost per parcel in Settings, default 300) |
| Setup checklist | **Built** (Home, until all 4 steps are done) |
| Shopify App Pricing (hosted billing) | Not built (still Billing API) |
| Trial messages to the merchant (sections 5) | Not built |
| In-app review request, monthly report, uninstall question (sections 6 and 8) | Not built |
| Public App Store app and listing | Not started |

## 1. Positioning

**"Stop fake COD orders and keep every customer updated until delivery, on WhatsApp, in their language."**

Sell the money MaxFlow saves, not "WhatsApp automation". A COD merchant's biggest leak is orders that are refused or returned: they pay delivery and return fees on stock that comes back. MaxFlow owns **COD and delivery, wherever stores sell cash on delivery**.

### Closest competitor: WhatFlow (checked Dec 17, 2026)

[WhatFlow](https://apps.shopify.com/whatflow), 4.1 stars from 388 reviews, launched Oct 2024, listing badge "Based in Pakistan". It links WhatsApp by QR code ("Link a Device"), the same method as MaxFlow.

| Plan | Price/month | Messages included | COD confirmation |
| --- | --- | --- | --- |
| Free | $0 | 50, then $0.01 each | Yes |
| Starter | $4.99 | 1,000 | No |
| Growth | $9.99 | 2,000 | Yes |
| Professional | $14.99 | 4,000 | Yes |
| Enterprise | $24.99 | 7,500 | Yes |
| Ultimate | $49.99 | not listed | Not listed |

- Every paid plan has a 3-day trial. COD confirmation on a paid plan starts at $9.99.
- Merchants can edit the text of each notification.
- English only. No named courier integration: tracking numbers and shipping alerts, but no picked up, out for delivery, missed delivery or coming back updates.
- Most visible complaint in recent reviews: the WhatsApp link keeps dropping and merchants have to re-link.

## 2. How paying stores are made

**Paying stores = installs × setup completed × trial → paid × months kept**

| Stage | What decides it | What we change |
| --- | --- | --- |
| Installs | App Store search and listing, outside channels | Sections 6 and 7 |
| Setup completed (WhatsApp connected within 24 hours) | A setup that's simple to follow | Setup checklist |
| Trial → paid | Merchant sees money saved before the trial ends | Savings counter, trial reminders |
| Months kept | Reliability, and seeing value every month | Disconnect alerts, monthly report |

Example target (an assumption, not market data): **100 paying stores in 90 days** needs about 400 installs, 70% connecting WhatsApp, and 35% of those paying. Track every stage weekly from launch.

## 3. Pricing (decided Dec 18, 2026)

| Plan | Price | What's in it |
| --- | --- | --- |
| **Starter** | **$8.99/month**, or **$89/year** (about 2 months free) | 10-day free trial. COD confirmation, order and live courier updates, messages editable in any language, Notifications on/off, unlimited order messages, 100 cart reminders and 1 broadcast a month |
| **Premium** | $19.99/month, only once it's built | From the spec (section 16): COD risk scoring, all couriers, full cart reminder sequences, shared inbox |

Why:

- **Price against WhatFlow:** $8.99 is below WhatFlow's cheapest plan with COD confirmation ($9.99) and includes more, without MaxFlow looking cheap. $4.99 would read as a toy and is hard to raise later.
- **Value in money saved:** the listing says "one stopped fake order pays for the month". Check it against typical return fees in each market.
- **Loss aversion:** "Every unconfirmed COD order is a gamble."
- **10-day trial (decided Dec 18, 2026), not 3:** a COD parcel often takes 2–6 days, so a shorter trial ends before the merchant sees a delivery; 10 days leaves time to see a few full COD-to-delivery cycles. Once billing moves to Shopify App Pricing (section 4, step 5), Shopify counts used trial days over 180 days, so reinstalling doesn't reset the trial. Our current Billing API code doesn't track that.
- **Unlimited order messages:** messages cost us nothing (they go out from the merchant's own number). Keep caps only on broadcasts and cart reminders.
- **Yearly plan:** money up front, and yearly payers rarely cancel mid-year.
- **Founding price:** "The first 100 stores keep $8.99 for life."
- **No free plan for now** (all plans are paid). If installs are weak after 60 days, try a free plan of 30 orders a month.

## 4. Build before listing (in this order)

1. **Editable messages.** Each notification gets an edit box with its fill-in fields (`{customer}`, `{order}`, `{store}`, …), a preview, and Reset to default. Each language keeps its own text. Today every message is fixed text in `app/cod.ts`.
2. **Disconnect alerts.** When WhatsApp has been unlinked for 5 minutes, email the merchant (Resend) and show a banner. Messages already wait and send after reconnecting, so the listing can say "Never lose a message when WhatsApp disconnects".
3. **Savings counter on Home:** "This month: 42 COD orders confirmed · 6 fake orders cancelled · about 2,700 in return fees saved", in the store's currency. The estimate uses a return fee the merchant can set, with a sensible default.
4. **Setup checklist:** connect WhatsApp → send a test message → choose a language → connect your courier, with progress ("3 of 4 done").
5. **Shopify's hosted billing (Shopify App Pricing)** with the 10-day trial and the yearly plan, replacing our own billing code (`billing` in `app/shopify.server.ts`, `requirePlan` in `app/maxflow.server.ts`).

## 5. Converting trials into paying stores

Message the merchant on WhatsApp, the channel they already read:

- **Day 0:** "Welcome. Scan the QR code to go live" (only if not connected yet).
- **Day 1:** "Your first COD order was confirmed in 4 minutes ✅".
- **Day 3:** "Connect your courier so customers get live delivery updates".
- **Day 5:** "So far: X confirmed, Y fake orders stopped, about Z saved".
- **Day 8:** the same summary again, with the numbers so far.
- **Day 9:** "Your trial ends tomorrow. Your founding price of $8.99 is locked."

## 6. Shopify App Store

- **App name: "MaxFlow: Automate & Track"** (decided Dec 20, 2026; 25 of 30 characters). It has no search terms, so "COD" and "WhatsApp" go in the introduction, details and search terms.
- **First lines of the listing:** the money outcome, then what WhatFlow doesn't have: 1,000+ couriers worldwide, messages in any language, disconnect alerts.
- **Screenshots:** real WhatsApp chats in English (COD confirm, out for delivery), plus the Couriers and Notifications tabs.
- **Reviews:** ask inside the app after the 10th confirmed order. Never pay or offer discounts for reviews (Shopify forbids it). Reply to every review.
- **Don't name WhatFlow** in the listing; compare features plainly.
- **Later:** the "Built for Shopify" badge.

## 7. Channels outside the App Store

- **Courier partnerships:** co-marketing with couriers that carry a lot of COD. Fewer refused parcels means fewer returns for them too.
- **Shopify agencies and freelancers:** a referral share. They set up new stores every week.
- **Facebook and WhatsApp seller groups:** short videos in each market's language and real stores' savings, with their permission.
- **YouTube:** a 3-minute setup video, which also helps support.
- **Merchant referrals:** "Refer a store, both get a month free."
- **Direct outreach:** Shopify stores with COD get a 10-minute setup call. Do the first 30 by hand and learn why they buy or don't.

## 8. Keeping stores paying

- **Monthly report on WhatsApp:** fake orders stopped, delivery updates sent, money saved.
- **Reliability first:** disconnect alerts, a status page, and a fast reply when WhatsApp breaks.
- **Exit question on uninstall:** "Why are you leaving?" Fix the top reason each month.

## 9. Risks

- **WhatsApp bans and drops:** QR-linked WhatsApp isn't the official API. Keep sending limits and quiet hours, add disconnect alerts, and explain the risk in the FAQ.
- **Evolution API licence:** settle before selling (see `Launch checklist.md`).
- **Server capacity:** about 30–60 stores per server. Plan a second server before store 40.
- **Shopify app review:** reviewers may question QR linking. Prepare clear test instructions and privacy answers.
- **Distribution:** the current production app installs on wearfits without billing; the App Store needs a separate public app, because distribution can't be changed later.

## 10. 30/60/90 days

- **Days 0–30:** editable messages, disconnect alerts, savings counter, setup checklist. Shopify App Pricing, the public app, the listing, and submit for review.
- **Days 31–60:** after approval, hand-onboard 30 founding stores, collect 15+ reviews, sign the first courier or agency partner.
- **Days 61–90:** track each stage of section 2 weekly, fix the weakest, and start Premium with COD risk scoring.
