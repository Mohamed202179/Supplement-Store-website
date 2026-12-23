-- ============================================================
-- Daily Dose — كلام صحيح عن الدفع في الشريط وفي الأسئلة الشائعة
--
-- المالك فعّل التلات طرق (إنستا باي، فودافون كاش، الدفع عند الاستلام)، والكلام
-- القديم كان بيقول إن الدفع «قريبًا» — وده بقى غلط على الموقع.
-- الملف ده بيغيّر ٤ نصوص بس، ومش بيلمس أي حاجة تانية:
--   1) announce_ar / announce_en  (شريط الإعلان فوق)
--   2) فقرة الدفع في body_ar و body_en لصفحة الأسئلة الشائعة
-- مفيش أي وعد بفيزا أو محفظة إلكترونية — دي مش موجودة.
--
-- آمن لو اتشغّل أكتر من مرة.
-- التراجع: رجّع النص القديم بنفس الطريقة.
-- ============================================================

set search_path to daily_dose, pg_temp;

begin;

-- ---------- 1) شريط الإعلان ----------
insert into daily_dose.web_settings (key, value, updated_at)
values
  ('announce_ar', 'شحن مجاني للطلبات فوق {free} ج.م • الدفع عند الاستلام متاح الآن • تحويل إنستا باي وفودافون كاش', now()),
  ('announce_en', 'Free shipping over LE {free} • Cash on delivery available now • InstaPay and Vodafone Cash transfers', now())
on conflict (key) do update
   set value = excluded.value,
       updated_at = now();

-- ---------- 2) فقرة الدفع في الأسئلة الشائعة ----------
update daily_dose.web_pages
   set body_ar = replace(
         body_ar,
         'طرق الدفع لسه بتتحدد وهنعلنها قريب.',
         'أيوه، الدفع عند الاستلام متاح. وكذلك تقدر تحوّل على إنستا باي أو فودافون كاش، والأرقام بتظهرلك في صفحة الدفع.'
       ),
       body_en = replace(
         body_en,
         'Payment methods are still being decided and will be announced soon.',
         'Yes. Cash on delivery is available, and you can also transfer via InstaPay or Vodafone Cash — the numbers are shown on the checkout page.'
       )
 where slug = 'faq';

commit;

-- للتأكد بعد التشغيل
select key, value from daily_dose.web_settings where key in ('announce_ar', 'announce_en');
select slug, body_ar, body_en from daily_dose.web_pages where slug = 'faq';
