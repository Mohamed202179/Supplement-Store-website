"use client";
// إعدادات المتجر بتوصل من السيرفر من نفس الجدول اللي صفحة الدفع بتقرأ منه
// (storefront_settings)، وبتتشارك بين صفحة السلة ودرج السلة وصفحة الدفع. عشان كده
// رقم واحد في الإعدادات هو اللي بيظهر وبيتحسب في كل حتة. مفيش أي رقم شحن مكتوب في
// الكود: لو الرقم ما وصلش، الشاشات بتقول «يتحسب عند الدفع» بدل ما تخترع رقم.
import { createContext, useContext } from "react";
import type { ShippingNumbers } from "@/lib/shipping";
import type { PayFlags } from "@/lib/payments";

export interface StoreSettings {
  // null = أرقام الشحن ما وصلتش من الإعدادات.
  shipping: ShippingNumbers | null;
  instapay: string;
  vodafoneCash: string;
  whatsapp: string;
  // طرق الدفع المفعّلة من إعدادات المالك (lib/payments).
  pay: PayFlags;
  // الشراء للزوار مسموح؟ (إعداد المالك في شاشة الإعدادات)
  guestCheckout: boolean;
  // كود عرض الترحيب ونسبته: نفس اللي النافذة بتعرضه، عشان صفحة الحساب تعرضه بعد تأكيد الإيميل.
  offer: { code: string; percent: number };
}

const EMPTY: StoreSettings = { shipping: null, instapay: "", vodafoneCash: "", whatsapp: "", pay: { cod: false, instapay: false, vodafoneCash: false }, guestCheckout: false, offer: { code: "", percent: 0 } };
const C = createContext<StoreSettings>(EMPTY);

export function SettingsProvider({ value, children }: { value: StoreSettings; children: React.ReactNode }) {
  return <C.Provider value={value}>{children}</C.Provider>;
}

export const useStoreSettings = () => useContext(C);
