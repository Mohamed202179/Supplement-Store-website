-- ============================================================
-- Daily Dose — تشغيل طرق الدفع التلاتة
--
-- المالك قال: «افتح الدفع لكل الطرق / انستا باي و فودافون كاش و دفع عند الاستلام
-- و حاليا مفيش رسوم زياده في الدفع عند الاستلام».
--
-- الملف ده بيفعّل المفاتيح التلاتة اللي صفحة الدفع بتقرا منها:
--   ui_pay_instapay       إنستا باي (تحويل على الرقم المسجل في instapay_handle)
--   ui_pay_vodafone_cash  فودافون كاش (تحويل على الرقم المسجل في vodafone_cash)
--   ui_pay_cod            الدفع عند الاستلام
-- أرقام التحويل بتتقري من إعدادات المتجر نفسها (instapay_handle / vodafone_cash)
-- ومش مكتوبة هنا. مفيش رسوم على الدفع عند الاستلام، فمفيش أي مفتاح رسوم ومفيش
-- تغيير في حساب الإجمالي.
--
-- آمن لو اتشغّل أكتر من مرة، وبيدمج مع الإعدادات الموجودة مش بيستبدلها.
-- التراجع: شغّل نفس الملف بعد ما تغيّر 'on' لـ 'off' تحت.
-- ============================================================

set search_path to daily_dose, pg_temp;

begin;

insert into daily_dose.web_settings (key, value, updated_at)
values
  ('ui_pay_instapay',      'on', now()),
  ('ui_pay_vodafone_cash', 'on', now()),
  ('ui_pay_cod',           'on', now())
on conflict (key) do update
   set value = excluded.value,
       updated_at = now();

commit;

-- للتأكد بعد التشغيل
select key, value
  from daily_dose.web_settings
 where key in ('ui_pay_instapay', 'ui_pay_vodafone_cash', 'ui_pay_cod', 'instapay_handle', 'vodafone_cash')
 order by key;
