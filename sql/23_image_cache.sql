-- Daily Dose / B-fit / Mr Supplement — كاش أطول لصور الموقع. sql/23
--
-- اللي بيحصل دلوقتي، مقروء من رد اللينك العام نفسه (مش من الكود):
--   cache-control: public, max-age=3600   و   cf-cache-status: HIT
-- يعني الصورة بتفضل على حافة Cloudflare ساعة واحدة بس، وبعدها بتتراجع.
-- (لو قست بـHEAD هتشوف private, no-cache — ده مسار HEAD في Supabase،
--  مش اللي المتصفح بياخده. القياس الصح بـGET.)
--
-- الملف ده بيخليها 30 يوم = 2592000 ثانية.
--
-- المشاريع التلاتة — نفّذ الملف ده في كل مشروع لوحده من SQL Editor:
--   Daily Dose      hmhgezhxmmsemgzopsbd    buckets: product-images, site-images
--   B-fit           vstxbxelqhtvhjrehgmp    buckets: assets-bfit
--   Mr Supplement   yxtimzpilewxfqjedpbe    buckets: assets-mr-supplement
-- نفس الملف شغال في التلاتة: بيحدّث البكتات اللي موجودة في المشروع ويسيب غيرها.
--
-- في سطر واحد: بيحط 2592000 على كل بكت في المشروع وعلى metadata كل صورة موجودة،
-- وبيقلك عمل كام صف. آمن لو اتشغّل أكتر من مرة. مفيش مسح ولا تعديل في الصور نفسها.
-- التراجع في آخر الملف.

-- شكل القيمة، متأكد منه من كود Supabase Storage نفسه (مش تخمين):
--   رفع الصورة بياخد الثواني ويخزّنها في metadata.cacheControl بصيغة max-age=<seconds>
--   (src/storage/uploader.ts: cacheControl = cacheTime ? `max-age=${cacheTime}` : 'no-cache').
--   واللي بيحدد الهيدر وقت التقديم هو metadata.cacheControl بتاع الملف نفسه
--   (src/storage/renderer/renderer.ts: Cache-Control = metadata.cacheControl + public).
--   يعني قيمة البكت مش بتُستخدم وقت التقديم. تحديث البكت هنا مجرد افتراضي لأي رفع
--   مش بيبعت cacheControl، ولو العمود مش موجود في المشروع الملف بيتخطاه ويكمّل.
-- عشان كده الصفوف تحت بتكتب 'max-age=2592000' بالظبط زي ما الـAPI بيكتب، مش رقم لوحده.

begin;

-- 1) البكتات: افتراضي لأي رفع مش بيبعت cacheControl (مش اللي بيحدد هيدر التقديم)
do $$
declare
  v_type text;
  v_rows integer;
  v_buckets text[] := array['product-images','site-images','assets-bfit','assets-mr-supplement'];
begin
  select data_type into v_type
    from information_schema.columns
   where table_schema = 'storage' and table_name = 'buckets' and column_name = 'cache_control';

  if v_type is null then
    raise notice 'storage.buckets.cache_control مش موجود في النسخة دي — بنكمل على metadata الصور بس';
  elsif v_type in ('integer','bigint','smallint','numeric') then
    update storage.buckets set cache_control = 2592000 where id = any(v_buckets);
    get diagnostics v_rows = row_count;
    raise notice 'buckets updated: %', v_rows;
  else
    update storage.buckets set cache_control = 'max-age=2592000' where id = any(v_buckets);
    get diagnostics v_rows = row_count;
    raise notice 'buckets updated: %', v_rows;
  end if;
end $$;

-- 2) الصور الموجودة: الكاش بيتقرا من metadata الملف
with changed as (
  update storage.objects
     set metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{cacheControl}', '"max-age=2592000"')
   where bucket_id in ('product-images','site-images','assets-bfit','assets-mr-supplement')
     and coalesce(metadata ->> 'cacheControl', '') <> 'max-age=2592000'
  returning 1
)
select count(*) as images_updated from changed;

commit;

-- بعد التشغيل: افتح أي لينك صورة (GET مش HEAD) واتأكد إن الرد بقى
--   cache-control: public, max-age=2592000
--
-- ---------- التراجع ----------
-- begin;
-- update storage.objects
--    set metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{cacheControl}', '"max-age=3600"')
--  where bucket_id in ('product-images','site-images','assets-bfit','assets-mr-supplement');
-- update storage.buckets set cache_control = 3600
--  where id in ('product-images','site-images','assets-bfit','assets-mr-supplement');
-- commit;
