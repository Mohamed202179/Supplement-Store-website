-- ============================================================
-- Daily Dose — العروض أسبوعية: كل عرض بيخلص آخر الأسبوع
--
-- الأسبوع بيبدأ السبت ٠٠:٠٠ بتوقيت القاهرة، وكل عرض شغّال بينتهي عند
-- بداية السبت الجاي. عرض بيتضاف وسط الأسبوع بيكمّل باقي الأسبوع بس،
-- مش أسبوع جديد من يوم ما اتحط.
--
-- التنفيذ هنا مش في الشاشة: تاريخ النهاية بيتكتب في جدول العروض نفسه،
-- فالخصم والسعر والبانر والعدّاد كلهم بيقفوا في نفس اللحظة — مش البانر
-- بيختفي والسعر بيفضل مخفّض.
--
-- المدة اليدوية لسه موجودة، بس لتقصير العرض جوه الأسبوع. أي تاريخ نهاية
-- بعد آخر الأسبوع بيترد لآخر الأسبوع.
--
-- آمن لو اتشغّل أكتر من مرة. التراجع في آخر الملف.
-- ============================================================

set search_path to daily_dose, pg_temp;
begin;

-- ---------- ١) آخر الأسبوع الحالي: السبت الجاي ٠٠:٠٠ بتوقيت القاهرة ----------
-- day-of-week في Postgres: الأحد ٠ … السبت ٦. لو النهاردة سبت، النهاية بعد ٧ أيام.
-- التحويل بـ at time zone عشان توقيت القاهرة (بالتوقيت الصيفي بتاعه) يتطبق صح.
create or replace function daily_dose.week_end(p_now timestamptz default now())
returns timestamptz
language sql stable
as $$
  with l as (
    select coalesce(p_now, now()) at time zone 'Africa/Cairo' as ts
  )
  select (
    (ts::date + case when extract(dow from ts)::int = 6 then 7
                     else 6 - extract(dow from ts)::int end)::timestamp
    at time zone 'Africa/Cairo'
  )
  from l;
$$;

grant execute on function daily_dose.week_end(timestamptz) to anon, authenticated;

-- ---------- ٢) العروض الشغّالة اللي مالهاش نهاية (أو نهايتها بعد الأسبوع) ----------
-- العرض اللي نهايته أقرب من آخر الأسبوع بيفضل زي ما هو (المالك قصّره بنفسه).
update daily_dose.web_offers
   set ends_at = daily_dose.week_end()
 where is_active
   and (ends_at is null or ends_at > daily_dose.week_end());

-- ---------- ٣) الحفظ: أي عرض جديد بياخد آخر الأسبوع لو المالك ما حددش نهاية أقرب ----------
drop function if exists daily_dose.web_admin_offer_save(uuid, uuid, text, numeric, timestamptz, timestamptz, boolean, boolean);

create or replace function daily_dose.web_admin_offer_save(
  p_id uuid, p_product_id uuid, p_kind text, p_value numeric,
  p_starts_at timestamptz default null, p_ends_at timestamptz default null,
  p_is_active boolean default true, p_show_in_banner boolean default false
) returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
declare
  v_end timestamptz;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_kind not in ('percent', 'amount') then raise exception 'نوع العرض غلط'; end if;
  if p_value is null or p_value <= 0 then raise exception 'قيمة العرض لازم تكون أكبر من صفر'; end if;
  if p_kind = 'percent' and p_value > 100 then raise exception 'النسبة لازم تكون 100 أو أقل'; end if;
  if p_ends_at is not null and p_starts_at is not null and p_ends_at <= p_starts_at then
    raise exception 'تاريخ النهاية لازم يكون بعد البداية';
  end if;
  if not exists (select 1 from products where id = p_product_id) then raise exception 'المنتج غير موجود'; end if;

  -- نهاية العرض: أقرب تاريخ من (اللي المالك حدده، آخر الأسبوع). مفيش تاريخ = آخر الأسبوع.
  v_end := least(coalesce(p_ends_at, week_end()), week_end());

  if p_id is null then
    insert into web_offers (product_id, kind, value, starts_at, ends_at, is_active, show_in_banner)
    values (p_product_id, p_kind, p_value, p_starts_at, v_end, coalesce(p_is_active, true), coalesce(p_show_in_banner, false))
    returning id into p_id;
  else
    update web_offers
       set product_id = p_product_id, kind = p_kind, value = p_value,
           starts_at = p_starts_at, ends_at = v_end,
           is_active = coalesce(p_is_active, true),
           show_in_banner = coalesce(p_show_in_banner, false)
     where id = p_id;
    if not found then raise exception 'العرض غير موجود'; end if;
  end if;

  return jsonb_build_object('ok', true, 'id', p_id, 'ends_at', v_end);
end;
$$;

revoke all on function daily_dose.web_admin_offer_save(uuid, uuid, text, numeric, timestamptz, timestamptz, boolean, boolean) from public, anon;
grant execute on function daily_dose.web_admin_offer_save(uuid, uuid, text, numeric, timestamptz, timestamptz, boolean, boolean) to authenticated;

-- حفظ عرض بسعر البيع: نفس قاعدة النهاية على كل أنواع المنتج.
drop function if exists daily_dose.web_admin_offer_save_product(uuid, numeric, timestamptz, timestamptz, boolean, boolean);

create or replace function daily_dose.web_admin_offer_save_product(
  p_product_id uuid, p_sale_price numeric,
  p_starts_at timestamptz default null, p_ends_at timestamptz default null,
  p_is_active boolean default true, p_show_in_banner boolean default true
) returns jsonb
language plpgsql security definer set search_path = daily_dose, pg_temp
as $$
declare
  v_base numeric; v_ratio numeric; v_rows int := 0; v_end timestamptz;
begin
  if not platform.is_owner('daily_dose') then raise exception 'غير مصرح'; end if;
  if p_product_id is null then raise exception 'اختار المنتج'; end if;
  if p_sale_price is null or p_sale_price <= 0 then raise exception 'سعر البيع لازم يكون أكبر من صفر'; end if;
  if p_ends_at is not null and p_starts_at is not null and p_ends_at <= p_starts_at then
    raise exception 'تاريخ النهاية لازم يكون بعد البداية';
  end if;

  select min(selling_price) into v_base from products
   where is_active and (group_id = p_product_id or id = p_product_id);
  if v_base is null then raise exception 'المنتج غير موجود'; end if;
  if p_sale_price >= v_base then
    raise exception 'سعر البيع لازم يكون أقل من سعر المنتج (%)', v_base;
  end if;

  v_end := least(coalesce(p_ends_at, week_end()), week_end());
  v_ratio := p_sale_price / v_base;

  delete from web_offers w using products p
   where w.product_id = p.id
     and (p.group_id = p_product_id or p.id = p_product_id)
     and (w.starts_at is null or p_starts_at is null or w.starts_at < p_starts_at)
     and (w.ends_at   is null or v_end is null or w.ends_at   > v_end);

  insert into web_offers (product_id, kind, value, starts_at, ends_at, is_active, show_in_banner)
  select p.id, 'amount', p.selling_price - round(p.selling_price * v_ratio),
         p_starts_at, v_end, coalesce(p_is_active, true), coalesce(p_show_in_banner, true)
    from products p
   where p.is_active and (p.group_id = p_product_id or p.id = p_product_id)
     and p.selling_price - round(p.selling_price * v_ratio) > 0;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then raise exception 'الخصم مش بيوصل لأي نوع في المنتج ده'; end if;

  return jsonb_build_object('ok', true, 'base_price', v_base, 'sale_price', p_sale_price, 'rows', v_rows, 'ends_at', v_end);
end;
$$;

revoke all on function daily_dose.web_admin_offer_save_product(uuid, numeric, timestamptz, timestamptz, boolean, boolean) from public, anon;
grant execute on function daily_dose.web_admin_offer_save_product(uuid, numeric, timestamptz, timestamptz, boolean, boolean) to authenticated;

commit;

-- ============================================================
-- التراجع:
--   drop function if exists daily_dose.week_end(timestamptz);
--   وبعدين شغّل sql/36 تاني لو عايز الدوال القديمة (اللي مش بتقصر على الأسبوع).
-- ============================================================
