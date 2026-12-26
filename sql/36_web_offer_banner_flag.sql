-- ============================================================
-- Daily Dose — اختيار العروض اللي تظهر في شريحة «عرض الأسبوع»
--
-- قبل كده البانر كان بياخد أي عرض له تاريخ نهاية، من غير ما المالك يختار.
-- دلوقتي بقى لكل عرض سويتش show_in_banner (افتراضيًا مقفول)، والمالك هو اللي
-- بيقرر أنهي عروض تظهر. واللي كان ظاهر قبل التحديث (عروض شغالة لها تاريخ نهاية)
-- بيفضل ظاهر زي ما هو — التحديث مش بيغيّر اللي العميل شايفه.
--
-- كمان: العرض اللي من غير تاريخ نهاية بقى ينفع يظهر في البانر (من غير عدّاد)،
-- لأن المالك بيحدد المدة اللي عايزها من شاشة العروض.
--
-- آمن لو اتشغّل أكتر من مرة. التراجع في آخر الملف.
-- ============================================================

set search_path to daily_dose, pg_temp;
begin;

-- ---------- ١) عمود الاختيار ----------
alter table daily_dose.web_offers add column if not exists show_in_banner boolean not null default false;

-- اللي كان ظاهر قبل التحديث يفضل ظاهر: العروض الشغالة اللي لها تاريخ نهاية.
update daily_dose.web_offers
   set show_in_banner = true
 where is_active
   and ends_at is not null
   and show_in_banner = false;

-- ---------- ٢) البانر: العروض المختارة بس، وينفع من غير تاريخ نهاية ----------
create or replace view daily_dose.storefront_deal as
select coalesce(p.group_id, p.id) as product_id,
       min(w.starts_at) as starts_at,
       min(w.ends_at)   as ends_at
  from daily_dose.web_offers w
  join daily_dose.products p on p.id = w.product_id
 where w.is_active
   and p.is_active
   and w.show_in_banner
   and (w.starts_at is null or w.starts_at <= now())
   and (w.ends_at   is null or w.ends_at   >= now())
 group by 1;

grant select on daily_dose.storefront_deal to anon, authenticated;

-- ---------- ٣) الحفظ: سويتش البانر جزء من العرض ----------
drop function if exists daily_dose.web_admin_offer_save(uuid, uuid, text, numeric, timestamptz, timestamptz, boolean);

create or replace function daily_dose.web_admin_offer_save(
  p_id uuid, p_product_id uuid, p_kind text, p_value numeric,
  p_starts_at timestamptz default null, p_ends_at timestamptz default null,
  p_is_active boolean default true, p_show_in_banner boolean default false
) returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_kind not in ('percent', 'amount') then raise exception 'نوع العرض غلط'; end if;
  if p_value is null or p_value <= 0 then raise exception 'قيمة العرض لازم تكون أكبر من صفر'; end if;
  if p_kind = 'percent' and p_value > 100 then raise exception 'النسبة لازم تكون 100 أو أقل'; end if;
  if p_ends_at is not null and p_starts_at is not null and p_ends_at <= p_starts_at then
    raise exception 'تاريخ النهاية لازم يكون بعد البداية';
  end if;
  if not exists (select 1 from products where id = p_product_id) then raise exception 'المنتج غير موجود'; end if;

  if p_id is null then
    insert into web_offers (product_id, kind, value, starts_at, ends_at, is_active, show_in_banner)
    values (p_product_id, p_kind, p_value, p_starts_at, p_ends_at, coalesce(p_is_active, true), coalesce(p_show_in_banner, false))
    returning id into p_id;
  else
    update web_offers
       set product_id = p_product_id, kind = p_kind, value = p_value,
           starts_at = p_starts_at, ends_at = p_ends_at,
           is_active = coalesce(p_is_active, true),
           show_in_banner = coalesce(p_show_in_banner, false)
     where id = p_id;
    if not found then raise exception 'العرض غير موجود'; end if;
  end if;

  return jsonb_build_object('ok', true, 'id', p_id);
end;
$$;

revoke all on function daily_dose.web_admin_offer_save(uuid, uuid, text, numeric, timestamptz, timestamptz, boolean, boolean) from public, anon;
grant execute on function daily_dose.web_admin_offer_save(uuid, uuid, text, numeric, timestamptz, timestamptz, boolean, boolean) to authenticated;

-- حفظ عرض بسعر البيع: نفس السويتش على كل أنواع المنتج
drop function if exists daily_dose.web_admin_offer_save_product(uuid, numeric, timestamptz, timestamptz, boolean);

create or replace function daily_dose.web_admin_offer_save_product(
  p_product_id uuid, p_sale_price numeric,
  p_starts_at timestamptz default null, p_ends_at timestamptz default null,
  p_is_active boolean default true, p_show_in_banner boolean default true
) returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
declare
  v_base numeric; v_ratio numeric; v_rows int := 0;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_product_id is null then raise exception 'اختار المنتج'; end if;
  if p_sale_price is null or p_sale_price <= 0 then raise exception 'سعر البيع لازم يكون أكبر من صفر'; end if;
  if p_ends_at is not null and p_starts_at is not null and p_ends_at <= p_starts_at then
    raise exception 'تاريخ النهاية لازم يكون بعد البداية';
  end if;

  select min(selling_price) into v_base from products
   where is_active and (group_id = p_product_id or id = p_product_id);
  if v_base is null then raise exception 'المنتج غير موجود'; end if;
  if p_sale_price >= v_base then
    raise exception 'سعر البيع لازم يكون أقل من سعر المنتج (%)', v_base;
  end if;

  v_ratio := p_sale_price / v_base;

  delete from web_offers w using products p
   where w.product_id = p.id
     and (p.group_id = p_product_id or p.id = p_product_id)
     and (w.starts_at is null or p_ends_at is null or w.starts_at < p_ends_at)
     and (w.ends_at   is null or p_starts_at is null or w.ends_at   > p_starts_at);

  insert into web_offers (product_id, kind, value, starts_at, ends_at, is_active, show_in_banner)
  select p.id, 'amount', p.selling_price - round(p.selling_price * v_ratio),
         p_starts_at, p_ends_at, coalesce(p_is_active, true), coalesce(p_show_in_banner, true)
    from products p
   where p.is_active and (p.group_id = p_product_id or p.id = p_product_id)
     and p.selling_price - round(p.selling_price * v_ratio) > 0;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then raise exception 'الخصم مش بيوصل لأي نوع في المنتج ده'; end if;

  return jsonb_build_object('ok', true, 'base_price', v_base, 'sale_price', p_sale_price, 'rows', v_rows);
end;
$$;

revoke all on function daily_dose.web_admin_offer_save_product(uuid, numeric, timestamptz, timestamptz, boolean, boolean) from public, anon;
grant execute on function daily_dose.web_admin_offer_save_product(uuid, numeric, timestamptz, timestamptz, boolean, boolean) to authenticated;

-- ---------- ٤) القراءة: سويتش البانر مع كل عرض ----------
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
             'show_in_banner', o.show_in_banner,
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
--   drop view if exists daily_dose.storefront_deal;  (وبعدها شغّل sql/35 تاني)
--   alter table daily_dose.web_offers drop column if exists show_in_banner;
-- ============================================================
