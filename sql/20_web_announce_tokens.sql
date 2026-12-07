-- ============================================================
-- Daily Dose — نصوص الشريط المتحرك رجعت رموز مش رقم متجمّد بين قوسين
--
-- المشكلة: النص المحفوظ بقى «شحن مجاني للطلبات فوق {٣٠٠٠} ج.م» و«Free shipping
-- over LE {3000}». الرقم اتكتب جوه القوسين، فالشريط بيطبع القوسين زي ما هما،
-- والنص اتجمّد على ٣٠٠٠ — أي تعديل بعد كده في «شحن مجاني بدءًا من» مش هيوصله.
--
-- الحل: الملف ده بيرجّع الرقم اللي بين قوسين لرمزه — {free} لحد الشحن المجاني
-- و{flat} لسعر الشحن — بس لو الرقم ده هو نفس الرقم المحفوظ في الإعدادات.
-- المقارنة بتفهم الأرقام العربية (٣٠٠٠) والفواصل (٣٬٠٠٠ / 3,000)، فمش بتعتمد
-- على شكل الرقم اللي اتكتب.
--
-- الملف ده بيغيّر نصين بس (announce_ar وannounce_en)، ومش بيلمس أي رقم شحن
-- ومش بيحذف أي صف ومش بيغيّر أي مفتاح تاني. آمن لو اتشغّل أكتر من مرة: بعد أول
-- مرة مفيش قوسين فيهم رقم، فالدورة التانية مش بتلاقي حاجة تعملها.
-- التراجع في آخر الملف.
-- ============================================================

set search_path to daily_dose, pg_temp;

begin;

do $$
declare
  v_free   numeric;
  v_flat   numeric;
  r        record;
  m        text[];
  v_inner  text;
  v_digits text;
  v_text   text;
  v_fixed  int := 0;
begin
  select nullif(btrim(value), '')::numeric into v_free
    from web_settings where key = 'free_shipping_from';
  select nullif(btrim(value), '')::numeric into v_flat
    from web_settings where key = 'shipping_flat';

  for r in
    select key, value from web_settings
     where key in ('announce_ar', 'announce_en')
       and value like '%{%'
  loop
    v_text := r.value;

    -- كل رقم محصور بين قوسين في النص
    for m in select regexp_matches(r.value, '\{([^{}]{1,24})\}', 'g') loop
      v_inner := btrim(m[1]);
      -- أرقام عربية ← لاتينية، وبعدين نشيل الفواصل
      v_digits := translate(v_inner, '٠١٢٣٤٥٦٧٨٩', '0123456789');
      v_digits := regexp_replace(v_digits, '[[:space:],٬]', '', 'g');
      v_digits := replace(v_digits, '٫', '.');

      continue when v_digits !~ '^[0-9]+(\.[0-9]+)?$';

      if v_free is not null and v_digits::numeric = v_free then
        v_text := replace(v_text, '{' || m[1] || '}', '{free}');
      elsif v_flat is not null and v_digits::numeric = v_flat then
        v_text := replace(v_text, '{' || m[1] || '}', '{flat}');
      end if;
    end loop;

    if v_text <> r.value then
      update web_settings set value = v_text, updated_at = now() where key = r.key;
      v_fixed := v_fixed + 1;
      raise notice 'الشريط %: الرقم اللي كان بين قوسين رجع رمز', r.key;
    end if;
  end loop;

  raise notice 'نصوص الشريط اللي اتصلحت: % من 2', v_fixed;
end $$;

commit;

-- للتأكد:
--   select key, value from daily_dose.web_settings where key in ('announce_ar', 'announce_en');
-- المتوقع: «شحن مجاني للطلبات فوق {free} ج.م • ...» و«Free shipping over LE {free} • ...»

-- ============================================================
-- التراجع (بيرجّع الرقم مكتوب جوه القوسين زي ما كان)
-- ============================================================
-- update daily_dose.web_settings
--    set value = replace(value, '{free}', '{' || (select value from daily_dose.web_settings where key = 'free_shipping_from') || '}'),
--        updated_at = now()
--  where key = 'announce_en'
--    and value like '%{free}%';
--
-- update daily_dose.web_settings
--    set value = replace(value, '{free}', '{٣٠٠٠}'), updated_at = now()
--  where key = 'announce_ar'
--    and value like '%{free}%';
