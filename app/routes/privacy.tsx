import type { LinksFunction, MetaFunction } from "react-router";
import styles from "./_index/styles.module.css";

// The privacy policy the App Store listing links to (maxfloww.cloud/privacy). Keep it in step with what the code stores:
// prisma/schema.prisma, and what webhooks.app.uninstalled.tsx and webhooks.compliance.tsx delete.
export const meta: MetaFunction = () => [
  { title: "Privacy policy · MaxFlow" },
  { name: "description", content: "What MaxFlow stores, why, who processes it and when it's deleted." },
];
export const links: LinksFunction = () => [
  { rel: "icon", href: "/logo.svg", type: "image/svg+xml" },
  { rel: "canonical", href: "https://maxfloww.cloud/privacy" },
];

const UPDATED = "December 20, 2026";
const CONTACT = "hello@maxfloww.cloud";

export default function Privacy() {
  return (
    <div className={styles.page}>
      <main className={styles.legal}>
        <p>
          <a href="/">← MaxFlow</a>
        </p>
        <h1>Privacy policy</h1>
        <p className={styles.muted}>Last updated {UPDATED}</p>

        <p>
          MaxFlow is a Shopify app that sends WhatsApp messages for Shopify stores: COD order confirmations, order and
          shipping updates, abandoned cart reminders and broadcasts. This policy explains what MaxFlow stores when a store
          installs it, why, who else processes it, and when it’s deleted. Questions: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>

        <h3>What we store</h3>
        <ul>
          <li>
            <strong>About the store:</strong> the store’s name and Shopify address, its WhatsApp number, its MaxFlow settings
            and message texts, and courier API keys if the merchant adds them (stored encrypted).
          </li>
          <li>
            <strong>About the store’s customers:</strong> first name, phone number, city, order number and total, product
            image, cart link, parcel tracking details, and the WhatsApp messages MaxFlow sends to and receives from them.
          </li>
          <li>
            We don’t store payment details or full addresses, and we read the store owner’s email from Shopify only to send
            them alerts.
          </li>
        </ul>

        <h3>Why we use it</h3>
        <ul>
          <li>To confirm Cash on Delivery orders and tag or cancel them in Shopify as the customer replies.</li>
          <li>To send order, shipping and delivery updates, and to check parcel status with the store’s courier.</li>
          <li>
            To send cart reminders and broadcasts, only to customers who agreed to marketing in Shopify. Replying STOP is
            saved as the customer’s WhatsApp marketing consent in Shopify.
          </li>
          <li>To show the store its message log, and to email the store owner if their WhatsApp disconnects.</li>
        </ul>
        <p>We don’t sell data, show ads, or use the data for anything else.</p>

        <h3>Who else processes it</h3>
        <ul>
          <li>
            <strong>Shopify</strong>, where the data comes from, and where order tags, delivery updates and consent are
            written back.
          </li>
          <li>
            <strong>WhatsApp (Meta)</strong> delivers the messages, sent from the store’s own WhatsApp number.
          </li>
          <li>
            <strong>The store’s couriers</strong> receive tracking numbers when the merchant connects them, to report
            parcel status.
          </li>
          <li>
            <strong>Our hosting and email providers</strong> run MaxFlow’s servers and send the store owner’s alert emails.
            They process data only to provide those services to us.
          </li>
        </ul>

        <h3>How long we keep it, and deletion</h3>
        <ul>
          <li>
            Messages, COD orders, parcels and carts are kept for 90 days, so the store can see its recent history, and are
            then deleted automatically.
          </li>
          <li>
            When a store uninstalls MaxFlow, its WhatsApp link is removed at once. Shopify then asks us to delete the store’s
            data (48 hours after uninstall), and we delete all of it.
          </li>
          <li>When Shopify asks us to delete a customer’s data, we delete their messages, orders, parcels and carts.</li>
          <li>
            A store’s WhatsApp link keeps a copy of the messages its number sends and receives for up to 7 days, so a
            message can be sent again if a customer’s phone asks for it. These copies are then deleted automatically.
          </li>
          <li>
            Customers who want their data seen or deleted can ask the store they ordered from. Stores can contact us at{" "}
            <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </li>
        </ul>

        <h3>Security</h3>
        <p>
          All traffic to MaxFlow uses HTTPS. Courier API keys are encrypted. Access to the servers is limited to the MaxFlow
          team.
        </p>

        <h3>Changes</h3>
        <p>If this policy changes, we update this page and the date at the top.</p>
      </main>
    </div>
  );
}
