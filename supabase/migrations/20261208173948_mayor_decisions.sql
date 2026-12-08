-- Project the accepted checkpoint without introducing a second write path.
create view public.town_mayor_status
with (security_invoker = true) as
select t.id as town_id,
       t.version as checkpoint_version,
       case when m.state -> 'rate' in ('0', '5', '10', '15', '20')
            then (m.state -> 'rate')::numeric::smallint end as visitor_tax_percent,
       case when jsonb_typeof(m.state -> 'day') = 'number'
            then (m.state ->> 'day')::numeric end as receipt_game_day,
       case when jsonb_typeof(m.state -> 'taxCents') = 'number'
            then (m.state ->> 'taxCents')::numeric / 100 end as tax_coins_for_day,
       case when jsonb_typeof(m.state -> 'previousTaxCents') = 'number'
            then (m.state ->> 'previousTaxCents')::numeric / 100 end as tax_coins_previous_day,
       case when jsonb_typeof(m.state -> 'sales') = 'number'
            then (m.state ->> 'sales')::numeric end as visitor_sales,
       case when jsonb_typeof(m.state -> 'declined') = 'number'
            then (m.state ->> 'declined')::numeric end as visitors_declined_due_to_tax,
       case when jsonb_typeof(m.state -> 'decisions') = 'array'
            then case when jsonb_array_length(m.state -> 'decisions') <= 30
                      then m.state -> 'decisions' end end as recent_decisions
from public.towns t
cross join lateral (values (t.state -> 'mayorV1')) m(state)
where t.player_id = (select auth.uid()) and m.state -> 'version' = '1';

revoke all on public.town_mayor_status from public, anon, authenticated;
grant select on public.town_mayor_status to authenticated;

comment on view public.town_mayor_status is
  'Mayor policy, observed tax receipts and recent decisions projected from the owner’s accepted town checkpoint. History follows checkpoint restores.';
