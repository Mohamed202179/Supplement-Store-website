-- 18) أرقام الشحن في النصوص بقت رموز مش أرقام مكتوبة بالإيد.
--
--   الشريط المتحرك (announce_ar / announce_en) ونص صفحة الشحن بيستخدموا {free}
--   لحد الشحن المجاني و{flat} لسعر الشحن، والموقع بيحط مكانهم الأرقام اللي في
--   «إعدادات المتجر» (shipping_flat / free_shipping_from) وقت عرض الصفحة.
--   التفاصيل في lib/shipping.ts.
--
--   الملف ده بيحوّل النصوص المحفوظة للصيغة دي مرة واحدة. هو مش بيغيّر أي رقم شحن:
--   shipping_flat و free_shipping_from زي ما هما، والنص اللي فيه رقم قديم بيتحوّل
--   لرمز، فالرقم اللي بيظهر بقى هو اللي في الإعدادات.
--
--   بعد تشغيله: عدّل الرقم من «إعدادات المتجر» بس، والنص هيمشي وراه لوحده.

begin;

-- 1) الشريط المتحرك: «فوق 3000 ج.م» ← «فوق {free} ج.م»
update daily_dose.web_settings
   set value = replace(replace(value, 'فوق 3000 ج.م', 'فوق {free} ج.م'), 'over LE 3000', 'over LE {free}')
 where key in ('announce_ar', 'announce_en');

-- 2) نص صفحة الشحن: «رسوم الشحن ١٠٠ ج.م» ← «رسوم الشحن {flat} ج.م»، و«فوق ٣٠٠٠ ج.م» ← «فوق {free} ج.م»
update daily_dose.web_pages
   set body_ar = replace(replace(body_ar, 'رسوم الشحن ١٠٠ ج.م', 'رسوم الشحن {flat} ج.م'), 'فوق ٣٠٠٠ ج.م', 'فوق {free} ج.م'),
       body_en = replace(replace(body_en, 'Shipping is LE 100', 'Shipping is LE {flat}'), 'over LE 1500', 'over LE {free}'),
       updated_at = now()
 where slug = 'shipping';

commit;

-- للتأكد بعد التشغيل:
--   select key, value from daily_dose.web_settings where key in ('announce_ar', 'announce_en');
--   select slug, body_ar, body_en from daily_dose.web_pages where slug = 'shipping';
