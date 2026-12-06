-- ============================================================
-- Daily Dose — كل حاجة على الموقع بقت قابلة للتعديل
-- بيفتح من لوحة التحكم:
--   1) لينكات الهيدر والفوتر (إضافة، تعديل، حذف، ترتيب)
--   2) نصوص صفحات الشحن والأسئلة الشائعة والتواصل
--   3) الفروع (اسم، عنوان، تليفون، مواعيد، لينك خريطة)
--   4) ترتيب أقسام الصفحة الرئيسية وظهورها
--   5) اختيار الخط
--   6) نصوص الواجهة (كل جملة وزر وعنوان) تحت مفاتيح ui_
--
-- شغّله بعد 12_web_template_text.sql. آمن لو اتشغّل أكتر من مرة.
-- مفيش أي تغيير في الشكل: كل القيم اللي تحت هي نفس اللي الموقع بيعرضه دلوقتي.
-- مفيش أي كتابة على الجداول من المتصفح: كل حاجة عن طريق دوال محمية
-- بـ platform.is_owner('daily_dose').
--
-- التراجع في آخر الملف.
-- ============================================================

create schema if not exists daily_dose;

-- ---------- 1) قيم ابتدائية للإعدادات الجديدة ----------
insert into daily_dose.web_settings (key, value) values
  ('font_family', 'cairo'),
  ('home_sections', '[{"id":"hero","visible":true},{"id":"trust","visible":true},{"id":"categories","visible":true},{"id":"best","visible":true},{"id":"goals","visible":true},{"id":"bundles","visible":true},{"id":"brands","visible":true},{"id":"stats","visible":true},{"id":"new","visible":true},{"id":"cta","visible":true}]')
on conflict (key) do nothing;

-- ---------- 2) لينكات الهيدر والفوتر ----------
create table if not exists daily_dose.web_links (
  id             uuid primary key default gen_random_uuid(),
  kind           text not null check (kind in ('header', 'footer')),
  grp            text not null default 'main' check (grp in ('main', 'shop', 'pages')),
  label_ar       text not null default '',
  label_en       text not null default '',
  target_type    text not null check (target_type in ('all', 'categories', 'category', 'page', 'url')),
  target         text not null default '',
  category_limit int  not null default 0 check (category_limit between 0 and 20),
  sort           int  not null default 0,
  visible        boolean not null default true,
  updated_at     timestamptz not null default now()
);

create index if not exists web_links_kind_sort_idx on daily_dose.web_links (kind, sort);

-- مفيش سياسات: القراءة من الـ view، والكتابة من الدوال.
alter table daily_dose.web_links enable row level security;

-- نفس لينكات الموقع الحالية. بتتحط مرة واحدة بس لكل نوع، فلو المالك عدّلها مش هترجع.
insert into daily_dose.web_links (kind, grp, label_ar, label_en, target_type, target, category_limit, sort)
select v.kind, v.grp, v.label_ar, v.label_en, v.target_type, v.target, v.category_limit, v.sort
  from (values
    ('header', 'main', '', '', 'all', '', 0, 10),
    ('header', 'main', '', '', 'categories', '', 5, 20),
    ('header', 'main', 'من نحن', 'About us', 'page', 'about', 0, 30),
    ('header', 'main', 'فروعنا', 'Our stores', 'page', 'stores', 0, 40),
    ('header', 'main', 'تواصل معنا', 'Contact', 'page', 'contact', 0, 50),
    ('header', 'main', 'الأسئلة الشائعة', 'FAQ', 'page', 'faq', 0, 60),
    ('footer', 'shop', '', '', 'all', '', 0, 10),
    ('footer', 'shop', '', '', 'categories', '', 6, 20),
    ('footer', 'pages', 'من نحن', 'About us', 'page', 'about', 0, 10),
    ('footer', 'pages', 'فروعنا', 'Our stores', 'page', 'stores', 0, 20),
    ('footer', 'pages', 'الأسئلة الشائعة', 'FAQ', 'page', 'faq', 0, 30),
    ('footer', 'pages', 'الشحن والاسترجاع', 'Shipping & returns', 'page', 'shipping', 0, 40),
    ('footer', 'pages', 'الاسترجاع والاستبدال', 'Returns & exchange', 'page', 'returns', 0, 50),
    ('footer', 'pages', 'الشروط والأحكام', 'Terms & conditions', 'page', 'terms', 0, 60),
    ('footer', 'pages', 'تواصل معنا', 'Contact', 'page', 'contact', 0, 70)
  ) as v(kind, grp, label_ar, label_en, target_type, target, category_limit, sort)
 where not exists (select 1 from daily_dose.web_links w where w.kind = v.kind);

-- قراءة عامة للّينكات الظاهرة بس
create or replace view daily_dose.storefront_links as
  select id, kind, grp, label_ar, label_en, target_type, target, category_limit, sort, visible
    from daily_dose.web_links
   where visible;

grant select on daily_dose.storefront_links to anon, authenticated;

-- قراءة الشاشة (owner بس): النوعين + أقسام المتجر عشان يختار منها
create or replace function daily_dose.web_admin_links()
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;

  return jsonb_build_object(
    'header', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', id, 'kind', kind, 'grp', grp, 'label_ar', label_ar, 'label_en', label_en,
               'target_type', target_type, 'target', target, 'category_limit', category_limit,
               'sort', sort, 'visible', visible) order by sort, id)
        from web_links where kind = 'header'), '[]'::jsonb),
    'footer', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', id, 'kind', kind, 'grp', grp, 'label_ar', label_ar, 'label_en', label_en,
               'target_type', target_type, 'target', target, 'category_limit', category_limit,
               'sort', sort, 'visible', visible) order by grp desc, sort, id)
        from web_links where kind = 'footer'), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('slug', id, 'name', name) order by name)
        from storefront_categories), '[]'::jsonb)
  );
end;
$$;

revoke all on function daily_dose.web_admin_links() from public, anon;
grant execute on function daily_dose.web_admin_links() to authenticated;

-- حفظ ليستة كاملة لنوع واحد (هيدر أو فوتر): بيمسح القديم ويكتب الجديد بنفس الترتيب
create or replace function daily_dose.web_admin_links_save(p_kind text, p_links jsonb)
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_row   jsonb;
  v_ord   int := 0;
  v_type  text;
  v_target text;
  v_count int := 0;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_kind not in ('header', 'footer') then raise exception 'نوع اللينكات غير معروف'; end if;
  if p_links is null or jsonb_typeof(p_links) <> 'array' then raise exception 'بيانات اللينكات غير صالحة'; end if;
  if jsonb_array_length(p_links) > 60 then raise exception 'عدد اللينكات كبير، خليه 60 أو أقل'; end if;

  delete from web_links where kind = p_kind;

  for v_row in select * from jsonb_array_elements(p_links) loop
    if jsonb_typeof(v_row) <> 'object' then raise exception 'بيانات اللينكات غير صالحة'; end if;

    v_type   := coalesce(v_row->>'target_type', '');
    v_target := btrim(coalesce(v_row->>'target', ''));

    if v_type not in ('all', 'categories', 'category', 'page', 'url') then
      raise exception 'نوع هدف غير معروف: %', coalesce(v_type, '');
    end if;
    if v_type in ('category', 'page') and v_target = '' then
      raise exception 'اختار القسم أو الصفحة اللي اللينك يروح لها';
    end if;
    if v_type = 'page' and v_target not in ('', 'about', 'stores', 'faq', 'shipping', 'returns', 'terms', 'contact', 'cart') then
      raise exception 'صفحة غير معروفة: %', v_target;
    end if;
    if v_type = 'url' and v_target <> '' and v_target !~* '^(https?://|/)' then
      raise exception 'اللينك الخارجي لازم يبدأ بـ https:// أو /';
    end if;

    v_ord := v_ord + 10;

    insert into web_links (kind, grp, label_ar, label_en, target_type, target, category_limit, sort, visible, updated_at)
    values (
      p_kind,
      case when p_kind = 'header' then 'main'
           when coalesce(v_row->>'grp', 'pages') = 'shop' then 'shop'
           else 'pages' end,
      left(coalesce(v_row->>'label_ar', ''), 200),
      left(coalesce(v_row->>'label_en', ''), 200),
      v_type,
      left(v_target, 500),
      case when v_type = 'categories' then greatest(0, least(20, coalesce((v_row->>'category_limit')::int, 5))) else 0 end,
      v_ord,
      coalesce((v_row->>'visible')::boolean, true),
      now()
    );
    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('ok', true, 'count', v_count);
end;
$$;

revoke all on function daily_dose.web_admin_links_save(text, jsonb) from public, anon;
grant execute on function daily_dose.web_admin_links_save(text, jsonb) to authenticated;

-- ---------- 3) صفحات الشحن والأسئلة الشائعة والتواصل ----------
-- نفس نصوص الموقع الحالية، فمفيش أي تغيير بصري لحد ما المالك يعدّلها.
alter table daily_dose.web_pages drop constraint if exists web_pages_slug_check;
alter table daily_dose.web_pages
  add constraint web_pages_slug_check check (slug in ('about', 'returns', 'terms', 'shipping', 'faq', 'contact'));

insert into daily_dose.web_pages (slug, title_ar, title_en, body_ar, body_en) values
  ('shipping',
   'الشحن والاسترجاع',
   'Shipping & returns',
   E'## الشحن\n\nرسوم الشحن ٦٠ ج.م، ومجاني للطلبات فوق ١٬٥٠٠ ج.م.\n\n## الاسترجاع\n\nاسترجاع خلال 14 يوم للمنتجات المقفولة وبحالتها الأصلية.\n\nالأرقام والسياسات هنا مؤقتة وتتعدل حسب سياسة كل براند.',
   E'## Shipping\n\nShipping is LE 60, free over LE 1,500.\n\n## Returns\n\n14-day returns for sealed products in original condition.\n\nNumbers and policies here are placeholders to be set per brand.'),
  ('faq',
   'الأسئلة الشائعة',
   'FAQ',
   E'## هل المنتجات أصلية؟\n\nأيوه، كل المنتجات من موزعين معتمدين وبتحمل تاريخ صلاحية واضح.\n\n## مدة التوصيل؟\n\nمن 1 إلى 3 أيام عمل داخل القاهرة والجيزة، ومن 3 إلى 5 للمحافظات.\n\n## هل في دفع عند الاستلام؟\n\nطرق الدفع لسه بتتحدد وهنعلنها قريب.\n\n## إزاي أرجّع منتج؟\n\nخلال 14 يوم لو المنتج مقفول وبحالته الأصلية.\n\n## إزاي أختار البروتين المناسب؟\n\nكلمنا على واتساب ونرشحلك حسب هدفك وميزانيتك.',
   E'## Are the products authentic?\n\nYes. Everything comes from authorized distributors with clear expiry dates.\n\n## How long is delivery?\n\n1 to 3 business days in Cairo and Giza, 3 to 5 for other governorates.\n\n## Is cash on delivery available?\n\nPayment methods are still being decided and will be announced soon.\n\n## How do I return an item?\n\nWithin 14 days if sealed and in original condition.\n\n## How do I pick the right protein?\n\nMessage us on WhatsApp and we will recommend based on your goal and budget.'),
  ('contact',
   'تواصل معنا',
   'Contact',
   E'بنرد خلال ساعات العمل.',
   E'We reply during opening hours.')
on conflict (slug) do nothing;

-- الحفظ بيقبل الصفحات الستة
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
  if p_slug not in ('about', 'returns', 'terms', 'shipping', 'faq', 'contact') then
    raise exception 'صفحة غير معروفة: %', coalesce(p_slug, '');
  end if;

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

-- ---------- 4) الفروع ----------
create table if not exists daily_dose.web_branches (
  id         uuid primary key default gen_random_uuid(),
  name_ar    text not null default '',
  name_en    text not null default '',
  city_ar    text not null default '',
  city_en    text not null default '',
  address_ar text not null default '',
  address_en text not null default '',
  phone      text not null default '',
  hours_ar   text not null default '',
  hours_en   text not null default '',
  map_url    text not null default '',
  sort       int  not null default 0,
  visible    boolean not null default true,
  updated_at timestamptz not null default now()
);

create index if not exists web_branches_sort_idx on daily_dose.web_branches (sort);

alter table daily_dose.web_branches enable row level security;

-- نفس الفرعين اللي الموقع بيعرضهم دلوقتي
insert into daily_dose.web_branches (name_ar, name_en, city_ar, city_en, address_ar, address_en, phone, hours_ar, hours_en, sort)
select v.name_ar, v.name_en, v.city_ar, v.city_en, v.address_ar, v.address_en, v.phone, v.hours_ar, v.hours_en, v.sort
  from (values
    ('ديلي دوز - مدينة نصر', 'Daily Dose - Nasr City', 'القاهرة', 'Cairo',
     'شارع مصطفى النحاس، مدينة نصر', 'Mostafa El Nahas St, Nasr City', '+20 100 000 0001',
     'يوميًا من 10 ص إلى 11 م', 'Daily 10 AM to 11 PM', 10),
    ('ديلي دوز - المعادي', 'Daily Dose - Maadi', 'القاهرة', 'Cairo',
     'شارع 9، المعادي', 'Street 9, Maadi', '+20 100 000 0002',
     'يوميًا من 10 ص إلى 11 م', 'Daily 10 AM to 11 PM', 20)
  ) as v(name_ar, name_en, city_ar, city_en, address_ar, address_en, phone, hours_ar, hours_en, sort)
 where not exists (select 1 from daily_dose.web_branches);

create or replace view daily_dose.storefront_branches as
  select id, name_ar, name_en, city_ar, city_en, address_ar, address_en, phone, hours_ar, hours_en, map_url, sort, visible
    from daily_dose.web_branches
   where visible;

grant select on daily_dose.storefront_branches to anon, authenticated;

create or replace function daily_dose.web_admin_branches()
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', id, 'name_ar', name_ar, 'name_en', name_en, 'city_ar', city_ar, 'city_en', city_en,
             'address_ar', address_ar, 'address_en', address_en, 'phone', phone,
             'hours_ar', hours_ar, 'hours_en', hours_en, 'map_url', map_url,
             'sort', sort, 'visible', visible) order by sort, id)
      from web_branches
  ), '[]'::jsonb);
end;
$$;

revoke all on function daily_dose.web_admin_branches() from public, anon;
grant execute on function daily_dose.web_admin_branches() to authenticated;

create or replace function daily_dose.web_admin_branches_save(p_branches jsonb)
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_row   jsonb;
  v_ord   int := 0;
  v_count int := 0;
  v_name  text;
  v_map   text;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_branches is null or jsonb_typeof(p_branches) <> 'array' then raise exception 'بيانات الفروع غير صالحة'; end if;
  if jsonb_array_length(p_branches) > 50 then raise exception 'عدد الفروع كبير، خليه 50 أو أقل'; end if;

  delete from web_branches;

  for v_row in select * from jsonb_array_elements(p_branches) loop
    if jsonb_typeof(v_row) <> 'object' then raise exception 'بيانات الفروع غير صالحة'; end if;

    v_name := btrim(coalesce(v_row->>'name_ar', '') || coalesce(v_row->>'name_en', ''));
    if v_name = '' then raise exception 'كل فرع لازم يكون له اسم'; end if;

    v_map := btrim(coalesce(v_row->>'map_url', ''));
    if v_map <> '' and v_map !~* '^(https?://|/)' then
      raise exception 'لينك الخريطة لازم يبدأ بـ https://';
    end if;

    v_ord := v_ord + 10;

    insert into web_branches (name_ar, name_en, city_ar, city_en, address_ar, address_en, phone, hours_ar, hours_en, map_url, sort, visible, updated_at)
    values (
      left(coalesce(v_row->>'name_ar', ''), 200),
      left(coalesce(v_row->>'name_en', ''), 200),
      left(coalesce(v_row->>'city_ar', ''), 100),
      left(coalesce(v_row->>'city_en', ''), 100),
      left(coalesce(v_row->>'address_ar', ''), 500),
      left(coalesce(v_row->>'address_en', ''), 500),
      left(coalesce(v_row->>'phone', ''), 60),
      left(coalesce(v_row->>'hours_ar', ''), 200),
      left(coalesce(v_row->>'hours_en', ''), 200),
      left(v_map, 1000),
      v_ord,
      coalesce((v_row->>'visible')::boolean, true),
      now()
    );
    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('ok', true, 'count', v_count);
end;
$$;

revoke all on function daily_dose.web_admin_branches_save(jsonb) from public, anon;
grant execute on function daily_dose.web_admin_branches_save(jsonb) to authenticated;

-- ---------- 5) القراءة العامة: مفاتيح الترتيب والخط ونصوص الواجهة ----------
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
     'logo_url', 'color_50', 'color_500', 'color_600', 'color_dark', 'color_accent',
     'store_name_ar', 'store_name_en', 'tagline_ar', 'tagline_en',
     'phone', 'email', 'instagram',
     'address_ar', 'address_en', 'hours_ar', 'hours_en',
     'footer_note_ar', 'footer_note_en',
     'trust_1_ar', 'trust_1_en', 'trust_2_ar', 'trust_2_en',
     'trust_3_ar', 'trust_3_en', 'trust_4_ar', 'trust_4_en',
     'cta_title_ar', 'cta_title_en', 'cta_text_ar', 'cta_text_en',
     'font_family', 'home_sections'
   )
      or key like 'ui\_%';

grant select on daily_dose.storefront_settings to anon, authenticated;

-- ---------- 6) الحفظ: المفاتيح الجديدة مسموحة ومتحقَّقة ----------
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
    'logo_url', 'color_50', 'color_500', 'color_600', 'color_dark', 'color_accent',
    'store_name_ar', 'store_name_en', 'tagline_ar', 'tagline_en',
    'phone', 'email', 'instagram',
    'address_ar', 'address_en', 'hours_ar', 'hours_en',
    'footer_note_ar', 'footer_note_en',
    'trust_1_ar', 'trust_1_en', 'trust_2_ar', 'trust_2_en',
    'trust_3_ar', 'trust_3_en', 'trust_4_ar', 'trust_4_en',
    'cta_title_ar', 'cta_title_en', 'cta_text_ar', 'cta_text_en',
    'font_family', 'home_sections'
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
    if not (v_key = any (v_allowed) or v_key ~ '^ui_[a-z0-9_]{1,60}$') then
      raise exception 'مفتاح غير معروف: %', v_key;
    end if;

    if v_key like 'color_%' and v_value <> '' and v_value !~* '^#[0-9a-f]{3}([0-9a-f]{3})?$' then
      raise exception 'اللون لازم يكون بصيغة HEX زي #3532c7';
    end if;
    if v_key in ('shipping_flat', 'free_shipping_from') and v_value <> ''
       and (v_value !~ '^[0-9]+(\.[0-9]{1,2})?$' or v_value::numeric < 0) then
      raise exception 'الشحن لازم يكون رقم';
    end if;
    if v_key in ('stat_1_value', 'stat_2_value', 'stat_3_value') then
      if v_value <> '' and v_value !~ '^[0-9]+(\.[0-9]{1,3})?$' then raise exception 'الرقم لازم يكون رقم'; end if;
    end if;
    if v_key = 'email' and v_value <> '' and v_value !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      raise exception 'الإيميل شكله غلط';
    end if;
    if v_key = 'instagram' and v_value <> '' and v_value !~ '^[A-Za-z0-9._]{1,40}$' then
      raise exception 'اسم إنستجرام من غير @ وبدون مسافات';
    end if;
    if v_key = 'font_family' and v_value <> ''
       and v_value not in ('cairo', 'tajawal', 'almarai', 'ibm_plex_arabic') then
      raise exception 'الخط غير معروف: %', v_value;
    end if;
    if v_key = 'home_sections' and v_value <> '' then
      if v_value !~ '^\s*\[' then raise exception 'ترتيب الأقسام لازم يكون ليستة'; end if;
      begin
        if jsonb_array_length(v_value::jsonb) > 20 then raise exception 'عدد الأقسام كبير'; end if;
        if exists (select 1 from jsonb_array_elements(v_value::jsonb) e where jsonb_typeof(e) <> 'object') then
          raise exception 'ترتيب الأقسام غير صالح';
        end if;
        if exists (
          select 1 from jsonb_array_elements(v_value::jsonb) e
           where coalesce(e->>'id', '') not in
                 ('hero', 'trust', 'categories', 'best', 'goals', 'bundles', 'brands', 'stats', 'new', 'cta')
        ) then
          raise exception 'قسم غير معروف في ترتيب الصفحة الرئيسية';
        end if;
      exception when invalid_text_representation then
        raise exception 'ترتيب الأقسام غير صالح';
      end;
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

-- ============================================================
-- التراجع (لو حبيت ترجّع كل حاجة زي ما كانت):
--   -- 1) اللينكات
--   drop view if exists daily_dose.storefront_links;
--   drop function if exists daily_dose.web_admin_links_save(text, jsonb);
--   drop function if exists daily_dose.web_admin_links();
--   drop table if exists daily_dose.web_links;
--
--   -- 2) الصفحات: رجّع القيد القديم وامسح الصفحات الثلاثة الجديدة
--   delete from daily_dose.web_pages where slug in ('shipping', 'faq', 'contact');
--   alter table daily_dose.web_pages drop constraint if exists web_pages_slug_check;
--   alter table daily_dose.web_pages
--     add constraint web_pages_slug_check check (slug in ('about', 'returns', 'terms'));
--   -- ورجّع دالة web_admin_page_save من 05_web_admin.sql (بالثلاث صفحات).
--
--   -- 3) الفروع
--   drop view if exists daily_dose.storefront_branches;
--   drop function if exists daily_dose.web_admin_branches_save(jsonb);
--   drop function if exists daily_dose.web_admin_branches();
--   drop table if exists daily_dose.web_branches;
--
--   -- 4) الإعدادات: امسح المفاتيح الجديدة، ورجّع الـ view والدالة من 12_web_template_text.sql
--   delete from daily_dose.web_settings
--    where key in ('font_family', 'home_sections') or key like 'ui\_%';
-- ============================================================
