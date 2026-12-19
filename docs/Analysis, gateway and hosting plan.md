# MaxFlow: analysis, gateway and hosting plan

*Dec 14, 2026. Summary of the review and planning discussion. Items marked **decided** were agreed. Items marked **proposed** still need a go-ahead. Items marked **estimate** need testing before you rely on them.*

## 1. Where the app stands

- **The Starter plan code is finished.** The 9 unit tests, typecheck, lint and production build all pass. The production server runs its database migrations and serves pages, and it rejects unsigned Shopify webhooks.
- **It isn't live anywhere yet.** The app URL in `shopify.app.toml` is a temporary dev tunnel. There's no `.env`. The Shopify CLI isn't installed on the dev PC. Docker Desktop is installed but wasn't running, so the Docker image hasn't been tested.
- **The billing switch is added (decided).** With `SKIP_BILLING=true` on the server, every store that installs is treated as Starter, with no charge. You need it because a custom-distribution app (your own store) can't use Shopify's Billing API. Never set it on the future public app.

### What Starter does
- **COD confirmation:**
  - The customer gets "reply 1 to confirm, 2 to cancel", with the product image.
  - Reminder after 6 hours. The order closes after 24 hours.
  - Replies of 1 or 2 work in any language, and common yes and no words are understood.
  - Orders get the tags `MaxFlow confirmed`, `MaxFlow cancelled`, `MaxFlow no reply` and `MaxFlow needs review`.
  - Cancelling in Shopify is optional.
- **Order updates:**
  - "Order received" for orders that aren't COD.
  - "Shipped", with tracking.
  - Out for delivery, delivered and delivery attempted, from courier apps.
- **Abandoned carts:** one message an hour after checkout, only to customers who agreed to marketing, up to 100 a month.
- **Broadcasts:** one a month, to up to 250 customers who agreed to marketing.
- **Safety:**
  - STOP and START.
  - Quiet hours, 22:00 to 09:00 (UTC+5) by default.
  - Read receipts.
  - Messages wait while WhatsApp is disconnected and go out once you reconnect.

### Risks found, most serious first
1. **Replies from `@lid` chats were ignored** under WAWP. WhatsApp is moving chats to privacy IDs, so COD replies from those chats were dropped and the order ended as "no reply". *Mostly fixed by the Evolution switch:* Evolution gives the phone number when it knows it. Replies where it doesn't are still skipped. Test with real phones.
2. **Ban risk.**
   - The connection is unofficial WhatsApp Web.
   - A broadcast queues up to 250 messages at once, which go out at about 20 a minute.
   - The warm-up period and spreading broadcasts over several days are planned but not built.
   - Broadcast and cart messages are sent as `transactional`.
3. **The spec isn't fully built:** reply buttons, approved templates and a Meta cost display are missing. These are limits of the unofficial gateway.
4. **One server only.** The send timer runs inside the app, so running two copies sends everything twice.
5. **Doc mismatch:** the launch checklist says the tag is `COD confirmed`, but the code uses `MaxFlow confirmed`.

## 2. Why MaxFlow needs its own server

A WhatsApp gateway (WAWP or Evolution API) is only the phone line. It runs the WhatsApp session, sends messages when told to, and posts customer replies to a **public HTTPS address that you host**. It doesn't store messages, runs no business logic and has no Shopify integration.

MaxFlow's server does everything else:
- receives Shopify events (orders, fulfilments, checkouts)
- decides what to send: is it COD, has the customer opted out, is it quiet hours, how much of the monthly limit is left
- stores each order's state and the message log
- runs the one-minute timer for reminders, expiry, cart messages and queued sends
- reads customer replies
- tags or cancels orders in Shopify
- shows the dashboard inside Shopify admin

```
Shopify order → MaxFlow server → gateway → customer's WhatsApp
customer reply → gateway → MaxFlow server → order tagged in Shopify
```

## 3. WhatsApp gateway choice

| | WAWP (in the code today) | Evolution API, self-hosted (proposed) | Official WhatsApp Cloud API (later) |
|---|---|---|---|
| What it is | Rented WhatsApp Web sessions | Open-source gateway on our own server | Meta's official API |
| Merchant setup | Scan a QR code | Scan a QR code | Meta verification and an approved number |
| Cost | Fee per number | Server only | Meta charges per template message |
| Ban risk | Yes | Yes, the same | No |
| Buttons and templates | No | No (unreliable on WhatsApp Web) | Yes |
| Who fixes WhatsApp breakage | WAWP | Us | Meta |

**Decided: switch to Evolution API** ([repo](https://github.com/evolution-foundation/evolution-api)).
- It supports WhatsApp Web (Baileys) **and** the official Cloud API from the same server, chosen per store.
- The server creates instances through its API. Webhooks include the media itself.
- Chatwoot (the shared inbox in Premium) is built in.
- Its included setup only listens on the server itself (`127.0.0.1:8080`). So MaxFlow and Evolution talk privately, and the unsigned-webhook problem goes away.
- It needs PostgreSQL or MySQL, plus Redis (recommended).

**Before relying on it:**
1. **The license** is Apache 2.0 with extra conditions. Our system must show a clear notice that Evolution API is in use, or we may need a commercial license. For wearfits.store alone, a "Powered by Evolution API" line in the dashboard is enough. **Before selling MaxFlow to other merchants, email suporte@evofoundation.com.br about a commercial license.** Telemetry is on by default, so turn it off. The docs also mention license activation that checks in with their servers.
2. **We own updates.** The latest release (v2.3.8) fixed a WhatsApp change that left sessions looking connected while messages stopped arriving or arrived hours late. It runs on a pre-release version of Baileys. Update quickly when WhatsApp changes something.
3. **The ban risk is the same as WAWP.** WAWP had built-in sending limits and Evolution has none, so MaxFlow needs its own sending pace per number.

### Evolution API vs Evolution Go

| | Evolution API | Evolution Go |
|---|---|---|
| Language and WhatsApp library | Node.js, Baileys (a release candidate) | Go, whatsmeow |
| Official Cloud API | yes | no (WhatsApp Web only) |
| Infrastructure | PostgreSQL or MySQL, plus Redis | PostgreSQL only; 512 MB RAM minimum |
| CPU use | one Node process, mostly one core | uses every core; likely many more stores per server (not measured) |
| Built-in integrations | Chatwoot, Typebot, OpenAI, Dify, n8n… | WebSocket, RabbitMQ, NATS, S3; buttons, lists and proxy per instance (claimed) |
| `@lid` senders | not documented | `SenderAlt` field in incoming messages |
| License | Apache 2.0 plus a "show that Evolution API is used" notice. A v2.4.0 release note says instances must also be **activated against their license server** (v2.3.x reportedly doesn't need this; not verified) | the same notice, **plus license activation**: endpoints return 503 until activated, and heartbeats go to their servers |
| Maturity | 10.4k stars, v2.3.x, large community | 1.0k stars, v0.7.x (before 1.0), docs contradict each other on some endpoint paths |
| API | `/instance/connect/{name}`, `/message/sendText/{name}`, `MESSAGES_UPSERT` | `/instance/connect` with an `instanceId` header, `/send/text`, `Message` events |

Their APIs aren't compatible. Either one means rewriting MaxFlow's gateway calls (about 8 calls), so the size of the switch is the same.

**Proposed:** start with **Evolution API**. It's more mature and has Chatwoot and the Cloud API. From v2.4.0, both products appear to depend on Evolution's license server. Before committing to either, read the licensing pages and ask Evolution Foundation what happens to a running server if activation fails. Load-test **Evolution Go** before going past about 30 stores, because CPU is the KVM 2's limit. First read its licensing pages (activation, telemetry, FAQ) on docs.evolutionfoundation.com.br.

**Not recommended:** writing our own gateway from scratch. It saves the fee but keeps the ban risk and makes us fix every WhatsApp protocol change ourselves.

**Done (Dec 19): MaxFlow Gateway 2.39.0.** Our own build in `gateway/`: Evolution API 2.4.0-rc3 at a pinned commit plus `maxflow-2.39.0.patch`, which removes license-server activation, moves Baileys to 7.2.3 (security and message-resend fixes) and sets the version. It also stores messages for 7 days so WhatsApp's resend requests get the real message (`docker-compose.yml`). Upstream's 3 failing unit tests fail the same way without our patch.

**Earlier (Dec 15): MaxFlow switched to Evolution API v2.3.8.**
- **Version:** v2.3.8 (Nov 23, 2026) is the newest release and fixes messages stopping or arriving hours late. 2.4.0 exists only as release candidates (May 2026), marked "do not deploy to production", and requires license activation. Its one relevant fix covers sending to `@lid` IDs, and MaxFlow sends to phone numbers, so it doesn't apply.
- **Gateway calls:** `evo()` in `app/maxflow.server.ts` replaces `wawp()`. It covers create, status, QR, logout, delete, send text, send image and webhook setup. Each store gets an instance named `maxflow-<random>`, with groups ignored and no history sync.
- **Replies:** `inbound()` in `app/cod.ts` reads Evolution's `messages.upsert` and `messages.update` events. It has a unit test. Evolution replaces `@lid` senders with the phone number when it knows it, which fixes risk 1 in section 1.
- **Webhook security:** the gateway sends the store's secret in an `x-maxflow-secret` header (route `/webhooks/whatsapp/<shop>`), and the event's instance must match the store's.
- **Sending pace:** at most 10 messages a minute per number.
- **Messages kept when the gateway is down:** if the gateway can't be reached, messages stay queued and are retried.
- **Database:** the `Shop` columns are renamed `waInstance` and `waWebhookUrl`. The migration clears old WAWP sessions, so stores scan the QR again.
- **License notice:** removed from the merchant dashboard (Dec 16) at the owner's request. The license asks for one, so a commercial license is needed before selling to other merchants.
- **Server setup:** `docker-compose.yml` runs Evolution, PostgreSQL and Redis. The gateway's port is bound to `127.0.0.1`, telemetry is off, and merchants' chats aren't stored.

## 4. Database

- **Evolution API needs PostgreSQL or MySQL.** It can't use MongoDB.
- **MaxFlow's options:**
  - keep **SQLite** on the server's disk (simplest, fine for one server)
  - or use the same **PostgreSQL**, a small Prisma change
- **MongoDB grant: not recommended.** Prisma supports MongoDB, but it would need schema changes and a custom index, because MongoDB treats empty unique fields as duplicates. It adds nothing once PostgreSQL is already on the server. If you ever want it, switch before real data exists.

## 5. Server: Hostinger KVM 2 (not bought yet)

| | |
|---|---|
| Specs | 2 vCPU, 8 GB RAM, 100 GB NVMe, 8 TB bandwidth a month |
| Price | about $8.99 a month on a 24-month term, renewing at about $14.99 (promotions vary) |
| Operating system | Ubuntu 24.04, no control panel |
| Location | **Kuala Lumpur, Malaysia** (fixed after setup, so choose carefully) |
| Runs | Evolution API, PostgreSQL, Redis, MaxFlow and Caddy (automatic HTTPS) on one box. No Railway needed. |
| Domain | Shopify admin → Settings → Domains → wearfits.store → DNS: **A** record, name **app**, value = the server's IP. The app lives at `app.wearfits.store`. |

Any similar VPS works (Hetzner, DigitalOcean, Contabo) with at least 2 vCPU and 4–8 GB of RAM.

### Capacity (estimate: load-test before going past about 30 stores)

| Stores (1 store = 1 WhatsApp session) | On one KVM 2 |
|---|---|
| 1–30 | comfortable |
| 30–60 | OK with lean settings: ignore groups, no history sync, don't store chats, telemetry off |
| 60–100 | the edge. Add a second server first. |
| 100–500 | several servers, each holding a group of stores |
| 1000+ | 15–25 servers, or move most stores to the official Cloud API. Meta then runs the WhatsApp side, and one MaxFlow server serves 1000+ stores. |

Why:
- **CPU runs out first.** Evolution runs every session in one Node.js process, which mostly uses one core.
- **Each session handles all of the merchant's WhatsApp traffic,** including every group they're in.
- **Reports are mixed:**
  - 60 instances used 900 MB RAM but 80% CPU
  - memory climbed until a crash at about 400 instances
  - sessions dropped at 6–8 stores on a container with 1 vCPU and 1 GB
- **MaxFlow itself is light.**

### Bandwidth and disk (estimate)

- **Per store:** about 50 MB a day (30 orders, product images, voice notes).
- **100 stores:** about 150 GB a month, about 2% of the 8 TB allowance. Even 1000 stores is about 1.5 TB.
- **Disk:** the MaxFlow message log grows about 5–6 GB a year at 100 stores. That assumes Evolution doesn't store every merchant's chat history.

### Latency, measured from the dev PC in Pakistan

| Region | Round trip |
|---|---|
| **Malaysia** | **109 ms** |
| Singapore | 131 ms |
| Mumbai | 156 ms (Pakistan–India routing goes the long way) |
| UAE | 173 ms |
| Frankfurt | 177 ms |
| London | 278 ms |
| US East | 291 ms |

Customers never connect to the server. Their messages go through Meta, which has data centers near Malaysia. Shopify events and AI calls run in the background, so latency mostly affects how fast the merchant dashboard loads.

**One more risk:** every session on the server shares one data-center IP address in Malaysia. If bans show up, Evolution can route each store through its own proxy, for example one in the store's own country.

## 6. Installing on wearfits.store (custom app, no billing)

1. **Prepare:**
   - Find the store's `something.myshopify.com` address (Settings → Domains).
   - Install the Shopify CLI: `npm install -g @shopify/cli`.
2. **Store settings:**
   - Make the phone number required at checkout and in the shipping address.
   - The COD payment method's name must contain "Cash on Delivery" or "COD".
   - Turn on the SMS marketing checkbox at checkout.
3. **Create a new app:** run `shopify app config link`, choose "Create a new app" named `MaxFlow`, with config `wearfits`. Don't reuse "MaxFlow dev", because an app's distribution can't be changed later.
4. **Edit `shopify.app.wearfits.toml`:**
   - Copy the scopes, webhooks and `[auth]` from `shopify.app.toml`.
   - Set `application_url` and the redirect URL to `https://app.wearfits.store`.
   - Set `automatically_update_urls_on_dev = false`.
5. **Deploy to the server.** Set these environment variables:
   - `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`
   - `SHOPIFY_APP_URL`
   - `SCOPES=read_orders,write_orders,read_customers,write_customers,read_fulfillments,write_fulfillments,read_products`
   - `DATABASE_URL`
   - the gateway key
   - `SKIP_BILLING=true`
   - later: `ELEVENLABS_API_KEY`, `ANTHROPIC_API_KEY`
6. **Push the config to Shopify:** `shopify app deploy --config wearfits`.
7. **In the Dev Dashboard:**
   - Request **protected customer data** (name, phone, address). Custom apps get it without review.
   - Choose **Custom distribution** with the myshopify address, untick multi-store installs, and generate the install link.
   - If an IP allowlist is required (custom apps installed outside your organization, since Nov 20, 2026), add the server's IP.
8. **Install** with the link, connect WhatsApp by scanning the QR, set the language and send a test message.
9. **Test on the live store:**
   - **COD:** place an order, reply `1` and check the tag. Then another order, reply `2`. This is where the `@lid` issue would show.
   - **Shipping:** fulfil an order with tracking and check the message arrives.
   - **Cart:** abandon a checkout with SMS consent. The reminder comes 1 hour later.
10. **Run it:**
    - Use a WhatsApp number that has been active for a while, and keep the phone online.
    - No broadcasts in the first week.
    - Back up the database.
    - Problem lines in the logs start with "MaxFlow".

## 7. Voice AI (Premium: voice in, Advance: voice replies)

Not built yet. Starter answers voice notes with "please type 1 or 2". The gateway only carries the audio, and MaxFlow does all the thinking.

```
Voice note → WhatsApp → Evolution (webhook with audio) → MaxFlow:
 1. skip duplicates, find the open COD order
 2. ffmpeg → 16 kHz mono
 3. speech to text: ElevenLabs Scribe (90+ languages)
 4. rules first (the existing phrase list)
 5. Claude Haiku 5.5 only if unclear → ONE intent + confidence
 6. code checks the order's state allows it → tag or cancel in Shopify
 7. low confidence → "Aap order cancel karna chahte hain? 1 = haan, 2 = nahi"
 8. reply as text, then optionally voice (ElevenLabs text to speech → WhatsApp voice format → Evolution)
 9. delete the raw audio
```

- **Rule from the spec: "The LLM never changes an order directly."** The AI only says what the customer meant. MaxFlow's code decides and acts. After two misunderstandings, a person takes over.
- **Keep Evolution's built-in bots off** (OpenAI, Typebot, Dify). They would reply outside MaxFlow's order logic. Their transcription uses Whisper, which scored poorly in a vendor benchmark (46.6% word error rate, against 14.4% for Scribe).
- **Where it runs:** the KVM 2 runs Evolution, MaxFlow and ffmpeg. Speech and AI run through the ElevenLabs and Claude APIs. Don't run Whisper on the KVM 2: it has no graphics card and trails Scribe on accuracy.
- **Grants:** the ElevenLabs and Claude startup grants cover the per-use voice and AI costs for now.
  - Check when each grant's credits expire.
  - Price Premium and Advance as if paying full rates.
  - Track voice usage per store.
- **Keys** stay on the server: `ELEVENLABS_API_KEY`, `ANTHROPIC_API_KEY`.
- **Privacy:** say in the store's privacy policy that voice notes are transcribed by third parties. Delete raw audio after transcription.
- **Size of the work:** about 100–150 lines in MaxFlow (transcribe, then classify), switched on per store.

## 7b. Premium SaaS: MaxFlow + Evolution API + Chatwoot (proposed)

Each store gets:
- **MaxFlow:** the Shopify app, automations and AI.
- **An Evolution instance:** its WhatsApp number.
- **A Chatwoot account:** a shared inbox for up to 3 agents, as the spec's Premium plan says.

| Piece | Ready to use | MaxFlow must build |
|---|---|---|
| Chatwoot (Community Edition, **MIT license**) | several accounts on one install; agents, labels, assignment | create accounts and agents automatically (Platform API) when a store installs, and delete them on uninstall |
| Evolution ↔ Chatwoot | built in, per instance (`autoCreate` inbox, `reopenConversation`, `importMessages`, `signMsg`) | turn it on per store with the store's Chatwoot account |
| Bot ↔ human handoff | none | when an order goes to REVIEW, open or label the Chatwoot conversation and pause the bot. Resume when the agent resolves it (Chatwoot webhooks). |
| Branding | MIT code can be rebranded by editing the source. Chatwoot's built-in custom branding is paid (Enterprise). | keep the "Evolution API" notice wherever the gateway is in use |
| Sign-in | Chatwoot has its own login (single sign-on is Enterprise) | a link from the MaxFlow dashboard. Agents log in separately. |

**Infrastructure:** Chatwoot needs at least 2 cores and 4 GB of RAM, and 4+ cores with 8–16 GB for production. **Give it its own server** rather than sharing the KVM 2:
- **Server A** (KVM 2, Kuala Lumpur): MaxFlow, Evolution, PostgreSQL, Redis.
- **Server B** (a bigger plan): Chatwoot, plus its own PostgreSQL and Redis.

**What a premium service also needs, beyond the tools:**
- a public Shopify app with Starter and Premium billing
- monitoring and uptime alerts, daily backups, and a rule for updating Evolution
- support channels
- a privacy policy and data-processing terms
- a commercial license from Evolution Foundation
- a written explanation of WhatsApp ban risk for merchants

**Recommended:** offer **the official Cloud API on Premium**. Paying merchants get no ban risk and real Confirm and Cancel buttons. Evolution supports it per store, and Chatwoot works the same way.

## 8. Next steps

1. **Switch MaxFlow to Evolution API.** *Code done (Dec 15) and tested against a local gateway.* Still to do: scan a QR with a test phone and run the live message tests on a development store.
2. **Buy the KVM 2 in Kuala Lumpur.** Set up Docker, Caddy and the `app.wearfits.store` DNS record.
3. **Install on wearfits.store** with `SKIP_BILLING=true` (section 6) and run the live tests.
4. **Check `@lid` replies** in the live tests (Evolution maps most of them to phone numbers).
5. **Pilot voice-in on wearfits.store only.** Collect about 300 real voice notes with consent, and measure how often the right intent comes out.
6. **Before selling to other merchants:**
   - settle the Evolution commercial license
   - load-test past 30 stores
   - plan a second server before 60 stores
   - for the App Store, create a separate public app with billing on and `SKIP_BILLING` unset (`docs/Launch checklist.md`)
7. **Longer term:** offer the official Cloud API for higher-volume stores (buttons, templates, no ban risk).

## Sources

- Shopify: [distribution methods](https://shopify.dev/docs/apps/launch/distribution/select-distribution-method), [protected customer data](https://shopify.dev/docs/apps/launch/protected-customer-data), [custom apps must enable protected data](https://shopify.dev/changelog/new-custom-apps-must-enable-access-to-protected-customer-data), [billing for apps](https://help.shopify.com/api/billings), [Partners: apps](https://shopify.com/partners/apps)
- WAWP: [docs](https://api.wawp.net/en/docs), [webhooks](https://api.wawp.net/en/docs/v2/webhooks-overview), [messaging](https://api.wawp.net/en/docs/v2/messaging-overview), [session lifecycle](https://api.wawp.net/en/docs/v2/lifecycle-overview)
- Evolution API: [repo](https://github.com/evolution-foundation/evolution-api), [license](https://raw.githubusercontent.com/evolution-foundation/evolution-api/main/LICENSE), [latest release](https://github.com/evolution-foundation/evolution-api/releases/latest), [docs](https://docs.evolutionfoundation.com.br/), [memory report](https://github.com/evolution-foundation/evolution-api/issues/2752), [disconnect report](https://github.com/evolution-foundation/evolution-api/issues/2858)
- Hosting: [Hostinger VPS pricing](https://www.hostinger.com/pricing/vps-hosting/1), [Hostinger server locations](https://www.hostinger.com/support/1583267-where-are-hostinger-servers-located/), [Malaysia data center](https://www.hostinger.com/blog/malaysia-data-center/), [KVM 2 benchmarks](https://www.vpsbenchmarks.com/hosters/hostinger/plans/kvm-2)
- Latency background: [Pakistan routing to Mumbai](https://noping.com/blog/valorant-in-pakistan-youre-close-to-mumbai-fix-the-routing), [why ping is high in Pakistan](https://www.techjuice.pk/guides/why-your-ping-is-so-high-in-pakistan-and-what-you-can-actually-do-about-it/)
