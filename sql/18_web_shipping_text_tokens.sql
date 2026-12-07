-- ============================================================
-- Daily Dose — أرقام الشحن في النصوص بقت رموز، مش أرقام مكتوبة بالإيد
--
-- المشكلة: الشريط المتحرك ونص صفحة الشحن كانوا بيحملوا رقم الشحن مكتوب جوه النص
-- (3000 في الشريط، و100 / 3000 في صفحة الشحن العربي، و100 / 1500 في الإنجليزي)،
-- فأي تعديل في «إعدادات المتجر» بيسيب النص على الرقم القديم — والنص الإنجليزي
-- لصفحة الشحن فعلًا لسه بيقول 1500.
--
-- الحل: النص بيستخدم {free} لحد الشحن المجاني و{flat} لسعر الشحن، والموقع بيحط
-- مكانهم الأرقام اللي في «إعدادات المتجر» (shipping_flat / free_shipping_from)
-- وقت عرض الصفحة. التفاصيل في lib/shipping.ts.
--
-- الملف ده بيغيّر نصوص بس: مفيش أي رقم شحن بيتغيّر هنا (free_shipping_from
-- و shipping_flat زي ما هما، وبتتعدل من شاشة «إعدادات المتجر»)، ومفيش أي حذف
-- ومفيش أي تغيير على المنتجات أو الأوردرات.
--
-- آمن لو اتشغّل أكتر من مرة: كل سطر بيعدّل بس لو الرقم المكتوب لسه موجود، فلو
-- النص بقى فيه رموز خلاص السطر مش بيلاقي حاجة ويعمل لا شيء.
-- التراجع في آخر الملف.
-- ============================================================

set search_path to daily_dose, pg_temp;

begin;

-- ---------- 1) الشريط المتحرك ----------
-- «فوق 3000 ج.م» ← «فوق {free} ج.م»
update web_settings
   set value = replace(value, 'فوق 3000 ج.م', 'فوق {free} ج.م'),
       updated_at = now()
 where key = 'announce_ar'
   and value like '%فوق 3000 ج.م%';

-- «over LE 3000» ← «over LE {free}»
update web_settings
   set value = replace(value, 'over LE 3000', 'over LE {free}'),
       updated_at = now()
 where key = 'announce_en'
   and value like '%over LE 3000%';

-- ---------- 2) نص صفحة الشحن ----------
-- «رسوم الشحن ١٠٠ ج.م» ← «رسوم الشحن {flat} ج.م»
update web_pages
   set body_ar = replace(body_ar, 'رسوم الشحن ١٠٠ ج.م', 'رسوم الشحن {flat} ج.م'),
       updated_at = now()
 where slug = 'shipping'
   and body_ar like '%رسوم الشحن ١٠٠ ج.م%';

-- «فوق ٣٠٠٠ ج.م» ← «فوق {free} ج.م»
update web_pages
   set body_ar = replace(body_ar, 'فوق ٣٠٠٠ ج.م', 'فوق {free} ج.م'),
       updated_at = now()
 where slug = 'shipping'
   and body_ar like '%فوق ٣٠٠٠ ج.م%';

-- «Shipping is LE 100» ← «Shipping is LE {flat}»
update web_pages
   set body_en = replace(body_en, 'Shipping is LE 100', 'Shipping is LE {flat}'),
       updated_at = now()
 where slug = 'shipping'
   and body_en like '%Shipping is LE 100%';

-- «over LE 1500» ← «over LE {free}»  (الرقم الغلط الوحيد اللي كان في نص محفوظ)
update web_pages
   set body_en = replace(body_en, 'over LE 1500', 'over LE {free}'),
       updated_at = now()
 where slug = 'shipping'
   and body_en like '%over LE 1500%';

commit;

-- ---------- تقرير: كام نص بقى فيه رموز ----------
do $$
declare
  v_announce int;
  v_shipping int;
begin
  select count(*) into v_announce
    from web_settings
   where key in ('announce_ar', 'announce_en')
     and value like '%{free}%';

  select count(*) into v_shipping
    from web_pages
   where slug = 'shipping'
     and (body_ar like '%{free}%' or body_en like '%{free}%');

  raise notice 'نصوص الشريط اللي فيها {free}: % من 2', v_announce;
  raise notice 'نص صفحة الشحن اللي فيه {free}: % من 1', v_shipping;
  raise notice 'لو الأرقام دي 2 و 1 يبقى كل النصوص بقت رموز ومفيش رقم مكتوب بالإيد.';
end $$;

-- للتأكد:
--   select key, value from daily_dose.web_settings where key in ('announce_ar', 'announce_en');
--   select slug, body_ar, body_en from daily_dose.web_pages where slug = 'shipping';

-- ============================================================
-- التراجع (لو عايز ترجّع الأرقام المكتوبة زي ما كانت)
-- ============================================================
-- update daily_dose.web_settings
--    set value = replace(value, '{free}', '3000'), updated_at = now()
--  where key in ('announce_ar', 'announce_en');
--
-- update daily_dose.web_pages
--    set body_ar = replace(replace(body_ar, '{flat}', '١٠٠'), '{free}', '٣٠٠٠'),
--        body_en = replace(replace(body_en, '{flat}', '100'), '{free}', '1500'),
--        updated_at = now()
--  where slug = 'shipping';
