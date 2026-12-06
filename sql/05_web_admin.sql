-- ============================================================
-- Daily Dose — شاشة إدارة الموقع
-- إعدادات المتجر + محتوى الصفحة الرئيسية + الصفحات الثابتة
--
-- شغّل الملف ده بعد 02_web_orders.sql (وبعد 04 لو شغّلته).
-- كل حاجة آمنة لو اتشغّلت أكتر من مرة.
-- كل التعديلات بتم عن طريق دوال محمية بـ platform.is_owner('daily_dose')
-- ومفيش أي كتابة مباشرة على الجداول من المتصفح.
--
-- التراجع في آخر الملف.
-- ============================================================

create schema if not exists daily_dose;

-- ---------- 1) مفاتيح المحتوى في web_settings ----------
-- القيم دي هي اللي الموقع بيعرضها دلوقتي، فمفيش أي تغيير في الشكل لحد ما تعدّلها.
insert into daily_dose.web_settings (key, value) values
  ('hero_title_ar', 'جرعتك اليومية من القوة'),
  ('hero_title_en', 'Your daily dose of strength'),
  ('hero_text_ar',  'بروتين وكرياتين وفيتامينات أصلية 100% بأسعار واضحة وتوصيل لكل المحافظات.'),
  ('hero_text_en',  '100% authentic protein, creatine and vitamins with clear prices and nationwide delivery.'),
  ('announce_ar',   'شحن مجاني للطلبات فوق 1500 ج.م • الدفع عند الاستلام قريبًا'),
  ('announce_en',   'Free shipping over LE 1500 • Cash on delivery coming soon'),

  ('stat_1_value', '50000'), ('stat_1_suffix_ar', '+'), ('stat_1_suffix_en', '+'),
  ('stat_1_label_ar', 'عميل سعيد'), ('stat_1_label_en', 'Happy customers'),
  ('stat_2_value', '200'),   ('stat_2_suffix_ar', '+'), ('stat_2_suffix_en', '+'),
  ('stat_2_label_ar', 'منتج أصلي'), ('stat_2_label_en', 'Authentic products'),
  ('stat_3_value', '4.8'),   ('stat_3_suffix_ar', ''),  ('stat_3_suffix_en', ''),
  ('stat_3_label_ar', 'متوسط التقييم'), ('stat_3_label_en', 'Average rating'),

  -- اللوجو وألوان البراند: فاضي = استخدام اللوجو والألوان المدمجة في الموقع.
  ('logo_url', ''),

  -- الألوان لازم تكون HEX (#rrggbb). فاضي = اللون المدمج.
  ('color_50', ''), ('color_500', ''), ('color_600', ''), ('color_dark', ''), ('color_accent', '')
on conflict (key) do nothing;

-- ---------- 2) الصفحات الثابتة ----------
create table if not exists daily_dose.web_pages (
  slug       text primary key check (slug in ('about', 'returns', 'terms')),
  title_ar   text not null default '',
  title_en   text not null default '',
  body_ar    text not null default '',
  body_en    text not null default '',
  updated_at timestamptz not null default now()
);

insert into daily_dose.web_pages (slug, title_ar, title_en, body_ar, body_en) values
  ('about',
   'من نحن',
   'About us',
   E'ديلي دوز بدأ كمتجر صغير لمحبي التمرين، والهدف كان بسيط: مكملات أصلية وسعر عادل وكلام صريح.\n\nكل منتج عندنا من موزع معتمد وبتاريخ صلاحية واضح. السعر اللي بتشوفه هو اللي بتدفعه، وفريقنا بيرشحلك على حسب هدفك مش على حسب الأغلى.',
   E'Daily Dose started as a small shop for training enthusiasts with a simple goal: authentic supplements, fair prices and honest advice.\n\nEvery product comes from an authorized distributor with clear expiry dates. The price you see is the price you pay, and our team recommends by your goal, not by price tag.'),
  ('returns',
   'الاسترجاع والاستبدال',
   'Returns & exchange',
   E'تقدر ترجّع أو تستبدل أي منتج خلال 14 يوم من الاستلام، بشرط إنه يكون مقفول ومش مفتوح.\n\nالمنتجات المفتوحة مش بترجع لأسباب صحية، إلا لو فيها عيب من المصنع.\n\nلعمل طلب استرجاع كلّمنا على واتساب ومعاك رقم الفاتورة، وإحنا نرتب معاك الشحن.',
   E'You can return or exchange any product within 14 days of delivery, as long as it is sealed and unopened.\n\nOpened products cannot be returned for health reasons, unless there is a manufacturing defect.\n\nTo start a return, message us on WhatsApp with your invoice number and we will arrange the pickup.'),
  ('terms',
   'الشروط والأحكام',
   'Terms & conditions',
   E'باستخدامك الموقع فإنت موافق على الشروط دي.\n\nالأسعار بالجنيه المصري وممكن تتغير من وقت للتاني، والسعر المعتمد هو اللي ظاهر وقت تأكيد الطلب.\n\nالتوفر بيتأكد بعد الطلب، ولو منتج مش متوفر بنبلّغك ونرجّع المبلغ أو نستبدله.',
   E'By using this site you agree to these terms.\n\nPrices are in Egyptian pounds and may change from time to time; the price shown when you confirm the order is the one that applies.\n\nStock is confirmed after the order. If something is unavailable we will contact you and refund or replace it.')
on conflict (slug) do nothing;

-- مفيش سياسات: مفيش وصول مباشر للجدول. القراءة من الـ view، والكتابة من الدوال تحت.
alter table daily_dose.web_pages enable row level security;

-- ---------- 3) قراءة عامة (anon) ----------
-- نفس view الإعدادات، بس بمفاتيح المحتوى الجديدة كمان.
create or replace view daily_dose.storefront_settings as
  select key, value
    from daily_dose.web_settings
   where key in (
     'shipping_flat', 'free_shipping_from', 'instapay_handle', 'vodafone_cash', 'whatsapp',
     'hero_title_ar', 'hero_title_en', 'hero_text_ar', 'hero_text_en',
     'announce_ar', 'announce_en',
     'stat_1_value', 'stat_1_suffix_ar', 'stat_1_suffix_en', 'stat_1_label_ar', 'stat_1_label_en',
     'stat_2_value', 'stat_2_suffix_ar', 'stat_2_suffix_en', 'stat_2_label_ar', 'stat_2_label_en',
     'stat_3_value', 'stat_3_suffix_ar', 'stat_3_suffix_en', 'stat_3_label_ar', 'stat_3_label_en',
     'logo_url', 'color_50', 'color_500', 'color_600', 'color_dark', 'color_accent'
   );

grant select on daily_dose.storefront_settings to anon, authenticated;

create or replace view daily_dose.storefront_pages as
  select slug, title_ar, title_en, body_ar, body_en
    from daily_dose.web_pages;

grant select on daily_dose.storefront_pages to anon, authenticated;

-- ---------- 4) شاشة الإعدادات: قراءة كل المفاتيح (owner بس) ----------
create or replace function daily_dose.web_admin_settings()
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;

  return coalesce((select jsonb_object_agg(key, value) from web_settings), '{}'::jsonb);
end;
$$;

revoke all on function daily_dose.web_admin_settings() from public, anon;
grant execute on function daily_dose.web_admin_settings() to authenticated;

-- ---------- 5) حفظ الإعدادات (owner بس، مفاتيح محددة بس) ----------
create or replace function daily_dose.web_admin_settings_save(p_values jsonb)
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_allowed text[] := array[
    'shipping_flat', 'free_shipping_from', 'instapay_handle', 'vodafone_cash', 'whatsapp',
    'hero_title_ar', 'hero_title_en', 'hero_text_ar', 'hero_text_en',
    'announce_ar', 'announce_en',
    'stat_1_value', 'stat_1_suffix_ar', 'stat_1_suffix_en', 'stat_1_label_ar', 'stat_1_label_en',
    'stat_2_value', 'stat_2_suffix_ar', 'stat_2_suffix_en', 'stat_2_label_ar', 'stat_2_label_en',
    'stat_3_value', 'stat_3_suffix_ar', 'stat_3_suffix_en', 'stat_3_label_ar', 'stat_3_label_en',
    'logo_url', 'color_50', 'color_500', 'color_600', 'color_dark', 'color_accent'
  ];
  v_key   text;
  v_value text;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_values is null or jsonb_typeof(p_values) <> 'object' then raise exception 'بيانات غير صالحة'; end if;

  for v_key, v_value in
    select e.key, coalesce(e.value #>> '{}', '')
      from jsonb_each(p_values) e
  loop
    if not (v_key = any (v_allowed)) then raise exception 'مفتاح غير معروف: %', v_key; end if;
    if v_key like 'color_%' and v_value <> '' and v_value !~* '^#[0-9a-f]{3}([0-9a-f]{3})?$' then
      raise exception 'اللون لازم يكون بصيغة HEX زي #3532c7';
    end if;
    if v_key in ('shipping_flat', 'free_shipping_from') and v_value <> ''
       and (v_value !~ '^[0-9]+(\.[0-9]{1,2})?$' or v_value::numeric < 0) then
      raise exception 'الشحن لازم يكون رقم';
    end if;
    if v_key = 'stat_1_value' or v_key = 'stat_2_value' or v_key = 'stat_3_value' then
      if v_value <> '' and v_value !~ '^[0-9]+(\.[0-9]{1,3})?$' then raise exception 'الرقم لازم يكون رقم'; end if;
    end if;

    insert into web_settings (key, value, updated_at)
    values (v_key, left(v_value, 4000), now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  end loop;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function daily_dose.web_admin_settings_save(jsonb) from public, anon;
grant execute on function daily_dose.web_admin_settings_save(jsonb) to authenticated;

-- ---------- 6) الصفحات: قراءة (owner بس) ----------
create or replace function daily_dose.web_admin_pages()
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'slug', slug, 'title_ar', title_ar, 'title_en', title_en,
             'body_ar', body_ar, 'body_en', body_en, 'updated_at', updated_at) order by slug)
      from web_pages
  ), '[]'::jsonb);
end;
$$;

revoke all on function daily_dose.web_admin_pages() from public, anon;
grant execute on function daily_dose.web_admin_pages() to authenticated;

-- ---------- 7) الصفحات: حفظ (owner بس) ----------
create or replace function daily_dose.web_admin_page_save(
  p_slug     text,
  p_title_ar text,
  p_title_en text,
  p_body_ar  text,
  p_body_en  text
) returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_slug not in ('about', 'returns', 'terms') then raise exception 'صفحة غير معروفة'; end if;

  insert into web_pages (slug, title_ar, title_en, body_ar, body_en, updated_at)
  values (p_slug, left(coalesce(p_title_ar, ''), 200), left(coalesce(p_title_en, ''), 200),
          left(coalesce(p_body_ar, ''), 20000), left(coalesce(p_body_en, ''), 20000), now())
  on conflict (slug) do update
     set title_ar = excluded.title_ar, title_en = excluded.title_en,
         body_ar  = excluded.body_ar,  body_en  = excluded.body_en,
         updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function daily_dose.web_admin_page_save(text, text, text, text, text) from public, anon;
grant execute on function daily_dose.web_admin_page_save(text, text, text, text, text) to authenticated;

-- ============================================================
-- التراجع (لو حبيت ترجّع كل حاجة زي ما كانت):
--   drop function if exists daily_dose.web_admin_page_save(text, text, text, text, text);
--   drop function if exists daily_dose.web_admin_pages();
--   drop function if exists daily_dose.web_admin_settings_save(jsonb);
--   drop function if exists daily_dose.web_admin_settings();
--   drop view if exists daily_dose.storefront_pages;
--   drop table if exists daily_dose.web_pages;
--   -- وبعدين ترجّع view الإعدادات القديم من 02_web_orders.sql
--   -- وتمسح مفاتيح المحتوى من web_settings لو مش عايزها.
-- ============================================================
