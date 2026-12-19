@AGENTS.md

# MaxFlow

WhatsApp automation for Shopify merchants worldwide (COD confirmation, order updates, cart recovery). We're an international company: merchant-facing text never centres one country or language. Sold as a public Shopify app; all plans paid. MVP = Starter plan.

- Product spec: `docs/MaxFlow WhatsApp Automation, COD, Marketing.md` (section 16 = plan tiers, takes priority).
- WhatsApp gateway: our own build of Evolution API, MaxFlow Gateway 2.39.0 (`gateway/`, `docker-compose.yml`), one instance per store, reached with `EVOLUTION_URL` and `EVOLUTION_API_KEY`. Merchants never see instance names or keys: they only scan a QR code. Say "WhatsApp" in all merchant-facing text; the dashboard never names the gateway.
- Plan, gateway choice, hosting and capacity: `docs/Analysis, gateway and hosting plan.md`. The ban-risk and gap notes in `docs/WAWP Integration and Gap Fixes.md` still apply to any QR-linked gateway.
- Premium shared inbox (not built): `docs/Chatwoot plan.md`.
- Launch steps: `docs/Launch checklist.md`.
- No separate backend: this React Router app's server routes handle Shopify OAuth, Shopify webhooks, gateway calls and gateway webhooks.

## How we code

Use the `ponytail` skill (`.claude/skills/ponytail`) on every coding task: smallest complete change, no unrequested abstractions, keep the template's structure.
