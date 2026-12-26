-- سياسة الخصوصية: الصفحة بقت موجودة في الكود (app/[lang]/privacy) وبنص افتراضي في
-- lib/pageDefaults.ts، فمفيش حاجة لازم تتشغّل عشان تظهر. الملف ده اختياري: لو المالك
-- عايز يعدّل نص السياسة من لوحة التحكم بدل الكود، شغّله مرة واحدة في Supabase.
-- من غيره أي محاولة لحفظ صف slug = 'privacy' هترفض بسبب الـ check constraint.
alter table daily_dose.web_pages drop constraint if exists web_pages_slug_check;
alter table daily_dose.web_pages
  add constraint web_pages_slug_check
  check (slug in ('about', 'returns', 'terms', 'shipping', 'faq', 'contact', 'privacy'));

-- للرجوع: شيل 'privacy' من الليستة فوق (بعد ما تمسح الصف لو اتحفظ).
