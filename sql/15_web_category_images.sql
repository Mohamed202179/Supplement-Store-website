-- ============================================================
-- Daily Dose — صورة لكل قسم في «تسوّق حسب القسم»
-- كل بلاطة قسم كان وراها تدرّج لوني. بقى ينفع المالك يحطّ صورة،
-- والاسم بيفضل فوقها. القسم اللي مالوش صورة بيفضل بالتدرّج زي دلوقتي بالظبط.
--
-- الملف بيعمل 3 حاجات:
--   1) جدول daily_dose.web_category_images (صف لكل قسم، صورة واحدة).
--   2) view عام للقراءة + دالتين محميتين بـ platform.is_owner للحفظ.
--   3) bucket اسمه site-images: قراءة عامة، وكتابة للمالك بس.
--
-- آمن لو اتشغّل أكتر من مرة. مفيش أي حذف لأي بيانات موجودة، ومفيش أي لمس
-- لجداول المنتجات أو الأوردرات. التراجع في آخر الملف.
-- ============================================================

create schema if not exists daily_dose;

-- ---------- 1) جدول صور الأقسام ----------
create table if not exists daily_dose.web_category_images (
  category_id text primary key,
  image_url   text not null default '',
  updated_at  timestamptz not null default now()
);

alter table daily_dose.web_category_images enable row level security;

-- قراءة عامة: الصور بس، ومن غير أي صف فاضي.
create or replace view daily_dose.storefront_category_images as
  select category_id, image_url
    from daily_dose.web_category_images
   where image_url <> '';

grant select on daily_dose.storefront_category_images to anon, authenticated;

-- ---------- 2) شاشة المالك: الأقسام وصورها ----------
create or replace function daily_dose.web_admin_category_images()
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'category_id', c.id,
             'name', c.name,
             'image_url', coalesce(i.image_url, '')) order by c.name)
      from storefront_categories c
      left join web_category_images i on i.category_id = c.id
  ), '[]'::jsonb);
end;
$$;

revoke all on function daily_dose.web_admin_category_images() from public, anon;
grant execute on function daily_dose.web_admin_category_images() to authenticated;

-- حفظ صورة قسم واحد. لينك فاضي = رجوع للتدرّج اللوني (بيمسح الصف).
create or replace function daily_dose.web_admin_category_image_save(p_category_id text, p_image_url text)
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_cat  text := btrim(coalesce(p_category_id, ''));
  v_url  text := btrim(coalesce(p_image_url, ''));
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;

  if v_cat = '' then raise exception 'اختار القسم الأول'; end if;
  if not exists (select 1 from storefront_categories c where c.id = v_cat) then
    raise exception 'القسم مش موجود في المتجر: %', v_cat;
  end if;
  if length(v_url) > 1000 then raise exception 'لينك الصورة طويل أوي'; end if;
  if v_url <> '' and v_url !~* '^(https?://|/)' then
    raise exception 'لينك الصورة لازم يبدأ بـ https:// أو /';
  end if;

  if v_url = '' then
    delete from web_category_images where category_id = v_cat;
    return jsonb_build_object('ok', true, 'image_url', '');
  end if;

  insert into web_category_images (category_id, image_url, updated_at)
  values (v_cat, v_url, now())
  on conflict (category_id) do update set image_url = excluded.image_url, updated_at = now();

  return jsonb_build_object('ok', true, 'image_url', v_url);
end;
$$;

revoke all on function daily_dose.web_admin_category_image_save(text, text) from public, anon;
grant execute on function daily_dose.web_admin_category_image_save(text, text) to authenticated;

-- ---------- 3) bucket التخزين site-images ----------
-- قراءة عامة (عشان الصورة تظهر لكل زائر)، وكتابة للمالك بس.
insert into storage.buckets (id, name, public)
values ('site-images', 'site-images', true)
on conflict (id) do nothing;

-- الدوال اللي السياسات بتستخدمها محتاجة صلاحية للمستخدم المسجّل.
do $$
begin
  execute 'grant usage on schema platform to authenticated';
exception when others then null;
end $$;

do $$
begin
  execute 'grant execute on function platform.is_owner(text) to authenticated';
exception when others then null;
end $$;

do $$
begin
  create policy site_images_owner_insert on storage.objects
    for insert to authenticated
    with check (bucket_id = 'site-images' and platform.is_owner('daily_dose'));
exception when duplicate_object then null; when insufficient_privilege then null;
end $$;

do $$
begin
  create policy site_images_owner_update on storage.objects
    for update to authenticated
    using (bucket_id = 'site-images' and platform.is_owner('daily_dose'))
    with check (bucket_id = 'site-images' and platform.is_owner('daily_dose'));
exception when duplicate_object then null; when insufficient_privilege then null;
end $$;

do $$
begin
  create policy site_images_owner_delete on storage.objects
    for delete to authenticated
    using (bucket_id = 'site-images' and platform.is_owner('daily_dose'));
exception when duplicate_object then null; when insufficient_privilege then null;
end $$;

-- ---------- التراجع ----------
-- drop policy if exists site_images_owner_insert on storage.objects;
-- drop policy if exists site_images_owner_update on storage.objects;
-- drop policy if exists site_images_owner_delete on storage.objects;
-- delete from storage.buckets where id = 'site-images';            -- لو عايز تشيل الـ bucket
-- drop view if exists daily_dose.storefront_category_images;
-- drop function if exists daily_dose.web_admin_category_image_save(text, text);
-- drop function if exists daily_dose.web_admin_category_images();
-- drop table if exists daily_dose.web_category_images;
