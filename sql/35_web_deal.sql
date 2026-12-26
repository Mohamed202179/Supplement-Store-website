-- ============================================================
-- Daily Dose — شريحة «عرض الأسبوع» بقت من جدول العروض نفسه
--
-- العروض بتتدار من شاشة «العروض» في الأدمن، وهي بتكتب في daily_dose.web_offers
-- (منتج + نسبة/مبلغ + تاريخ بداية ونهاية). نفس الجدول هو اللي بيغذّي
-- storefront_prices، يعني نفس الرقم اللي في صفحة المنتج والسلة والطلب.
--
-- الناقص كان إن البانر مش قادر يقرا الجدول (مقفول على الزوار)، فكان بيقرا من
-- مفتاح إعدادات تاني — وده اللي كان بيخلي البانر والسعر يختلفوا. الملف ده بيعمل تلات حاجات:
--
--   ١) view عام اسمه storefront_deal: مين عليه عرض شغال دلوقتي وبيخلص إمتى.
--      (السعر نفسه مش هنا — البانر بياخده من كتالوج الموقع اللي بيتحسب من نفس الجدول.)
--
--   ٢) دالة حفظ العرض بسعر البيع: المالك بيكتب السعر النهائي (٩٣٥) بدل ما يحسب
--      نسبة أو مبلغ بنفسه، والدالة بتنزّل السعر على كل أنواع المنتج بنفس النسبة،
--      فأرخص نوع (اللي البانر وصفحة المنتج بيعرضوه) بيطلع بالظبط السعر اللي كتبه.
--      الفرق عن web_admin_offer_save القديمة: دي بتشتغل على المنتج كله مش على نوع واحد،
--      فمستحيل المالك يحط عرض والبانر يطلع من غير خصم.
--
--   ٣) web_admin_offers بترجع كمان group_id و variant_label عشان الشاشة تجمّع
--      صفوف العرض الواحد في سطر واحد بدل سطر لكل نوع.
--
-- آمن لو اتشغّل أكتر من مرة. مفيش أي تغيير على أي بيانات موجودة.
-- التراجع في آخر الملف.
-- ============================================================

set search_path to daily_dose, pg_temp;

begin;

-- ---------- 1) العرض الشغال دلوقتي ----------
-- عرض من غير تاريخ نهاية مش داخل هنا: الشريحة محتاجة وقت تعدّ عليه.
create or replace view daily_dose.storefront_deal as
select coalesce(p.group_id, p.id) as product_id,
       min(w.starts_at) as starts_at,
       min(w.ends_at)   as ends_at
  from daily_dose.web_offers w
  join daily_dose.products p on p.id = w.product_id
 where w.is_active
   and p.is_active
   and w.ends_at is not null
   and (w.starts_at is null or w.starts_at <= now())
   and w.ends_at >= now()
 group by 1;

grant select on daily_dose.storefront_deal to anon, authenticated;

-- ---------- 2) حفظ عرض بسعر البيع على المنتج كله ----------
create or replace function daily_dose.web_admin_offer_save_product(
  p_product_id uuid,
  p_sale_price numeric,
  p_starts_at  timestamptz default null,
  p_ends_at    timestamptz default null,
  p_is_active  boolean default true
) returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_base    numeric;
  v_ratio   numeric;
  v_rows    int := 0;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_product_id is null then raise exception 'اختار المنتج'; end if;
  if p_sale_price is null or p_sale_price <= 0 then raise exception 'سعر البيع لازم يكون أكبر من صفر'; end if;
  if p_ends_at is not null and p_starts_at is not null and p_ends_at <= p_starts_at then
    raise exception 'تاريخ النهاية لازم يكون بعد البداية';
  end if;

  -- سعر المنتج اللي العميل بيشوفه = أرخص نوع نشط.
  select min(selling_price) into v_base
    from products
   where is_active and (group_id = p_product_id or id = p_product_id);

  if v_base is null then raise exception 'المنتج غير موجود'; end if;
  if p_sale_price >= v_base then
    raise exception 'سعر البيع لازم يكون أقل من سعر المنتج (%)', v_base;
  end if;

  v_ratio := p_sale_price / v_base;

  -- أي عرض قديم على نفس المنتج بيتقاطع مع الجديد بيتشال: منتج واحد عليه عرض
  -- واحد في أي لحظة، فمستحيل يبقى فيه عرضين متداخلين والأكبر خصم يكسب من غير ما يعرف.
  delete from web_offers w
   using products p
   where w.product_id = p.id
     and (p.group_id = p_product_id or p.id = p_product_id)
     and (w.starts_at is null or p_ends_at is null or w.starts_at < p_ends_at)
     and (w.ends_at   is null or p_starts_at is null or w.ends_at   > p_starts_at);

  -- صف لكل نوع، وكل نوع بينزل بنفس نسبة الخصم:
  -- سعر الموقع بعد كده = selling_price − value = round(selling_price × النسبة).
  insert into web_offers (product_id, kind, value, starts_at, ends_at, is_active)
  select p.id,
         'amount',
         p.selling_price - round(p.selling_price * v_ratio),
         p_starts_at,
         p_ends_at,
         coalesce(p_is_active, true)
    from products p
   where p.is_active
     and (p.group_id = p_product_id or p.id = p_product_id)
     and p.selling_price - round(p.selling_price * v_ratio) > 0;
  get diagnostics v_rows = row_count;

  if v_rows = 0 then raise exception 'الخصم مش بيوصل لأي نوع في المنتج ده'; end if;

  return jsonb_build_object('ok', true, 'base_price', v_base, 'sale_price', p_sale_price, 'rows', v_rows);
end;
$$;

revoke all on function daily_dose.web_admin_offer_save_product(uuid, numeric, timestamptz, timestamptz, boolean) from public, anon;
grant execute on function daily_dose.web_admin_offer_save_product(uuid, numeric, timestamptz, timestamptz, boolean) to authenticated;

-- ---------- 3) قراءة العروض: نفس الحقول القديمة + اللي الشاشة محتاجاه للتجميع ----------
create or replace function daily_dose.web_admin_offers()
returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', o.id, 'product_id', o.product_id,
             'product_name', coalesce(g.name, p.name),
             'base_price', p.selling_price,
             'kind', o.kind, 'value', o.value,
             'starts_at', o.starts_at, 'ends_at', o.ends_at, 'is_active', o.is_active,
             'group_id', coalesce(p.group_id, p.id),
             'variant_label', nullif(concat_ws(' ', nullif(p.flavor, ''), nullif(p.size, '')), '')) order by o.created_at desc)
      from web_offers o
      join products p on p.id = o.product_id
      left join product_groups g on g.id = p.group_id
  ), '[]'::jsonb);
end;
$$;

commit;

-- ============================================================
-- التراجع:
--   drop view if exists daily_dose.storefront_deal;
--   drop function if exists daily_dose.web_admin_offer_save_product(uuid, numeric, timestamptz, timestamptz, boolean);
--   (web_admin_offers ترجع زي sql/08 لو مسحت الحقلين الزيادة)
-- ============================================================
