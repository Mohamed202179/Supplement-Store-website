-- ============================================================
-- Daily Dose — إدارة العروض والكوبونات والباكدجات من الموقع
-- شغّل الملف ده بعد 07_web_pricing.sql. آمن لو اتشغّل أكتر من مرة.
-- كل الدوال محمية بـ platform.is_owner('daily_dose') وممنوعة على anon.
-- ============================================================

create schema if not exists daily_dose;

-- ============================================================
-- 1) العروض
-- ============================================================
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
             'starts_at', o.starts_at, 'ends_at', o.ends_at, 'is_active', o.is_active) order by o.created_at desc)
      from web_offers o
      join products p on p.id = o.product_id
      left join product_groups g on g.id = p.group_id
  ), '[]'::jsonb);
end;
$$;

create or replace function daily_dose.web_admin_offer_save(
  p_id uuid, p_product_id uuid, p_kind text, p_value numeric,
  p_starts_at timestamptz default null, p_ends_at timestamptz default null, p_is_active boolean default true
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
    insert into web_offers (product_id, kind, value, starts_at, ends_at, is_active)
    values (p_product_id, p_kind, p_value, p_starts_at, p_ends_at, coalesce(p_is_active, true))
    returning id into p_id;
  else
    update web_offers
       set product_id = p_product_id, kind = p_kind, value = p_value,
           starts_at = p_starts_at, ends_at = p_ends_at, is_active = coalesce(p_is_active, true)
     where id = p_id;
    if not found then raise exception 'العرض غير موجود'; end if;
  end if;

  return jsonb_build_object('ok', true, 'id', p_id);
end;
$$;

create or replace function daily_dose.web_admin_offer_delete(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  delete from web_offers where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- 2) الكوبونات
-- ============================================================
create or replace function daily_dose.web_admin_coupons()
returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'code', code, 'kind', kind, 'value', value, 'min_total', min_total,
             'max_uses', max_uses, 'used_count', used_count,
             'starts_at', starts_at, 'ends_at', ends_at, 'is_active', is_active) order by created_at desc)
      from web_coupons
  ), '[]'::jsonb);
end;
$$;

create or replace function daily_dose.web_admin_coupon_save(
  p_code text, p_kind text, p_value numeric, p_min_total numeric default 0,
  p_max_uses int default null, p_starts_at timestamptz default null,
  p_ends_at timestamptz default null, p_is_active boolean default true,
  p_original_code text default null
) returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if v_code = '' or length(v_code) > 40 then raise exception 'كود الكوبون غلط'; end if;
  if v_code !~ '^[A-Z0-9_-]+$' then raise exception 'الكود بحروف إنجليزي وأرقام بس'; end if;
  if p_kind not in ('percent', 'amount') then raise exception 'نوع الكوبون غلط'; end if;
  if p_value is null or p_value <= 0 then raise exception 'قيمة الكوبون لازم تكون أكبر من صفر'; end if;
  if p_kind = 'percent' and p_value > 100 then raise exception 'النسبة لازم تكون 100 أو أقل'; end if;
  if coalesce(p_min_total, 0) < 0 then raise exception 'أقل مبلغ غلط'; end if;
  if p_max_uses is not null and p_max_uses <= 0 then raise exception 'عدد الاستخدامات غلط'; end if;

  if p_original_code is not null and upper(btrim(p_original_code)) <> v_code then
    -- تغيير الكود: نمسح القديم ونضيف الجديد
    delete from web_coupons where code = upper(btrim(p_original_code));
  end if;

  insert into web_coupons (code, kind, value, min_total, max_uses, starts_at, ends_at, is_active)
  values (v_code, p_kind, p_value, coalesce(p_min_total, 0), p_max_uses, p_starts_at, p_ends_at, coalesce(p_is_active, true))
  on conflict (code) do update
     set kind = excluded.kind, value = excluded.value, min_total = excluded.min_total,
         max_uses = excluded.max_uses, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
         is_active = excluded.is_active;

  return jsonb_build_object('ok', true, 'code', v_code);
end;
$$;

create or replace function daily_dose.web_admin_coupon_delete(p_code text)
returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  delete from web_coupons where code = upper(btrim(p_code));
  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- 3) الباكدجات
-- ============================================================
create or replace function daily_dose.web_admin_bundles()
returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', b.id, 'name_ar', b.name_ar, 'name_en', b.name_en,
             'image_url', coalesce(b.image_url, ''), 'price', b.price, 'is_active', b.is_active,
             'parts_value', coalesce((
                select sum(coalesce(sp.site_price, p.selling_price) * bi.qty)
                  from web_bundle_items bi
                  join products p on p.id = bi.product_id
                  left join storefront_prices sp on sp.product_id = bi.product_id
                 where bi.bundle_id = b.id), 0),
             'items', coalesce((
                select jsonb_agg(jsonb_build_object(
                         'product_id', bi.product_id,
                         'name', coalesce(g.name, p.name),
                         'qty', bi.qty,
                         'price', coalesce(sp.site_price, p.selling_price)) order by coalesce(g.name, p.name))
                  from web_bundle_items bi
                  join products p on p.id = bi.product_id
                  left join product_groups g on g.id = p.group_id
                  left join storefront_prices sp on sp.product_id = bi.product_id
                 where bi.bundle_id = b.id), '[]'::jsonb)) order by b.created_at desc)
      from web_bundles b
  ), '[]'::jsonb);
end;
$$;

create or replace function daily_dose.web_admin_bundle_save(
  p_id uuid, p_name_ar text, p_name_en text, p_image_url text, p_price numeric,
  p_is_active boolean, p_items jsonb
) returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
declare
  v_item jsonb;
  v_n int := 0;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if coalesce(btrim(p_name_ar), '') = '' and coalesce(btrim(p_name_en), '') = '' then
    raise exception 'اكتب اسم الباكدج';
  end if;
  if p_price is null or p_price <= 0 then raise exception 'سعر الباكدج لازم يكون أكبر من صفر'; end if;
  if coalesce(btrim(p_image_url), '') <> '' and p_image_url !~* '^https?://' and p_image_url !~ '^/' then
    raise exception 'لينك الصورة لازم يبدأ بـ https:// أو /';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'الباكدج لازم يكون فيه منتج واحد على الأقل';
  end if;

  if p_id is null then
    insert into web_bundles (name_ar, name_en, image_url, price, is_active)
    values (coalesce(btrim(p_name_ar), ''), coalesce(btrim(p_name_en), ''), nullif(btrim(p_image_url), ''),
            p_price, coalesce(p_is_active, true))
    returning id into p_id;
  else
    update web_bundles
       set name_ar = coalesce(btrim(p_name_ar), ''), name_en = coalesce(btrim(p_name_en), ''),
           image_url = nullif(btrim(p_image_url), ''), price = p_price, is_active = coalesce(p_is_active, true)
     where id = p_id;
    if not found then raise exception 'الباكدج غير موجود'; end if;
    delete from web_bundle_items where bundle_id = p_id;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if (v_item->>'qty')::numeric <= 0 then raise exception 'كمية غلط في الباكدج'; end if;
    insert into web_bundle_items (bundle_id, product_id, qty)
    values (p_id, (v_item->>'product_id')::uuid, (v_item->>'qty')::numeric)
    on conflict (bundle_id, product_id) do update set qty = excluded.qty;
    v_n := v_n + 1;
  end loop;

  return jsonb_build_object('ok', true, 'id', p_id, 'items', v_n);
end;
$$;

create or replace function daily_dose.web_admin_bundle_delete(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  delete from web_bundles where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------- الصلاحيات ----------
do $$
declare f text;
begin
  foreach f in array array[
    'web_admin_offers()', 'web_admin_offer_save(uuid, uuid, text, numeric, timestamptz, timestamptz, boolean)',
    'web_admin_offer_delete(uuid)',
    'web_admin_coupons()', 'web_admin_coupon_save(text, text, numeric, numeric, int, timestamptz, timestamptz, boolean, text)',
    'web_admin_coupon_delete(text)',
    'web_admin_bundles()', 'web_admin_bundle_save(uuid, text, text, text, numeric, boolean, jsonb)',
    'web_admin_bundle_delete(uuid)'
  ] loop
    execute format('revoke all on function daily_dose.%s from public, anon', f);
    execute format('grant execute on function daily_dose.%s to authenticated', f);
  end loop;
end;
$$;

-- ============================================================
-- التراجع:
--   drop function if exists daily_dose.web_admin_bundle_delete(uuid);
--   drop function if exists daily_dose.web_admin_bundle_save(uuid, text, text, text, numeric, boolean, jsonb);
--   drop function if exists daily_dose.web_admin_bundles();
--   drop function if exists daily_dose.web_admin_coupon_delete(text);
--   drop function if exists daily_dose.web_admin_coupon_save(text, text, numeric, numeric, int, timestamptz, timestamptz, boolean, text);
--   drop function if exists daily_dose.web_admin_coupons();
--   drop function if exists daily_dose.web_admin_offer_delete(uuid);
--   drop function if exists daily_dose.web_admin_offer_save(uuid, uuid, text, numeric, timestamptz, timestamptz, boolean);
--   drop function if exists daily_dose.web_admin_offers();
-- ============================================================
