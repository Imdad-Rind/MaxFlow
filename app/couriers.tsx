import styles from "./couriers.module.css";

// Pakistani couriers with their own app on the Shopify App Store, shown on the landing
// page and in the app. MaxFlow never talks to them: it reads the tracking and delivery
// updates their app writes to the Shopify order. Where the courier publishes its own app
// we link that one. Logos in public/couriers are one-colour copies of the App Store icons.
// `h` evens out how big each logo looks (wide ones are shorter); `markOnly` logos have
// no name in them, so the name is shown beside them.
export const COURIERS = [
  { name: "PostEx", logo: "postex", h: 24, url: "https://apps.shopify.com/postex-official" },
  { name: "TCS", logo: "tcs", h: 31, url: "https://apps.shopify.com/tcscourier" },
  { name: "Leopards", logo: "leopards", h: 32, url: "https://apps.shopify.com/leopards-courier-pakistan" },
  { name: "M&P", logo: "mnp", h: 31, url: "https://apps.shopify.com/m-p-courier" },
  { name: "Trax", logo: "trax", h: 28, url: "https://apps.shopify.com/trax-pakistan", markOnly: true },
  { name: "Call Courier", logo: "callcourier", h: 31, url: "https://apps.shopify.com/callcourier-booking" },
  { name: "BlueEx", logo: "blueex", h: 29, url: "https://apps.shopify.com/blueex-courier-pakistan" },
  { name: "Rider", logo: "rider", h: 30, url: "https://apps.shopify.com/rider-logistics" },
  { name: "Daewoo Fastex", logo: "daewoo", h: 27, url: "https://apps.shopify.com/daewoo-fastex-pk" },
  { name: "Tranzo", logo: "tranzo", h: 30, url: "https://apps.shopify.com/tranzo", markOnly: true },
];

// One app that books with 50+ Pakistani couriers, for anyone not listed above.
export const MORE_COURIERS = "https://apps.shopify.com/universal-courier-pakistan";

// The same clickable cards on the landing page and in the app. Each opens the courier's
// App Store page, where the merchant installs it. `className` sets the columns.
export function CourierCards({ className = "" }: { className?: string }) {
  return (
    <ul className={`${styles.grid} ${className}`}>
      {COURIERS.map((c) => (
        <li key={c.name}>
          <a href={c.url} target="_blank" rel="noopener noreferrer">
            <span className={styles.logo}>
              <img src={`/couriers/${c.logo}.png`} alt={c.markOnly ? "" : c.name} height={c.h} />
              {c.markOnly && <strong>{c.name}</strong>}
            </span>
            <span className={styles.install}>
              Install on Shopify <span aria-hidden="true">↗</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
