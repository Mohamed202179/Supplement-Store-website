// طرق الدفع اللي بتظهر في صفحة الدفع: إعدادات المالك، مش ثابتة في الكود.
// كل طريقة ليها مفتاح في إعدادات الموقع (ui_pay_*) وقيمته 'on' أو 'off'.
// الافتراضي مقفول: مفيش طريقة دفع بتظهر للعميل غير لما المالك يفعّلها بنفسه،
// عشان ما نوجّهش عميل يحوّل فلوس على رقم مش جاهز.
import type { PaymentMethod } from "./orders";

export const PAY_COD_KEY = "ui_pay_cod";
export const PAY_INSTAPAY_KEY = "ui_pay_instapay";
export const PAY_VODAFONE_KEY = "ui_pay_vodafone_cash";

export type PayFlags = { cod: boolean; instapay: boolean; vodafoneCash: boolean };

const off: PayFlags = { cod: false, instapay: false, vodafoneCash: false };

export function parsePayFlags(m: Record<string, string | undefined> | null | undefined): PayFlags {
  const on = (k: string) => (m?.[k] ?? "").trim().toLowerCase() === "on";
  if (!m) return off;
  return { cod: on(PAY_COD_KEY), instapay: on(PAY_INSTAPAY_KEY), vodafoneCash: on(PAY_VODAFONE_KEY) };
}

// كل طريقة ومعاها: هل تظهر؟ وهل هي جاهزة فعلاً؟ طريقة التحويل مش جاهزة
// غير لما يكون رقم الحساب متسجل في الإعدادات — مفيش رقم مخترع في الكود.
export type PayOption = { method: PaymentMethod; enabled: boolean; available: boolean };

export function payOptions(f: PayFlags, handles: { instapay: string; vodafoneCash: string }): PayOption[] {
  return [
    { method: "instapay", enabled: f.instapay, available: Boolean(handles.instapay.trim()) },
    { method: "vodafone_cash", enabled: f.vodafoneCash, available: Boolean(handles.vodafoneCash.trim()) },
    { method: "cod", enabled: f.cod, available: true },
  ].filter((o) => o.enabled) as PayOption[];
}

// الطرق المفعّلة بترتيب العرض: التحويل الأول (هو اللي شغال فعلاً)، والدفع عند الاستلام بعده.
export function enabledMethods(f: PayFlags): PaymentMethod[] {
  const list: PaymentMethod[] = [];
  if (f.instapay) list.push("instapay");
  if (f.vodafoneCash) list.push("vodafone_cash");
  if (f.cod) list.push("cod");
  return list;
}
