import type { LinksFunction, MetaFunction } from "react-router";
import styles from "./_index/styles.module.css";

// Terms and conditions (maxfloww.cloud/terms), linked from the landing page footer and the App Store listing.
// Keep plan names and prices in step with the landing page's PLANS and the Starter plan in Shopify's managed pricing (Partner Dashboard).
export const meta: MetaFunction = () => [
  { title: "Terms and conditions · MaxFlow" },
  { name: "description", content: "The terms for using MaxFlow, the WhatsApp automation app for Shopify stores." },
];
export const links: LinksFunction = () => [
  { rel: "icon", href: "/logo.svg", type: "image/svg+xml" },
  { rel: "canonical", href: "https://maxfloww.cloud/terms" },
];

const UPDATED = "December 18, 2026";
const CONTACT = "hello@maxfloww.cloud";

export default function Terms() {
  return (
    <div className={styles.page}>
      <main className={styles.legal}>
        <p>
          <a href="/">← MaxFlow</a>
        </p>
        <h1>Terms and conditions</h1>
        <p className={styles.muted}>Last updated {UPDATED}</p>

        <p>
          These terms apply when a Shopify store (“you”) installs and uses MaxFlow. By installing MaxFlow you agree to
          them. Questions: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>

        <h3>1. The service</h3>
        <p>
          MaxFlow sends WhatsApp messages for your Shopify store: COD order confirmations, order and shipping updates,
          abandoned cart reminders and broadcasts. Features marked “coming soon” on our website are planned, not yet
          available, and may change before they launch.
        </p>

        <h3>2. Plans and billing</h3>
        <ul>
          <li>
            MaxFlow is billed through Shopify. Starter costs $8.99 every 30 days after a 10-day free trial. Premium and
            Advance prices are shown on our website when they launch.
          </li>
          <li>Charges appear on your Shopify bill. You can cancel at any time by uninstalling MaxFlow.</li>
          <li>Fees already charged are not refunded, except where Shopify’s billing rules or the law require it.</li>
          <li>
            On plans that use WhatsApp’s official Business API, WhatsApp (Meta) charges its own message fees to your WhatsApp
            Business account. Those fees are separate from MaxFlow’s price.
          </li>
        </ul>

        <h3>3. Your responsibilities</h3>
        <ul>
          <li>You use a WhatsApp number you are allowed to use, and you follow WhatsApp’s terms and policies.</li>
          <li>
            You only send offers (cart reminders, broadcasts) to customers who agreed to marketing, and you respect requests
            to stop.
          </li>
          <li>You are responsible for the texts you write in MaxFlow and for following the laws that apply to your store.</li>
          <li>You keep your courier API keys and your Shopify account secure.</li>
        </ul>

        <h3>4. WhatsApp connection</h3>
        <p>
          On Starter, MaxFlow links your number the way WhatsApp Web does. WhatsApp may limit or block numbers that send many
          messages, and we can’t rule that out. MaxFlow spaces messages out and respects quiet hours to keep the risk low,
          but we are not responsible if WhatsApp restricts your number.
        </p>

        <h3>5. Courier tracking and AI features</h3>
        <p>
          Delivery updates depend on the information your courier and its app provide. AI features, when available, can
          misunderstand a message; MaxFlow’s own rules decide what happens to an order and ask the customer when unsure.
          Check important orders yourself.
        </p>

        <h3>6. Availability</h3>
        <p>
          We work to keep MaxFlow running at all times, but we don’t guarantee it will be uninterrupted. When WhatsApp is
          disconnected, messages wait and go out after it reconnects.
        </p>

        <h3>7. Your data</h3>
        <p>
          How we handle data is described in our <a href="/privacy">privacy policy</a>. Your store’s data remains yours.
        </p>

        <h3>8. Liability</h3>
        <p>
          To the extent the law allows, MaxFlow is not liable for indirect losses such as lost sales or profit, and our total
          liability is limited to the fees you paid MaxFlow in the three months before the claim.
        </p>

        <h3>9. Ending the service</h3>
        <p>
          You can stop using MaxFlow at any time by uninstalling it. We may suspend a store that breaks these terms or
          WhatsApp’s policies, for example by sending spam.
        </p>

        <h3>10. Changes</h3>
        <p>
          If these terms change, we update this page and the date at the top. Using MaxFlow after a change means you accept
          the new terms.
        </p>
      </main>
    </div>
  );
}
