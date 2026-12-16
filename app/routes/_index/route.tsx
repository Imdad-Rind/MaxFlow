import type { ReactNode } from "react";
import type { LinksFunction, LoaderFunctionArgs, MetaFunction } from "react-router";
import { redirect, Form, useLoaderData } from "react-router";

import { login } from "../../shopify.server";

import { CoffeeDoodle, SelfieDoodle, SittingReadingDoodle, UnboxingDoodle } from "./doodles";
import styles from "./styles.module.css";

// Shown on the page for sales and support. Make sure this mailbox exists before sharing the site.
const CONTACT_EMAIL = "hello@maxfloww.cloud";
const EARLY_ACCESS = `mailto:${CONTACT_EMAIL}?subject=MaxFlow early access`;

export const meta: MetaFunction = () => [
  { title: "MaxFlow: WhatsApp COD confirmation for Shopify stores in Pakistan" },
  {
    name: "description",
    content:
      "MaxFlow confirms Cash on Delivery orders on WhatsApp, sends order and shipping updates, and recovers abandoned carts, in Urdu, Roman Urdu and English. Built for Shopify.",
  },
];

// Landing page only: Plus Jakarta Sans for text, Caveat for the handwritten notes. The embedded app keeps Inter.
export const links: LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Caveat:wght@600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
  },
];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);

  // Shopify opens the app with ?shop=...: send it straight to the embedded dashboard.
  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  return { showForm: Boolean(login) };
};

// Simple line icons (24x24, stroke = currentColor).
const ICONS: Record<string, ReactNode> = {
  truck: (
    <>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </>
  ),
  cart: (
    <>
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2 2h2l2.7 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L22 7H5.1" />
    </>
  ),
  megaphone: (
    <>
      <path d="m3 11 18-5v12L3 14v-3z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </>
  ),
  languages: (
    <>
      <path d="m5 8 6 6" />
      <path d="m4 14 6-6 2-3" />
      <path d="M2 5h12" />
      <path d="M7 2h1" />
      <path d="m22 22-5-10-5 10" />
      <path d="M14 18h6" />
    </>
  ),
  shield: (
    <>
      <path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  circleCheck: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
};

function Icon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

// Hand-drawn marks for the hero: an underline and a curved arrow.
const Squiggle = () => (
  <svg className={styles.squiggle} viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true">
    <path d="M3 11C40 4 80 4 118 8s78 6 118 1 50-5 61-3" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

const Arrow = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 80 40" aria-hidden="true">
    <path d="M4 32C20 10 44 6 70 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M58 7l13 9-14 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const STEPS = [
  { title: "Install", text: "Add MaxFlow to your Shopify store. It opens right inside your Shopify admin." },
  { title: "Scan the QR code", text: "Link your store's WhatsApp number, the same way you link WhatsApp Web." },
  { title: "Customers reply", text: "Every COD order gets a message. Customers reply 1 to confirm or 2 to cancel." },
  { title: "Pack what's confirmed", text: "Orders are tagged in Shopify, so your team only packs the ones that will arrive." },
];

const FEATURES = [
  {
    icon: "circleCheck",
    title: "COD confirmation",
    text: "A WhatsApp message with the product photo the moment a COD order arrives, a reminder if there's no answer, and the order tagged confirmed, cancelled or no reply.",
  },
  {
    icon: "truck",
    title: "Order and shipping updates",
    text: "Order received, shipped with tracking, out for delivery, delivered and failed delivery attempts, from your courier app's updates in Shopify.",
  },
  {
    icon: "cart",
    title: "Abandoned cart reminders",
    text: "One friendly reminder with the product and a link back to the cart, an hour after checkout, only to customers who agreed to marketing.",
  },
  {
    icon: "megaphone",
    title: "A monthly broadcast",
    text: "Announce a sale or a new collection to customers who opted in. Reply STOP is added automatically.",
  },
  {
    icon: "languages",
    title: "Your customers' language",
    text: "Messages in Urdu, Roman Urdu or English. Replies like haan, ji, theek hai, nahi, 1 or 2 are understood.",
  },
  {
    icon: "shield",
    title: "Polite by default",
    text: "Quiet hours at night, STOP and START handled for you, and a person takes over when a reply isn't clear.",
  },
];

const WHY = [
  {
    Doodle: SittingReadingDoodle,
    title: "Customers confirm in one reply",
    text: "The message arrives on WhatsApp, where your customers already are. They reply 1 or 2, in seconds.",
  },
  {
    Doodle: UnboxingDoodle,
    title: "Fewer fake orders and returns",
    text: "Unconfirmed orders are flagged before you pay for packing and delivery, and buyers know exactly what's coming.",
  },
  {
    Doodle: CoffeeDoodle,
    title: "No more calling every customer",
    text: "MaxFlow does the follow-up. Your team only handles the few orders that need a person.",
  },
];

const DASHBOARD = [
  { title: "Every COD order at a glance", text: "Awaiting, confirmed, cancelled or no reply, updated as customers answer." },
  { title: "A full message log", text: "Every message with its status: sent, delivered, read or replied." },
  { title: "Your rules", text: "Pick the language, reminder times, quiet hours and whether to auto-cancel." },
];

const STARTER = [
  "COD confirmation with reminders",
  "Order, shipping and delivery updates",
  "100 abandoned cart reminders a month",
  "One broadcast a month, up to 250 customers",
  "Urdu, Roman Urdu and English",
];

const LATER = [
  { name: "Premium", note: "For growing stores", items: "Voice note understanding, a shared team inbox, more numbers and stores." },
  { name: "Advance", note: "For agencies and brands", items: "Unlimited broadcasts, audience segments and per-flow analytics." },
];

const FAQ = [
  {
    q: "Do I need a WhatsApp Business API account?",
    a: "No. MaxFlow works with your store's existing WhatsApp or WhatsApp Business number. You link it by scanning a QR code, and messages go out from your own number.",
  },
  {
    q: "Does my phone need to stay open?",
    a: "No. MaxFlow runs as a linked device, like WhatsApp Web. If WhatsApp ever gets disconnected, messages wait and nothing is lost: they go out as soon as you reconnect.",
  },
  {
    q: "What happens when a customer replies STOP?",
    a: "They're unsubscribed straight away and get no more messages from your store. Replying START subscribes them again.",
  },
  {
    q: "Will it cancel orders on its own?",
    a: "Only if you turn that on. By default MaxFlow tags orders as confirmed, cancelled or no reply, and your team decides.",
  },
  {
    q: "What customer data does MaxFlow keep?",
    a: "Only what it needs to send messages: the customer's first name, phone number, order number and total. It's deleted when you uninstall the app or Shopify asks us to redact it.",
  },
];

function Brand() {
  return (
    <a className={styles.brand} href="#top">
      <img src="/logo.svg" alt="" width={30} height={30} />
      MaxFlow
    </a>
  );
}

export default function Landing() {
  const { showForm } = useLoaderData<typeof loader>();

  return (
    <div className={styles.page} id="top">
      <header className={styles.nav}>
        <Brand />
        <nav className={styles.navLinks} aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className={styles.navRight}>
          {showForm && (
            <a className={styles.textLink} href="#login">
              Log in
            </a>
          )}
          <a className={styles.btn} href={EARLY_ACCESS}>
            Get early access
          </a>
        </div>
      </header>

      <main>
        {/* Hero: the product, shown as the customer sees it */}
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <p className={styles.eyebrow}>For Shopify stores in Pakistan</p>
            <h1>
              Confirm every{" "}
              <span className={styles.underlined}>
                COD order
                <Squiggle />
              </span>{" "}
              on WhatsApp, without picking up the phone.
            </h1>
            <p className={styles.lead}>
              MaxFlow messages your customers the moment they order, confirms Cash on Delivery with one reply, and
              keeps them updated until the parcel arrives.
            </p>
            <div className={styles.ctas}>
              <a className={styles.btnLg} href={EARLY_ACCESS}>
                Get early access
              </a>
              <a className={styles.arrowLink} href="#how">
                See how it works <span aria-hidden="true">→</span>
              </a>
            </div>
            <ul className={styles.facts}>
              <li>
                <Icon name="check" /> Your own WhatsApp number
              </li>
              <li>
                <Icon name="check" /> Urdu, Roman Urdu and English
              </li>
              <li>
                <Icon name="check" /> $9.99 a month, no per-message fees
              </li>
            </ul>
          </div>

          <figure className={styles.phoneWrap}>
            <div className={styles.phone} role="img" aria-label="Example WhatsApp chat: the store asks the customer to confirm order 1042, she replies 1, and the store thanks her.">
              <div className={styles.chatHead}>
                <span className={styles.avatar} aria-hidden="true">
                  W
                </span>
                <div>
                  <strong>Wearfits</strong>
                  <small>online</small>
                </div>
              </div>
              <div className={styles.chat}>
                <p className={styles.bubbleIn}>
                  Assalam o Alaikum Ayesha! Aap ka order #1042 (PKR 3,450) mil gaya hai.
                  <br />
                  <br />
                  <b>1</b> likhein = Confirm
                  <br />
                  <b>2</b> likhein = Cancel
                  <time>2:14 pm</time>
                </p>
                <p className={styles.bubbleOut}>
                  1<time>2:15 pm ✓✓</time>
                </p>
                <p className={styles.bubbleIn}>
                  Shukriya! Aap ka order #1042 confirm ho gaya hai. 🙏
                  <time>2:15 pm</time>
                </p>
              </div>
            </div>
            <figcaption className={styles.note}>
              <Arrow className={styles.noteArrow} />
              One reply, and the order is tagged <em>confirmed</em> in Shopify
            </figcaption>
          </figure>
        </section>

        {/* How it works: a plain numbered list */}
        <section id="how" className={styles.section}>
          <h2 className={styles.h2}>Up and running in about five minutes</h2>
          <ol className={styles.steps}>
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className={styles.stepNo} aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Features: an editorial two-column list */}
        <section id="features" className={`${styles.section} ${styles.featuresWrap}`}>
          <div className={styles.featuresIntro}>
            <h2 className={styles.h2}>Everything a COD store needs. Nothing it doesn’t.</h2>
            <p className={styles.muted}>
              Built around how orders actually work in Pakistan: cash on delivery, couriers, and customers who’d rather
              reply on WhatsApp than pick up a call from an unknown number.
            </p>
          </div>
          <ul className={styles.features}>
            {FEATURES.map((f) => (
              <li key={f.title}>
                <Icon name={f.icon} className={styles.featureIcon} />
                <div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Why: the illustrations carry this section */}
        <section id="why" className={styles.section}>
          <h2 className={styles.h2}>Spend less on orders that never arrive</h2>
          <div className={styles.why}>
            {WHY.map(({ Doodle, title, text }) => (
              <article key={title}>
                <Doodle className={styles.doodle} ink="#1c1917" accent="#16a34a" />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Dashboard */}
        <section className={`${styles.section} ${styles.split}`}>
          <div>
            <h2 className={styles.h2}>All of it in one place, inside Shopify</h2>
            <ul className={styles.benefits}>
              {DASHBOARD.map((b) => (
                <li key={b.title}>
                  <Icon name="check" className={styles.tick} />
                  <div>
                    <h3>{b.title}</h3>
                    <p>{b.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.dashboard} aria-label="Example MaxFlow dashboard" role="img">
            <div className={styles.dashHead}>
              <strong>This month</strong>
              <small>Example</small>
            </div>
            <dl className={styles.stats}>
              {[
                ["Messages sent", "1,284"],
                ["Delivered or read", "1,241"],
                ["COD confirmed", "412"],
                ["Awaiting reply", "18"],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className={styles.orders}>
              {[
                ["#1042", "Ayesha", "Confirmed", styles.ok],
                ["#1041", "Bilal", "Awaiting", styles.wait],
                ["#1040", "Sana", "Confirmed", styles.ok],
                ["#1039", "Usman", "Cancelled", styles.no],
              ].map(([order, name, state, cls]) => (
                <div key={order} className={styles.orderLine}>
                  <span>{order}</span>
                  <span>{name}</span>
                  <span className={`${styles.pill} ${cls}`}>{state}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing: one plan now, the rest later */}
        <section id="pricing" className={styles.section}>
          <h2 className={styles.h2}>One plan, one price</h2>
          <div className={styles.pricing}>
            <article className={styles.plan}>
              <h3>Starter</h3>
              <p className={styles.price}>
                $9.99 <small>a month</small>
              </p>
              <p className={styles.muted}>Billed through Shopify. Cancel anytime.</p>
              <ul>
                {STARTER.map((it) => (
                  <li key={it}>
                    <Icon name="check" className={styles.tick} /> {it}
                  </li>
                ))}
              </ul>
              <a className={styles.btnLg} href={EARLY_ACCESS}>
                Get early access
              </a>
            </article>
            <div className={styles.later}>
              <p className={styles.handwritten}>Coming later…</p>
              {LATER.map((p) => (
                <div key={p.name}>
                  <h3>
                    {p.name} <small>{p.note}</small>
                  </h3>
                  <p>Everything above, plus {p.items.charAt(0).toLowerCase() + p.items.slice(1)}</p>
                </div>
              ))}
              <a className={styles.arrowLink} href={EARLY_ACCESS}>
                Join the waitlist <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${styles.section} ${styles.faqWrap}`}>
          <div>
            <h2 className={styles.h2}>Questions stores ask us</h2>
            <p className={styles.muted}>
              Something else on your mind? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and a person
              will reply.
            </p>
          </div>
          <div className={styles.faq}>
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Call to action */}
        <section className={styles.section}>
          <div className={styles.cta}>
            <div>
              <h2 className={styles.h2}>Stop chasing COD orders by phone</h2>
              <p>Let MaxFlow confirm them on WhatsApp while you get on with running your store.</p>
              <a className={styles.btnLg} href={EARLY_ACCESS}>
                Get early access
              </a>
              {showForm && (
                <Form id="login" className={styles.login} method="post" action="/auth/login">
                  <label htmlFor="shop">Already using MaxFlow? Open your dashboard</label>
                  <div>
                    <input id="shop" type="text" name="shop" placeholder="your-store.myshopify.com" autoComplete="off" />
                    <button type="submit">Log in</button>
                  </div>
                </Form>
              )}
            </div>
            <SelfieDoodle className={styles.ctaDoodle} ink="#1c1917" accent="#16a34a" />
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div>
          <Brand />
          <p>WhatsApp automation for Shopify stores in Pakistan.</p>
        </div>
        <nav aria-label="Footer">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </nav>
        <p className={styles.copy}>© {new Date().getFullYear()} MaxFlow</p>
      </footer>
    </div>
  );
}
