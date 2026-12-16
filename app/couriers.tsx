import styles from "./couriers.module.css";

// Pakistani couriers with their own app on the Shopify App Store, shown on the landing
// page and in the app. MaxFlow never talks to them: it reads the tracking and delivery
// updates their app writes to the Shopify order. Logos in public/couriers are one-colour
// copies of the App Store icons. `h` evens out how big each logo looks (wide ones are
// shorter); `markOnly` logos have no name in them, so the name is shown beside them.
const COURIERS = [
  { name: "PostEx", logo: "postex", h: 24 },
  { name: "TCS", logo: "tcs", h: 31 },
  { name: "Leopards", logo: "leopards", h: 32 },
  { name: "M&P", logo: "mnp", h: 31 },
  { name: "Trax", logo: "trax", h: 28, markOnly: true },
  { name: "Call Courier", logo: "callcourier", h: 31 },
  { name: "BlueEx", logo: "blueex", h: 29 },
  { name: "Rider", logo: "rider", h: 30 },
  { name: "Daewoo Fastex", logo: "daewoo", h: 27 },
  { name: "Tranzo", logo: "tranzo", h: 30, markOnly: true },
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
                  <img src={`/couriers/${c.logo}.png`} alt={c.markOnly ? "" : c.name} height={c.h} />
                  {c.markOnly && <strong>{c.name}</strong>}
                </span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
