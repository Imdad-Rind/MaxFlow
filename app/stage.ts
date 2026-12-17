// Status text -> delivery stage, for any courier: the text a courier app or our gap-filler puts in a Shopify delivery
// event's message, or a courier API's status. Rules from our WooCommerce plugin's stage detector. No imports, so
// `node --test` can run stage.test.ts.

export type Stage = "picked_up" | "at_destination" | "out_for_delivery" | "attempted" | "undelivered" | "delivered" | "returned" | "cancelled";

// UCP's bucket (dvs_ucp_status_bucket): returned, delivered, cancelled, refused (any failed attempt), shipped, or "".
const RETURNED = new Set(["returned to sender", "received code: returned to shipper", "shipment returned to shipper", "return delivered", "returned_to_shipper",
  "domestic_package_returned", "return to origin", "return to sender", "return to shipper", "returned to shipper", "return - delivered to shipper",
  "return submitted", "returned to vendor", "returned at merchant warehouse", "delivered to shipper", "return shipment delivered to customer", "returned"]);

export function bucket(s: string) {
  if (RETURNED.has(s)) return "returned";
  if (/\b(domestic_delivered|deliver|delivered|complete)\b/i.test(s) && !/\b(delivery|un-delivered|undeliver|incomplete|undelivered|delivered to shipper|dodeliver)\b/i.test(s)) return "delivered";
  if (/\b(package_cancelled|cancel|cancelled|canceled|un-assigned)\b/i.test(s)) return "cancelled";
  if (/\b(unsuccessful|hold on consignee request|return - confirm|incomplete|un-delivered|undelivered|undeliver|no response|customer not answering|cash not available|refused to accept|customer not available|bad address|return process initiated|due to incorrect address|open shipment|receiver refused to accept shipment|reason validation required|shipment will be returned|ready to return|address not found|domestic_delivery_failed|ready for return|delivery unsuccessful|domestic_reattempts_failed|refuse|refused|return_by_consignee|rfd|consignee not available|rider cancelled)\b/i.test(s)) return "refused";
  return "";
}

const any = (s: string, res: RegExp[]) => res.some((r) => r.test(s));
const norm = (s: string) => s.toLowerCase().replace(/[ \-_.]/g, "");
const CITIES = ["lahore", "karachi", "islamabad", "rawalpindi", "faisalabad", "multan", "peshawar", "quetta", "sialkot", "gujranwala", "hyderabad", "bahawalpur",
  "sargodha", "sukkur", "larkana", "sahiwal", "mardan", "gujrat", "jhelum", "abbottabad", "rahim yar khan", "rahimyarkhan", "dera ghazi khan", "deraghazikhan",
  "muzaffarabad", "mirpur", "okara", "mandi bahauddin", "chiniot", "kamoke", "hafizabad", "attock", "wah", "taxila", "chakwal", "bhakkar", "khushab",
  "mianwali", "dera ismail khan", "deraismail", "swat", "mansehra", "nowshera", "kohat", "bannu", "turbat", "zhob"].map(norm);

// The plugin's stage detector, most actionable first. "in transit" is left out on purpose: it is noise.
function detect(s: string, city: string): Stage | "" {
  // parcel on its way back
  if ((/\b(en route|enroute|en-route|on the way|heading)\b/.test(s) && /\b(merchant|shipper|origin)\b/.test(s)) ||
    /\b(ready for return|waiting for return|return process initiated|return initiated|return requested|shipment returned to origin|return to origin|return to sender|return shipment|shipment return|rts)\b/.test(s) ||
    (/\breturn\b/.test(s) && /\b(dispatch|transit|enroute|departed|loaded|received at)\b/.test(s)) ||
    any(s, [/\brecipient refused to accept\b/, /\bintertransfer to hub\b/, /\b(held in customs|held in lea)\b/, /\b(fake order|customer cancel)\b/]))
    return "undelivered";
  if (any(s, [
    /\battempt|attempted|attempt made\b/,
    /\bconsignee not (available|home)|customer not (available|home)|not available|customer unavailable|consignee unavailable\b/,
    /\bempty plot|empty building|empty office|empty house|no such office|no such shop|address (not found|incorrect|wrong)\b/,
    /\brefused to (accept|receive)|refused with no reason|rfd\b/,
    /\baddress information needed\b/,
    /\bdelivery under review\b/,
    /\bawaiting consignee collection\b/,
  ])) return "attempted";
  if (any(s, [/\bout for delivery|out_for_delivery\b/, /\b(enroute|en-route|en route) for delivery\b/, /\bassigned to courier|assigned to rider\b/, /\bon route|on the way|courier out\b/]))
    return "out_for_delivery";
  if (any(s, [/\bwaiting for delivery\b/, /\b(at destination|destination arrival|reached destination|arrived at destination)\b/, /\b(reached blueex|at postex|at swyft|reached trax)\b/]))
    return "at_destination";
  if (/\b(arrived at|arrival at|reached at|received at)\b/.test(s) && /\b(facility|station|hub|warehouse|destination|office)\b/.test(s)) {
    // A hub that names a city counts only when it's the customer's city; one that names none is the delivery end.
    // ponytail: plain substring match; the plugin's city normalizer (spelling variants) is not ported.
    const c = norm(city);
    if (c && CITIES.some((x) => norm(s).includes(x))) return norm(s).includes(c) ? "at_destination" : "";
    return "at_destination";
  }
  if (/\b(arrived|reached)\b/.test(s) && /\bdestination\b/.test(s)) return "at_destination";
  if (/\b(picked up|picked by|picked_up|shipment picked|collected|pickup complete|parcel received at office)\b/.test(s)) return "picked_up";
  return "";
}

const NOT_PICKED = new Set(["uncollected", "order information received, pending at shipper's end.", "order information received, pending at shippers end."]);

// Courier status text -> stage, "" for no change. Returned and delivered win, as in the plugin; a failed attempt
// the detector doesn't recognise still counts as one.
export function classify(raw: string, city = ""): Stage | "" {
  const s = raw.trim().toLowerCase();
  if (!s || NOT_PICKED.has(s)) return "";
  const b = bucket(s);
  if (b === "returned" || b === "delivered") return b;
  return detect(s, city) || (b === "refused" ? "attempted" : b === "cancelled" ? "cancelled" : "");
}
