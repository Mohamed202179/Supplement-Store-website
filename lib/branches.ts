// فروع المتجر: كل فرع صف في web_branches، والشاشة بتعدّل الاسم والعنوان والتليفون والمواعيد ولينك الخريطة.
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

// نفس الفرعين اللي الموقع بيعرضهم دلوقتي من brands/daily_dose.ts.
export const DEFAULT_BRANCHES: SiteBranch[] = [
  {
    id: "default-branch-1", name_ar: "ديلي دوز - مدينة نصر", name_en: "Daily Dose - Nasr City",
    city_ar: "القاهرة", city_en: "Cairo", address_ar: "شارع مصطفى النحاس، مدينة نصر", address_en: "Mostafa El Nahas St, Nasr City",
    phone: "+20 100 000 0001", hours_ar: "يوميًا من 10 ص إلى 11 م", hours_en: "Daily 10 AM to 11 PM", map_url: "", sort: 10, visible: true,
  },
  {
    id: "default-branch-2", name_ar: "ديلي دوز - المعادي", name_en: "Daily Dose - Maadi",
    city_ar: "القاهرة", city_en: "Cairo", address_ar: "شارع 9، المعادي", address_en: "Street 9, Maadi",
    phone: "+20 100 000 0002", hours_ar: "يوميًا من 10 ص إلى 11 م", hours_en: "Daily 10 AM to 11 PM", map_url: "", sort: 20, visible: true,
  },
];
