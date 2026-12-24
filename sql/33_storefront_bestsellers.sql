-- ============================================================
-- الأكثر مبيعًا آخر ٣٠ يوم — للواجهة (قراءة بس)
--
-- القسم «الأكثر مبيعًا» في الموقع كان بيقرا عمود sold اللي دايمًا صفر، فترتيبه
-- ما كانش بيعمل حاجة. الـview ده بيحسب كمية كل منتج اللي اتباعت في آخر ٣٠ يوم
-- من فواتير الـPOS المكتملة، وبيخصم المرتجع، وبيتعرض للأنون (قراءة بس).
--
-- مفيش أي كتابة ولا جدول جديد — view فقط. الحساب بيتم وقت القراءة، فالصفحة
-- بتتجدّد لوحدها (revalidate = 60) من غير أي cron.
--
-- آمن لو اتشغّل أكتر من مرة (create or replace).
-- التراجع: drop view daily_dose.storefront_bestsellers;
-- ============================================================

create or replace view daily_dose.storefront_bestsellers as
with sold as (
  select si.product_id, sum(si.quantity)::numeric as qty
    from daily_dose.sale_items si
    join daily_dose.sales s on s.id = si.sale_id
   where s.status = 'completed'
     and si.product_id is not null
     and s.created_at >= now() - interval '30 days'
   group by si.product_id
), returned as (
  select ri.product_id, sum(ri.quantity)::numeric as qty
    from daily_dose.sale_return_items ri
    join daily_dose.sale_returns r on r.id = ri.return_id
   where ri.product_id is not null
     and r.created_at >= now() - interval '30 days'
   group by ri.product_id
)
select coalesce(sold.product_id, returned.product_id) as product_id,
       coalesce(sold.qty, 0) - coalesce(returned.qty, 0) as sold_30d
  from sold
  full join returned on returned.product_id = sold.product_id
 where coalesce(sold.qty, 0) - coalesce(returned.qty, 0) > 0;

grant select on daily_dose.storefront_bestsellers to anon, authenticated;

-- تأكيد سريع بعد التشغيل (اختياري):
-- select * from daily_dose.storefront_bestsellers order by sold_30d desc limit 10;
