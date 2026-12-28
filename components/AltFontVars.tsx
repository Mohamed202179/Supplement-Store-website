// متغيرات الخطوط البديلة لشاشة خط الأدمن بس: على ديلي دوز الموقع نفسه
// Cairo دايمًا، فتعريف البدائل في كل صفحة عميل وزن CSS بلا استخدام.
// العينات في شاشة التصميم بتاخد الكلاسات دي فاختيار الخط ما يتكسرش.
import { Tajawal, Almarai, IBM_Plex_Sans_Arabic, Poppins } from "next/font/google";

const poppins = Poppins({ subsets: ["latin"], weight: ["800"], variable: "--font-poppins", display: "swap", preload: false });
const tajawal = Tajawal({ subsets: ["arabic"], weight: ["400", "500", "700", "800"], variable: "--font-tajawal", display: "swap", preload: false });
const almarai = Almarai({ subsets: ["arabic"], weight: ["400", "700", "800"], variable: "--font-almarai", display: "swap", preload: false });
const plexArabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], variable: "--font-plex-arabic", display: "swap", preload: false });

export const altFontVars = `${tajawal.variable} ${almarai.variable} ${plexArabic.variable} ${poppins.variable}`;
