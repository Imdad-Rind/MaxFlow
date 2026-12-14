# WAWP Integration and Gap Fixes

> **Superseded (Dec 15, 2026):** MaxFlow now runs its own Evolution API gateway instead of WAWP (see `Analysis, gateway and hosting plan.md`). The ban-risk, voice-note and speed sections below still apply to any QR-linked WhatsApp connection. The WAWP endpoints, quotas and questions no longer do.

*Dec 14, 2026 · Based on api.wawp.net/en/docs · Items marked (ask WAWP) need a written answer before launch*

MaxFlow runs on WAWP's top paid package (Growth: 20 numbers, €5 per extra number). All three MaxFlow plans are paid. This page lists each gap found in WAWP's API and how MaxFlow covers it for merchants.

## What WAWP gives us

| Need | WAWP endpoint / event |
|---|---|
| Connect a merchant's number in our app | `POST /v2/session/create`, `/v2/auth/qr-image`, `/v2/auth/request-code` (8-digit pairing code) |
| Session health | `/v2/session/info`, webhook `session.status` (e.g. WORKING → STOPPED) |
| Send | `/v2/send/text`, `/image`, `/voice` (OGG/Opus), `/pdf`, `/poll`, `/list` |
| Receive | webhook `message`: `payload.id`, `payload.from`, `payload.body`, `payload.hasMedia`, `payload.media` |
| Delivery status | webhook `message.ack`: `payload.id`, `payload.ack` (1 sent, 2 delivered, 3 read) |
| Speed control | `GET/PATCH /v2/session/rate-limit`, headers `X-RateLimit-*`, 429 + `Retry-After` |

## Gaps and how MaxFlow fixes them

### 1. No reply buttons on the unofficial engine

WAWP has no buttons endpoint, and no webhook for poll votes or list picks is documented.

**Fix:**
- COD confirmation uses typed replies by default: *"Reply 1 / haan to confirm, 2 / nahi to cancel."* A phrase list maps spelling variants (haan, ha, ji, theek hai, yes, 1 / nahi, nai, no, cancel, 2) to an intent. If the reply doesn't match, the customer gets one clear re-ask, then the order goes to the merchant for a manual decision.
- If WAWP confirms a poll-vote webhook (ask WAWP), we send a poll as a tap-to-answer option alongside the typed reply.
- Merchants who want real buttons and approved templates can connect through WAWP's official Cloud API option (ask WAWP: which plan, same endpoints?). MaxFlow stores a `connection_type` per number (`qr` or `cloud`) and picks buttons or typed replies from that.

### 2. Webhooks are not signed

WAWP's docs say webhooks are not HMAC-signed, even though its sales page claims they are.

**Fix:**
- Each number gets its own webhook URL with a random secret: `/webhooks/wawp/{numberId}?secret=...` (32+ random bytes, compared in constant time).
- The `session` field in the payload must match the instance ID we stored for that number, or the event is dropped.
- Events are deduplicated on `payload.id`, since WAWP retries (5–10 times, 5 seconds apart).
- We never trust a webhook to change an order by itself: we re-check order state in Shopify before tagging or cancelling.

### 3. Ban risk on QR sessions

The engine is WEBJS (WhatsApp Web). WAWP takes no responsibility for bans and gives no refunds.

**Fix:**
- **Warm-up enforced by MaxFlow:** new numbers stay on WAWP's Strict policy (1/min, 50/day) for 7 days, then move to Standard automatically. Merchants can't skip it.
- **Transactional first:** Starter sends only to customers who placed an order or opted in. Broadcasts go only to opted-in customers and are spread across days to stay under the daily cap.
- **Human-like sending:** WAWP's safety delay, typing indicator before replies, low concurrency (1–2 per number).
- **STOP and quiet hours** enforced before every send.
- **Health alerts:** when the session isn't WORKING, MaxFlow shows a banner in the app and pauses that store's queue so no order message is lost. Messages resume when the merchant reconnects (built). Emailing the merchant is not built yet.
- **Recommended plan path:** offer the official Cloud API connection to merchants with higher volume.

### 4. Speed limits

**Fix:** one send queue per number, ordered per customer. The queue reads `X-RateLimit-Remaining` and waits on 429 using `Retry-After`. Order confirmations jump ahead of broadcasts. The dashboard shows today's sends against the number's daily cap.

### 5. Short-lived media URLs

Voice notes arrive as `audio/ogg` with a temporary `media.url`.

**Fix:** download immediately on receipt. Starter replies with a text prompt. Raw audio is deleted on a schedule (Premium transcription uses it first).

### 6. Cost display

QR sessions pay no Meta fees, so the dashboard shows usage instead: messages sent and delivered this month, cart messages against the monthly cap. Merchants never see the gateway name.

### 7. One account for many merchants

**Fix (built):** all merchant numbers live under MaxFlow's WAWP account. The account token is only in the server environment (`WAWP_ACCESS_TOKEN`); the server creates one session per store and stores its instance ID. Merchants connect by scanning a QR code in the app and never see WAWP, instance IDs or tokens. Uninstalling deletes the store's session. Still to confirm with WAWP: question 1 below.

## Questions for WAWP (ask WAWP)

1. May we run many merchants' numbers under one Growth account as a SaaS we sell? (Terms are silent on resale; assignment needs consent.)
2. Is there an account-level token for `/v2/session/create`, or one token per instance?
3. Is there a webhook for poll votes or list picks, and which field carries the chosen option?
4. Does the Cloud API option use the same endpoints, and does it support reply buttons and approved templates? Which plan?
5. Is there an agency or partner plan above Growth, and volume pricing per extra number?
6. Their docs disagree on HMAC signing, retry count (5 vs 10), and plan names. Which is current?
7. Uptime guarantee (SLA page) and what happens to a session when a number is banned.
