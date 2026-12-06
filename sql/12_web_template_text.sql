-- ============================================================
-- Daily Dose — نصوص وبيانات القالب
-- بيفتح للمالك تعديل: اسم المتجر، الوصف، التليفون، الإيميل، إنستجرام،
-- العنوان، المواعيد، سطر الحقوق في الفوتر، الجمل الأربعة تحت الهيرو،
-- وبلوك «مش عارف تبدأ منين؟».
--
-- شغّله بعد 05_web_admin.sql. آمن لو اتشغّل أكتر من مرة.
-- مفيش أي تغيير في الشكل: القيم اللي تحت هي نفس النصوص اللي الموقع
-- بيعرضها دلوقتي، فبعد التشغيل الشكل زي ما هو بالظبط.
--
-- التراجع في آخر الملف.
-- ============================================================

-- ---------- 1) القيم الابتدائية ----------
insert into daily_dose.web_settings (key, value) values
  ('store_name_ar', 'ديلي دوز'),
  ('store_name_en', 'Daily Dose'),
  ('tagline_ar', 'مكملات أصلية لأهدافك اليومية'),
  ('tagline_en', 'Authentic supplements for your daily goals'),
  ('phone', '+20 100 000 0000'),
  ('email', 'hello@dailydose.example'),
  ('instagram', 'dailydose.eg'),
  ('address_ar', 'القاهرة، مصر'),
  ('address_en', 'Cairo, Egypt'),
  ('hours_ar', 'يوميًا من 10 ص إلى 11 م'),
  ('hours_en', 'Daily 10 AM to 11 PM'),
  ('footer_note_ar', ''),
  ('footer_note_en', ''),
  ('trust_1_ar', 'منتجات أصلية 100%'), ('trust_1_en', '100% authentic'),
  ('trust_2_ar', 'توصيل لكل المحافظات'), ('trust_2_en', 'Nationwide delivery'),
  ('trust_3_ar', 'استرجاع خلال 14 يوم'), ('trust_3_en', '14-day returns'),
  ('trust_4_ar', 'دعم واتساب'), ('trust_4_en', 'WhatsApp support'),
  ('cta_title_ar', 'مش عارف تبدأ منين؟'), ('cta_title_en', 'Not sure where to start?'),
  ('cta_text_ar', 'كلمنا على واتساب ونرشحلك المنتج المناسب لهدفك.'),
  ('cta_text_en', 'Message us on WhatsApp and we''ll recommend what fits your goal.')
on conflict (key) do nothing;

-- ---------- 2) القراءة العامة: المفاتيح الجديدة تتضاف للـ view ----------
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
     'cta_title_ar', 'cta_title_en', 'cta_text_ar', 'cta_text_en'
   );

grant select on daily_dose.storefront_settings to anon, authenticated;

-- ---------- 3) الحفظ: المفاتيح الجديدة تتضاف للقائمة المسموحة ----------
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
    'cta_title_ar', 'cta_title_en', 'cta_text_ar', 'cta_text_en'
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
    if v_key = 'email' and v_value <> '' and v_value !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      raise exception 'الإيميل شكله غلط';
    end if;
    if v_key = 'instagram' and v_value <> '' and v_value !~ '^[A-Za-z0-9._]{1,40}$' then
      raise exception 'اسم إنستجرام من غير @ وبدون مسافات';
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
-- التراجع: رجّع الـ view والدالة من 05_web_admin.sql (نفس التعريف
-- من غير مفاتيح القالب)، وامسح المفاتيح الجديدة:
--   delete from daily_dose.web_settings where key in (
--     'store_name_ar','store_name_en','tagline_ar','tagline_en','phone','email','instagram',
--     'address_ar','address_en','hours_ar','hours_en','footer_note_ar','footer_note_en',
--     'trust_1_ar','trust_1_en','trust_2_ar','trust_2_en','trust_3_ar','trust_3_en',
--     'trust_4_ar','trust_4_en','cta_title_ar','cta_title_en','cta_text_ar','cta_text_en');
-- ============================================================
