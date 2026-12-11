-- Daily Dose — كاش أطول لصور الموقع في Supabase Storage. sql/23
-- الصور بتتحمّل من storage، والرد الحالي على اللينك العام بيقول
--   cache-control: private, no-cache   و   cf-cache-status: DYNAMIC
-- يعني مفيش نسخة متخزّنة على الحافة، وكل زائر بينزّل الصور من أول وجديد
-- في كل زيارة. الكاش بيتحفظ مع الملف نفسه (metadata) مش مع البكت، فالمحتاج
-- تحديث حاجتين: البكت (للصور الجديدة) والصور الموجودة (للقديمة).
--
-- البكتات: site-images صور الموقع اللي بترفع من شاشة المتجر،
-- وproduct-images صور المنتجات اللي بترفع من الـPOS (المتجر بيقراها زي ما هي).
-- آمن لو اتشغّل أكتر من مرة. التراجع في آخر الملف.
--
-- بعد التشغيل: افتح أي لينك صورة واتأكد إن الرد بقى
--   cache-control: public, max-age=31536000
-- لو لسه no-cache، المشروع نفسه (الخطة) بيمنع كاش الردود العامة، والكلام ده
-- بيتحل من إعدادات المشروع مش من SQL.

-- ---------- 1) البكت: الافتراضي اللي بيتحفظ مع كل صورة جديدة ----------
-- عمود cache_control مش موجود في كل نسخ Supabase، وبيبقى رقم (ثواني) في النسخ
-- الجديدة ونص (max-age=...) في غيرها، فبنتعامل مع الحالتين.
do $$
declare
  v_type text;
begin
  select data_type into v_type
    from information_schema.columns
   where table_schema = 'storage' and table_name = 'buckets' and column_name = 'cache_control';

  if v_type is null then
    raise notice 'storage.buckets.cache_control مش موجود في النسخة دي — بنكمل على metadata الصور بس';
  elsif v_type in ('integer', 'bigint', 'smallint', 'numeric') then
    execute 'update storage.buckets set cache_control = 31536000 where id in (''site-images'', ''product-images'')';
  else
    execute 'update storage.buckets set cache_control = ''max-age=31536000'' where id in (''site-images'', ''product-images'')';
  end if;
end $$;

-- ---------- 2) الصور الموجودة ----------
-- الكاش بيتقرا من metadata بتاعة الملف، فبنكتبه هناك للصور اللي مش متظبطة.
-- (بيتغيّر للملفات بس، مفيش أي مسح أو تعديل في الصور نفسها.)
update storage.objects
   set metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{cacheControl}', '"max-age=31536000"')
 where bucket_id in ('site-images', 'product-images')
   and coalesce(metadata ->> 'cacheControl', '') <> 'max-age=31536000';

-- ---------- التراجع ----------
-- update storage.objects
--    set metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{cacheControl}', '"no-cache"')
--  where bucket_id in ('site-images', 'product-images');
-- update storage.buckets set cache_control = null where id in ('site-images', 'product-images');
