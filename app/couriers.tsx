import styles from "./couriers.module.css";

// Couriers shown on the landing page and in the app, international ones first. MaxFlow reads the tracking and delivery
// updates their Shopify app (or a tracking app) writes to the order, so any courier works;
// the Pakistani ones can also be checked directly (app/courier.ts). Logos in public/couriers
// are one-colour copies of the App Store icons. `h` evens out how big each logo looks (wide
// ones are shorter); `markOnly` logos have no name in them, so the name is shown beside
// them. Couriers without a logo show their name.
const COURIERS: { name: string; logo?: string; h?: number; markOnly?: boolean }[] = [
  { name: "DHL" },
  { name: "FedEx" },
  { name: "UPS" },
  { name: "USPS" },
  { name: "Aramex" },
  { name: "Royal Mail" },
  { name: "Canada Post" },
  { name: "Australia Post" },
  { name: "DPD" },
  { name: "GLS" },
  { name: "SMSA" },
  { name: "Delhivery" },
  { name: "PostEx", logo: "postex", h: 24 },
  { name: "TCS", logo: "tcs", h: 31 },
  { name: "Leopards", logo: "leopards", h: 32 },
];

// The logos scroll sideways in an endless loop, on the landing page and in the app.
// The list is drawn twice and the track slides by half its width, so the loop has no
// seam. The copy is hidden from screen readers. Hover pauses it; reduced motion shows
// one still, wrapped row.
export function CourierMarquee() {
  return (
    <div className={styles.marquee}>
      <div className={styles.track}>
        {[false, true].map((copy) => (
          <ul key={String(copy)} aria-hidden={copy || undefined}>
            {COURIERS.map((c) => (
              <li key={c.name}>
                <span className={styles.logo}>
                  {c.logo && <img src={`/couriers/${c.logo}.png`} alt={c.markOnly ? "" : c.name} height={c.h} />}
                  {(c.markOnly || !c.logo) && <strong>{c.name}</strong>}
                </span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
