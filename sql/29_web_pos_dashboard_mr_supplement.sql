-- ============================================================
-- mr_supplement — طلب واحد لداشبورد الـPOS (web_pos_dashboard)
-- الداشبورد كان بيبعت 9-11 طلب لـPostgREST في نفس اللحظة. الدالة دي بترجّع
-- نفس الصفوف (نفس الأعمدة اللي الشاشة بتقراها) في رد واحد.
--
-- اللي مش داخل فيها: ربح الشهر ومصروفاته (fetchMonthProfit) — لسه بتتقرا
-- من مكانها لأن حسابها معقد ومحتاج مراجعة لوحده.
--
-- الأمان: security definer + فحص العضوية، وأرقام التكلفة بترجع فاضية لغير
-- المالك (زي ما الـviews بتعمل دلوقتي). مفيش أي كتابة أو حذف في الدالة.
-- آمن لو اتشغّلت أكتر من مرة (create or replace).
-- التراجع: drop function mr_supplement.web_pos_dashboard(timestamptz, timestamptz, timestamptz);
-- ============================================================

create or replace function mr_supplement.web_pos_dashboard(
  p_week timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = mr_supplement, pg_temp
as $$
declare
  v_owner boolean;
  v_out   jsonb;
begin
  if not platform.is_member('mr_supplement') then
    raise exception 'غير مصرح';
  end if;
  v_owner := platform.is_owner('mr_supplement');

  select jsonb_build_object(
    -- المنتجات الفعّالة (للمخزون والتاريخ والقرب من الانتهاء)
    'products', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.name)
        from products p where p.is_active
    ), '[]'::jsonb),

    -- إجمالي مديونية العملاء
    'customers_debt', coalesce((select sum(c.current_debt) from customers c), 0),

    -- آخر 5 فواتير مع اسم العميل
    'recent_sales', coalesce((
      select jsonb_agg(x order by x ->> 'created_at' desc)
        from (
          select to_jsonb(s) || jsonb_build_object('customers', jsonb_build_object('name', c.name)) as x
            from sales s left join customers c on c.id = s.customer_id
           where s.status = 'completed'
           order by s.created_at desc
           limit 5
        ) t
    ), '[]'::jsonb),

    -- مبيعات آخر 7 أيام (النهاردة جزء منها)
    'week_sales', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.created_at)
        from sales s
       where s.status = 'completed' and s.created_at >= p_week
    ), '[]'::jsonb),

    -- أصناف آخر 7 أيام (للأكثر مبيعًا)
    'week_items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'product_name_snapshot', si.product_name_snapshot,
               'quantity', si.quantity))
        from sale_items si
        join sales s on s.id = si.sale_id
       where s.status = 'completed' and s.created_at >= p_week
    ), '[]'::jsonb),

    -- المرتجعات (بتتخصم من المبيعات)
    'returns', coalesce((
      select jsonb_agg(jsonb_build_object('net_value', r.net_value, 'created_at', r.created_at))
        from sale_returns r
        join sales s on s.id = r.sale_id
       where s.status = 'completed' and r.created_at >= p_week
    ), '[]'::jsonb),

    -- ربح آخر 7 أيام (للمالك بس)
    'week_profit', case when v_owner then coalesce((
      select jsonb_agg(jsonb_build_object('profit', pc.profit, 'created_at', pc.created_at))
        from owner_sale_costs pc
       where pc.status = 'completed' and pc.created_at >= p_week
    ), '[]'::jsonb) else '[]'::jsonb end,

    -- الربح اللي اتلغى بالمرتجعات (للمالك بس)
    'return_profit', case when v_owner and true then coalesce((
      select jsonb_agg(jsonb_build_object('profit_reversed', rc.profit_reversed, 'created_at', rc.created_at))
        from owner_return_costs rc
       where rc.sale_status = 'completed' and rc.created_at >= p_week
    ), '[]'::jsonb) else '[]'::jsonb end,

    -- الكميات المرتجعة آخر 7 أيام
    'return_items', case when true then coalesce((
      select jsonb_agg(jsonb_build_object(
               'product_name_snapshot', ri.product_name_snapshot,
               'quantity', ri.quantity))
        from sale_return_items ri
        join sale_returns r on r.id = ri.sale_return_id
        join sales s on s.id = r.sale_id
       where s.status = 'completed' and r.created_at >= p_week
    ), '[]'::jsonb) else '[]'::jsonb end
  ) into v_out;

  return v_out;
end;
$$;

revoke all on function mr_supplement.web_pos_dashboard(timestamptz) from public, anon;
grant execute on function mr_supplement.web_pos_dashboard(timestamptz) to authenticated;
