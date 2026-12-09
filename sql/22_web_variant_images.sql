-- Daily Dose — صور لكل نوع في المنتج (نكهة/حجم). sql/22
-- النوع اللي ليه صور بتظهر صوره في صفحة المنتج، ولو ملوش صور بيفضل
-- على جاليري المجموعة. آمن لو اتشغّل مرتين. التراجع في الآخر.

create table if not exists daily_dose.web_product_variant_images (
  variant_id text not null, image_url text not null,
  position integer not null default 1, is_main boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (variant_id, image_url));

alter table daily_dose.web_product_variant_images enable row level security;

create or replace view daily_dose.storefront_variant_images as
  select variant_id, image_url, position, is_main from daily_dose.web_product_variant_images;
grant select on daily_dose.storefront_variant_images to anon, authenticated;

create or replace function daily_dose.web_admin_variant_images()
returns jsonb language plpgsql security definer set search_path = daily_dose as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  return coalesce((select jsonb_agg(to_jsonb(t)) from (
    select variant_id, image_url, position, is_main from web_product_variant_images
    order by variant_id, position) t), '[]'::jsonb);
end; $$;
revoke all on function daily_dose.web_admin_variant_images() from public, anon;
grant execute on function daily_dose.web_admin_variant_images() to authenticated;

-- حفظ صور نوع واحد: القايمة بتحل مكان اللي موجودة، وأول صورة أساسية.
create or replace function daily_dose.web_admin_variant_images_save(p_variant_id text, p_images jsonb)
returns jsonb language plpgsql security definer set search_path = daily_dose as $$
declare
  v_id text := btrim(coalesce(p_variant_id, '')); v_n int; v_url text; i int;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if v_id = '' then raise exception 'اختار النوع'; end if;
  if not exists (select 1 from products p where p.id::text = v_id) then
    raise exception 'النوع مش موجود: %', v_id; end if;
  if p_images is null or jsonb_typeof(p_images) <> 'array' then
    raise exception 'الصور مش مبعوتة صح'; end if;
  v_n := jsonb_array_length(p_images);
  if v_n > 12 then raise exception 'أقصى 12 صورة، باعت %', v_n; end if;
  for i in 0 .. v_n - 1 loop
    v_url := btrim(coalesce(p_images -> i ->> 'image_url', ''));
    if v_url = '' then raise exception 'صورة % من غير لينك', i + 1; end if;
    if v_url !~* '^(https?://|/)' then raise exception 'لينك صورة % مش صح', i + 1; end if;
  end loop;
  delete from web_product_variant_images where variant_id = v_id;
  if v_n > 0 then insert into web_product_variant_images
    (variant_id, image_url, position, is_main)
    select v_id, btrim(p_images -> (n - 1) ->> 'image_url'), n, (n = 1)
      from generate_series(1, v_n) as g(n); end if;
  return coalesce((select jsonb_agg(to_jsonb(t)) from (
    select image_url, position, is_main from web_product_variant_images
    where variant_id = v_id order by position) t), '[]'::jsonb);
end; $$;
revoke all on function daily_dose.web_admin_variant_images_save(text, jsonb) from public, anon;
grant execute on function daily_dose.web_admin_variant_images_save(text, jsonb) to authenticated;

-- التراجع
-- drop view if exists daily_dose.storefront_variant_images;
-- drop function if exists daily_dose.web_admin_variant_images_save(text, jsonb);
-- drop function if exists daily_dose.web_admin_variant_images();
-- drop table if exists daily_dose.web_product_variant_images;
