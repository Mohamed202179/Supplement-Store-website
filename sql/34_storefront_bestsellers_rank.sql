-- ============================================================
-- 34) أرقام الأكثر مبيعًا تخرج من متناول الأنون
--
-- المشكلة: الـview بتاع sql/33 معمول له grant للأنون، وبيرجّع product_id +
-- sold_30d لكل منتج باع في آخر ٣٠ يوم. المفتاح العام موجود في كود الموقع، فأي حد
-- كان يقدر يقرا كميات البيع الحقيقية لكل منتج، مش الأربعة اللي على الموقع بس.
--
-- الحل: view تاني بيرجّع الترتيب بس (من غير أي رقم)، والموقع بيقراه ويعرض بنفس
-- الترتيب بالحرف. وبعدها بنسحب صلاحية الأنون من الـview بتاع الأرقام.
--
-- الترتيب هنا بنفس منطق القسم على الموقع: مجموع كمية المنتج (كل أنواعه مع بعض)
-- تنازليًا، والتعادل بالأحدث في الكتالوج — فاللي الزائر شايفه ما بيتغيّرش.
--
-- خطوة ١ لازم تتنفّذ بعد نشر تعديل الكود. آمن لو اتشغّل أكتر من مرة.
-- التراجع: grant select on daily_dose.storefront_bestsellers to anon, authenticated;
-- ============================================================

-- ١) الترتيب بس: product_id + rank. مفيش أي كمية هنا.
create or replace view daily_dose.storefront_bestsellers_rank as
with b as (
  select bs.product_id,
         bs.sold_30d,
         coalesce(c.group_id, bs.product_id) as gid,
         c.created_at
    from daily_dose.storefront_bestsellers bs
    left join daily_dose.storefront_catalog c on c.variant_id = bs.product_id
), g as (
  select gid,
         sum(sold_30d) as qty,
         max(created_at) as newest
    from b
   group by gid
), r as (
  select gid,
         row_number() over (
           order by qty desc, newest desc nulls last, gid
         ) as rank
    from g
)
select b.product_id, r.rank
  from b
  join r on r.gid = b.gid;

grant select on daily_dose.storefront_bestsellers_rank to anon, authenticated;

-- ٢) قفل الأرقام: الأنون واليوزر المسجّل مبقاش يقدروا يقراوا الكميات.
revoke select on daily_dose.storefront_bestsellers from anon;
revoke select on daily_dose.storefront_bestsellers from authenticated;

-- تأكيد بعد التشغيل (اختياري):
-- select count(*) from daily_dose.storefront_bestsellers_rank;
-- select * from daily_dose.storefront_bestsellers_rank order by rank limit 5;
