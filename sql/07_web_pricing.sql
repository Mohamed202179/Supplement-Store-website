-- ============================================================
-- Daily Dose — طبقة الأسعار على الموقع
-- عروض (تخفيض على سعر منتج) + كوبونات + باكدجات
--
-- شغّل الملف ده بعد 06_web_products.sql. آمن لو اتشغّل أكتر من مرة.
--
-- القاعدة:
--   * المنتج نفسه هو صف الـ POS (الاسم، الصورة، السعر الأساسي) — محدش بيلمسه هنا.
--   * العروض والكوبونات والباكدجات بتاعة الموقع بس ومش بتغيّر كتالوج الـ POS.
--   * الطلب بيوصل الـ POS بالسعر اللي اتدفع فعلًا، والفرق بينه وبين سعر القايمة
--     بيتسجل في sales.discount، ففاتورة الكاشير والتقارير بتطابق الفلوس.
--   * الربح = إجمالي الربح بعد سعر الموقع - الخصم (كوبون + توفير الباكدج).
--   * الباكدج بينزّل مخزون كل مكوّن بكميته في الباكدج، زي أي فاتورة عادية.
-- ============================================================

create schema if not exists daily_dose;

-- ---------- 1) العروض: تخفيض على منتج ----------
create table if not exists daily_dose.web_offers (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references daily_dose.products(id) on delete cascade,
  kind       text not null check (kind in ('percent', 'amount')),
  value      numeric(12,2) not null check (value > 0),
  starts_at  timestamptz,
  ends_at    timestamptz,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100)
);
create index if not exists web_offers_product_idx on daily_dose.web_offers (product_id);

-- ---------- 2) الكوبونات ----------
create table if not exists daily_dose.web_coupons (
  code       text primary key,
  kind       text not null check (kind in ('percent', 'amount')),
  value      numeric(12,2) not null check (value > 0),
  min_total  numeric(12,2) not null default 0 check (min_total >= 0),
  max_uses   int,
  used_count int not null default 0 check (used_count >= 0),
  starts_at  timestamptz,
  ends_at    timestamptz,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100)
);

-- ---------- 3) الباكدجات ----------
create table if not exists daily_dose.web_bundles (
  id         uuid primary key default gen_random_uuid(),
  name_ar    text not null default '',
  name_en    text not null default '',
  image_url  text,
  price      numeric(12,2) not null check (price > 0),
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists daily_dose.web_bundle_items (
  bundle_id  uuid not null references daily_dose.web_bundles(id) on delete cascade,
  product_id uuid not null references daily_dose.products(id) on delete cascade,
  qty        numeric(12,2) not null check (qty > 0),
  primary key (bundle_id, product_id)
);

alter table daily_dose.web_offers       enable row level security;
alter table daily_dose.web_coupons      enable row level security;
alter table daily_dose.web_bundles      enable row level security;
alter table daily_dose.web_bundle_items enable row level security;

-- ---------- 4) أسعار الموقع للقراءة العامة ----------
-- سعر الموقع = سعر القايمة ناقص أحسن عرض ساري (الأكبر في التخفيض).
create or replace view daily_dose.storefront_prices as
select p.id as product_id,
       p.selling_price as base_price,
       greatest(0, p.selling_price - coalesce(o.cut, 0)) as site_price,
       coalesce(o.cut, 0) > 0 as on_offer
  from daily_dose.products p
  left join lateral (
    select max(case when w.kind = 'percent' then round(p.selling_price * w.value / 100, 2) else w.value end) as cut
      from daily_dose.web_offers w
     where w.product_id = p.id
       and w.is_active
       and (w.starts_at is null or w.starts_at <= now())
       and (w.ends_at   is null or w.ends_at   >= now())
  ) o on true
 where p.is_active;

grant select on daily_dose.storefront_prices to anon, authenticated;

create or replace view daily_dose.storefront_bundles as
select b.id, b.name_ar, b.name_en, b.image_url, b.price,
       coalesce((
         select jsonb_agg(jsonb_build_object(
                  'product_id', bi.product_id,
                  'name', coalesce(g.name, p.name),
                  'qty', bi.qty,
                  'image_url', coalesce(p.image_url, g.image_url))
                order by coalesce(g.name, p.name))
           from daily_dose.web_bundle_items bi
           join daily_dose.products p on p.id = bi.product_id
           left join daily_dose.product_groups g on g.id = p.group_id
          where bi.bundle_id = b.id), '[]'::jsonb) as items
  from daily_dose.web_bundles b
 where b.is_active;

grant select on daily_dose.storefront_bundles to anon, authenticated;

-- ---------- 5) فحص كوبون قبل الطلب (للعرض في السلة) ----------
create or replace function daily_dose.web_coupon_check(p_code text, p_subtotal numeric)
returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  c     record;
  v_dis numeric := 0;
begin
  select * into c from web_coupons where code = upper(btrim(coalesce(p_code, '')));
  if not found then raise exception 'الكوبون غير صحيح'; end if;
  if not c.is_active then raise exception 'الكوبون متوقف'; end if;
  if c.starts_at is not null and c.starts_at > now() then raise exception 'الكوبون لسه مفتحش'; end if;
  if c.ends_at is not null and c.ends_at < now() then raise exception 'الكوبون انتهى'; end if;
  if c.max_uses is not null and c.used_count >= c.max_uses then raise exception 'الكوبون خلص'; end if;
  if coalesce(p_subtotal, 0) < c.min_total then
    raise exception 'الكوبون للطلبات من % ج.م', c.min_total;
  end if;

  v_dis := case when c.kind = 'percent' then round(coalesce(p_subtotal,0) * c.value / 100, 2) else c.value end;
  v_dis := least(v_dis, coalesce(p_subtotal, 0));

  return jsonb_build_object('code', c.code, 'discount', v_dis);
end;
$$;

revoke all on function daily_dose.web_coupon_check(text, numeric) from public;
grant execute on function daily_dose.web_coupon_check(text, numeric) to anon, authenticated;

-- ---------- 6) web_orders: عمود الخصم ----------
alter table daily_dose.web_orders add column if not exists discount numeric(12,2) not null default 0 check (discount >= 0);
alter table daily_dose.web_orders add column if not exists coupon_code text;

-- ---------- 7) وضع الطلب: سعر الموقع + كوبون + باكدج ----------
drop function if exists daily_dose.web_place_order(text, jsonb, jsonb, text, text);

create or replace function daily_dose.web_place_order(
  p_key               text,
  p_customer          jsonb,
  p_items             jsonb,
  p_payment_method    text,
  p_payment_reference text default null,
  p_coupon            text default null,
  p_bundles           jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = daily_dose, pg_temp
as $$
declare
  v_name      text;
  v_phone     text;
  v_gov       text;
  v_city      text;
  v_address   text;
  v_notes     text;
  v_agg       record;
  v_bundle    record;
  v_prod      record;
  v_full_name text;
  v_price     numeric;          -- سعر الموقع للوحدة
  v_subtotal  numeric := 0;     -- مجموع البنود بأسعار الموقع
  v_gross     numeric := 0;     -- ربح البنود بأسعار الموقع
  v_bundle_save numeric := 0;   -- توفير الباكدجات
  v_coupon_dis  numeric := 0;   -- خصم الكوبون
  v_discount  numeric := 0;
  v_ship_flat numeric := 60;
  v_free_from numeric := 1500;
  v_shipping  numeric := 0;
  v_total     numeric := 0;
  v_sale_id   uuid;
  v_invoice   int;
  v_order_id  uuid;
  v_state     text;
  v_new_stock numeric;
  v_row       record;
  v_code      text;
  v_cpn       record;
  v_lines     jsonb := '[]'::jsonb;   -- بنود مجمّعة (منتج + كمية)
  v_bundle_base numeric;
  v_bundle_paid numeric;
begin
  if p_key is null or length(btrim(p_key)) < 8 then
    raise exception 'مفتاح الطلب غير صحيح';
  end if;

  select * into v_row from web_orders where idempotency_key = btrim(p_key);
  if found then
    return jsonb_build_object('order_id', v_row.id, 'invoice_number', v_row.invoice_number,
                              'total', v_row.total, 'discount', coalesce(v_row.discount, 0),
                              'state', v_row.state, 'duplicate', true);
  end if;

  -- بيانات العميل
  v_name    := nullif(btrim(coalesce(p_customer->>'name','')), '');
  v_phone   := regexp_replace(coalesce(p_customer->>'phone',''), '\D', '', 'g');
  v_gov     := nullif(btrim(coalesce(p_customer->>'governorate','')), '');
  v_city    := nullif(btrim(coalesce(p_customer->>'city','')), '');
  v_address := nullif(btrim(coalesce(p_customer->>'address','')), '');
  v_notes   := nullif(btrim(coalesce(p_customer->>'notes','')), '');

  if v_name is null or length(v_name) < 3 then raise exception 'اكتب الاسم بالكامل'; end if;
  if v_phone is null or length(v_phone) < 10 or length(v_phone) > 15 then raise exception 'رقم الموبايل غير صحيح'; end if;
  if v_gov is null then raise exception 'اختار المحافظة'; end if;
  if v_address is null or length(v_address) < 6 then raise exception 'اكتب العنوان بالتفصيل'; end if;

  if p_payment_method is null or p_payment_method not in ('instapay','vodafone_cash','cod') then
    raise exception 'طريقة دفع غير صحيحة';
  end if;

  if (p_items is null or jsonb_typeof(p_items) <> 'array') then
    raise exception 'السلة فاضية';
  end if;
  if (p_bundles is null or jsonb_typeof(p_bundles) <> 'array') then
    p_bundles := '[]'::jsonb;
  end if;
  -- السلة ممكن تكون باكدج لوحده
  if jsonb_array_length(p_items) = 0 and jsonb_array_length(p_bundles) = 0 then
    raise exception 'السلة فاضية';
  end if;
  if jsonb_array_length(p_items) > 50 or jsonb_array_length(p_bundles) > 20 then raise exception 'عدد الأصناف كبير'; end if;

  -- الباكدجات: تتحول لبنود مكوّنات، والتوفير بيتحسب على الخصم
  if p_bundles is not null and jsonb_typeof(p_bundles) = 'array' then
    for v_bundle in
      select (e->>'bundle_id')::uuid as bundle_id, sum((e->>'qty')::numeric) as qty
        from jsonb_array_elements(p_bundles) e
       group by 1
    loop
      if v_bundle.bundle_id is null then raise exception 'باكدج غير صحيح'; end if;
      if v_bundle.qty is null or v_bundle.qty <= 0 or v_bundle.qty > 10 then raise exception 'كمية الباكدج غير صحيحة'; end if;

      select b.id, b.price into v_prod from web_bundles b where b.id = v_bundle.bundle_id and b.is_active;
      if not found then raise exception 'الباكدج غير متاح'; end if;
      v_bundle_paid := v_prod.price * v_bundle.qty;

      -- سعر مكوّنات الباكدج لوحدها (بأسعار الموقع) عشان نحسب التوفير
      select coalesce(sum(coalesce(sp.site_price, p.selling_price) * bi.qty), 0) into v_bundle_base
        from web_bundle_items bi
        join products p on p.id = bi.product_id
        left join storefront_prices sp on sp.product_id = bi.product_id
       where bi.bundle_id = v_bundle.bundle_id;
      if v_bundle_base <= 0 then raise exception 'الباكدج فاضي'; end if;

      v_bundle_save := v_bundle_save + greatest(0, v_bundle_base - v_prod.price) * v_bundle.qty;

      -- بنود المكوّنات
      for v_prod in
        select bi.product_id, bi.qty * v_bundle.qty as qty
          from web_bundle_items bi
         where bi.bundle_id = v_bundle.bundle_id
      loop
        v_lines := v_lines || jsonb_build_array(jsonb_build_object('product_id', v_prod.product_id, 'qty', v_prod.qty));
      end loop;
    end loop;
  end if;

  -- بنود السلة العادية
  for v_agg in select (e->>'product_id')::uuid as product_id, sum((e->>'qty')::numeric) as qty
                 from jsonb_array_elements(p_items) e group by 1
  loop
    v_lines := v_lines || jsonb_build_array(jsonb_build_object('product_id', v_agg.product_id, 'qty', v_agg.qty));
  end loop;

  -- تجميع كل البنود في صف واحد لكل منتج، بترتيب ثابت لقفل الصفوف
  for v_agg in
    select (e->>'product_id')::uuid as product_id, sum((e->>'qty')::numeric) as qty
      from jsonb_array_elements(v_lines) e
     group by 1
     order by 1
  loop
    if v_agg.product_id is null then raise exception 'منتج غير صحيح'; end if;
    if v_agg.qty is null or v_agg.qty <= 0 or v_agg.qty > 200 then raise exception 'كمية غير صحيحة'; end if;

    select p.id, p.name, p.flavor, p.size, p.selling_price, p.purchase_price,
           p.current_stock, p.is_active, g.name as group_name
      into v_prod
      from products p
      left join product_groups g on g.id = p.group_id
     where p.id = v_agg.product_id
     for update of p;

    if not found then raise exception 'منتج غير موجود'; end if;
    if not v_prod.is_active then raise exception 'المنتج "%" غير متاح حاليًا', v_prod.name; end if;

    v_full_name := case
      when v_prod.group_name is null then v_prod.name
      else v_prod.group_name || coalesce(
             ' — ' || nullif(concat_ws(' ', nullif(v_prod.flavor,''), nullif(v_prod.size,'')), ''), '')
    end;

    if v_agg.qty > v_prod.current_stock then
      raise exception 'الكمية المطلوبة من "%" غير متوفرة (المتاح %)', v_full_name, v_prod.current_stock;
    end if;

    -- سعر الموقع (بعد العرض لو فيه عرض ساري)
    select coalesce(sp.site_price, v_prod.selling_price) into v_price
      from (select 1) x
      left join storefront_prices sp on sp.product_id = v_prod.id;

    v_subtotal := v_subtotal + v_price * v_agg.qty;
    v_gross    := v_gross + (v_price - v_prod.purchase_price) * v_agg.qty;
  end loop;

  -- الكوبون
  v_code := nullif(upper(btrim(coalesce(p_coupon, ''))), '');
  if v_code is not null then
    select * into v_cpn from web_coupons where code = v_code for update;
    if not found then raise exception 'الكوبون غير صحيح'; end if;
    if not v_cpn.is_active then raise exception 'الكوبون متوقف'; end if;
    if v_cpn.starts_at is not null and v_cpn.starts_at > now() then raise exception 'الكوبون لسه مفتحش'; end if;
    if v_cpn.ends_at is not null and v_cpn.ends_at < now() then raise exception 'الكوبون انتهى'; end if;
    if v_cpn.max_uses is not null and v_cpn.used_count >= v_cpn.max_uses then raise exception 'الكوبون خلص'; end if;
    if v_subtotal < v_cpn.min_total then raise exception 'الكوبون للطلبات من % ج.م', v_cpn.min_total; end if;

    v_coupon_dis := case when v_cpn.kind = 'percent' then round(v_subtotal * v_cpn.value / 100, 2) else v_cpn.value end;
    v_coupon_dis := least(v_coupon_dis, v_subtotal);
  end if;

  v_discount := least(v_subtotal, v_bundle_save + v_coupon_dis);

  -- الشحن من إعدادات المتجر (بيتحسب على الصافي قبل الشحن)
  select coalesce(nullif(value,'')::numeric, 60)   into v_ship_flat from web_settings where key = 'shipping_flat';
  select coalesce(nullif(value,'')::numeric, 1500) into v_free_from from web_settings where key = 'free_shipping_from';
  v_shipping := case when (v_subtotal - v_discount) >= v_free_from then 0 else coalesce(v_ship_flat, 60) end;
  v_total    := v_subtotal - v_discount + v_shipping;

  -- فاتورة بيع في نفس قاعدة الـ POS: المخزون ينقص، الخصم على الفاتورة، والربح صافي بعد الخصم
  insert into sales (customer_name_snapshot, subtotal, discount, total,
                     paid_amount, remaining_amount, payment_status, profit, created_at, payment_method)
  values (v_name, v_subtotal, v_discount, v_total, 0, v_total, 'unpaid',
          v_gross - v_discount, now(), null)
  returning id, invoice_number into v_sale_id, v_invoice;

  v_state := case when p_payment_method = 'cod' then 'new' else 'awaiting_transfer' end;

  insert into web_orders (idempotency_key, sale_id, invoice_number, customer_name, phone, governorate,
                          city, address, notes, payment_method, payment_reference,
                          subtotal, discount, coupon_code, shipping, total, state)
  values (btrim(p_key), v_sale_id, v_invoice, v_name, v_phone, v_gov,
          v_city, v_address, v_notes, p_payment_method,
          nullif(btrim(coalesce(p_payment_reference,'')), ''),
          v_subtotal, v_discount, v_code, v_shipping, v_total, v_state)
  returning id into v_order_id;

  -- بنود الفاتورة + خصم المخزون + بنود الطلب
  for v_agg in
    select (e->>'product_id')::uuid as product_id, sum((e->>'qty')::numeric) as qty
      from jsonb_array_elements(v_lines) e
     group by 1
     order by 1
  loop
    select p.id, p.name, p.flavor, p.size, p.selling_price, p.purchase_price, p.current_stock,
           g.name as group_name
      into v_prod
      from products p
      left join product_groups g on g.id = p.group_id
     where p.id = v_agg.product_id;

    v_full_name := case
      when v_prod.group_name is null then v_prod.name
      else v_prod.group_name || coalesce(
             ' — ' || nullif(concat_ws(' ', nullif(v_prod.flavor,''), nullif(v_prod.size,'')), ''), '')
    end;

    select coalesce(sp.site_price, v_prod.selling_price) into v_price
      from (select 1) x
      left join storefront_prices sp on sp.product_id = v_prod.id;

    insert into sale_items (sale_id, product_id, product_name_snapshot, quantity, unit_price, unit_cost, line_total)
    values (v_sale_id, v_prod.id, v_full_name, v_agg.qty, v_price, v_prod.purchase_price,
            v_price * v_agg.qty);

    update products set current_stock = current_stock - v_agg.qty
     where id = v_prod.id
     returning current_stock into v_new_stock;

    insert into stock_movements (product_id, type, quantity, reference, previous_stock, new_stock, created_at)
    values (v_prod.id, 'sale', -v_agg.qty, 'طلب موقع رقم ' || v_invoice,
            v_new_stock + v_agg.qty, v_new_stock, now());

    insert into web_order_items (order_id, product_id, name_snapshot, qty, unit_price, line_total)
    values (v_order_id, v_prod.id, v_full_name, v_agg.qty, v_price, v_price * v_agg.qty);
  end loop;

  -- استهلاك الكوبون
  if v_code is not null then
    update web_coupons set used_count = used_count + 1 where code = v_code;
  end if;

  return jsonb_build_object('order_id', v_order_id, 'invoice_number', v_invoice,
                            'subtotal', v_subtotal, 'discount', v_discount, 'shipping', v_shipping,
                            'total', v_total, 'state', v_state, 'duplicate', false);
exception
  when unique_violation then
    select * into v_row from web_orders where idempotency_key = btrim(p_key);
    if found then
      return jsonb_build_object('order_id', v_row.id, 'invoice_number', v_row.invoice_number,
                                'total', v_row.total, 'discount', coalesce(v_row.discount, 0),
                                'state', v_row.state, 'duplicate', true);
    end if;
    raise;
end;
$$;

revoke all on function daily_dose.web_place_order(text, jsonb, jsonb, text, text, text, jsonb) from public;
grant execute on function daily_dose.web_place_order(text, jsonb, jsonb, text, text, text, jsonb) to anon, authenticated;

-- ============================================================
-- التراجع:
--   drop function if exists daily_dose.web_place_order(text, jsonb, jsonb, text, text, text, jsonb);
--   -- وبعدين ترجّع web_place_order القديم من 02_web_orders.sql
--   drop function if exists daily_dose.web_coupon_check(text, numeric);
--   drop view if exists daily_dose.storefront_bundles;
--   drop view if exists daily_dose.storefront_prices;
--   drop table if exists daily_dose.web_bundle_items;
--   drop table if exists daily_dose.web_bundles;
--   drop table if exists daily_dose.web_coupons;
--   drop table if exists daily_dose.web_offers;
--   alter table daily_dose.web_orders drop column if exists coupon_code;
--   alter table daily_dose.web_orders drop column if exists discount;
-- ============================================================
