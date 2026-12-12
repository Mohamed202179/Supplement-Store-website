-- ============================================================
-- mr_supplement — أكتر من صورة لكل منتج (جاليري في صفحة المنتج)
-- نفس ملف sql/17 (Daily Dose) متظبط على schema البراند: mr_supplement.
-- المنتج كان ليه صورة واحدة بس (image_url في جدول المنتجات). بقى ينفع
-- المالك يضيف صور زيادة من شاشة المنتجات، يرتّبهم، ويحدّد واحدة أساسية.
-- المنتج اللي مالوش صور هنا بيفضل بصورته الواحدة زي دلوقتي بالظبط.
--
-- الملف بيعمل حاجتين:
--   1) جدول mr_supplement.web_product_images: صف لكل صورة، مرتّبة، وواحدة أساسية.
--   2) view عام للقراءة + دالتين محميتين بـ platform.is_owner (قراءة الشاشة، وحفظ).
--
-- الـ bucket site-images وسياسات الكتابة بتاعته موجودين من
-- sql/15_web_category_images.sql، والملف ده بيعيد استخدامهم زي ما هما.
--
-- آمن لو اتشغّل أكتر من مرة، ومفيش أي حذف أو تعديل في بيانات المنتجات
-- أو الأوردرات وقت التشغيل. الحذف الوحيد بيحصل جوه دالة الحفظ، ولمنتج واحد،
-- وقت ما المالك يحفظ صوره. التراجع في آخر الملف.
-- ============================================================

create schema if not exists mr_supplement;

-- ---------- 1) جدول صور المنتجات ----------
-- المفتاح (product_id, image_url) عشان نفس الصورة ما تتسجّلش مرتين لنفس المنتج.
create table if not exists mr_supplement.web_product_images (
  product_id text        not null,
  image_url  text        not null,
  position   integer     not null default 1,
  is_main    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (product_id, image_url)
);

alter table mr_supplement.web_product_images enable row level security;

-- قراءة عامة: الصور بس، عشان الجاليري يظهر لكل زائر.
create or replace view mr_supplement.storefront_product_images as
  select product_id, image_url, position, is_main
    from mr_supplement.web_product_images;

grant select on mr_supplement.storefront_product_images to anon, authenticated;

-- ---------- 2) شاشة المالك: صور المنتجات ----------
-- كل الصور اللي على كل المنتجات، عشان الشاشة تفتح بضغطة واحدة.
create or replace function mr_supplement.web_admin_product_images()
returns jsonb
language plpgsql
security definer
set search_path = mr_supplement, pg_temp
as $$
begin
  if not platform.is_owner('mr_supplement') then raise exception 'غير مصرح'; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'product_id', product_id,
             'image_url', image_url,
             'position', position,
             'is_main', is_main) order by product_id, position, image_url)
      from web_product_images
  ), '[]'::jsonb);
end;
$$;

revoke all on function mr_supplement.web_admin_product_images() from public, anon;
grant execute on function mr_supplement.web_admin_product_images() to authenticated;

-- حفظ صور منتج واحد: القايمة اللي بتيجي من الشاشة بتحل مكان اللي موجودة.
-- ترتيب القايمة = ترتيب الجاليري، وواحدة بس بتتعلّم أساسية (لو مفيش، الأولى).
-- قايمة فاضية = رجوع للصورة الواحدة القديمة (بيمسح صور المنتج ده بس).
create or replace function mr_supplement.web_admin_product_images_save(p_product_id text, p_images jsonb)
returns jsonb
language plpgsql
security definer
set search_path = mr_supplement, pg_temp
as $$
declare
  v_id     text := btrim(coalesce(p_product_id, ''));
  v_count  integer;
  v_urls   text[] := array[]::text[];
  v_url    text;
  v_main   integer := 0;
  i        integer;
begin
  if not platform.is_owner('mr_supplement') then raise exception 'غير مصرح'; end if;

  if v_id = '' then raise exception 'اختار المنتج الأول'; end if;

  if not exists (select 1 from products p where p.id::text = v_id or p.group_id::text = v_id) then
    raise exception 'المنتج مش موجود في قاعدة البيانات: %', v_id;
  end if;

  if p_images is null or jsonb_typeof(p_images) <> 'array' then
    raise exception 'قايمة الصور مش مبعوتة صح';
  end if;

  v_count := jsonb_array_length(p_images);
  if v_count > 12 then
    raise exception 'أقصى عدد صور للمنتج 12، وانت باعت %', v_count;
  end if;

  for i in 0 .. v_count - 1 loop
    v_url := btrim(coalesce(p_images -> i ->> 'image_url', ''));

    if v_url = '' then raise exception 'الصورة رقم % من غير لينك', i + 1; end if;
    if length(v_url) > 1000 then raise exception 'لينك الصورة رقم % طويل أوي (أكتر من 1000 حرف)', i + 1; end if;
    if v_url !~* '^(https?://|/)' then raise exception 'لينك الصورة رقم % لازم يبدأ بـ https:// أو /', i + 1; end if;
    if v_url = any(v_urls) then raise exception 'الصورة رقم % مكرّرة: %', i + 1, v_url; end if;

    v_urls := v_urls || v_url;

    if v_main = 0 and coalesce((p_images -> i ->> 'is_main')::boolean, false) then
      v_main := i + 1;
    end if;
  end loop;

  -- مفيش صورة متعلّمة أساسية؟ أول صورة هي الأساسية.
  if v_main = 0 and v_count > 0 then v_main := 1; end if;

  delete from web_product_images where product_id = v_id;

  if v_count > 0 then
    insert into web_product_images (product_id, image_url, position, is_main, updated_at)
    select v_id,
           btrim(p_images -> (n - 1) ->> 'image_url'),
           n,
           (n = v_main),
           now()
      from generate_series(1, v_count) as g(n);
  end if;

  return jsonb_build_object(
    'ok', true,
    'images', coalesce((
      select jsonb_agg(jsonb_build_object(
               'image_url', image_url,
               'position', position,
               'is_main', is_main) order by position, image_url)
        from web_product_images where product_id = v_id
    ), '[]'::jsonb));
end;
$$;

revoke all on function mr_supplement.web_admin_product_images_save(text, jsonb) from public, anon;
grant execute on function mr_supplement.web_admin_product_images_save(text, jsonb) to authenticated;

-- ---------- التراجع ----------
-- drop view if exists mr_supplement.storefront_product_images;
-- drop function if exists mr_supplement.web_admin_product_images_save(text, jsonb);
-- drop function if exists mr_supplement.web_admin_product_images();
-- drop table if exists mr_supplement.web_product_images;
