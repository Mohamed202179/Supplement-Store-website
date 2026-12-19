-- ============================================================
-- Daily Dose — الباكدجات: وسم الهدف (زي «بناء عضلي» في القالب)
--
-- شغّل الملف ده بعد 24_web_bundles_pos.sql. آمن لو اتشغّل أكتر من مرة.
--
-- اللي بيعمله:
--   1) عمودين على web_bundles: goal_ar / goal_en (نص فاضي = مش متظبط،
--      والموقع بيعرض عدد المنتجات مكانه زي دلوقتي).
--   2) storefront_bundles بيرجّع الهدف مع باقي بيانات الباكدج.
--   3) شاشة الإدارة (web_admin_bundles) بترجّعه، والحفظ (web_admin_bundle_save)
--      بيقبله. الدالة القديمة بتتشال عشان مايبقاش فيه نسختين بنفس الاسم.
-- ============================================================

alter table daily_dose.web_bundles add column if not exists goal_ar text not null default '';
alter table daily_dose.web_bundles add column if not exists goal_en text not null default '';

-- ---------- 1) الهدف في قراءة الموقع ----------
drop view if exists daily_dose.storefront_bundles;

create view daily_dose.storefront_bundles as
select b.id, b.name_ar, b.name_en, b.description_ar, b.description_en, b.goal_ar, b.goal_en, b.price,
       coalesce((
         select i.image_url from daily_dose.web_bundle_images i
          where i.bundle_id = b.id and i.is_main
          order by i.position, i.image_url limit 1), b.image_url) as image_url,
       coalesce((
         select jsonb_agg(jsonb_build_object('image_url', i.image_url, 'is_main', i.is_main)
                          order by i.position, i.image_url)
           from daily_dose.web_bundle_images i
          where i.bundle_id = b.id), '[]'::jsonb) as images,
       coalesce((
         select jsonb_agg(jsonb_build_object(
                  'product_id', bi.product_id,
                  'name', coalesce(g.name, p.name),
                  'qty', bi.qty,
                  'price', coalesce(sp.site_price, p.selling_price),
                  'image_url', coalesce(p.image_url, g.image_url))
                order by coalesce(g.name, p.name))
           from daily_dose.web_bundle_items bi
           join daily_dose.products p on p.id = bi.product_id
           left join daily_dose.product_groups g on g.id = p.group_id
           left join daily_dose.storefront_prices sp on sp.product_id = bi.product_id
          where bi.bundle_id = b.id), '[]'::jsonb) as items,
       case
         when exists (
           select 1 from daily_dose.web_bundle_items bi
             join daily_dose.products p on p.id = bi.product_id
            where bi.bundle_id = b.id and not p.is_active) then 0
         else greatest(0, coalesce((
           select floor(min(p.current_stock / bi.qty))
             from daily_dose.web_bundle_items bi
             join daily_dose.products p on p.id = bi.product_id
            where bi.bundle_id = b.id), 0))
       end as max_bundles
  from daily_dose.web_bundles b
 where b.is_active;

grant select on daily_dose.storefront_bundles to anon, authenticated;

-- ---------- 2) شاشة الإدارة: قراءة الهدف ----------
create or replace function daily_dose.web_admin_bundles()
returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', b.id, 'name_ar', b.name_ar, 'name_en', b.name_en,
             'description_ar', b.description_ar, 'description_en', b.description_en,
             'goal_ar', b.goal_ar, 'goal_en', b.goal_en,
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
      from web_bundles b), '[]'::jsonb);
end;
$$;

drop function if exists daily_dose.web_admin_bundle_save(uuid, text, text, text, numeric, boolean, jsonb);

create or replace function daily_dose.web_admin_bundle_save(
  p_id uuid, p_name_ar text, p_name_en text, p_image_url text, p_price numeric,
  p_is_active boolean, p_items jsonb, p_description_ar text default '', p_description_en text default ''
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
    insert into web_bundles (name_ar, name_en, image_url, price, is_active, description_ar, description_en)
    values (coalesce(btrim(p_name_ar), ''), coalesce(btrim(p_name_en), ''), nullif(btrim(p_image_url), ''),
            p_price, coalesce(p_is_active, true), coalesce(p_description_ar, ''), coalesce(p_description_en, ''))
    returning id into p_id;
  else
    update web_bundles
       set name_ar = coalesce(btrim(p_name_ar), ''), name_en = coalesce(btrim(p_name_en), ''),
           image_url = nullif(btrim(p_image_url), ''), price = p_price, is_active = coalesce(p_is_active, true),
           description_ar = coalesce(p_description_ar, ''), description_en = coalesce(p_description_en, '')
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

-- حذف الباكدج: بيشيل الباكدج وصوره ومنتجاته من جدول الباكدج بس.
-- الفواتير القديمة مبتتأثرش: الأسم والفلوس متسجّلين في sale_items وقت البيع.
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

do $$
declare f text;
begin
  foreach f in array array[

-- ---------- 3) شاشة الإدارة: حفظ الهدف ----------
-- النسخة القديمة (من غير الهدف) بتتشال، وإلا بقى فيه نسختين والنداء بيبقى ملخبط.
drop function if exists daily_dose.web_admin_bundle_save(uuid, text, text, text, numeric, boolean, jsonb, text, text);

create or replace function daily_dose.web_admin_bundle_save(
  p_id uuid, p_name_ar text, p_name_en text, p_image_url text, p_price numeric,
  p_is_active boolean, p_items jsonb, p_description_ar text default '', p_description_en text default '',
  p_goal_ar text default '', p_goal_en text default ''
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
    insert into web_bundles (name_ar, name_en, image_url, price, is_active, description_ar, description_en, goal_ar, goal_en)
    values (coalesce(btrim(p_name_ar), ''), coalesce(btrim(p_name_en), ''), nullif(btrim(p_image_url), ''),
            p_price, coalesce(p_is_active, true), coalesce(p_description_ar, ''), coalesce(p_description_en, ''),
            coalesce(btrim(p_goal_ar), ''), coalesce(btrim(p_goal_en), ''))
    returning id into p_id;
  else
    update web_bundles
       set name_ar = coalesce(btrim(p_name_ar), ''), name_en = coalesce(btrim(p_name_en), ''),
           image_url = nullif(btrim(p_image_url), ''), price = p_price, is_active = coalesce(p_is_active, true),
           description_ar = coalesce(p_description_ar, ''), description_en = coalesce(p_description_en, ''),
           goal_ar = coalesce(btrim(p_goal_ar), ''), goal_en = coalesce(btrim(p_goal_en), '')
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

do $$
begin
  execute 'revoke all on function daily_dose.web_admin_bundles() from public, anon';
  execute 'grant execute on function daily_dose.web_admin_bundles() to authenticated';
  execute 'revoke all on function daily_dose.web_admin_bundle_save(uuid, text, text, text, numeric, boolean, jsonb, text, text, text, text) from public, anon';
  execute 'grant execute on function daily_dose.web_admin_bundle_save(uuid, text, text, text, numeric, boolean, jsonb, text, text, text, text) to authenticated';
end $$;
