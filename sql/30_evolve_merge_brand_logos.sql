-- ============================================================
-- Daily Dose — دمج ماركة Evolve + ربط الـ20 لوجو بالماركات
--
-- ملف واحد، آمن لو اتشغّل أكتر من مرة (idempotent).
--   1) المنتجات اللي ماركتها «EVOLVE » (بمسافة زيادة في الآخر) بقت «Evolve»،
--      فبقت ماركة واحدة.
--   2) مفتاح الإعدادات ui_brand_logo_brands: العشرين لوجو مربطين بماركاتهم،
--      مفيش لوجو سايب.
-- مفيش حذف، ومفيش أي تغيير في الأسعار أو المخزون أو الصور أو أسماء المنتجات،
-- وماركة «Max power» ما اتلمستش (زي ما طلبت).
--
-- ملاحظات:
--   • الماركة في النظام ده مش جدول — الماركة هي اسم مكتوب على المنتج.
--     «Pureganic» و«Applied Nutrition» و«Allmax Nutrition» مش موجودين في
--     المنتجات لسه، فبيتعملوا بالربط ده، وأول ما تضيف لهم منتجات هتظهر تحتهم.
--     «Zoomad Labs» موجود بالفعل وعنده منتج واحد.
--   • لو ظبطت أي لوجو من شاشة الأدمن بعد كده، الملف ده مش هيمسح شغلك:
--     بيدمج مع اللي موجود مش بيستبدله.
--
-- التراجع:
--   delete from daily_dose.web_settings where key = 'ui_brand_logo_brands';
--   update daily_dose.products set brand = 'EVOLVE ' where brand = 'Evolve';
-- ============================================================

set search_path to daily_dose, pg_temp;

begin;

-- ---------- 1) دمج «EVOLVE » في «Evolve» ----------
do $$
declare
  v_n int;
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'daily_dose' and table_name = 'products' and column_name = 'brand'
  ) then
    raise exception 'عمود brand مش موجود في daily_dose.products — متغيرش حاجة، ابعت الرسالة دي';
  end if;

  update daily_dose.products
     set brand = 'Evolve'
   where brand = 'EVOLVE ';

  get diagnostics v_n = row_count;
  raise notice 'Evolve: % منتج اتغيّرت ماركته', v_n;
end $$;

-- ---------- 2) ربط العشرين لوجو بالماركات ----------
insert into daily_dose.web_settings (key, value, updated_at)
values ('ui_brand_logo_brands', $logos${
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784821231-uxvacf.png": "Yava Labs",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784828409-o6qxwb.png": "DY",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784834291-sxp60v.png": "Evolve",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784840416-mrirfb.png": "Marvelous",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784846649-4rmh5f.png": "Nutrabolics",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784851860-87otvn.png": "Nutriversum",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784857664-i3cxhp.png": "Pureganic",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784862697-zof00b.png": "Strong Muscle",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784869884-n5clah.png": "Applied Nutrition",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784874377-qg1tn3.png": "William Bonac",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784879607-wdkn0n.png": "Zoomad Labs",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784885048-5yfgcn.png": "Dymatize",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784888974-mibc5m.png": "Farah Secrets",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784893200-4o4bug.png": "Now",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784898474-00e38c.png": "Nutrex",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784902403-d6qdda.png": "Optimum Nutrition",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784906958-l4iw0j.png": "Red Rex",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784912850-ahlhjz.png": "Allmax Nutrition",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784917082-daxsxg.png": "Big Man",
  "https://hmhgezhxmmsemgzopsbd.supabase.co/storage/v1/object/public/site-images/brands/1797784920857-0d5dya.png": "Superior 14"
}$logos$, now())
on conflict (key) do update
   set value = case
                 when web_settings.value is null or btrim(web_settings.value) = '' then excluded.value
                 else (web_settings.value::jsonb || excluded.value::jsonb)::text
               end,
       updated_at = now();

commit;

-- ---------- للتأكد بعد التشغيل ----------
select brand, count(*) as variants
  from daily_dose.products
 where brand in ('Evolve', 'EVOLVE ')
 group by 1;

select k as logo_url, v as brand
  from daily_dose.web_settings, jsonb_each_text(value::jsonb) as e(k, v)
 where key = 'ui_brand_logo_brands'
 order by 2;
