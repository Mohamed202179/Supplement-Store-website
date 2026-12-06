-- ============================================================
-- 11) حسابات العملاء على الموقع
--     العميل بيسجل بإيميل وباسورد (Supabase Auth)، وله صفحة فيها
--     بياناته وطلباته. الطلب من الموقع بيتسجل باسم صاحبه لو كان داخل.
--     وفيه مفتاح واحد يحدد: الشراء للزوار مسموح ولا لازم حساب.
--     شغّل الملف مرة واحدة في SQL Editor. آمن لو اتشغّل تاني.
-- ============================================================

begin;

-- ---------- 1) جدول بيانات العميل ----------
-- مش بنستخدم daily_dose.customers لأن ده جدول عملاء الـ POS (ديون ومشتريات).
create table if not exists daily_dose.web_customers (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  full_name  text,
  phone      text,
  governorate text,
  city       text,
  address    text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table daily_dose.web_customers enable row level security;
-- مفيش سياسات: القراءة والكتابة كلها من الدوال اللي تحت، مش من الجدول مباشرة.

-- ---------- 2) ربط الطلب بالعميل ----------
alter table daily_dose.web_orders
  add column if not exists customer_user_id uuid references auth.users(id) on delete set null;

create index if not exists web_orders_customer_idx on daily_dose.web_orders (customer_user_id, created_at desc);

-- ---------- 3) مفاتيح المتجر: نضيف حالة الشراء للزوار ----------
-- الحالة الابتدائية: الشراء بحساب. الزوار ممنوعين من أول لحظة.
insert into daily_dose.web_settings (key, value)
values ('guest_checkout', 'off')
on conflict (key) do nothing;

create or replace view daily_dose.storefront_settings as
  select key, value
    from daily_dose.web_settings
   where key in ('shipping_flat','free_shipping_from','instapay_handle','vodafone_cash','whatsapp','guest_checkout');

grant select on daily_dose.storefront_settings to anon, authenticated;

-- ---------- 3ب) الصلاحية بتمشي مع المفتاح ----------
-- لو المفتاح 'off' الأنون مالوش حق ينادي web_place_order خالص،
-- ولو رجّعه المالك لـ 'on' الصلاحية بترجع. الكتلة دي بتخلي الملف
-- آمن لو اتشغّل تاني بعد ما المالك غيّر الوضع.
do $$
begin
  set local search_path = daily_dose, pg_temp;
  if coalesce((select value from daily_dose.web_settings where key = 'guest_checkout'), 'off') = 'on' then
    grant execute on function daily_dose.web_place_order(text, jsonb, jsonb, text, text, text, jsonb) to anon;
  else
    revoke execute on function daily_dose.web_place_order(text, jsonb, jsonb, text, text, text, jsonb) from anon;
  end if;
end;
$$;

-- العميل المسجل لازم يقدر ينادي web_place_order في كل الأحوال،
-- سواء المفتاح 'on' أو 'off'. السطر ده مش بيعتمد على أي إعداد سابق.
grant execute on function daily_dose.web_place_order(text, jsonb, jsonb, text, text, text, jsonb) to authenticated;

-- ---------- 4) إنشاء/قراءة ملف العميل ----------
create or replace function daily_dose.web_customer_ensure()
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_uid  uuid := auth.uid();
  v_meta jsonb;
  v_row  web_customers;
begin
  if v_uid is null then raise exception 'لازم تسجل دخول الأول'; end if;

  select coalesce(raw_user_meta_data, '{}'::jsonb) into v_meta from auth.users where id = v_uid;

  insert into web_customers (user_id, full_name, phone)
  values (v_uid, nullif(btrim(coalesce(v_meta->>'full_name', '')), ''), nullif(btrim(coalesce(v_meta->>'phone', '')), ''))
  on conflict (user_id) do nothing;

  select * into v_row from web_customers where user_id = v_uid;

  return jsonb_build_object(
    'user_id', v_row.user_id,
    'full_name', coalesce(v_row.full_name, ''),
    'phone', coalesce(v_row.phone, ''),
    'governorate', coalesce(v_row.governorate, ''),
    'city', coalesce(v_row.city, ''),
    'address', coalesce(v_row.address, ''),
    'email', (select email from auth.users where id = v_uid)
  );
end;
$$;

create or replace function daily_dose.web_customer_save_profile(
  p_full_name   text,
  p_phone       text,
  p_governorate text,
  p_city        text,
  p_address     text
) returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'لازم تسجل دخول الأول'; end if;
  if length(btrim(coalesce(p_full_name, ''))) < 3 then raise exception 'اكتب الاسم بالكامل'; end if;
  if length(btrim(coalesce(p_phone, ''))) < 10 then raise exception 'رقم الموبايل ناقص'; end if;

  insert into web_customers (user_id, full_name, phone, governorate, city, address, updated_at)
  values (v_uid, btrim(p_full_name), btrim(p_phone), nullif(btrim(coalesce(p_governorate,'')), ''),
          nullif(btrim(coalesce(p_city,'')), ''), nullif(btrim(coalesce(p_address,'')), ''), now())
  on conflict (user_id) do update
    set full_name = excluded.full_name,
        phone = excluded.phone,
        governorate = excluded.governorate,
        city = excluded.city,
        address = excluded.address,
        updated_at = now();

  return web_customer_ensure();
end;
$$;

-- ---------- 5) طلبات العميل ----------
create or replace function daily_dose.web_customer_orders()
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'لازم تسجل دخول الأول'; end if;

  return coalesce((
    select jsonb_agg(o order by o.created_at desc)
      from (
        select wo.id, wo.invoice_number, wo.subtotal, wo.discount, wo.shipping, wo.total,
               wo.state, wo.payment_method, wo.created_at,
               (select jsonb_agg(jsonb_build_object('name', i.name_snapshot, 'qty', i.qty,
                                                    'price', i.unit_price, 'total', i.line_total) order by i.id)
                  from web_order_items i where i.order_id = wo.id) as items
          from web_orders wo
         where wo.customer_user_id = v_uid
         order by wo.created_at desc
         limit 100
      ) o
  ), '[]'::jsonb);
end;
$$;

-- ---------- 6) ربط الطلب اللي لسه اتسجل بصاحبه ----------
-- بيتنادى بعد web_place_order بمفتاح الطلب نفسه، فمحدش يقدر يربط طلب حد تاني.
create or replace function daily_dose.web_customer_attach_order(p_order_id uuid, p_key text)
returns boolean
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then return false; end if;
  if p_order_id is null or coalesce(btrim(p_key), '') = '' then return false; end if;

  update web_orders
     set customer_user_id = v_uid
   where id = p_order_id
     and idempotency_key = btrim(p_key)
     and customer_user_id is null;

  return found;
end;
$$;

-- ---------- 7) مفتاح الشراء للزوار ----------
create or replace function daily_dose.web_checkout_mode()
returns text
language sql
stable
security definer
set search_path = daily_dose, pg_temp
as $$
  select case when coalesce((select value from web_settings where key = 'guest_checkout'), 'on') = 'off'
              then 'account' else 'guest' end;
$$;

-- المالك بس هو اللي بيقلب المفتاح، وبيقلب معاه صلاحية الدالة نفسها،
-- عشان المنع يبقى حقيقي مش مجرد إخفاء في الواجهة.
create or replace function daily_dose.web_admin_set_checkout_mode(p_guest_allowed boolean)
returns text
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;

  insert into web_settings (key, value, updated_at)
  values ('guest_checkout', case when p_guest_allowed then 'on' else 'off' end, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();

  if p_guest_allowed then
    grant execute on function daily_dose.web_place_order(text, jsonb, jsonb, text, text, text, jsonb) to anon;
  else
    revoke execute on function daily_dose.web_place_order(text, jsonb, jsonb, text, text, text, jsonb) from anon;
  end if;

  return web_checkout_mode();
end;
$$;

-- ---------- 8) الصلاحيات ----------
revoke all on function daily_dose.web_customer_ensure() from public, anon;
revoke all on function daily_dose.web_customer_save_profile(text, text, text, text, text) from public, anon;
revoke all on function daily_dose.web_customer_orders() from public, anon;
revoke all on function daily_dose.web_customer_attach_order(uuid, text) from public, anon;
revoke all on function daily_dose.web_admin_set_checkout_mode(boolean) from public, anon;

grant execute on function daily_dose.web_customer_ensure() to authenticated;
grant execute on function daily_dose.web_customer_save_profile(text, text, text, text, text) to authenticated;
grant execute on function daily_dose.web_customer_orders() to authenticated;
grant execute on function daily_dose.web_customer_attach_order(uuid, text) to authenticated;
grant execute on function daily_dose.web_admin_set_checkout_mode(boolean) to authenticated;

revoke all on function daily_dose.web_checkout_mode() from public;
grant execute on function daily_dose.web_checkout_mode() to anon, authenticated;

commit;

-- ---------- تأكيد بعد التشغيل (اختياري) ----------
-- select daily_dose.web_checkout_mode();
-- select count(*) from daily_dose.web_customers;

-- ============================================================
-- الرجوع (Rollback) — شيل علامات التعليق وشغّل.
-- ============================================================
-- begin;
-- drop function if exists daily_dose.web_admin_set_checkout_mode(boolean);
-- drop function if exists daily_dose.web_checkout_mode();
-- drop function if exists daily_dose.web_customer_attach_order(uuid, text);
-- drop function if exists daily_dose.web_customer_orders();
-- drop function if exists daily_dose.web_customer_save_profile(text, text, text, text, text);
-- drop function if exists daily_dose.web_customer_ensure();
-- drop index if exists daily_dose.web_orders_customer_idx;
-- alter table daily_dose.web_orders drop column if exists customer_user_id;
-- delete from daily_dose.web_settings where key = 'guest_checkout';
-- drop table if exists daily_dose.web_customers;
-- grant execute on function daily_dose.web_place_order(text, jsonb, jsonb, text, text, text, jsonb) to anon;
-- -- صلاحية العميل المسجل بتفضل زي ما هي، مش جزء من الرجوع.
-- commit;
