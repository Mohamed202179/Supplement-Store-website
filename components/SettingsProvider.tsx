"use client";
// إعدادات المتجر (سعر الشحن، حد الشحن المجاني، أرقام التحويل، واتساب) بتتقري مرة واحدة
// من storefront_settings وبتتشارك بين كل الشاشات اللي في المتصفح: صفحة السلة، درج
// السلة، وصفحة الدفع. عشان كده رقم واحد في الإعدادات هو اللي بيظهر وبيتحسب في كل حتة.
import { createContext, useContext, useEffect, useState } from "react";
import { DEFAULT_STORE_SETTINGS, loadSettings, type StoreSettings } from "@/lib/orders";

const C = createContext<StoreSettings>(DEFAULT_STORE_SETTINGS);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  useEffect(() => {
    let live = true;
    loadSettings().then((s) => { if (live) setSettings(s); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return <C.Provider value={settings}>{children}</C.Provider>;
}

export const useStoreSettings = () => useContext(C);
