@AGENTS.md

# MaxFlow

WhatsApp automation for Shopify merchants in Pakistan (COD confirmation, order updates, cart recovery). Sold as a public Shopify app; all plans paid. MVP = Starter plan.

- Product spec: `docs/MaxFlow WhatsApp Automation, COD, Marketing.md` (section 16 = plan tiers, takes priority).
- WhatsApp gateway: WAWP (api.wawp.net). Gaps and how we cover them: `docs/WAWP Integration and Gap Fixes.md`.
- MaxFlow owns the WAWP account (token in the `WAWP_ACCESS_TOKEN` env var, one session per store). Merchants must never see WAWP, instance IDs or tokens: they only scan a QR code. Say "WhatsApp" in all merchant-facing text.
- Launch steps: `docs/Launch checklist.md`.
- No separate backend: this React Router app's server routes handle Shopify OAuth, Shopify webhooks, WAWP calls and WAWP webhooks.

## How we code

Use the `ponytail` skill (`.claude/skills/ponytail`) on every coding task: smallest complete change, no unrequested abstractions, keep the template's structure.
