# Chatwoot plan: the Premium shared inbox

*Dec 15, 2026. Not built yet. This is the plan for the spec's Premium feature "Shared inbox (Chatwoot) for up to 3 agents" (section 16).*

## What it gives merchants

- The bot keeps handling routine messages: COD confirmation, order updates, cart reminders, voice notes.
- The merchant's team (up to 3 agents on Premium) answers everything else in Chatwoot: complaints, unclear replies, "talk to a person". Replies go out from the store's own WhatsApp number.
- Every conversation, including MaxFlow's automatic messages, sits in one inbox with history, labels and assignment.

```
Customer ⇄ WhatsApp ⇄ Evolution API ──► MaxFlow (bot, COD, AI)
                          │
                          └──────────► Chatwoot account (the store's team)
```

## Pieces and who does what

| Piece | Ready to use | MaxFlow must build |
|---|---|---|
| **Chatwoot Community Edition** (MIT license) | many accounts on one install; agents, labels, assignment, mobile apps | nothing |
| **Evolution ↔ Chatwoot** | built into Evolution: per-instance settings create the inbox, sync contacts and mirror messages both ways | turn it on per store (below) |
| **Accounts and agents** | Chatwoot's Platform API creates accounts and users | create the store's account and first agent when Premium starts, enforce the 3-agent limit, delete everything on uninstall |
| **Bot ↔ human handoff** | — | **the main piece** (below) |
| **Sign-in** | Chatwoot's own login (single sign-on is a paid Enterprise feature) | an "Open inbox" link in the MaxFlow dashboard |
| **Branding** | MIT code can be rebranded by editing the source; the built-in branding feature is paid (Enterprise) | decide whether to rebrand. Settle the Evolution API notice under its commercial license. |

## Turning it on for a store

1. **On the gateway**, set `CHATWOOT_ENABLED=true` in `docker-compose.yml`. Evolution also has `CHATWOOT_MESSAGE_READ`, `CHATWOOT_MESSAGE_DELETE`, `CHATWOOT_BOT_CONTACT` and `CHATWOOT_IMPORT_DATABASE_CONNECTION_URI` (for importing history).
2. **Check the gateway's database settings.** Our compose file turns off storing messages, chats and contacts (`DATABASE_SAVE_DATA_*=false`). Chatwoot features like quoted replies, read sync and history import probably need some of these back on. Test before going live.
3. **Per store**, call Evolution's Chatwoot settings for the store's instance with these fields:
   - `chatwootAccountId`, `chatwootToken`, `chatwootUrl`
   - `chatwootNameInbox` (the store name)
   - `chatwootSignMsg: true` (agent name above each reply)
   - `chatwootReopenConversation: true`
   - `chatwootConversationPending: false`
   - `chatwootImportContacts` and `chatwootImportMessages`, with `chatwootDaysLimitImportMessages` (up to 365)
   - `chatwootAutoCreate: true` (create the inbox)

   Then add the webhook URL Evolution returns to the inbox in Chatwoot, if `autoCreate` doesn't.
4. **Store on the `Shop` row:** the Chatwoot account id and the token MaxFlow uses.

## Bot ↔ human handoff (to build)

Without this, the bot and the agents talk over each other.

- **Bot to human:**
  - an order goes to REVIEW (second unclear reply, STOP mid-order, voice note it couldn't handle)
  - the customer asks for a person
  - a complaint

  In all these cases MaxFlow labels the Chatwoot conversation `maxflow-review` and leaves it open and unassigned for the team.
- **While a person handles it:** MaxFlow doesn't auto-reply to that customer. It still sends order updates (shipped, delivered).
- **Human to bot:** when the agent resolves the conversation (Chatwoot webhook `conversation_status_changed`), MaxFlow can automate that customer again. If the agent confirmed or cancelled the order by hand, they set the order's tag in Shopify, or press a button in MaxFlow.
- **MaxFlow needs:** one route for Chatwoot webhooks (verify their signature or a secret), and a flag per customer saying "a person is handling this".

## Infrastructure

- Chatwoot needs PostgreSQL, Redis and Sidekiq workers. It needs **at least 2 cores and 4 GB RAM**, and **4+ cores with 8–16 GB for production**.
- **Give it its own server** in the same region (Kuala Lumpur). Don't share the KVM 2 that runs Evolution and MaxFlow.
- **Domain:** for example `inbox.<maxflow domain>` with HTTPS. Agents use it in the browser and in Chatwoot's mobile apps.
- **Backups:** daily, like the gateway. The inbox holds customer conversations.

## Privacy

- Chatwoot stores full conversation history (customer name, phone, messages). Add this to the privacy policy and to the data-retention rules.
- Shopify's `customers/redact` and `shop/redact` webhooks must also delete the matching Chatwoot contacts, conversations and accounts.

## Order of work

1. Install Chatwoot on its own server. Try it by hand with wearfits.store's instance and our own team.
2. Build the account and agent setup, and the dashboard link.
3. Build the handoff, then pilot it on wearfits.store.
4. Add privacy deletion, then make it a Premium plan feature.

## Open questions

- Which of the gateway's `DATABASE_SAVE_DATA_*` settings Chatwoot really needs, and how much disk that costs per store.
- Whether to rebrand Chatwoot (an MIT source edit) or keep its name.
- Premium price: the server cost per store, plus the ElevenLabs and Claude credits after the grants run out.

## Sources

[Chatwoot self-hosted FAQ](https://developers.chatwoot.com/self-hosted/faq) · [Chatwoot requirements](https://developers.chatwoot.com/self-hosted/deployment/requirements) · [Chatwoot Enterprise Edition](https://developers.chatwoot.com/self-hosted/enterprise-edition) · [Evolution ↔ Chatwoot integration](https://doc.evolution-api.com/v2/en/integrations/chatwoot) · Evolution API v2.3.8 source: `src/api/dto/instance.dto.ts`, `.env.example`
