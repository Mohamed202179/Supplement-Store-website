// Order types + shared labels for the storefront checkout and the admin orders screen.
// Nothing here trusts the browser: prices and totals come back from the database RPC.

export type PaymentMethod = "instapay" | "vodafone_cash" | "cod";
export type OrderState = "new" | "awaiting_transfer" | "transfer_received" | "shipped" | "delivered" | "cancelled";

export interface OrderCustomer {
  name: string;
  phone: string;
  governorate: string;
  city?: string;
  address: string;
  notes?: string;
}

export interface PlacedOrder {
  order_id: string;
  invoice_number: number;
  subtotal?: number;
  shipping?: number;
  total: number;
  discount?: number;
  state: OrderState;
  duplicate?: boolean;
}

export interface AdminOrderItem { name: string; qty: number; price: number; total: number }

export interface AdminOrder {
  id: string;
  invoice_number: number | null;
  customer_name: string;
  phone: string;
  governorate: string;
  city: string | null;
  address: string;
  notes: string | null;
  payment_method: PaymentMethod;
  payment_reference: string | null;
  subtotal: number;
  shipping: number;
  total: number;
  state: OrderState;
  created_at: string;
  updated_at: string;
  items: AdminOrderItem[] | null;
}

export const GOVERNORATES: { ar: string; en: string }[] = [
  { ar: "القاهرة", en: "Cairo" }, { ar: "الجيزة", en: "Giza" }, { ar: "الإسكندرية", en: "Alexandria" },
  { ar: "القليوبية", en: "Qalyubia" }, { ar: "الدقهلية", en: "Dakahlia" }, { ar: "الشرقية", en: "Sharqia" },
  { ar: "الغربية", en: "Gharbia" }, { ar: "المنوفية", en: "Monufia" }, { ar: "البحيرة", en: "Beheira" },
  { ar: "كفر الشيخ", en: "Kafr El Sheikh" }, { ar: "دمياط", en: "Damietta" }, { ar: "بورسعيد", en: "Port Said" },
  { ar: "الإسماعيلية", en: "Ismailia" }, { ar: "السويس", en: "Suez" }, { ar: "شمال سيناء", en: "North Sinai" },
  { ar: "جنوب سيناء", en: "South Sinai" }, { ar: "الفيوم", en: "Fayoum" }, { ar: "بني سويف", en: "Beni Suef" },
  { ar: "المنيا", en: "Minya" }, { ar: "أسيوط", en: "Assiut" }, { ar: "سوهاج", en: "Sohag" },
  { ar: "قنا", en: "Qena" }, { ar: "الأقصر", en: "Luxor" }, { ar: "أسوان", en: "Aswan" },
  { ar: "البحر الأحمر", en: "Red Sea" }, { ar: "الوادي الجديد", en: "New Valley" }, { ar: "مطروح", en: "Matrouh" },
];

export const PAYMENT_LABEL: Record<PaymentMethod, { ar: string; en: string }> = {
  instapay: { ar: "إنستا باي", en: "InstaPay" },
  vodafone_cash: { ar: "فودافون كاش", en: "Vodafone Cash" },
  cod: { ar: "الدفع عند الاستلام", en: "Cash on delivery" },
};

export const STATE_LABEL: Record<OrderState, { ar: string; en: string }> = {
  new: { ar: "جديد (دفع عند الاستلام)", en: "New (cash on delivery)" },
  awaiting_transfer: { ar: "مستني التحويل", en: "Awaiting transfer" },
  transfer_received: { ar: "التحويل اتأكد", en: "Transfer received" },
  shipped: { ar: "اتشحن", en: "Shipped" },
  delivered: { ar: "اتسلّم", en: "Delivered" },
  cancelled: { ar: "ملغي", en: "Cancelled" },
};

export function newIdempotencyKey(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `k-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export interface StoreSettings { shippingFlat: number; freeFrom: number; instapay: string; vodafoneCash: string; whatsapp: string }

// Public settings (shipping price and transfer handles) straight from the storefront_settings view.
export async function loadSettings(fallback: StoreSettings): Promise<StoreSettings> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return fallback;
  try {
    const r = await fetch(`${url}/rest/v1/storefront_settings?select=key,value`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Accept-Profile": process.env.NEXT_PUBLIC_BRAND === "bfit" ? "bfit" : "daily_dose" },
    });
    if (!r.ok) return fallback;
    const rows = (await r.json()) as { key: string; value: string }[];
    const map = Object.fromEntries(rows.map((x) => [x.key, x.value]));
    const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
    return {
      shippingFlat: num(map.shipping_flat, fallback.shippingFlat),
      freeFrom: num(map.free_shipping_from, fallback.freeFrom),
      instapay: map.instapay_handle || fallback.instapay,
      vodafoneCash: map.vodafone_cash || fallback.vodafoneCash,
      whatsapp: map.whatsapp || fallback.whatsapp,
    };
  } catch { return fallback; }
}
