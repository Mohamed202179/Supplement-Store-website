-- ============================================================
-- Daily Dose — آخر تلات ألوان في الهوية بقت قابلة للتعديل من شاشة الرئيسية
--
-- المشكلة: شاشة الصفحة الرئيسية كانت بتعدّل ٥ ألوان من ٨ (color_50، color_500،
-- color_600، color_dark، color_accent). التلاتة الباقيين كانوا واقفين على القيمة
-- المكتوبة في brands/<slug>.ts مهما عمل المالك:
--   --brand-darker  خلفية الهيرو وشريط البراندات ولون تاب المتصفح
--   --brand-700     النص الغامق على الخلفيات الفاتحة
--   --brand-100     حلقة التركيز (focus ring)
-- الموقع أصلًا بيقرا التمانية من الإعدادات (lib/site.ts)؛ اللي كان رافضهم هو دالة
-- الحفظ، لأن مفاتيحهم مش في القايمة المسموحة.
--
-- الحل: إعادة تعريف web_admin_settings_save بنفس جسمها بالحرف، والفرق سطر واحد:
-- تلات مفاتيح زيادة في v_allowed. مفيش أي تغيير تاني: نفس الشروط، ونفس تحقق
-- الـ HEX (شرط color_% بيغطي المفاتيح الجديدة)، ونفس الصلاحيات.
-- مفيش صف بيتحذف، ومفيش قيمة موجودة بتتغيّر، والملف آمن لو اتشغّل أكتر من مرة.
-- التراجع في آخر الملف.
-- ============================================================

set search_path to daily_dose, pg_temp;

begin;

-- كل حاجة زي ما هي في sql/19_web_settings_save_uuid_target.sql، الفرق سطر واحد:
--   color_100 / color_700 / color_darker ضافوا للقايمة المسموحة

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
    'hero_cta2_label_ar', 'hero_cta2_label_en', 'hero_cta2_target_type', 'hero_cta2_target',
    'footer_trust_1_ar', 'footer_trust_1_en', 'footer_trust_2_ar', 'footer_trust_2_en',
    'footer_trust_3_ar', 'footer_trust_3_en', 'footer_trust_4_ar', 'footer_trust_4_en',
    'announce_ar', 'announce_en',
    'stat_1_value', 'stat_1_suffix_ar', 'stat_1_suffix_en', 'stat_1_label_ar', 'stat_1_label_en',
    'stat_2_value', 'stat_2_suffix_ar', 'stat_2_suffix_en', 'stat_2_label_ar', 'stat_2_label_en',
    'stat_3_value', 'stat_3_suffix_ar', 'stat_3_suffix_en', 'stat_3_label_ar', 'stat_3_label_en',
    'logo_url', 'color_50', 'color_100', 'color_500', 'color_600', 'color_700', 'color_dark', 'color_darker', 'color_accent',
    'store_name_ar', 'store_name_en', 'tagline_ar', 'tagline_en',
    'phone', 'email', 'instagram',
    'address_ar', 'address_en', 'hours_ar', 'hours_en',
    'footer_note_ar', 'footer_note_en',
    'trust_1_ar', 'trust_1_en', 'trust_2_ar', 'trust_2_en',
    'trust_3_ar', 'trust_3_en', 'trust_4_ar', 'trust_4_en',
    'cta_title_ar', 'cta_title_en', 'cta_text_ar', 'cta_text_en',
    'font_family', 'home_sections'
  ];
  v_key    text;
  v_value  text;
  v_type   text;
  v_target text;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_values is null or jsonb_typeof(p_values) <> 'object' then raise exception 'بيانات غير صالحة'; end if;

  -- هدف الزرار التاني: النوع والهدف بيتحققوا مع بعض قبل أي كتابة،
  -- فالزرار مش ممكن يتخزن على قسم أو صفحة مش موجودة.
  if p_values ? 'hero_cta2_target_type' or p_values ? 'hero_cta2_target' then
    v_type := coalesce(
      nullif(btrim(coalesce(p_values ->> 'hero_cta2_target_type', '')), ''),
      (select value from web_settings where key = 'hero_cta2_target_type'),
      'category');
    v_target := coalesce(
      nullif(btrim(coalesce(p_values ->> 'hero_cta2_target', '')), ''),
      (select value from web_settings where key = 'hero_cta2_target'),
      '');

    if v_type not in ('category', 'page', 'all') then
      raise exception 'هدف الزرار غير معروف: %', v_type;
    end if;
    if v_type = 'category' then
      if v_target = '' then raise exception 'اختار القسم اللي الزرار يروح له'; end if;
      if not exists (select 1 from storefront_categories c where c.id::text = v_target) then
        raise exception 'القسم مش موجود في المتجر: %', v_target;
      end if;
    elsif v_type = 'page' then
      if v_target not in ('about', 'stores', 'faq', 'shipping', 'returns', 'terms', 'contact', 'cart') then
        raise exception 'صفحة غير معروفة: %', v_target;
      end if;
    end if;
  end if;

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

commit;

-- ============================================================
-- التراجع
--  شغّل دالة web_admin_settings_save من sql/19_web_settings_save_uuid_target.sql
--  تاني — ده بيرجّع القايمة القديمة (٥ ألوان) وبيسيب أي قيمة اتخزنت زي ما هي.
--  ملاحظة: أي قيمة اتخزنت للألوان التلاتة بتفضل في web_settings والموقع بيفضل
--  يقراها ويعرضها؛ اللي بيتوقف بالتراجع هو إن الشاشة تقدر تحفظها من تاني.
-- ============================================================
