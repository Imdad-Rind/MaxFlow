# MaxFlow

WhatsApp automation for Shopify stores worldwide: COD order confirmation, order and shipping updates with 1,000+ couriers, abandoned cart reminders and a monthly broadcast, with every message editable in any language. It's an embedded Shopify app. Merchants connect their own WhatsApp number by scanning a QR code.

- **Product spec:** `docs/MaxFlow WhatsApp Automation, COD, Marketing.md` (section 16 = plan tiers)
- **Plan, gateway choice, hosting and capacity:** `docs/Analysis, gateway and hosting plan.md`
- **Going live:** `docs/Launch checklist.md`
- **Premium shared inbox (not built yet):** `docs/Chatwoot plan.md`

## How it works

```
Shopify (orders, fulfilments, checkouts) ──webhooks──► MaxFlow (this app)
                                                         │  COD state machine, scheduler, message log
                                                         ▼
Customer's WhatsApp ◄────────────────────────────► Evolution API (our own WhatsApp gateway)
```

- **This React Router app is the whole backend.** It handles Shopify sign-in and webhooks, the merchant dashboard, gateway calls and gateway webhooks.
- **The WhatsApp gateway is our own [Evolution API](https://github.com/evolution-foundation/evolution-api) server**: MaxFlow Gateway 2.39.0, built from Evolution API 2.4.0-rc3 in `gateway/`, with PostgreSQL and Redis. MaxFlow creates one instance per store. Merchants never see it; they only scan a QR code.
- **A scheduler inside the app runs every minute.** It sends COD confirmations, reminders and expiries, cart messages and queued messages, at most 10 a minute per number and never during the store's quiet hours. Run exactly **one** app instance.
- **The main code:**
  - `app/maxflow.server.ts`: gateway calls, the COD state machine, the scheduler and gateway webhooks
  - `app/cod.ts`: pure helpers (phone numbers, reply reading, message texts, the gateway event parser), with tests in `app/cod.test.ts`
  - `app/routes/webhooks.*`: Shopify webhooks, plus `webhooks.whatsapp.$shop.tsx` for the gateway
  - `app/routes/app._index.tsx`: the merchant dashboard

## Local development

### Prerequisites

- Node.js 22+, Docker Desktop, and the [Shopify CLI](https://shopify.dev/docs/apps/tools/cli/getting-started): `npm install -g @shopify/cli`.
- A Shopify **dev app** and a **development store** in your own organization. Apps that aren't released only install on development stores.

### Setup

1. **Install dependencies:**

   ```shell
   npm install
   ```

2. **Create `.env`** in the project root (git ignores it):

   ```shell
   EVOLUTION_URL=http://localhost:8080
   EVOLUTION_API_KEY=<any long random string>
   DATABASE_URL=file:dev.sqlite
   SKIP_BILLING=true   # only if your app can't use Shopify's Billing API (see below)
   ```

3. **Start the WhatsApp gateway** (Evolution API, PostgreSQL, Redis). It reads `EVOLUTION_API_KEY` from `.env`:

   ```shell
   docker compose up -d
   ```

4. **Link your own dev app**, the first time only. Choose "Create a new app". This writes `shopify.app.<name>.toml`. Copy the scopes and webhooks from `shopify.app.toml` into it.

   ```shell
   shopify app config link
   ```

5. **In the Dev Dashboard**, under the app's Settings → Access requests → Protected customer data, select **customer data, names, phone numbers and addresses**. Without them the dev server stops with "not approved to subscribe to webhook topics containing protected customer data".

6. **Run the app:**

   ```shell
   npm run dev -- --store <your-dev-store>.myshopify.com
   ```

   Press `p` to open it. In the dashboard, click **Connect WhatsApp**, scan the QR code with a test phone (WhatsApp → Linked devices), then use **Send a test message**.

Stop the gateway with `docker compose down`. Add `-v` to also delete its sessions and database.

### Things to know

- **`SKIP_BILLING=true` turns billing off.** Apps owned by a store organization (not a Partners account), and custom-distribution apps, can't create charges, and Shopify answers "must be migrated to the Shopify partners area". Never set it on the public app.
- **Quiet hours** (10 PM–9 AM UTC+5 by default) hold back order messages. For testing at night, set From and Until to `0` in the dashboard's Settings.
- **Product images:** COD and "order received" messages include the first line item's product photo. Custom line items without a product are sent as text.
- **`react-router.config.ts` allows form posts from the app's own host.** React Router rejects posts that arrive through a proxy (the CLI tunnel, Caddy) otherwise.
- **Tests:** `npm test` (unit), `npm run typecheck`, `npm run lint`.

## Production

- **One always-on server** runs the gateway (`docker-compose.yml`) and MaxFlow. The plan is a Hostinger KVM 2 in Kuala Lumpur: about 30–60 stores per server, see the plan doc.
- **Build MaxFlow's image** with `docker build --build-arg SHOPIFY_APP_URL=https://<public url> .`. The URL is baked into the build.
- **Environment variables:** `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_APP_URL`, `SCOPES`, `DATABASE_URL` (on a persistent volume), `EVOLUTION_URL`, `EVOLUTION_API_KEY`. The full table is in `docs/Launch checklist.md`.
- **Evolution API license:** its license asks for a visible notice that Evolution API is in use; the merchant dashboard doesn't show one. Settle this with a commercial license (or written confirmation from Evolution Foundation) before selling to other merchants.

## Shopify template reference

The sections below come from the Shopify React Router app template this project started from.

### Authenticating and querying data

To authenticate and query data you can use the `shopify` const that is exported from `/app/shopify.server.js`:

```js
export async function loader({ request }) {
  const { admin } = await shopify.authenticate.admin(request);

  const response = await admin.graphql(`
    {
      products(first: 25) {
        nodes {
          title
          description
        }
      }
    }`);

  const {
    data: {
      products: { nodes },
    },
  } = await response.json();

  return nodes;
}
```

This template comes pre-configured with examples of:

1. Setting up your Shopify app in [/app/shopify.server.ts](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/shopify.server.ts)
2. Querying data using Graphql. Please see: [/app/routes/app.\_index.tsx](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/routes/app._index.tsx).
3. Responding to webhooks. Please see [/app/routes/webhooks.tsx](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/routes/webhooks.app.uninstalled.tsx).

Please read the [documentation for @shopify/shopify-app-react-router](https://shopify.dev/docs/api/shopify-app-react-router) to see what other API's are available.

## Shopify Dev MCP

This template is configured with the Shopify Dev MCP. This instructs [Cursor](https://cursor.com/), [GitHub Copilot](https://github.com/features/copilot) and [Claude Code](https://claude.com/product/claude-code) and [Google Gemini CLI](https://github.com/google-gemini/gemini-cli) to use the Shopify Dev MCP.

For more information on the Shopify Dev MCP please read [the documentation](https://shopify.dev/docs/apps/build/devmcp).

## Deployment

### Application Storage

This template uses [Prisma](https://www.prisma.io/) to store session data, by default using an [SQLite](https://www.sqlite.org/index.html) database.
The database is defined as a Prisma schema in `prisma/schema.prisma`.

This use of SQLite works in production if your app runs as a single instance.
The database that works best for you depends on the data your app needs and how it is queried.
Here’s a short list of databases providers that provide a free tier to get started:

| Database   | Type             | Hosters                                                                                                                                                                                                                                    |
| ---------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| MySQL      | SQL              | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-mysql), [Planet Scale](https://planetscale.com/), [Amazon Aurora](https://aws.amazon.com/rds/aurora/), [Google Cloud SQL](https://cloud.google.com/sql/docs/mysql) |
| PostgreSQL | SQL              | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-postgresql), [Amazon Aurora](https://aws.amazon.com/rds/aurora/), [Google Cloud SQL](https://cloud.google.com/sql/docs/postgres)                                   |
| Redis      | Key-value        | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-redis), [Amazon MemoryDB](https://aws.amazon.com/memorydb/)                                                                                                        |
| MongoDB    | NoSQL / Document | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-mongodb), [MongoDB Atlas](https://www.mongodb.com/atlas/database)                                                                                                  |

To use one of these, you can use a different [datasource provider](https://www.prisma.io/docs/reference/api-reference/prisma-schema-reference#datasource) in your `schema.prisma` file, or a different [SessionStorage adapter package](https://github.com/Shopify/shopify-api-js/blob/main/packages/shopify-api/docs/guides/session-storage.md).

### Build

Build the app by running the command below with the package manager of your choice:

Using yarn:

```shell
yarn build
```

Using npm:

```shell
npm run build
```

Using pnpm:

```shell
pnpm run build
```

## Hosting

When you're ready to set up your app in production, you can follow [our deployment documentation](https://shopify.dev/docs/apps/launch/deployment) to host it externally. From there, you have a few options:

- [Google Cloud Run](https://shopify.dev/docs/apps/launch/deployment/deploy-to-google-cloud-run): This tutorial is written specifically for this example repo, and is compatible with the extended steps included in the subsequent [**Build your app**](tutorial) in the **Getting started** docs. It is the most detailed tutorial for taking a React Router-based Shopify app and deploying it to production. It includes configuring permissions and secrets, setting up a production database, and even hosting your apps behind a load balancer across multiple regions.
- [Fly.io](https://fly.io/docs/js/shopify/): Leverages the Fly.io CLI to quickly launch Shopify apps to a single machine.
- [Render](https://render.com/docs/deploy-shopify-app): This tutorial guides you through using Docker to deploy and install apps on a Dev store.
- [Manual deployment guide](https://shopify.dev/docs/apps/launch/deployment/deploy-to-hosting-service): This resource provides general guidance on the requirements of deployment including environment variables, secrets, and persistent data.

When you reach the step for [setting up environment variables](https://shopify.dev/docs/apps/deployment/web#set-env-vars), you also need to set the variable `NODE_ENV=production`.

## Gotchas / Troubleshooting

### Database tables don't exist

If you get an error like:

```
The table `main.Session` does not exist in the current database.
```

Create the database for Prisma. Run the `setup` script in `package.json` using `npm`, `yarn` or `pnpm`.

### Navigating/redirecting breaks an embedded app

Embedded apps must maintain the user session, which can be tricky inside an iFrame. To avoid issues:

1. Use `Link` from `react-router` or `@shopify/polaris`. Do not use `<a>`.
2. Use `redirect` returned from `authenticate.admin`. Do not use `redirect` from `react-router`
3. Use `useSubmit` from `react-router`.

This only applies if your app is embedded, which it will be by default.

### Webhooks: shop-specific webhook subscriptions aren't updated

If you are registering webhooks in the `afterAuth` hook, using `shopify.registerWebhooks`, you may find that your subscriptions aren't being updated.

Instead of using the `afterAuth` hook declare app-specific webhooks in the `shopify.app.toml` file. This approach is easier since Shopify will automatically sync changes every time you run `deploy` (e.g: `npm run deploy`). Please read these guides to understand more:

1. [app-specific vs shop-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions)
2. [Create a subscription tutorial](https://shopify.dev/docs/apps/build/webhooks/subscribe/get-started?deliveryMethod=https)

If you do need shop-specific webhooks, keep in mind that the package calls `afterAuth` in 2 scenarios:

- After installing the app
- When an access token expires

During normal development, the app won't need to re-authenticate most of the time, so shop-specific subscriptions aren't updated. To force your app to update the subscriptions, uninstall and reinstall the app. Revisiting the app will call the `afterAuth` hook.

### Webhooks: Admin created webhook failing HMAC validation

Webhooks subscriptions created in the [Shopify admin](https://help.shopify.com/en/manual/orders/notifications/webhooks) will fail HMAC validation. This is because the webhook payload is not signed with your app's secret key.

The recommended solution is to use [app-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions) defined in your toml file instead. Test your webhooks by triggering events manually in the Shopify admin(e.g. Updating the product title to trigger a `PRODUCTS_UPDATE`).

### Webhooks: Admin object undefined on webhook events triggered by the CLI

When you trigger a webhook event using the Shopify CLI, the `admin` object will be `undefined`. This is because the CLI triggers an event with a valid, but non-existent, shop. The `admin` object is only available when the webhook is triggered by a shop that has installed the app. This is expected.

Webhooks triggered by the CLI are intended for initial experimentation testing of your webhook configuration. For more information on how to test your webhooks, see the [Shopify CLI documentation](https://shopify.dev/docs/apps/tools/cli/commands#webhook-trigger).

### Incorrect GraphQL Hints

By default the [graphql.vscode-graphql](https://marketplace.visualstudio.com/items?itemName=GraphQL.vscode-graphql) extension for will assume that GraphQL queries or mutations are for the [Shopify Admin API](https://shopify.dev/docs/api/admin). This is a sensible default, but it may not be true if:

1. You use another Shopify API such as the storefront API.
2. You use a third party GraphQL API.

If so, please update [.graphqlrc.ts](https://github.com/Shopify/shopify-app-template-react-router/blob/main/.graphqlrc.ts).

### Using Defer & await for streaming responses

By default the CLI uses a cloudflare tunnel. Unfortunately cloudflare tunnels wait for the Response stream to finish, then sends one chunk. This will not affect production.

To test [streaming using await](https://reactrouter.com/api/components/Await#await) during local development we recommend [localhost based development](https://shopify.dev/docs/apps/build/cli-for-apps/networking-options#localhost-based-development).

### "nbf" claim timestamp check failed

This is because a JWT token is expired. If you are consistently getting this error, it could be that the clock on your machine is not in sync with the server. To fix this ensure you have enabled "Set time and date automatically" in the "Date and Time" settings on your computer.

### Using MongoDB and Prisma

If you choose to use MongoDB with Prisma, there are some gotchas in Prisma's MongoDB support to be aware of. Please see the [Prisma SessionStorage README](https://www.npmjs.com/package/@shopify/shopify-app-session-storage-prisma#mongodb).

### Unable to require(`C:\...\query_engine-windows.dll.node`).

Unable to require(`C:\...\query_engine-windows.dll.node`).
The Prisma engines do not seem to be compatible with your system.

query_engine-windows.dll.node is not a valid Win32 application.

**Fix:** Set the environment variable:

```shell
PRISMA_CLIENT_ENGINE_TYPE=binary
```

This forces Prisma to use the binary engine mode, which runs the query engine as a separate process and can work via emulation on Windows ARM64.

## Resources

React Router:

- [React Router docs](https://reactrouter.com/home)

Shopify:

- [Intro to Shopify apps](https://shopify.dev/docs/apps/getting-started)
- [Shopify App React Router docs](https://shopify.dev/docs/api/shopify-app-react-router)
- [Shopify CLI](https://shopify.dev/docs/apps/tools/cli)
- [Shopify App Bridge](https://shopify.dev/docs/api/app-bridge-library).
- [Polaris Web Components](https://shopify.dev/docs/api/app-home/polaris-web-components).
- [App extensions](https://shopify.dev/docs/apps/app-extensions/list)
- [Shopify Functions](https://shopify.dev/docs/api/functions)

Internationalization:

- [Internationalizing your app](https://shopify.dev/docs/apps/best-practices/internationalization/getting-started)
