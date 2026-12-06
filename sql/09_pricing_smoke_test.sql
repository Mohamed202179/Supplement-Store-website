-- ============================================================
-- Daily Dose — اختبار طبقة الأسعار (07)
--
-- شغّل الملف ده بعد 07_web_pricing.sql، مرة واحدة، في SQL Editor.
-- كله جوه transaction واحدة وبيترجع rollback في الآخر:
-- مفيش طلب ولا خصم ولا حركة مخزون بتتسجّل، والمخزون بيرجع زي ما كان.
--
-- بيختبر: طلب عادي، طلب تحت عرض، طلب بكوبون، طلب باكدج،
--          مفتاح مكرر، وطلب أكبر من المخزون.
-- وبيتحقق من: الخصم، الإجمالي، حركة المخزون، والربح.
--
-- لو ظهر "نجح" في الآخر يبقى الحسابات مظبوطة.
-- ============================================================

begin;

do $$
declare
  v_p1        uuid;
  v_p2        uuid;
  v_p1_price  numeric;
  v_p2_price  numeric;
  v_p1_cost   numeric;
  v_p2_cost   numeric;
  v_p1_stock  numeric;
  v_p2_stock  numeric;
  v_flat      numeric;
  v_free_from numeric;
  v_offer     uuid;
  v_bundle    uuid;
  v_key       text;
  v_res       jsonb;
  v_order     record;
  v_sale      record;
  v_exp_sub   numeric;
  v_exp_dis   numeric;
  v_exp_ship  numeric;
  v_exp_total numeric;
  v_exp_prof  numeric;
  v_qty       numeric;
  v_unit      numeric;
  v_new_stock numeric;
  v_cut       numeric;
  v_fail      int := 0;

begin
  -- كل الأسماء غير المؤهلة تتحل على سكيما daily_dose مش public
  set local search_path = daily_dose, pg_temp;

  -- ---------- منتجات الاختبار ----------
  select id, selling_price, purchase_price, current_stock
    into v_p1, v_p1_price, v_p1_cost, v_p1_stock
    from products where is_active and current_stock >= 10 order by id limit 1;

  select id, selling_price, purchase_price, current_stock
    into v_p2, v_p2_price, v_p2_cost, v_p2_stock
    from products where is_active and current_stock >= 10 and id <> v_p1 order by id limit 1;

  if v_p1 is null or v_p2 is null then
    raise exception 'محتاج منتجين متاحين ومخزونهم 10 على الأقل عشان الاختبار يشتغل';
  end if;

  select coalesce(nullif(value,'')::numeric, 60)   into v_flat      from web_settings where key = 'shipping_flat';
  select coalesce(nullif(value,'')::numeric, 1500) into v_free_from from web_settings where key = 'free_shipping_from';

  raise notice 'منتج 1: % (سعر %, مخزون %)', v_p1, v_p1_price, v_p1_stock;
  raise notice 'منتج 2: % (سعر %, مخزون %)', v_p2, v_p2_price, v_p2_stock;

  -- ============================================================
  -- 1) طلب عادي: بدون عرض ولا كوبون
  -- ============================================================
  v_key := 'smoke-plain-' || replace(gen_random_uuid()::text, '-', '');
  v_res := web_place_order(
    v_key,
    jsonb_build_object('name','عميل اختبار','phone','01000000001','governorate','القاهرة','city','مدينة نصر','address','شارع الاختبار 1'),
    jsonb_build_array(jsonb_build_object('product_id', v_p1, 'qty', 2)),
    'cod', null, null, '[]'::jsonb
  );

  v_exp_sub   := v_p1_price * 2;
  v_exp_dis   := 0;
  v_exp_ship  := case when v_exp_sub >= v_free_from then 0 else v_flat end;
  v_exp_total := v_exp_sub - v_exp_dis + v_exp_ship;
  v_exp_prof  := (v_p1_price - v_p1_cost) * 2;

  select * into v_order from web_orders where idempotency_key = v_key;
  select * into v_sale  from sales where id = v_order.sale_id;

  if abs(v_order.subtotal - v_exp_sub) > 0.01 then raise exception 'طلب عادي: subtotal غلط (%) بدل %', v_order.subtotal, v_exp_sub; end if;
  if abs(v_order.discount - v_exp_dis) > 0.01 then raise exception 'طلب عادي: discount غلط (%)', v_order.discount; end if;
  if abs(v_order.total - v_exp_total) > 0.01 then raise exception 'طلب عادي: total غلط (%) بدل %', v_order.total, v_exp_total; end if;
  if abs(v_sale.profit - v_exp_prof) > 0.01 then raise exception 'طلب عادي: profit غلط (%) بدل %', v_sale.profit, v_exp_prof; end if;

  select current_stock into v_new_stock from products where id = v_p1;
  if abs(v_new_stock - (v_p1_stock - 2)) > 0.01 then raise exception 'طلب عادي: المخزون غلط (%)', v_new_stock; end if;
  raise notice '1) طلب عادي: تمام — إجمالي %, ربح %, مخزون %', v_order.total, v_sale.profit, v_new_stock;

  -- ============================================================
  -- 2) طلب تحت عرض 10%
  -- ============================================================
  insert into web_offers (product_id, kind, value) values (v_p2, 'percent', 10) returning id into v_offer;
  v_cut := round(v_p2_price * 10 / 100, 2);

  v_key := 'smoke-offer-' || replace(gen_random_uuid()::text, '-', '');
  v_res := web_place_order(
    v_key,
    jsonb_build_object('name','عميل اختبار','phone','01000000002','governorate','القاهرة','city','مدينة نصر','address','شارع الاختبار 2'),
    jsonb_build_array(jsonb_build_object('product_id', v_p2, 'qty', 1)),
    'cod', null, null, '[]'::jsonb
  );

  v_exp_sub   := v_p2_price - v_cut;
  v_exp_dis   := 0;
  v_exp_ship  := case when v_exp_sub >= v_free_from then 0 else v_flat end;
  v_exp_total := v_exp_sub + v_exp_ship;
  v_exp_prof  := (v_p2_price - v_cut) - v_p2_cost;

  select * into v_order from web_orders where idempotency_key = v_key;
  select * into v_sale  from sales where id = v_order.sale_id;

  if abs(v_order.subtotal - v_exp_sub) > 0.01 then raise exception 'عرض: subtotal غلط (%) بدل %', v_order.subtotal, v_exp_sub; end if;
  if abs(v_order.total - v_exp_total) > 0.01 then raise exception 'عرض: total غلط (%) بدل %', v_order.total, v_exp_total; end if;
  if abs(v_sale.profit - v_exp_prof) > 0.01 then raise exception 'عرض: profit غلط (%) بدل %', v_sale.profit, v_exp_prof; end if;

  select unit_price into v_unit from sale_items where sale_id = v_sale.id and product_id = v_p2 limit 1;
  if abs(v_unit - (v_p2_price - v_cut)) > 0.01 then raise exception 'عرض: سعر البند في الفاتورة غلط (%)', v_unit; end if;
  raise notice '2) عرض 10%%: تمام — سعر البند %, إجمالي %, ربح %', v_unit, v_order.total, v_sale.profit;

  delete from web_offers where id = v_offer;   -- نشيل العرض قبل اختبار الباكدج

  -- ============================================================
  -- 3) طلب بكوبون 50 جنيه
  -- ============================================================
  insert into web_coupons (code, kind, value, min_total) values ('SMOKE50', 'amount', 50, 0)
    on conflict (code) do update set kind = 'amount', value = 50, min_total = 0, is_active = true, used_count = 0;

  v_key := 'smoke-coupon-' || replace(gen_random_uuid()::text, '-', '');
  v_res := web_place_order(
    v_key,
    jsonb_build_object('name','عميل اختبار','phone','01000000003','governorate','القاهرة','city','مدينة نصر','address','شارع الاختبار 3'),
    jsonb_build_array(jsonb_build_object('product_id', v_p1, 'qty', 1)),
    'cod', null, 'SMOKE50', '[]'::jsonb
  );

  v_exp_sub   := v_p1_price;
  v_exp_dis   := 50;
  v_exp_ship  := case when (v_exp_sub - v_exp_dis) >= v_free_from then 0 else v_flat end;
  v_exp_total := v_exp_sub - v_exp_dis + v_exp_ship;
  v_exp_prof  := (v_p1_price - v_p1_cost) - v_exp_dis;

  select * into v_order from web_orders where idempotency_key = v_key;
  select * into v_sale  from sales where id = v_order.sale_id;

  if abs(v_order.discount - v_exp_dis) > 0.01 then raise exception 'كوبون: discount غلط (%)', v_order.discount; end if;
  if abs(v_order.total - v_exp_total) > 0.01 then raise exception 'كوبون: total غلط (%) بدل %', v_order.total, v_exp_total; end if;
  if abs(v_sale.discount - v_exp_dis) > 0.01 then raise exception 'كوبون: خصم الفاتورة غلط (%)', v_sale.discount; end if;
  if abs(v_sale.profit - v_exp_prof) > 0.01 then raise exception 'كوبون: profit غلط (%) بدل %', v_sale.profit, v_exp_prof; end if;
  if v_order.coupon_code is distinct from 'SMOKE50' then raise exception 'كوبون: الكود مش متسجّل على الطلب'; end if;
  raise notice '3) كوبون: تمام — خصم %, إجمالي %, ربح %', v_order.discount, v_order.total, v_sale.profit;

  -- ============================================================
  -- 4) طلب باكدج: 2 من الأول + 1 من التاني بسعر أقل 100
  -- ============================================================
  v_exp_sub := v_p1_price * 2 + v_p2_price;
  insert into web_bundles (name_ar, name_en, price) values ('باكدج اختبار', 'Test bundle', v_exp_sub - 100)
    returning id into v_bundle;
  insert into web_bundle_items (bundle_id, product_id, qty) values (v_bundle, v_p1, 2), (v_bundle, v_p2, 1);

  select current_stock into v_p1_stock from products where id = v_p1;
  select current_stock into v_p2_stock from products where id = v_p2;

  v_key := 'smoke-bundle-' || replace(gen_random_uuid()::text, '-', '');
  v_res := web_place_order(
    v_key,
    jsonb_build_object('name','عميل اختبار','phone','01000000004','governorate','القاهرة','city','مدينة نصر','address','شارع الاختبار 4'),
    '[]'::jsonb,   -- الباكدج لوحده في السلة
    'cod', null, null, jsonb_build_array(jsonb_build_object('bundle_id', v_bundle, 'qty', 1))
  );

  v_exp_dis   := 100;
  v_exp_ship  := case when (v_exp_sub - v_exp_dis) >= v_free_from then 0 else v_flat end;
  v_exp_total := v_exp_sub - v_exp_dis + v_exp_ship;
  v_exp_prof  := (v_p1_price - v_p1_cost) * 2 + (v_p2_price - v_p2_cost) - v_exp_dis;

  select * into v_order from web_orders where idempotency_key = v_key;
  select * into v_sale  from sales where id = v_order.sale_id;

  if abs(v_order.discount - v_exp_dis) > 0.01 then raise exception 'باكدج: discount غلط (%) بدل %', v_order.discount, v_exp_dis; end if;
  if abs(v_order.total - v_exp_total) > 0.01 then raise exception 'باكدج: total غلط (%) بدل %', v_order.total, v_exp_total; end if;
  if abs(v_sale.profit - v_exp_prof) > 0.01 then raise exception 'باكدج: profit غلط (%) بدل %', v_sale.profit, v_exp_prof; end if;

  select current_stock into v_new_stock from products where id = v_p1;
  if abs(v_new_stock - (v_p1_stock - 2)) > 0.01 then raise exception 'باكدج: مخزون المنتج الأول غلط (%) بدل %', v_new_stock, v_p1_stock - 2; end if;
  select current_stock into v_new_stock from products where id = v_p2;
  if abs(v_new_stock - (v_p2_stock - 1)) > 0.01 then raise exception 'باكدج: مخزون المنتج التاني غلط (%) بدل %', v_new_stock, v_p2_stock - 1; end if;
  raise notice '4) باكدج: تمام — خصم %, إجمالي %, ربح %, المخزون نزل صح', v_order.discount, v_order.total, v_sale.profit;

  -- ============================================================
  -- 5) مفتاح مكرر: نفس الطلب مايتعملش مرتين
  -- ============================================================
  v_res := web_place_order(
    v_key,
    jsonb_build_object('name','عميل اختبار','phone','01000000004','governorate','القاهرة','city','مدينة نصر','address','شارع الاختبار 4'),
    jsonb_build_array(jsonb_build_object('product_id', v_p1, 'qty', 1)),
    'cod', null, null, '[]'::jsonb
  );
  if coalesce((v_res->>'duplicate')::boolean, false) is not true then
    raise exception 'مفتاح مكرر: رجّع طلب جديد بدل ما يقول duplicate';
  end if;
  raise notice '5) مفتاح مكرر: تمام — رجّع نفس الطلب';

  -- ============================================================
  -- 6) طلب أكبر من المخزون: لازم يترفض
  -- ============================================================
  begin
    v_res := web_place_order(
      'smoke-overstock-' || replace(gen_random_uuid()::text, '-', ''),
      jsonb_build_object('name','عميل اختبار','phone','01000000005','governorate','القاهرة','city','مدينة نصر','address','شارع الاختبار 5'),
      jsonb_build_array(jsonb_build_object('product_id', v_p1, 'qty', 500)),
      'cod', null, null, '[]'::jsonb
    );
    raise exception 'over-stock: الطلب عدّى وهو أكبر من المخزون';
  exception
    when others then
      if sqlerrm like 'over-stock:%' then raise; end if;
      raise notice '6) أكبر من المخزون: تمام — اترفض (%)', sqlerrm;
  end;

  -- ============================================================
  raise notice '----------------------------------------';
  raise notice 'نجح — كل اختبارات الأسعار والخصم والربح والمخزون عدّت';
  raise notice '----------------------------------------';
end;
$$;

-- مفيش أي حفظ: كل اللي فوق بيترجع زي ما كان
rollback;
