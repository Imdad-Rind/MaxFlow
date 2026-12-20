// Pure MaxFlow helpers: phone numbers, reply intents, quiet hours and message texts.
// No imports, so `node --test` can run app/cod.test.ts directly.

type Lang = "en" | "ur" | "roman";
type Intent = "yes" | "no" | "stop" | "start" | "unknown";

// Store country -> calling code and a sample local number. Numbers that carry their country code
// (+44…, 0044…) work from any country; local ones (0300 1234567) need the store's country here.
// ponytail: only the countries we focus on; add a row per country when stores there sign up.
export const COUNTRIES: Record<string, { dial: string; example: string }> = {
  PK: { dial: "92", example: "0300 1234567" },
  IN: { dial: "91", example: "98765 43210" },
  BD: { dial: "880", example: "01712 345678" },
};
export const phoneExample = (country: string) => COUNTRIES[country]?.example ?? "+44 7700 900123";

// Shopify phone -> WhatsApp number in international digits (923001234567).
export function waPhone(raw?: string | null, country = "PK"): string | null {
  const s = (raw ?? "").trim();
  let d = s.replace(/\D/g, "");
  const dial = COUNTRIES[country]?.dial;
  if (d.startsWith("00")) d = d.slice(2);
  else if (!s.startsWith("+") && dial) {
    if (d.startsWith("0") && d.length === 11) d = dial + d.slice(1); // 0300 1234567, 01712 345678
    else if (d.length === 10) d = dial + d; // 300 1234567, 98765 43210
  }
  return d.length >= 11 && d.length <= 15 && !d.startsWith("0") ? d : null; // country codes never start with 0
}

// Evolution API webhook events, reduced to what MaxFlow uses: a read receipt for one of our messages,
// or a private message from a customer.
type EvolutionEvent = {
  event?: string;
  data?: {
    state?: string; // connection.update: open | connecting | close
    keyId?: string; // messages.update
    fromMe?: boolean;
    status?: string;
    key?: { id?: string; fromMe?: boolean; remoteJid?: string; remoteJidAlt?: string }; // messages.upsert
    message?: { conversation?: string; extendedTextMessage?: { text?: string }; audioMessage?: object } | null;
  };
};
export type Inbound =
  | { id: string; ack: "sent" | "delivered" | "read" }
  | { id: string; phone: string; text: string; voice: boolean };
const ACKS = { SERVER_ACK: "sent", DELIVERY_ACK: "delivered", READ: "read", PLAYED: "read" } as const;

export function inbound(e: EvolutionEvent): Inbound | null {
  const d = e?.data ?? {};
  if (e?.event === "messages.update") {
    const ack = ACKS[d.status as keyof typeof ACKS];
    return d.fromMe && d.keyId && ack ? { id: d.keyId, ack } : null;
  }
  if (e?.event !== "messages.upsert" || d.key?.fromMe || !d.key?.id) return null;
  // Evolution swaps WhatsApp privacy ids (@lid) for the phone number when it knows it. Groups and statuses are skipped.
  const jid = [d.key.remoteJid, d.key.remoteJidAlt].find((j) => j?.endsWith("@s.whatsapp.net"));
  if (!jid) return null;
  const m = d.message ?? {};
  return { id: d.key.id, phone: jid.split("@")[0].split(":")[0], text: m.conversation ?? m.extendedTextMessage?.text ?? "", voice: !!m.audioMessage };
}

// Offers (cart reminders, broadcasts) need marketing consent in Shopify. A STOP reply is saved there as WhatsApp
// "unsubscribed", which wins over any SMS consent: "in" = may send, "out" = said STOP, "none" = never opted in.
type PhoneConsent = { whatsAppMarketingConsent?: { state?: string } | null; smsMarketingConsent?: { state?: string } | null } | null | undefined;
export function offerConsent(p: PhoneConsent): "in" | "out" | "none" {
  if (p?.whatsAppMarketingConsent?.state === "UNSUBSCRIBED") return "out";
  return p?.whatsAppMarketingConsent?.state === "SUBSCRIBED" || p?.smsMarketingConsent?.state === "SUBSCRIBED" ? "in" : "none";
}

// Notifications the merchant turned off in the Notifications tab (Shop.muted, comma-separated message keys).
export const isMuted = (muted: string, key: string) => muted.split(",").includes(key);

// Disconnect alerts: once WhatsApp has been unlinked for 5 minutes, email the merchant once. Short blips get no email.
export const alertDue = (downAt: Date | null, alerted: boolean, now = new Date()) =>
  !!downAt && !alerted && now.getTime() - downAt.getTime() >= 5 * 60_000;

// Proactive messages per scheduler tick (once a minute) for a gap of `gap` seconds between them. The sends fit in
// 45 seconds, so with the ±30% randomness they still finish before the next tick.
export const sendsPerTick = (gap: number) => Math.max(1, Math.floor(45 / Math.max(1, gap)));

export function isCod(gateways: string[] = []) {
  return gateways.some((g) => /cash on delivery|\bcod\b/i.test(g));
}

// Pre-deploy database copies (backup-predeploy-<ms>.sqlite) older than `days`, by the time in their name.
export function oldBackups(names: string[], now: Date, days: number) {
  return names.filter((n) => {
    const ms = Number(/^backup-predeploy-(\d+)\.sqlite$/.exec(n)?.[1]);
    return ms > 0 && now.getTime() - ms > days * 86_400_000;
  });
}

// Starter plan limits (docs section 16). Other plans raise these later.
export const STARTER = { name: "Starter", cartsPerMonth: 100, broadcastRecipients: 250, cartDelayMinutes: 60 } as const;

// Minutes the time zone is ahead of UTC at `date` (300 for Asia/Karachi, 330 for Asia/Kolkata).
function offset(date: Date, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
      .formatToParts(date)
      .map((x) => [x.type, Number(x.value)]),
  );
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(date.getTime() / 60_000) * 60_000) / 60_000;
}

// First moment of the current month in the store's time zone, as a UTC Date.
export function monthStart(now = new Date(), tz = "Asia/Karachi") {
  const local = new Date(now.getTime() + offset(now, tz) * 60_000);
  const first = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1);
  return new Date(first - offset(new Date(first), tz) * 60_000);
}

// Shopify cart permalink that rebuilds the cart: https://{shop}/cart/{variant}:{qty},...
export function cartLink(shop: string, items: { variant_id?: number | null; quantity?: number | null }[] = []) {
  const parts = items.filter((i) => i.variant_id).map((i) => `${i.variant_id}:${i.quantity || 1}`);
  return parts.length ? `https://${shop}/cart/${parts.join(",")}` : `https://${shop}/cart`;
}

// Quiet hours run on the store's own clock.
export function isQuiet(date: Date, start: number, end: number, tz = "Asia/Karachi") {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(date));
  if (start === end) return false;
  return start < end ? h >= start && h < end : h >= start || h < end;
}

const YES = new Set(["1", "yes", "y", "ok", "okay", "confirm", "confirmed", "haan", "han", "haa", "ha", "hn", "ji", "jee", "jii", "theek", "thik", "sahi", "ہاں", "ہا", "جی", "ٹھیک", "درست"]);
const NO = new Set(["2", "no", "n", "cancel", "cancelled", "nahi", "nahin", "nai", "nhi", "nahe", "mat", "نہیں", "نہ", "منسوخ", "کینسل"]);

export function intent(text: string): Intent {
  const words = text
    .toLowerCase()
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0)) // Urdu digits
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)) // Arabic digits
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words[0] === "stop" || words[0] === "unsubscribe") return "stop";
  if (words[0] === "start") return "start";
  const yes = words.some((w) => YES.has(w));
  const no = words.some((w) => NO.has(w));
  return yes === no ? "unknown" : yes ? "yes" : "no";
}

const TEXT = {
  ask: {
    en: "Hi {customer}, thank you for your order {order} ({total}) from {store}.\n\nPlease confirm your Cash on Delivery order:\nReply *1* to CONFIRM\nReply *2* to CANCEL",
    roman: "Assalam o Alaikum {customer}! {store} se aap ka order {order} ({total}) mil gaya hai.\n\nApna Cash on Delivery order confirm karein:\n*1* likhein = Confirm\n*2* likhein = Cancel",
    ur: "السلام علیکم {customer}! {store} سے آپ کا آرڈر {order} ({total}) موصول ہو گیا ہے۔\n\nاپنے کیش آن ڈیلیوری آرڈر کی تصدیق کریں:\nتصدیق کے لیے *1* لکھیں\nمنسوخ کرنے کے لیے *2* لکھیں",
  },
  reminder: {
    en: "Reminder: your order {order} ({total}) from {store} is waiting for confirmation.\nReply *1* to CONFIRM or *2* to CANCEL.",
    roman: "Yaad-dehani: {store} se aap ka order {order} ({total}) confirmation ka intezar kar raha hai.\nConfirm ke liye *1*, cancel ke liye *2* likhein.",
    ur: "یاد دہانی: {store} سے آپ کا آرڈر {order} ({total}) تصدیق کا منتظر ہے۔\nتصدیق کے لیے *1* اور منسوخی کے لیے *2* لکھیں۔",
  },
  confirmed: {
    en: "Thank you! Your order {order} is confirmed. We'll send tracking details once it ships.",
    roman: "Shukriya! Aap ka order {order} confirm ho gaya hai. Ship hone par tracking details bhej di jayengi.",
    ur: "شکریہ! آپ کا آرڈر {order} کنفرم ہو گیا ہے۔ روانگی پر ٹریکنگ کی تفصیلات بھیج دی جائیں گی۔",
  },
  cancelled: {
    en: "Your order {order} has been cancelled. If this was a mistake, please message us.",
    roman: "Aap ka order {order} cancel kar diya gaya hai. Agar ye ghalti se hua hai to humein message karein.",
    ur: "آپ کا آرڈر {order} منسوخ کر دیا گیا ہے۔ اگر یہ غلطی سے ہوا ہے تو ہمیں پیغام بھیجیں۔",
  },
  expired: {
    en: "We didn't hear back, so order {order} has been cancelled. Message us if you still want it.",
    roman: "Aap ka jawab nahi mila, is liye order {order} cancel kar diya gaya hai. Agar order chahiye to humein message karein.",
    ur: "آپ کا جواب نہیں ملا، اس لیے آرڈر {order} منسوخ کر دیا گیا ہے۔ اگر آرڈر چاہیے تو ہمیں پیغام بھیجیں۔",
  },
  unclear: {
    en: "Sorry, we didn't understand. For order {order}, reply *1* to CONFIRM or *2* to CANCEL.",
    roman: "Maazrat, samajh nahi aaya. Order {order} ke liye *1* (Confirm) ya *2* (Cancel) likhein.",
    ur: "معذرت، بات سمجھ نہیں آئی۔ آرڈر {order} کے لیے *1* (تصدیق) یا *2* (منسوخ) لکھیں۔",
  },
  review: {
    en: "Thanks, a team member from {store} will contact you about order {order} shortly.",
    roman: "Shukriya, {store} ki team order {order} ke baare mein jald aap se rabta karegi.",
    ur: "شکریہ، {store} کی ٹیم آرڈر {order} کے بارے میں جلد آپ سے رابطہ کرے گی۔",
  },
  voice: {
    en: "We can't listen to voice notes yet. For order {order}, please type *1* to CONFIRM or *2* to CANCEL.",
    roman: "Hum abhi voice notes nahi sun sakte. Order {order} ke liye *1* (Confirm) ya *2* (Cancel) type karein.",
    ur: "ہم ابھی وائس نوٹ نہیں سن سکتے۔ آرڈر {order} کے لیے *1* (تصدیق) یا *2* (منسوخ) ٹائپ کریں۔",
  },
  received: {
    en: "Hi {customer}, thank you for your order {order} ({total}) from {store}! We'll message you when it ships.",
    roman: "Assalam o Alaikum {customer}! {store} se aap ka order {order} ({total}) mil gaya hai. Ship hone par hum aap ko message karenge.",
    ur: "السلام علیکم {customer}! {store} سے آپ کا آرڈر {order} ({total}) موصول ہو گیا ہے۔ روانگی پر ہم آپ کو پیغام بھیجیں گے۔",
  },
  shipped: {
    en: "Good news! Your order {order} from {store} has shipped.{tracking}{pay}",
    roman: "Khushkhabri! {store} se aap ka order {order} ship ho gaya hai.{tracking}{pay}",
    ur: "خوشخبری! {store} سے آپ کا آرڈر {order} روانہ کر دیا گیا ہے۔{tracking}{pay}",
  },
  // Delivery stages from the courier's tracking (app/courier.ts), as in our WooCommerce plugin.
  pickedUp: {
    en: "Your order {order} from {store} has been picked up by the courier. Delivery is expected in 2 to 6 days.{tracking}",
    roman: "{store} se aap ka order {order} courier ne pick kar liya hai. Delivery 2 se 6 din mein expected hai.{tracking}",
    ur: "{store} سے آپ کا آرڈر {order} کوریئر نے وصول کر لیا ہے۔ ڈیلیوری 2 سے 6 دن میں متوقع ہے۔{tracking}",
  },
  atDestination: {
    en: "Your order {order} from {store} has reached {city}. It will be out for delivery soon.",
    roman: "{store} se aap ka order {order} {city} pohanch gaya hai. Jald hi delivery ke liye bheja jayega.",
    ur: "{store} سے آپ کا آرڈر {order} {city} پہنچ گیا ہے۔ جلد ہی ڈیلیوری کے لیے بھیجا جائے گا۔",
  },
  outForDelivery: {
    en: "Your order {order} from {store} is out for delivery today. Please keep your phone on.{pay}",
    roman: "{store} se aap ka order {order} aaj delivery ke liye nikal gaya hai. Apna phone on rakhein.{pay}",
    ur: "{store} سے آپ کا آرڈر {order} آج ڈیلیوری کے لیے روانہ ہو گیا ہے۔ اپنا فون آن رکھیں۔{pay}",
  },
  delivered: {
    en: "Your order {order} from {store} has been delivered. Thank you for shopping with us!",
    roman: "{store} se aap ka order {order} deliver ho gaya hai. Hum se khareedari ka shukriya!",
    ur: "{store} سے آپ کا آرڈر {order} پہنچا دیا گیا ہے۔ ہم سے خریداری کا شکریہ!",
  },
  attempted: {
    en: "The courier tried to deliver your order {order} from {store} but couldn't reach you. Please reply here so we can arrange delivery.",
    roman: "Courier ne {store} ka order {order} deliver karne ki koshish ki lekin aap se rabta nahi ho saka. Delivery ke liye yahan jawab dein.",
    ur: "کوریئر نے {store} کا آرڈر {order} پہنچانے کی کوشش کی لیکن آپ سے رابطہ نہیں ہو سکا۔ ڈیلیوری کے لیے یہاں جواب دیں۔",
  },
  undelivered: {
    en: "We couldn't deliver your order {order} from {store}, and the parcel is on its way back to us. Please reply here so we can arrange delivery again or a refund.",
    roman: "Kai koshishon ke bawajood {store} ka order {order} deliver nahi ho saka aur parcel wapas aa raha hai. Dobara delivery ya refund ke liye yahan jawab dein.",
    ur: "کئی کوششوں کے باوجود {store} کا آرڈر {order} نہیں پہنچ سکا اور پارسل واپس آ رہا ہے۔ دوبارہ ڈیلیوری یا ریفنڈ کے لیے یہاں جواب دیں۔",
  },
  payCash: {
    en: "\n\nAmount to pay the rider: {amount}",
    roman: "\n\nRider ko {amount} ada karne hain.",
    ur: "\n\nرائیڈر کو {amount} ادا کرنے ہیں۔",
  },
  payPaid: {
    en: "\n\nAlready paid: don't pay the rider anything.",
    roman: "\n\nPayment ho chuki hai: rider ko koi raqam na dein.",
    ur: "\n\nادائیگی ہو چکی ہے: رائیڈر کو کوئی رقم نہ دیں۔",
  },
  yourCity: {
    en: "your city",
    roman: "aap ke shehar",
    ur: "آپ کے شہر",
  },
  cart: {
    en: "Hi {customer}, you left items in your cart at {store} ({total}). Complete your order here:\n{url}\n\nReply STOP to stop these messages.",
    roman: "Assalam o Alaikum {customer}! {store} par aap ki cart ({total}) abhi baqi hai. Order yahan mukammal karein:\n{url}\n\nMessages band karne ke liye STOP likhein.",
    ur: "السلام علیکم {customer}! {store} پر آپ کی کارٹ ({total}) ابھی باقی ہے۔ آرڈر یہاں مکمل کریں:\n{url}\n\nپیغامات بند کرنے کے لیے STOP لکھیں۔",
  },
  stopFooter: {
    en: "\n\nReply STOP to stop these messages.",
    roman: "\n\nMessages band karne ke liye STOP likhein.",
    ur: "\n\nپیغامات بند کرنے کے لیے STOP لکھیں۔",
  },
  stopped: {
    en: "You won't receive offers from {store} any more. Reply START to get them again.",
    roman: "Ab aap ko {store} se offers ke messages nahi aayenge. Dobara shuru karne ke liye START likhein.",
    ur: "اب آپ کو {store} سے آفرز کے پیغامات نہیں آئیں گے۔ دوبارہ شروع کرنے کے لیے START لکھیں۔",
  },
  started: {
    en: "You'll get offers from {store} again.",
    roman: "Aap ko {store} se dobara offers ke messages milenge.",
    ur: "آپ کو {store} سے دوبارہ آفرز کے پیغامات ملیں گے۔",
  },
} satisfies Record<string, Record<Lang, string>>;

export type MessageKey = keyof typeof TEXT;

// The default text of a message in a language (unknown languages fall back to English).
export const defaultText = (lang: string, key: MessageKey) => TEXT[key][(lang in TEXT[key] ? lang : "en") as Lang];

// The merchant's own texts (Shop.texts), keyed "messageKey:lang". Bad JSON counts as none.
export function customTexts(texts = "{}"): Record<string, string> {
  try {
    const t = JSON.parse(texts);
    return t && typeof t === "object" ? t : {};
  } catch {
    return {};
  }
}

// Fills a message's {fields}: the merchant's own text for this language if they wrote one, else ours. A custom cart
// reminder always keeps the STOP line, because marketing must offer a way out.
export function fill(lang: string, key: MessageKey, vars: Record<string, string | null | undefined>, texts?: string) {
  const own = texts ? customTexts(texts)[`${key}:${lang}`] : "";
  const tpl = own ? (key === "cart" && !/\bSTOP\b/.test(own) ? own + defaultText(lang, "stopFooter") : own) : defaultText(lang, key);
  return tpl
    .replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "")
    .replace(/ +([,!])/g, "$1"); // "Hi , thanks" -> "Hi, thanks" when the name is missing
}
