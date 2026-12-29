"use client";
// وضع التعديل على الموقع: لو المالك داخل بحساب الـ POS في نفس التاب، الموقع
// بيفتح للتعديل مش للشراء. توكن الأدمن بيتخزن في localStorage بمفتاح لوحده
// (dd_admin_token) وجلسة العميل في localStorage بمفتاح تاني (dd_customer_session)،
// فمفيش خلط بينهم. الملكية بتتأكد من السيرفر بدالة محمية، مش من الإيميل.
import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { adminRpc, loadSession, PREVIEW_MODE_KEY, TOKEN_KEY, type AdminSession } from "@/lib/admin";

const PREVIEW_KEY = PREVIEW_MODE_KEY;

type Ctx = {
  admin: boolean;        // الحساب اتأكد إنه مالك من السيرفر
  preview: boolean;      // بيعاين الموقع زي العميل
  editMode: boolean;     // مالك و مش في وضع المعاينة
  session: AdminSession | null;
  setPreview: (v: boolean) => void;
};

const C = createContext<Ctx>({ admin: false, preview: false, editMode: false, session: null, setPreview: () => {} });

// forceCustomer: المعاينة في الأدمن بتعرض الصفحة زي ما الزائر بيشوفها بالظبط،
// فبنطفي عليها أدوات التعديل (الشرائح الصفرا والزرار السايب) مهما كانت الجلسة.
export function AdminModeProvider({ children, forceCustomer = false }: { children: ReactNode; forceCustomer?: boolean }) {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [admin, setAdmin] = useState(false);
  const [preview, setPreviewState] = useState(false);

  useEffect(() => {
    let live = true;
    let gen = 0;
    const sync = () => {
      const myGen = ++gen;
      const s = loadSession();
      setSession(s);
      // وضع معاينة من جلسة أدمن سابقة ما يرثش دخول لاحق: من غير جلسة
      // حالية المفتاح بيتمسح والمعاينة بتبدأ مطفية.
      try {
        if (!s) localStorage.removeItem(PREVIEW_KEY);
        else setPreviewState(localStorage.getItem(PREVIEW_KEY) === "1");
      } catch { /* ignore */ }
      if (!s) { setAdmin(false); return; }
      setAdmin(false);
      // web_admin_categories محمية بـ platform.is_owner: نجاحها معناه إن الحساب مالك.
      adminRpc("web_admin_categories", {}, s.token, true)
        .then(() => { if (live && gen === myGen) setAdmin(true); })
        .catch(() => { if (live && gen === myGen) setAdmin(false); });
    };
    sync();
    // خروج/دخول/تبديل حساب في تبويب تاني ينعكس هنا فورًا: وضع التعديل
    // ما يفضلش عارض نفسه والتوكن القديم في الذاكرة لحد تحديث الصفحة.
    const onStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY || e.key === PREVIEW_KEY || e.key === null) sync();
    };
    window.addEventListener("storage", onStorage);
    return () => { live = false; gen++; window.removeEventListener("storage", onStorage); };
  }, []);

  function setPreview(v: boolean) {
    setPreviewState(v);
    try { if (v) localStorage.setItem(PREVIEW_KEY, "1"); else localStorage.removeItem(PREVIEW_KEY); } catch { /* ignore */ }
  }

  const value = useMemo<Ctx>(
    () => ({ admin, preview, editMode: admin && !preview && !forceCustomer, session, setPreview }),
    [admin, preview, session, forceCustomer],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

export const useAdminMode = () => useContext(C);
