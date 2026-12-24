-- ============================================================
-- 34) أرقام الأكثر مبيعًا تخرج من متناول الأنون
--
-- المشكلة: الـview بتاع sql/33 معمول له grant للأنون، وكان بيرجّع product_id +
-- sold_30d لكل منتج باع في آخر ٣٠ يوم. المفتاح العام موجود في كود الموقع، فأي حد
-- كان يقدر يقرا كميات البيع الحقيقية لكل منتج، مش الأربعة اللي على الموقع بس.
--
-- الحل: view تاني بيرجّع الترتيب بس (من غير أي أرقام)، والموقع بيقراه ويعرض
-- بنفس الترتيب بالحرف. وبعدها بنسحب صلاحية الأنون من الـview بتاع الأرقام.
--
-- خطوة ١ لازم تتنفّذ بعد ما ينشر تعديل الكود (الموقع بيقرا الـview الجديد، ولو
-- لسه ما اتعملش بيرجع للقديم بنفس الترتيب برضه).
--
-- آمن لو اتشغّل أكتر من مرة.
-- التراجع: grant select on daily_dose.storefront_bestsellers to anon, authenticated;
-- ============================================================

-- ١) الترتيب بس: product_id + rank. مفيش أي كمية هنا.
create or replace view daily_dose.storefront_bestsellers_rank as
select row_number() over (order by sold_30d desc, product_id) as rank,
       product_id
  from daily_dose.storefront_bestsellers;

grant select on daily_dose.storefront_bestsellers_rank to anon, authenticated;

-- ٢) قفل الأرقام: الأنون واليوزر المسجّل مبقاش يقدروا يقراوا الكميات.
revoke select on daily_dose.storefront_bestsellers from anon;
revoke select on daily_dose.storefront_bestsellers from authenticated;

-- تأكيد بعد التشغيل (اختياري):
-- select count(*) from daily_dose.storefront_bestsellers_rank;   -- لازم يرجّع عدد المنتجات اللي باعت
-- select * from daily_dose.storefront_bestsellers_rank order by rank limit 5;
