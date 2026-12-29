-- قفل فحص الكوبون على السيرفر بس.
-- يتشغّل بعد خطوتين بالترتيب:
-- 1) إضافة SUPABASE_SECRET_KEY في Vercel (من Supabase > API Keys > Secret keys)
--    وإعادة النشر، والتأكد إن فحص الكوبون شغال على الموقع.
-- 2) لصق الملف ده في Supabase SQL Editor وتشغيله.
-- قبل الخطوة الأولى ما يتشغّلش، عشان فحص الكوبون ما يتكسرش.
-- التراجع: grant execute ... to anon, authenticated;
begin;

revoke execute on function daily_dose.web_coupon_check(text, numeric) from public, anon, authenticated;

select has_function_privilege('anon', 'daily_dose.web_coupon_check(text,numeric)', 'execute') as anon_can_check_coupon,
       has_function_privilege('authenticated', 'daily_dose.web_coupon_check(text,numeric)', 'execute') as authenticated_can_check_coupon;

commit;
