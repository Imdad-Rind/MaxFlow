# MaxFlow security and data protection policy

*Version 1, December 20, 2026. Owner: the MaxFlow founder. Review it every 6 months, and whenever how MaxFlow stores or accesses data changes.*

This policy covers the MaxFlow Shopify app, its WhatsApp gateway, and the server and accounts that run them. It's what we tell Shopify in the protected customer data questions, so keep it true: change the practice or change this document, never only the answer.

## 1. Data we hold

| Data | Where | Why | Kept for |
|---|---|---|---|
| Customer first name, phone, city, order number and total, tracking number | MaxFlow database (SQLite on the server) | COD confirmation, order and shipping messages, cart reminders | 90 days, then deleted automatically |
| WhatsApp messages sent and received by the store's number | Gateway database (PostgreSQL on the server) | So a message can be sent again when a customer's phone asks for it | 7 days, then deleted automatically |
| WhatsApp link (session keys) per store | Gateway database and Redis | Keeps the store's number linked | Until the store disconnects or uninstalls |
| Merchant's courier API keys | MaxFlow database, encrypted | Live parcel tracking | Until removed or uninstalled |
| Pre-deploy database copies | Server, next to the MaxFlow database | Restore after a failed deploy | 30 days, then deleted automatically |
| Store owner's email and store name | Read from Shopify when needed, not stored | Disconnect alert emails | Not stored |

No customer email addresses, payment details or passwords are collected.

**Deletion on request:**
- **Uninstall:** the store's WhatsApp link is removed at once. When Shopify sends `shop/redact` 48 hours later, all of the store's data is deleted.
- **Customer request:** `customers/redact` deletes that customer's messages, orders, parcels and carts.
- **Code:** `app/routes/webhooks.compliance.tsx` and the daily cleanup in `app/maxflow.server.ts`.

## 2. Access control

- **Production server:** only through SSH with a key. Password login is disabled. Only the MaxFlow founder holds a key, and each person given access gets their own key, removed when they no longer need it.
- **Accounts:** Shopify Partner, Shopify, AWS, Cloudflare, GitHub and email accounts use strong, unique passwords and two-step authentication. The Shopify CLI already requires it.
- **The gateway:** its API is reachable only from the server itself (bound to `127.0.0.1` and the internal Docker network). Merchants never see its keys.
- **Secrets:** API keys and secrets live only in the server's `.env` file. They are never committed to Git or pasted into chats, tickets or emails.
- **No staff screen exists in the app.** Nobody at MaxFlow can open a store's customer data without logging in to the server.

## 3. Access logging

- **Login records:** every server login is recorded by the operating system (`/var/log/auth.log`), with the key used, the time and the source address. The records are kept for 90 days (weekly rotation, 13 weeks).
- **Database access:** every look at customer data at MaxFlow needs a server login, so these records are the access log for it.
- **Monthly review:** check the login records for logins you don't recognise, for example with `sudo grep -E "Accepted|Failed" /var/log/auth.log*`. Treat anything unexplained as an incident (section 6).

## 4. Data loss prevention

**Technical controls:**
- the gateway is never exposed to the internet;
- key-only SSH;
- all traffic to MaxFlow uses HTTPS;
- courier keys are encrypted in the database;
- retention limits (section 1) keep the amount of data small.

**Rules:**
- Production data is never copied to laptops or personal devices, or into spreadsheets.
- Customer data is never sent by email, chat or support tools.
- Debugging uses counts and IDs, not message contents or phone numbers.

**Backups:**
- A database copy is taken before every deploy that changes the database, and kept on the server for 30 days.
- Backups are never downloaded.

## 5. Test and production separation

- **Separate apps and stores:** development uses its own Shopify app ("MaxFlow test") and a development store with test orders.
- **Separate databases:** development uses local databases on the developer's computer.
- **No production data in development:** production data is never loaded into development or test environments.
- **Separate secrets:** production secrets are never used in development.

## 6. Security incident response

An incident is any suspected unauthorised access to MaxFlow's systems or data, data loss, or a leaked secret.

| Severity | Example | Respond within |
|---|---|---|
| High | Customer data accessed or copied by someone unauthorised; a leaked server key or API secret | Start at once |
| Medium | Unrecognised login attempt that succeeded with no data access shown; a service exposed by mistake | 24 hours |
| Low | Failed login attempts, suspicious traffic that was blocked | Next working day |

**Steps:**
1. **Contain.** Revoke or rotate the affected keys and secrets, block the access, and take the affected service offline if needed.
2. **Investigate.** Use the login records, the app and gateway logs, and the database to find what happened, what data was involved and which stores.
3. **Fix.** Close the cause, restore from backup if data was damaged, and check that the fix works.
4. **Notify.** If customer or merchant personal data was accessed without authorisation, tell the affected merchants and Shopify within **72 hours** of confirming it: what happened, what data, what we did, and what they should do. Follow any further legal duties that apply.
5. **Record.** Write down the timeline, the cause, the data involved and the follow-up actions, and keep the record.

**Contact:** hello@maxfloww.cloud

## 7. Open items

These still need doing. Until they are done, answer the matching Shopify question **No**.

- [ ] **Encryption at rest:** move the server's data (databases, sessions, logs, backups) to an encrypted Lightsail attached disk. This covers question 9 ("at rest") and question 10 ("backups").
- [ ] **Cloudflare:** set SSL/TLS mode to **Full (strict)**, so traffic between Cloudflare and the server is verified as well as encrypted.
