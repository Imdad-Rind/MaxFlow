import type { ReactNode } from "react";
import type { LoaderFunctionArgs, MetaFunction } from "react-router";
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
  message: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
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
  store: (
    <>
      <path d="M3 9 4.5 4h15L21 9" />
      <path d="M4 9v11h16V9" />
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  qr: (
    <>
      <rect width="5" height="5" x="3" y="3" rx="1" />
      <rect width="5" height="5" x="16" y="3" rx="1" />
      <rect width="5" height="5" x="3" y="16" rx="1" />
      <path d="M21 16h-3a2 2 0 0 0-2 2v3" />
      <path d="M12 7v3a2 2 0 0 1-2 2H7" />
      <path d="M16 12h1M12 16v1M12 21v-1M3 12h.01M12 3h.01M21 12v.01M21 21v.01" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  circleCheck: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  arrowUp: (
    <>
      <path d="m5 12 7-7 7 7" />
      <path d="M12 19V5" />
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

const STRIP = ["Built for Shopify", "Your own WhatsApp number", "Urdu · Roman Urdu · English", "Courier tracking updates", "No per-message fees"];

const STEPS = [
  { icon: "store", title: "Install", text: "Add MaxFlow to your Shopify store. It opens right inside your Shopify admin." },
  { icon: "qr", title: "Scan the QR", text: "Link your store's WhatsApp number, the same way you link WhatsApp Web." },
  { icon: "message", title: "Customers reply", text: "Every COD order gets a message. Customers reply 1 to confirm or 2 to cancel." },
  { icon: "circleCheck", title: "Ship with confidence", text: "Orders are tagged in Shopify, so your team only packs confirmed orders." },
];

const BADGES = ["COD confirmation", "Reminders", "Order tags", "Shipping updates", "Cart recovery", "Broadcasts", "Quiet hours", "STOP handling"];

const FEATURES = [
  {
    icon: "circleCheck",
    title: "COD confirmation on autopilot",
    text: "A WhatsApp message with the product photo the moment a COD order arrives, a reminder if there's no answer, and the order tagged confirmed, cancelled or no reply.",
  },
  {
    icon: "truck",
    title: "Order and shipping updates",
    text: "Order received, shipped with tracking, out for delivery, delivered and failed delivery attempts, from your courier app's updates in Shopify.",
  },
  {
    icon: "cart",
    title: "Abandoned cart recovery",
    text: "One friendly reminder with the product and a link back to the cart, an hour after checkout, only to customers who agreed to marketing.",
  },
  {
    icon: "megaphone",
    title: "Monthly broadcast",
    text: "Announce a sale or a new collection to customers who opted in. Reply STOP is added automatically.",
  },
  {
    icon: "languages",
    title: "Speaks your customers' language",
    text: "Messages in Urdu, Roman Urdu or English. Replies like haan, ji, theek hai, nahi, 1 or 2 are understood.",
  },
  {
    icon: "shield",
    title: "Respectful by design",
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

const PLANS = [
  {
    name: "Starter",
    price: "$9.99",
    period: "/month",
    note: "Billed through Shopify. Cancel anytime.",
    popular: true,
    items: [
      "COD confirmation with reminders",
      "Order, shipping and delivery updates",
      "100 abandoned cart reminders a month",
      "One broadcast a month, up to 250 customers",
      "Urdu, Roman Urdu and English",
    ],
  },
  {
    name: "Premium",
    price: "Coming soon",
    note: "For growing stores.",
    items: ["Everything in Starter", "Voice note understanding", "Shared team inbox", "More numbers and stores"],
  },
  {
    name: "Advance",
    price: "Coming soon",
    note: "For agencies and brands.",
    items: ["Everything in Premium", "Unlimited broadcasts", "Audience segments", "Per-flow analytics"],
  },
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

function Title({ kicker, children, sub }: { kicker: string; children: ReactNode; sub?: string }) {
  return (
    <div className={styles.title}>
      <p className={styles.kicker}>{kicker}</p>
      <h2>{children}</h2>
      {sub && <p className={styles.sub}>{sub}</p>}
    </div>
  );
}

export default function Landing() {
  const { showForm } = useLoaderData<typeof loader>();

  return (
    <div className={styles.page} id="top">
      <header className={styles.nav}>
        <a className={styles.brand} href="#top">
          <img className={styles.logo} src="/logo.svg" alt="" width={32} height={32} />
          <span>
            Max<span className={styles.green}>Flow</span>
          </span>
        </a>
        <nav className={styles.navLinks} aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className={styles.navRight}>
          {showForm && (
            <a className={styles.ghostBtn} href="#login">
              Log in
            </a>
          )}
          <a className={styles.btn} href={EARLY_ACCESS}>
            Get early access
          </a>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <span className={styles.badge}>
              <span className={styles.badgeNew}>New</span> WhatsApp automation for Shopify
            </span>
            <h1>
              Confirm every <span className={styles.gradA}>COD order</span> on{" "}
              <span className={styles.gradB}>WhatsApp</span>, automatically
            </h1>
            <p className={styles.lead}>
              MaxFlow messages your customers the moment they order, confirms Cash on Delivery with one reply, and keeps
              them updated until the parcel arrives. Made for stores in Pakistan.
            </p>
            <div className={styles.ctas}>
              <a className={styles.btnLg} href={EARLY_ACCESS}>
                Get early access <span aria-hidden="true">→</span>
              </a>
              <a className={styles.outlineLg} href="#how">
                See how it works
              </a>
            </div>
          </div>

          <div className={styles.collage} aria-hidden="true">
            <div className={`${styles.card} ${styles.chatCard}`}>
              <div className={styles.chatHead}>
                <span className={styles.avatar}>W</span>
                <div>
                  <strong>Wearfits</strong>
                  <small>online</small>
                </div>
              </div>
              <div className={styles.bubbleIn}>
                Assalam o Alaikum Ayesha! Aap ka order #1042 (PKR 3,450) mil gaya hai.
                <br />
                <b>1</b> likhein = Confirm · <b>2</b> likhein = Cancel
              </div>
              <div className={styles.bubbleOut}>1 ✓✓</div>
              <div className={styles.bubbleIn}>Shukriya! Aap ka order #1042 confirm ho gaya hai.</div>
            </div>

            <div className={`${styles.card} ${styles.orderCard}`}>
              <div className={styles.orderRow}>
                <span>Order #1042</span>
                <span className={styles.okPill}>Confirmed</span>
              </div>
              <p>
                Tagged <b>MaxFlow confirmed</b> in Shopify
              </p>
            </div>

            <div className={`${styles.card} ${styles.priceCard}`}>
              <div className={styles.orderRow}>
                <strong>Starter</strong>
                <span className={styles.popular}>Most popular</span>
              </div>
              <p className={styles.miniPrice}>
                $9.99 <small>/month</small>
              </p>
              <ul>
                <li>
                  <Icon name="check" /> COD confirmation
                </li>
                <li>
                  <Icon name="check" /> Shipping updates
                </li>
                <li>
                  <Icon name="check" /> Cart recovery
                </li>
              </ul>
            </div>

            <div className={styles.heroFigure}>
              <SelfieDoodle className={styles.heroDoodle} />
              <div className={`${styles.card} ${styles.langCard}`}>
                <span className={styles.iconBox}>
                  <Icon name="languages" />
                </span>
                <div>
                  <strong>Urdu-first</strong>
                  <p>Urdu, Roman Urdu and English</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Strip */}
        <section className={styles.strip} aria-label="Highlights">
          <div className={styles.marquee}>
            {[...STRIP, ...STRIP].map((s, i) => (
              <span key={i}>
                <Icon name="circleCheck" /> {s}
              </span>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className={styles.section}>
          <Title kicker="How it works" sub="From install to confirmed orders in about five minutes.">
            How It <span className={styles.green}>Works</span> Step by Step
          </Title>
          <div className={styles.grid4}>
            {STEPS.map((s, i) => (
              <article key={s.title} className={`${styles.card} ${styles.stepCard}`}>
                <span className={styles.stepNo}>{i + 1}</span>
                <span className={styles.iconRound}>
                  <Icon name={s.icon} />
                </span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className={styles.section}>
          <Title kicker="Features">
            Everything a <span className={styles.green}>COD Store</span> Needs
          </Title>
          <div className={styles.badges}>
            {BADGES.map((b) => (
              <span key={b}>{b}</span>
            ))}
          </div>
          <div className={styles.grid3}>
            {FEATURES.map((f) => (
              <article key={f.title} className={`${styles.card} ${styles.featureCard}`}>
                <span className={styles.iconBox}>
                  <Icon name={f.icon} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Why MaxFlow: illustrated cards */}
        <section id="why" className={styles.section}>
          <Title kicker="Why MaxFlow" sub="Spend less on orders that never arrive.">
            Why Stores <span className={styles.green}>Switch</span> to MaxFlow
          </Title>
          <div className={styles.grid3}>
            {WHY.map(({ Doodle, title, text }) => (
              <article key={title} className={`${styles.card} ${styles.whyCard}`}>
                <h3>{title}</h3>
                <p>{text}</p>
                <Doodle className={styles.doodle} />
              </article>
            ))}
          </div>
        </section>

        {/* Dashboard */}
        <section className={`${styles.section} ${styles.split}`}>
          <div>
            <p className={styles.kicker}>Dashboard</p>
            <h2 className={styles.splitTitle}>
              Everything in <span className={styles.green}>one place</span>, inside Shopify
            </h2>
            <ul className={styles.benefits}>
              {DASHBOARD.map((b) => (
                <li key={b.title}>
                  <span className={styles.iconRound}>
                    <Icon name="check" />
                  </span>
                  <div>
                    <h3>{b.title}</h3>
                    <p>{b.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className={`${styles.card} ${styles.dashboard}`} aria-label="Example MaxFlow dashboard" role="img">
            <div className={styles.dashHead}>
              <strong>This month</strong>
              <small>Example dashboard</small>
            </div>
            <div className={styles.stats}>
              {[
                ["Messages sent", "1,284"],
                ["Delivered or read", "1,241"],
                ["COD confirmed", "412"],
                ["Awaiting reply", "18"],
              ].map(([label, value]) => (
                <div key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <div className={styles.orders}>
              {[
                ["#1042", "Ayesha", "Confirmed", styles.okPill],
                ["#1041", "Bilal", "Awaiting", styles.waitPill],
                ["#1040", "Sana", "Confirmed", styles.okPill],
                ["#1039", "Usman", "Cancelled", styles.noPill],
              ].map(([order, name, state, cls]) => (
                <div key={order} className={styles.orderLine}>
                  <span>{order}</span>
                  <span>{name}</span>
                  <span className={cls}>{state}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className={styles.section}>
          <Title kicker="Pricing" sub="Start with Starter. Bigger plans are on the way.">
            Simple <span className={styles.green}>Pricing</span>
          </Title>
          <div className={styles.grid3}>
            {PLANS.map((p) => (
              <article key={p.name} className={`${styles.card} ${styles.plan} ${p.popular ? styles.planPopular : ""}`}>
                <div className={styles.orderRow}>
                  <h3>{p.name}</h3>
                  {p.popular && <span className={styles.popular}>Most popular</span>}
                </div>
                <p className={styles.planPrice}>
                  {p.price}
                  {p.period && <small>{p.period}</small>}
                </p>
                <p className={styles.planNote}>{p.note}</p>
                <a className={p.popular ? styles.btnBlock : styles.outlineBlock} href={EARLY_ACCESS}>
                  {p.popular ? "Get early access" : "Join the waitlist"}
                </a>
                <hr />
                <ul>
                  {p.items.map((it) => (
                    <li key={it}>
                      <Icon name="check" /> {it}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${styles.section} ${styles.narrow}`}>
          <Title kicker="FAQ">
            Frequently Asked <span className={styles.green}>Questions</span>
          </Title>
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
          <div className={`${styles.card} ${styles.cta}`}>
            <h2>
              Stop chasing <span className={styles.gradA}>COD orders</span> by phone
            </h2>
            <p>Let MaxFlow confirm them on WhatsApp while you focus on growing your store.</p>
            <a className={styles.btnLg} href={EARLY_ACCESS}>
              Get early access <span aria-hidden="true">→</span>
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
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerGrid}>
          <div>
            <a className={styles.brand} href="#top">
              <img className={styles.logo} src="/logo.svg" alt="" width={32} height={32} />
          <span>
            Max<span className={styles.green}>Flow</span>
          </span>
            </a>
            <p>WhatsApp automation for Shopify stores in Pakistan.</p>
          </div>
          <div>
            <h4>Product</h4>
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
          </div>
          <div>
            <h4>Help</h4>
            <a href="#faq">FAQ</a>
            <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
          </div>
          <div>
            <h4>Contact</h4>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </div>
        </div>
        <p className={styles.copy}>© {new Date().getFullYear()} MaxFlow. All rights reserved.</p>
      </footer>

      <a className={styles.toTop} href="#top" aria-label="Back to top">
        <Icon name="arrowUp" />
      </a>
    </div>
  );
}
