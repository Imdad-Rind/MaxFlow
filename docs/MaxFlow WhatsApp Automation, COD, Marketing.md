# MaxFlow: WhatsApp Automation, COD, Marketing

*Pakistan market · Working draft · Dec 14, 2026 · Items marked (verify) must be checked before building*

## 1. Goals

Build a WhatsApp automation app for Shopify merchants in Pakistan. It draws on Whatomatic, WhatFlow, and AiSensy, and targets the gaps they leave for local sellers, especially cash-on-delivery (COD) stores.

- Automate order confirmations, shipping updates, abandoned cart recovery, and customer replies.
- Confirm COD orders with a clear confirm/cancel flow to reduce cancellations and returns.
- Support Urdu, Roman Urdu, and English, including voice notes.
- Offer voice replies using ElevenLabs.
- Connect to local couriers and local payment methods.

## 2. Target Users

- Small and medium Shopify sellers in Pakistan, mostly COD.
- Merchants whose customers send many voice notes and Roman Urdu messages.
- Later: agencies managing several stores.

## 3. Gateway Options

The connection type decides ban risk, cost, and how much the product can depend on it.

- **Official Meta Cloud API:** lowest ban risk. Requires a dedicated number, business verification, and approved templates for messages outside the 24-hour window. Meta charges per conversation.
- **Business Solution Providers (360dialog, Twilio, Gupshup, Wati, Infobip):** official connections managed by a provider, with support and faster setup, for a platform fee on top of Meta's charges.
- **wawp.net (checked on its website):** connects by default through a QR-code session, which is the unofficial method. The official Cloud API is only on its Pro plan. The site advertises flat pricing 'without Meta fees.' It focuses on WooCommerce and WordPress, and offers an n8n node and a REST API. It has OTP verification for COD checkout. Shopify is not mentioned. Its terms, anti-spam policy, and ban handling are unverified.
- **Open-source, unofficial:** WAHA (Docker, self-hosted; the Core version runs one account per container, Plus runs several) and Evolution API (Apache 2.0 with extra conditions, including a usage notification requirement; supports both Baileys and the official Cloud API). Both carry ban risk on unofficial connections.

**Recommendation:** build the core on the official Cloud API, directly or through a BSP, behind a gateway adapter. Use wawp.net, WAHA, or Evolution for testing. A QR-session tool can get one merchant's number banned, and that merchant's whole order flow stops with it.

**Questions for wawp.net:** How does 'no Meta fees' work on QR sessions? What happens when a number is banned? What uptime do they guarantee? Is Shopify on their roadmap?

## 4. Gaps to Build On

Verify these against current competitor listings before relying on them. wawp.net already offers OTP checkout verification for COD orders, so filtering fake orders at checkout is not a gap. Focus on:

- **Post-order COD confirmation:** Confirm, Cancel, and Reschedule buttons, timed reminders, and automatic handling of unconfirmed orders.
- **Local courier integration:** TCS, Leopards, M&P, BlueEx, Trax, Call Courier, PostEx.
- **Two-way voice:** transcription of incoming voice notes, intent detection, and text or voice replies.
- **Urdu, Roman Urdu, and English:** language detection, bilingual templates, and an Urdu dashboard.
- **Local payments:** PKR pricing, payment links, and bank transfer with proof checking.
- **Transparent costs:** per-message costs, monthly usage, and spending caps.
- **Recovery analytics:** revenue recovered from abandoned carts and COD confirmations.
- **Shared team inbox:** assignment, canned replies, and bot-to-human handoff.
- **Catalog messages:** product cards from the Shopify catalog and reordering through chat.
- **Compliance tools:** consent records, STOP handling, and quiet hours by local time.
- **Onboarding:** sandbox mode and clear errors when templates are rejected.

## 5. Customer Conversations

### The 24-hour window

Within 24 hours of the customer's last message, the bot can send free text, reply buttons (up to three), or list messages. Outside that window, it can send only approved templates. Store when each customer's window opens and closes.

### COD confirmation as a state machine

Each order's conversation is stored as a state:

1. Order placed: send a template with Confirm and Cancel buttons, set state AWAITING\_CONFIRM, and start the deadline timer.
2. Customer taps Confirm: set state CONFIRMED, tag the Shopify order, and queue the courier handoff.
3. Customer taps Cancel or gives a reason: set state CANCELLED, and cancel the Shopify order if the store allows it.
4. No reply by the deadline: send a reminder template, then auto-cancel or hand off to a human.

### Engineering rules

- Deduplicate on message ID, since webhooks are retried.
- Process each customer's messages in order, using one queue per customer.
- Track delivery status (sent, delivered, read, failed) and show failures to the merchant.
- Hand off to a human when the bot misunderstands twice, when the customer asks for a person, or when the message is a complaint. The bot stays paused for that conversation until an agent closes it.

### Free text

Use rules first and an LLM second. The LLM returns one intent from a fixed list, with a confidence score. Application code checks that the action is allowed in the current state before doing anything. The LLM never changes an order directly.

## 6. Payments via WhatsApp

Options:

- **Payment links in chat.** These work wherever the gateway works, which makes them the practical choice for Pakistan.
- **Meta native in-chat payments (order\_details messages).** The sources checked list only India, Brazil, and Singapore. Pakistan is not listed, so treat this as unavailable (verify with Meta).
- **Manual transfers with proof checking.** Bank transfer, including Raast, and mobile wallets.

Setup for Pakistani merchants:

- **Payment links from a local gateway with a hosted payment page.** Card details stay on the gateway's page, so your system never handles card data. Check which gateways (JazzCash, Easypaisa, and others) support this flow (verify).
- **Screenshot proof for transfers.** Extract the amount, date, and transaction ID with OCR, then match them against bank or gateway records. Screenshots can be edited, so an unmatched proof stays unverified until the merchant approves it.
- **Shopify checkout, if available.** Create a draft order through the Admin API, send its invoice URL in chat, and confirm payment through the orders/paid webhook. This works only if the merchant can use Shopify's payment gateways in Pakistan (verify).

Flow: order created, then payment link sent, then gateway webhook confirms, then order marked paid, then confirmation sent. Add a timed reminder. A small prepaid discount can reduce COD returns.

## 7. Voice Replies with ElevenLabs

Pipeline:

1. Choose the reply text (from a template or LLM output).
2. Normalize it for speech: spell out prices, read order IDs and phone numbers digit by digit, and expand abbreviations.
3. Generate speech with ElevenLabs.
4. Convert to OGG/Opus with ffmpeg if needed, since WhatsApp voice notes use this format.
5. Upload the media to WhatsApp and send it as audio.
6. Cache common replies such as greetings, shipping updates, and order confirmations.

Decisions:

- **When to send voice:** mirror the customer (voice in, voice out) or let the merchant choose. Send the text first and the audio after, so the information arrives even if audio fails.
- **Length and budget:** cap reply length and track usage per merchant.
- **Voice testing:** compare Urdu script with Roman Urdu, since Roman Urdu can read oddly in TTS. Test with native speakers from your target cities.
- **Voice cloning:** only with the merchant's written consent and rights to the voice. Use stock voices by default.
- Urdu speech-to-text support was checked. Urdu text-to-speech quality has not been checked (verify).

## 8. Audio Transcription and Accents

### Pipeline for an incoming voice note

1. The webhook arrives with a media ID, not the file itself.
2. Download the file immediately, since media URLs are short-lived.
3. Convert it with ffmpeg to 16 kHz mono.
4. Transcribe with a language hint.
5. Normalize the transcript: Urdu script, Roman Urdu, and English mixed together, plus numbers and names.
6. Extract the intent and details with Haiku 5.5 (yes or no, order ID, date, address).
7. If confidence is low, confirm with buttons, for example 'Aap order cancel karna chahte hain?' with Yes and No options.
8. Act through the conversation state machine.
9. Delete the raw audio after transcription, or within a short retention window.

### Speech-to-text options

- **ElevenLabs Scribe:** its language list includes Urdu, Punjabi, and Sindhi, and the Scribe v2 docs cite 90+ languages. ElevenLabs publishes an Urdu FLEURS benchmark: Scribe v1 at 14.4% word error rate, Gemini Flash 2 at 12.5%, Whisper Large v3 at 46.6%, and Deepgram Nova 2 at 100%. These are vendor-published numbers, and Gemini scored better in that table, so test on your own audio.
- **Whisper, self-hosted:** no per-minute fees, and audio stays on your servers. It trails on Urdu in that comparison, so it may need fine-tuning.
- **Google or Gemini:** test as alternatives.

### Accents and common failures

Urdu spoken in Pakistan varies by city and mother tongue, with Punjabi-, Sindhi-, Pashto-, and Saraiki-influenced speech all common. Customers also mix Urdu and English ('order', 'COD', 'cancel') and write in Roman Urdu.

- **Numbers, order IDs, phone numbers, addresses:** do not rely on voice. Ask for text, or read the digits back for confirmation.
- **Short replies** ('haan', 'ha', 'ji', 'theek hai', 'nahi', 'nai'): build a phrase list with spelling variants, and map each one to an intent.
- **Noise and weak network audio:** lower accuracy, so use confirmation prompts.
- **Language misdetection:** auto-detect may label Urdu as Hindi or Punjabi. Pass a language hint based on the customer's history or the merchant's market.
- Pashto and Balochi support is not confirmed (verify).

### Making it work

1. Collect 300 or more real voice notes from target customers, with consent, across cities and languages. Label the transcripts and intents.
2. Measure intent accuracy and confirmation rate, not only word error rate. An imperfect transcript can still produce the right action.
3. Use confidence thresholds. When confidence is low, confirm with buttons instead of guessing.
4. Keep the bot's job narrow. Button-driven flows with voice as a shortcut are far more reliable than open conversation.
5. Test Punjabi and Sindhi separately. Route unsupported languages to a human or ask for text.
6. State in the privacy notice that voice notes are transcribed.

## 9. Architecture

Shopify webhook leads to the backend (Node.js or Python), which contains:

- Rules engine and conversation state machine
- Queue (Redis or BullMQ) for retries, rate limits, and per-customer ordering
- Gateway adapter (Cloud API or BSP; wawp.net only after review)
- ElevenLabs service for text-to-speech and speech-to-text
- ffmpeg for audio conversion
- Courier adapters (TCS, Leopards, and others)
- Payment adapters (payment links and bank proof matching)
- Database (messages, consent, conversation state, orders)

Incoming WhatsApp messages go from the gateway webhook to the backend, then to an auto-reply or the human inbox (Chatwoot).

Shopify webhooks to subscribe to: orders/create, orders/fulfilled, orders/paid, checkouts/create, and customers/create. Verify the HMAC signature on every webhook.

## 10. Open-Source Tools to Use

- **Chatwoot:** shared inbox with WhatsApp channels. Saves building your own inbox in phase one.
- **n8n:** prototype flows and internal operations. Keep production order logic in code.
- **Typebot:** visual chatbot builder, which Evolution API integrates with.
- **ffmpeg:** audio conversion.
- **Whisper:** self-hosted transcription fallback.

## 11. Compliance

- Collect explicit opt-in before messaging customers, and store proof of consent.
- Support STOP opt-out.
- Respect quiet hours by local time.
- Use transactional templates where possible. Marketing templates cost more and face more review.
- Messages outside the 24-hour window need approved templates.
- Check Pakistan's data protection rules and the rules of your target markets.
- Disclose voice-note transcription, and delete raw audio on a schedule.
- Keep card data on hosted gateway pages.

## 12. Pricing Considerations

- Price by merchant volume or connected numbers, with a low-cost entry plan for small COD sellers.
- Charge separately for voice credits, since ElevenLabs usage is metered.
- Show Meta and voice costs clearly on the dashboard.
- Offer annual discounts and a higher tier that includes the shared inbox.
- Before setting prices, calculate the cost per merchant: BSP or gateway fee, Meta conversation charges, ElevenLabs usage, speech-to-text, and hosting.

## 13. MVP: Starter Plan

Starter is the MVP. Build these steps in order, then move on to Premium and Advance.

1. Foundation: connect the official Cloud API with a test number and one approved utility template.
2. Shopify link: connect a dev store, receive the orders/create webhook, and send order confirmations in Urdu, Roman Urdu, and English.
3. COD flow: confirm and cancel buttons, reminders, and automatic handling of unconfirmed orders.
4. Courier tracking: 2 to 3 couriers, with shipping updates.
5. Cart recovery: a basic version with a monthly cap, and product images in cart messages.
6. Replies: text replies through buttons and keywords, and voice notes answered with a text or button prompt.
7. Compliance and logs: consent records, STOP handling, quiet hours, message log, and Meta cost display.
8. Broadcast: one capped campaign per month with a button offer, sent only to opted-in customers.

Premium follows the MVP, then Advance, using the tier lists in section 16.

## 14. Open Questions

- Will this be for your own stores only, or for multiple merchants (a public Shopify app)?
- Target merchants: small sellers or larger stores?
- Tech stack preference?
- Which automations matter most at launch?
- Subscription or per-usage pricing?
- wawp.net: how QR sessions avoid Meta fees, how bans are handled, uptime, and Shopify plans.
- Expected merchant count and average monthly order volume.
- Which Pakistani payment gateways will merchants use?

## 15. Reference Links

- Whatomatic: https://apps.shopify.com/whatomatic-whatsapp-automation-1
- WhatFlow: https://apps.shopify.com/whatflow
- AiSensy: https://apps.shopify.com/aisensy-whatsapp-marketing
- wawp.net: https://wawp.net/en
- WAHA: https://github.com/devlikeapro/waha
- ElevenLabs Speech to Text docs: https://elevenlabs.io/docs/overview/capabilities/speech-to-text

*Competitor features, pricing, and language support change over time. Re-check the listings and vendor docs before making product decisions.*

## 16. Plan Tiers: Starter, Premium, Advance

This section is the current plan decision. Where it conflicts with earlier sections, this section takes priority.

### Starter

- 1 WhatsApp number and 1 Shopify store
- COD confirm and cancel buttons, reminders, and automatic handling of unconfirmed orders
- Order confirmation and shipping updates in Urdu, Roman Urdu, and English
- Product images in cart and order messages
- One broadcast campaign per month, with a button offer and a monthly recipient cap, sent only to opted-in customers using an approved marketing template
- Courier tracking for 2 to 3 couriers
- Basic abandoned cart recovery with a monthly cap
- Text replies through buttons and keywords
- Voice notes answered with a text or button prompt
- Message log and Meta cost display
- Consent records, STOP handling, and quiet hours

### Premium

- Up to 3 WhatsApp numbers and 2 Shopify stores
- Risk scoring for COD orders, so only risky orders need confirmation
- All supported couriers
- Full abandoned cart sequences
- Voice-in: transcription and intent extraction, with a confirmation step when confidence is low
- Payment links and bank or Raast proof matching
- Shared inbox (Chatwoot) for up to 3 agents
- Recovery analytics showing revenue recovered

### Advance

Everything not included in Starter or Premium:

- Unlimited WhatsApp numbers and Shopify stores, with agency management
- Full team inbox: roles, assignment, and canned replies
- Voice replies using ElevenLabs, with a monthly credit limit
- Unlimited broadcast campaigns with button offers and unique Shopify discount codes, sent only to opted-in customers using approved marketing templates
- Audience segments and smart campaigns
- SMS fallback, sold as credits
- Extra automated flows: refund and cancellation notices, post-delivery review requests, win-back for inactive customers, and reorder reminders
- Per-flow analytics: sent, delivered, read, clicked, and revenue
- Catalog messages and reordering through chat
- Developer API access, webhooks, and labels for custom integrations
- Urdu dashboard

### Moved from Premium to Advance

- Voice replies (ElevenLabs), because they carry per-use costs
- Full team inbox features beyond the 3-agent shared inbox
- Unlimited numbers and stores, which target agencies
- Catalog reordering

### Notes

- Starter, Premium, and Advance run on the same engine. Each tier switches on more modules.
- Plan limits are stored as per-merchant flags, so upgrades take effect right away.
- Credits for voice replies and SMS are billed separately on every tier.
- Starter includes product images and one capped broadcast per month, because both cost little to run.
