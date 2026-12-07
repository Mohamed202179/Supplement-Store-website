// فروع المتجر: كل فرع صف في web_branches، والشاشة بتعدّل الاسم والعنوان والتليفون والمواعيد ولينك الخريطة.
import { brand } from "./brand";

export interface SiteBranch {
  id: string;
  name_ar: string;
  name_en: string;
  city_ar: string;
  city_en: string;
  address_ar: string;
  address_en: string;
  phone: string;
  hours_ar: string;
  hours_en: string;
  map_url: string;
  sort: number;
  visible: boolean;
}

// الفروع الافتراضية بتيجي من ملف البراند (brand.stores)، فمفيش فروع براند تاني مكتوبة هنا.
// أول ما المالك يحفظ فروع من شاشة الفروع، صفوف web_branches هي اللي تظهر بدل دي.
export const DEFAULT_BRANCHES: SiteBranch[] = brand.stores.map((s, i) => ({
  id: `default-branch-${i + 1}`,
  name_ar: s.name.ar, name_en: s.name.en,
  city_ar: s.city.ar, city_en: s.city.en,
  address_ar: s.address.ar, address_en: s.address.en,
  phone: s.phone,
  hours_ar: brand.hours.ar, hours_en: brand.hours.en,
  map_url: "", sort: (i + 1) * 10, visible: true,
}));
