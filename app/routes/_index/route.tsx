import { useEffect, type ReactNode } from "react";
import type { LinksFunction, LoaderFunctionArgs, MetaFunction } from "react-router";
import { redirect } from "react-router";


import { CoffeeDoodle, SelfieDoodle, SittingReadingDoodle, UnboxingDoodle } from "./doodles";
import { CourierMarquee } from "../../couriers";
import styles from "./styles.module.css";

// Shown on the page for sales and support. Make sure this mailbox exists before sharing the site.
const CONTACT_EMAIL = "hello@maxfloww.cloud";
const EARLY_ACCESS = `mailto:${CONTACT_EMAIL}?subject=MaxFlow early access`;

// The public website's address. app.maxfloww.cloud serves this page too, so every copy points search engines here.
const SITE = "https://maxfloww.cloud";
const TITLE = "MaxFlow: WhatsApp COD Confirmation & Order Updates for Shopify";
const DESCRIPTION =
  "Confirm Cash on Delivery orders on WhatsApp from your own number, cut fake orders and send shipping updates automatically. Shopify app with a 10-day free trial.";

// Search and AI answer engines: title, description, share preview, and structured data that repeats what the page
// says (who makes MaxFlow, what it does, what Starter costs, the FAQ). Keep it in step with the visible text.
export const meta: MetaFunction = () => [
  { title: TITLE },
  { name: "description", content: DESCRIPTION },
  { tagName: "link", rel: "canonical", href: `${SITE}/` },
  { property: "og:type", content: "website" },
  { property: "og:site_name", content: "MaxFlow" },
  { property: "og:url", content: `${SITE}/` },
  { property: "og:title", content: TITLE },
  { property: "og:description", content: DESCRIPTION },
  { property: "og:image", content: `${SITE}/og-image.png` },
  { property: "og:image:alt", content: "MaxFlow logo" },
  { name: "twitter:card", content: "summary" },
  {
    "script:ld+json": {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Organization",
          "@id": `${SITE}/#organization`,
          name: "MaxFlow",
          url: `${SITE}/`,
          logo: `${SITE}/og-image.png`,
          email: CONTACT_EMAIL,
          slogan: "Smarter Operations. Stronger Growth.",
        },
        { "@type": "WebSite", "@id": `${SITE}/#website`, name: "MaxFlow", url: `${SITE}/`, publisher: { "@id": `${SITE}/#organization` } },
        {
          "@type": "SoftwareApplication",
          name: "MaxFlow: Automate & Track",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web (Shopify admin)",
          url: `${SITE}/`,
          description:
            "A Shopify app that confirms Cash on Delivery orders on WhatsApp from the store's own number, tags them in Shopify, sends order and shipping updates, and recovers abandoned carts.",
          publisher: { "@id": `${SITE}/#organization` },
          featureList: FEATURES.map((f) => f.title),
          offers: {
            "@type": "Offer",
            name: "Starter",
            price: "8.99",
            priceCurrency: "USD",
            description: "Starter plan, billed monthly through Shopify after a 10-day free trial.",
          },
        },
        {
          "@type": "FAQPage",
          mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        },
      ],
    },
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
  // Inside the Shopify admin, App Bridge adds a session token to the app's own requests. Going Back past the
  // first app page lands on "/" without ?shop=, so send it to the dashboard, never the public website.
  if (request.headers.get("authorization")?.startsWith("Bearer ")) throw redirect("/app");

  // No "enter your myshopify.com" login form: App Store rule 2.3.1. Merchants open MaxFlow from their Shopify admin.
  return null;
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

// Phone chrome for the hero chat. Outline icons have `line: true`.
const WA: Record<string, { d: string; line?: boolean }> = {
  signal: { d: "M2 22h20V2z" },
  wifi: { d: "M12 20 1 7.2A16.5 16.5 0 0 1 12 3a16.5 16.5 0 0 1 11 4.2z" },
  battery: { d: "M15 4h-1.5V2h-3v2H9a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1z" },
  back: { d: "M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z" },
  video: { d: "M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11z" },
  call: { d: "M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" },
  more: { d: "M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" },
  lock: { d: "M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zm-7-2a2 2 0 0 1 4 0v2h-4z" },
  read: { d: "M1.5 12.5l4 4 9-10M9 15.5l1 1 9-10", line: true },
  emoji: { d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01", line: true },
  clip: { d: "M20 11.5l-8.2 8.2a5.3 5.3 0 0 1-7.5-7.5l8.3-8.3a3.5 3.5 0 0 1 5 5l-8.2 8.2a1.8 1.8 0 0 1-2.5-2.5L14.5 7", line: true },
  camera: { d: "M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4zm3 13a4 4 0 1 1 0-8 4 4 0 0 1 0 8z" },
  mic: { d: "M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1a7 7 0 0 0 6-6.9z" },
};

function WaIcon({ name }: { name: keyof typeof WA }) {
  const { d, line } = WA[name];
  return (
    <svg className={styles.wa} viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} {...(line ? { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const } : { fill: "currentColor" })} />
    </svg>
  );
}


const STEPS = [
  { title: "Install", text: "Add MaxFlow to your Shopify store. It opens right inside your Shopify admin." },
  { title: "Scan the QR code", text: "Link your store's WhatsApp number, the same way you link WhatsApp Web." },
  { title: "Customers reply", text: "Every COD order gets a message. Customers reply 1 to confirm or 2 to cancel." },
  { title: "Pack what's confirmed", text: "Orders are tagged in Shopify, so your team only packs the ones that will arrive." },
];

// A made-up QR code for the "Scan the QR code" screen: the three corner squares plus a fixed scatter. Not scannable.
const QR = Array.from({ length: 21 * 21 }, (_, i) => [i % 21, Math.floor(i / 21)]).filter(([x, y]) => {
  const corner = (cx: number, cy: number) => {
    const dx = x - cx, dy = y - cy;
    if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return null;
    return Math.max(Math.abs(dx - 3), Math.abs(dy - 3)) !== 2; // ring, gap, centre block
  };
  const c = corner(0, 0) ?? corner(14, 0) ?? corner(0, 14);
  if (c !== null) return c;
  if (x === 7 || y === 7 || (x === 13 && y < 8) || (y === 13 && x < 8)) return false;
  return (x * 7 + y * 13 + x * y) % 5 < 2;
});

// One example screen per "How it works" step, drawn like the hero phone and the dashboard. Decorative: the step's
// own text says the same thing.
function StepScreen({ step }: { step: number }) {
  if (step === 0)
    return (
      <div className={styles.shot} aria-hidden="true">
        <div className={styles.shotBar}>
          <span />
          <span />
          <span />
          <small>Shopify admin › Apps</small>
        </div>
        <div className={styles.installCard}>
          <img src="/logo.svg" alt="" width={40} height={40} />
          <div>
            <strong>MaxFlow: Automate &amp; Track</strong>
            <small>WhatsApp COD confirmation and order updates</small>
          </div>
        </div>
        <span className={styles.shotBtn}>Install</span>
      </div>
    );
  if (step === 1)
    return (
      <div className={`${styles.shot} ${styles.shotCenter}`} aria-hidden="true">
        <svg className={styles.qr} viewBox="0 0 21 21" shapeRendering="crispEdges">
          {QR.map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
          ))}
        </svg>
        <small>WhatsApp › Linked devices › Link a device</small>
      </div>
    );
  if (step === 2)
    return (
      <div className={`${styles.shot} ${styles.chat}`} aria-hidden="true">
        <p className={styles.bubbleIn}>
          Order #1042 ($45.00): reply <b>1</b> to confirm, <b>2</b> to cancel.
          <span className={styles.meta}>2:14 pm</span>
        </p>
        <p className={styles.bubbleOut}>
          1
          <span className={styles.meta}>
            2:15 pm <WaIcon name="read" />
          </span>
        </p>
      </div>
    );
  return (
    <div className={styles.shot} aria-hidden="true">
      <div className={styles.shotBar}>
        <span />
        <span />
        <span />
        <small>Shopify admin › Orders</small>
      </div>
      {[
        ["#1042", "Ayesha", "MaxFlow confirmed", styles.ok],
        ["#1041", "Daniel", "Awaiting reply", styles.wait],
        ["#1039", "Omar", "MaxFlow cancelled", styles.no],
      ].map(([order, name, tag, cls]) => (
        <div key={order} className={styles.orderLine}>
          <span>{order}</span>
          <span>{name}</span>
          <span className={`${styles.pill} ${cls}`}>{tag}</span>
        </div>
      ))}
    </div>
  );
}

const FEATURES = [
  {
    icon: "circleCheck",
    title: "COD confirmation",
    text: "A WhatsApp message with the product photo the moment a COD order arrives, a reminder if there's no answer, and the order tagged confirmed, cancelled or no reply.",
  },
  {
    icon: "truck",
    title: "Order and shipping updates",
    text: "Every parcel followed with your courier: shipped with tracking and the amount to pay, picked up, in the customer's city, out for delivery, missed delivery, delivered, or on its way back.",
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
    text: "Every message is ready to go, and you can rewrite any of them in your own words, in any language. Customers just reply 1 to confirm or 2 to cancel.",
  },
  {
    icon: "shield",
    title: "Polite by default",
    text: "Quiet hours at night, STOP and START for offers handled for you, and a person takes over when a reply isn't clear.",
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

// The three plans. Starter is live; Premium and Advance are planned (spec section 16) and shown as coming soon, so
// merchants know what's next. Keep in step with /terms and the Starter plan in Shopify's managed pricing (Partner Dashboard).
const PLANS = [
  {
    name: "Starter",
    note: "Available now",
    price: "$8.99",
    sub: "after a 10-day free trial",
    official: false,
    items: [
      "Unlimited order messages: COD confirmations and shipping updates",
      "COD confirmation with reminders",
      "Order, shipping and delivery updates",
      "Delivery updates from 1,000+ couriers worldwide",
      "Ready-made messages, each editable in any language",
      "100 abandoned cart reminders a month",
      "One broadcast a month, up to 250 customers",
      "Disconnect alerts and WhatsApp support",
    ],
  },
  {
    name: "Premium",
    note: "Coming soon",
    price: "",
    sub: "For growing stores",
    official: true,
    items: [
      "Everything in Starter",
      "Official WhatsApp Business API: no ban risk, Confirm and Cancel buttons",
      "Voice notes understood in many languages",
      "COD risk scoring: only risky orders are asked to confirm",
      "Payment links and bank transfer proof matching",
      "Full abandoned cart sequences and recovery analytics",
      "Shared team inbox for up to 3 agents",
      "Up to 3 WhatsApp numbers and 2 stores",
    ],
  },
  {
    name: "Advance",
    note: "Coming soon",
    price: "",
    sub: "For brands and agencies",
    official: true,
    items: [
      "Everything in Premium",
      "AI agent that answers customers 24/7 from your store's data",
      "Natural voice replies in your customers' language",
      "Unlimited broadcasts with discount codes, audience segments and smart campaigns",
      "Full team inbox with roles, assignment and saved replies",
      "Unlimited WhatsApp numbers and stores, with agency management",
      "Per-flow analytics, SMS fallback and a developer API",
    ],
  },
];

const FAQ = [
  {
    q: "What is MaxFlow?",
    a: "MaxFlow is a Shopify app that automates order operations on WhatsApp. It confirms Cash on Delivery orders, tags them in Shopify, keeps customers updated until delivery and recovers abandoned carts, all from your store's own WhatsApp number.",
  },
  {
    q: "How does WhatsApp COD confirmation work?",
    a: "When a Cash on Delivery order arrives, MaxFlow sends the customer a WhatsApp message with the order details. They reply 1 to confirm or 2 to cancel, and the order is tagged confirmed or cancelled in Shopify. If there's no answer, MaxFlow sends a reminder, then marks the order as no reply.",
  },
  {
    q: "How much does MaxFlow cost?",
    a: "The Starter plan is $8.99 a month after a 10-day free trial, billed through your Shopify invoice. Order messages are unlimited, with no per-message fees. Cancel anytime by uninstalling the app.",
  },
  {
    q: "Which couriers does MaxFlow work with?",
    a: "Any courier whose Shopify app, or a tracking app, updates the delivery status on the order: over 1,000 couriers worldwide. For some couriers whose app doesn't, MaxFlow can check the parcel's status directly.",
  },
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
    a: "They stop getting offers: cart reminders and broadcasts. Updates about orders they placed still arrive, because they expect them. Replying START turns offers back on.",
  },
  {
    q: "Is there a limit on messages?",
    a: "Not on order messages. COD confirmations, reminders and shipping updates are unlimited, with no per-message fees, because they go out from your own WhatsApp number. Starter includes 100 abandoned cart reminders and one broadcast a month.",
  },
  {
    q: "Will it cancel orders on its own?",
    a: "Only if you turn that on. By default MaxFlow tags orders as confirmed, cancelled or no reply, and your team decides.",
  },
  {
    q: "What customer data does MaxFlow keep?",
    a: "Only what it needs to send messages: the customer's first name, phone number, city, order number, total and tracking number. Your courier API keys are stored encrypted. It's all deleted when you uninstall the app or Shopify asks us to redact it.",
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

// React Router treats a click on an in-page #link as a navigation and restores an
// old scroll position, so every other link landed in the wrong place. Scroll ourselves.
function jumpToSection(e: MouseEvent) {
  const href = (e.target as HTMLElement).closest("a")?.getAttribute("href");
  const target = href?.startsWith("#") && document.getElementById(href.slice(1));
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView();
  history.replaceState(history.state, "", href);
}

export default function Landing() {
  useEffect(() => {
    document.addEventListener("click", jumpToSection);
    return () => document.removeEventListener("click", jumpToSection);
  }, []);

  return (
    <div className={styles.page} id="top">
      <header className={styles.nav}>
        <Brand />
        <nav className={styles.navLinks} aria-label="Main">
          <a href="#couriers">Couriers</a>
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className={styles.navRight}>
          <a className={styles.btn} href={EARLY_ACCESS}>
            Get early access
          </a>
        </div>
      </header>

      <main>
        {/* Hero: the product, shown as the customer sees it */}
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <p className={styles.eyebrow}>For Shopify stores that sell cash on delivery</p>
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
                <Icon name="check" /> Messages in any language, in your own words
              </li>
              <li>
                <Icon name="check" /> Unlimited order messages, no per-message fees
              </li>
              <li>
                <Icon name="check" /> $8.99 a month after a 10-day free trial
              </li>
            </ul>
          </div>

          <figure className={styles.phoneWrap}>
            <div className={styles.phone} role="img" aria-label="Example WhatsApp chat: the store asks the customer to confirm order 1042, she replies 1, and the store thanks her.">
              <div className={styles.statusBar} aria-hidden="true">
                <span>2:15</span>
                <span className={styles.statusIcons}>
                  <WaIcon name="signal" />
                  <WaIcon name="wifi" />
                  <WaIcon name="battery" />
                </span>
              </div>
              <div className={styles.chatHead} aria-hidden="true">
                <WaIcon name="back" />
                <span className={styles.avatar}>W</span>
                <div className={styles.chatWho}>
                  <strong>Wearfits</strong>
                  <small>online</small>
                </div>
                <WaIcon name="video" />
                <WaIcon name="call" />
                <WaIcon name="more" />
              </div>
              <div className={styles.chat} aria-hidden="true">
                <span className={styles.dateChip}>Today</span>
                <span className={styles.e2e}>
                  <WaIcon name="lock" /> Messages are end-to-end encrypted.
                </span>
                <p className={styles.bubbleIn}>
                  Hi Ayesha, thank you for your order #1042 ($45.00) from Wearfits.
                  <br />
                  <br />
                  Reply <b>1</b> to CONFIRM
                  <br />
                  Reply <b>2</b> to CANCEL
                  <span className={styles.meta}>2:14 pm</span>
                </p>
                <p className={styles.bubbleOut}>
                  1
                  <span className={styles.meta}>
                    2:15 pm <WaIcon name="read" />
                  </span>
                </p>
                <p className={styles.bubbleIn}>
                  Thank you! Your order #1042 is confirmed. We’ll send tracking details once it ships. 🙏
                  <span className={styles.meta}>2:15 pm</span>
                </p>
              </div>
              <div className={styles.composer} aria-hidden="true">
                <span className={styles.field}>
                  <WaIcon name="emoji" />
                  <span>Message</span>
                  <WaIcon name="clip" />
                  <WaIcon name="camera" />
                </span>
                <span className={styles.mic}>
                  <WaIcon name="mic" />
                </span>
              </div>
            </div>
            <figcaption className={styles.note}>
              <Arrow className={styles.noteArrow} />
              One reply, and the order is tagged <em>confirmed</em> in Shopify
            </figcaption>
          </figure>
        </section>

        {/* Couriers: a moving strip of logos, no links */}
        <section id="couriers" className={styles.section}>
          <div className={styles.couriersHead}>
            <h2 className={styles.h2}>Works with the couriers you already use</h2>
            <p className={styles.lead}>
              Keep your courier and its Shopify app. MaxFlow reads each parcel’s delivery status from Shopify and tells your customer on WhatsApp at every step. If a courier’s app doesn’t update the status, MaxFlow can check some couriers directly.
            </p>
          </div>
          <CourierMarquee />
          <p className={styles.couriersMore}>
            1,000+ couriers worldwide: any courier works when its Shopify app, or a tracking app, updates delivery status on the order.
          </p>
        </section>

        {/* How it works: a plain numbered list */}
        <section id="how" className={styles.section}>
          <h2 className={styles.h2}>How WhatsApp COD confirmation works</h2>
          <p className={styles.lead}>Up and running in about five minutes.</p>
          <ol className={styles.steps}>
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <StepScreen step={i} />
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
              Built around how cash on delivery actually works: couriers, parcels that come back, and customers who’d
              rather reply on WhatsApp than pick up a call from an unknown number.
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
                ["#1041", "Daniel", "Awaiting", styles.wait],
                ["#1040", "Sofia", "Confirmed", styles.ok],
                ["#1039", "Omar", "Cancelled", styles.no],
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

        {/* Pricing: Starter now, Premium and Advance coming soon */}
        <section id="pricing" className={styles.section}>
          <h2 className={styles.h2}>Plans that grow with your store</h2>
          <p className={styles.lead}>
            Many WhatsApp apps cap your messages or charge for each one. On MaxFlow, every COD confirmation and shipping
            update is included, however many orders you get.
          </p>
          <div className={styles.pricing}>
            {PLANS.map((p) => (
              <article key={p.name} className={`${styles.plan} ${p.price ? "" : styles.planSoon}`}>
                <p className={p.price ? styles.planNow : styles.soon}>{p.note}</p>
                <h3>{p.name}</h3>
                {p.price ? (
                  <p className={styles.price}>
                    {p.price} <small>a month</small>
                  </p>
                ) : (
                  <p className={styles.priceSoon}>Price at launch</p>
                )}
                <p className={styles.muted}>{p.sub}</p>
                {p.official && (
                  <p className={styles.official}>
                    <Icon name="shield" /> Official WhatsApp Business API
                  </p>
                )}
                <ul>
                  {p.items.map((it) => (
                    <li key={it}>
                      <Icon name="check" className={styles.tick} /> {it}
                    </li>
                  ))}
                </ul>
                <a className={p.price ? styles.btnLg : styles.btnGhost} href={EARLY_ACCESS}>
                  {p.price ? "Get early access" : "Join the waitlist"}
                </a>
              </article>
            ))}
          </div>
          <p className={styles.muted}>
            Billed through Shopify. Cancel anytime. On the official WhatsApp Business API, WhatsApp’s own message fees are
            charged by Meta to your WhatsApp Business account.
          </p>
        </section>

        {/* FAQ */}
        <section id="faq" className={`${styles.section} ${styles.faqWrap}`}>
          <div>
            <h2 className={styles.h2}>Frequently asked questions</h2>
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
              <p className={styles.muted}>Already using MaxFlow? Open it from Apps in your Shopify admin.</p>
            </div>
            <SelfieDoodle className={styles.ctaDoodle} ink="#1c1917" accent="#16a34a" />
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div>
          <Brand />
          <p>Smarter Operations. Stronger Growth.</p>
        </div>
        <nav aria-label="Footer">
          <a href="#couriers">Couriers</a>
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </nav>
        <p className={styles.copy}>© {new Date().getFullYear()} MaxFlow</p>
      </footer>
    </div>
  );
}
