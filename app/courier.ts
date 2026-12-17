// The gap-filler: for parcels whose courier app adds a tracking number to Shopify but never reports delivery
// statuses, MaxFlow asks the courier's own API (there is no common one) and writes the answer into Shopify as a
// delivery event (postEvent in maxflow.server.ts). Messages never start here: they come from Shopify's events, the
// same as for any courier app. Requests and response shapes are from our WooCommerce plugin, which runs them live.

type Keys = Record<string, string>;
type Courier = {
  name: string;
  match: RegExp; // tested against the Shopify fulfillment's tracking company and URL
  fields: Record<string, string>; // API credentials the merchant enters: key -> label
  track: (cn: string, k: Keys) => Promise<string>; // latest status text, "" when unknown
};

async function call(url: string, init: RequestInit = {}) {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
    return await res.json();
  } catch {
    return null; // courier down or not JSON: try again next round
  }
}
const last = <T>(a: unknown): T | undefined => (Array.isArray(a) ? a[a.length - 1] : undefined);
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const q = encodeURIComponent;

// The couriers on our landing page. Request and response shapes are the plugin's, which runs them in production.
export const COURIERS: Record<string, Courier> = {
  postex: {
    name: "PostEx",
    match: /postex/i,
    fields: { token: "API token" },
    track: async (cn, k) => {
      const d = await call(`https://api.postex.pk/services/integration/api/order/v1/track-order/${q(cn)}`, { headers: { token: k.token } });
      return d?.statusCode == 200 ? text(last<{ transactionStatusMessage?: string }>(d.dist?.transactionStatusHistory)?.transactionStatusMessage) : "";
    },
  },
  tcs: {
    name: "TCS",
    match: /\btcs\b|tcsexpress|tcscourier/i,
    fields: { token: "API token (Bearer)" },
    track: async (cn, k) => {
      const d = await call(`https://connect.tcscourier.com/tracking/api/Tracking/GetDynamicTrackDetail?consignee=${q(cn)}&timezone=true`, {
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${k.token}` },
      });
      if (d?.message !== "SUCCESS") return "";
      return text(d.deliveryinfo ? d.deliveryinfo[0]?.status : d.checkpoints?.[0]?.status);
    },
  },
  leopards: {
    name: "Leopards",
    match: /leopard/i,
    fields: { apiKey: "API key", apiPassword: "API password" },
    track: async (cn, k) => {
      const body = new FormData();
      body.set("api_key", k.apiKey);
      body.set("api_password", k.apiPassword);
      body.set("track_numbers", cn);
      const d = await call("https://merchantapi.leopardscourier.com/api/trackBookedPacket/format/json/", { method: "POST", body });
      const p = d?.status == 1 ? d.packet_list?.[0] : null;
      return text(last<{ Status?: string }>(p?.["Tracking Detail"])?.Status ?? p?.booked_packet_status);
    },
  },
  mnp: {
    name: "M&P",
    match: /\bm\s*&\s*p\b|\bmnp\b|mulphilog/i,
    fields: { username: "Username", password: "Password" },
    track: async (cn, k) => {
      const d = (await call(`http://mnpcourier.com/mycodapi/api/Tracking/Consignment_Tracking?username=${q(k.username)}&password=${q(k.password)}&consignment=${q(cn)}`))?.[0];
      return String(d?.isSuccess).toLowerCase() === "true" ? text(d.tracking_Details?.[0]?.CNStatus) : "";
    },
  },
  trax: {
    name: "Trax",
    match: /\btrax\b|sonic\.pk/i,
    fields: { apiKey: "API key" },
    track: async (cn, k) => {
      const d = await call(`https://sonic.pk/api/shipment/track?tracking_number=${q(cn)}&type=0`, { headers: { Authorization: k.apiKey, Accept: "application/json" } });
      return d?.status == 0 ? text(d.details?.tracking_history?.[0]?.status) : "";
    },
  },
  callcourier: {
    name: "Call Courier",
    match: /call\s*courier/i,
    fields: {},
    track: async (cn) => text(last<{ ProcessDescForPortal?: string }>(await call(`http://cod.callcourier.com.pk/api/CallCourier/GetTackingHistory?cn=${q(cn)}`))?.ProcessDescForPortal),
  },
  blueex: {
    name: "BlueEx",
    match: /blue[\s-]*ex/i,
    fields: { account: "Account number", apiKey: "API key" },
    track: async (cn, k) => {
      const d = await call("https://bigazure.com/api/json_v3/tracking/get_tracking.php", {
        method: "POST",
        // "Basic =" is what BlueEx accepts in the plugin; keep it as is.
        headers: { "Content-Type": "application/json", Authorization: `Basic =${btoa(`${k.account}:${k.apiKey}`)}` },
        body: JSON.stringify({ consignment_no: cn }),
      });
      return d?.status == 1 ? text(d.response?.[0]?.status_message) : "";
    },
  },
  rider: {
    name: "Rider",
    match: /\brider\b|withrider/i,
    fields: { loginId: "Login ID", apiKey: "API key" },
    track: async (cn, k) =>
      text(last<{ order_status?: string }>(await call(`http://api.withrider.com/rider/v1/GetTackingHistory?cn=${q(cn)}&loginId=${q(k.loginId)}&apikey=${q(k.apiKey)}`))?.order_status),
  },
  daewoo: {
    name: "Daewoo Fastex",
    match: /daewoo|fastex/i,
    fields: {},
    track: async (cn) =>
      text(last<{ Status_Reason?: string }>((await call(`https://codapi.daewoo.net.pk/api/booking/quickTrack?trackingNo=${q(cn)}`))?.Result?.TrackingDetails)?.Status_Reason),
  },
  tranzo: {
    name: "Tranzo",
    match: /tranzo/i,
    fields: { token: "API token" },
    track: async (cn, k) => {
      const d = await call(`https://api-integration.tranzo.pk/api/custom/v1/track-order-history/?tracking_numbers=${q(JSON.stringify([cn]))}`, { headers: { "api-token": k.token } });
      return text(d?.[cn]?.[0]?.order_status);
    },
  },
};

// Which of our couriers a Shopify fulfillment belongs to, from its tracking company or URL ("" = none).
export const courierOf = (company?: string | null, url?: string | null) =>
  Object.keys(COURIERS).find((id) => COURIERS[id].match.test(`${company ?? ""} ${url ?? ""}`)) ?? "";

// True when the merchant saved every key this courier needs (Call Courier and Daewoo need none).
export const canTrack = (id: string, keys: Record<string, Keys>) =>
  !!COURIERS[id] && Object.keys(COURIERS[id].fields).every((f) => keys[id]?.[f]);
