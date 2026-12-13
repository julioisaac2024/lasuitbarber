-- · Un bloqueo puede verse como «Ocupado» para el cliente (busy) o desaparecer (no disponible).
-- · admin_income(): ingresos de hoy, la semana y el mes para el panel.
alter table public.blocks add column busy boolean not null default false;

drop function public.get_blocks(date, date);
create function public.get_blocks(p_from date, p_to date)
returns table(date date, slot text, busy boolean)
language sql stable security definer set search_path = '' as $$
  select b.date, to_char(b.slot, 'HH24:MI'), b.busy from public.blocks b
  where b.date between p_from and least(p_to, p_from + 400)
  order by 1, 2;
$$;
revoke execute on function public.get_blocks(date, date) from public;
grant execute on function public.get_blocks(date, date) to anon, authenticated;

drop function public.admin_set_availability(date, date, text[], boolean, text);
create function public.admin_set_availability(p_from date, p_to date, p_slots text[], p_blocked boolean,
  p_reason text default null, p_busy boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d date;
  v_today date := (now() at time zone 'America/Bogota')::date;
  v_reason text := nullif(left(btrim(coalesce(p_reason, '')), 120), '');
  v_slots time[];
  v_conflicts int;
begin
  if not public.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_blocked is null or p_to < p_from or p_to - p_from > 366
     or p_from < v_today or p_to > v_today + 730
     or (p_slots is not null and (cardinality(p_slots) = 0
         or exists (select 1 from unnest(p_slots) x where x is null or x !~ '^([01][0-9]|2[0-3]):00$'))) then
    return jsonb_build_object('ok', false, 'code', 'INVALID');
  end if;
  v_slots := p_slots::time[];

  for d in select g::date from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g loop
    perform pg_advisory_xact_lock(hashtextextended('dia ' || d::text, 0));
    if p_slots is null then
      delete from public.blocks where date = d;
      if p_blocked then
        insert into public.blocks (date, reason, created_by) values (d, v_reason, auth.uid());
      end if;
    elsif p_blocked then
      delete from public.blocks where date = d and slot = any (v_slots); -- permite cambiar Ocupado ↔ No disponible
      insert into public.blocks (date, slot, reason, created_by, busy)
      select d, s, v_reason, auth.uid(), coalesce(p_busy, false) from unnest(v_slots) s
       where not exists (select 1 from public.blocks where date = d and slot is null)
      on conflict do nothing;
    else
      if exists (select 1 from public.blocks where date = d and slot is null) then
        insert into public.blocks (date, slot, reason, created_by)
        select d, g.t::time, k.reason, k.created_by
          from public.blocks k, public.business_hours h,
               generate_series(d + h.first_slot, d + h.last_slot, interval '1 hour') as g(t)
         where k.date = d and k.slot is null and h.weekday = extract(dow from d)
        on conflict do nothing;
        delete from public.blocks where date = d and slot is null;
      end if;
      delete from public.blocks where date = d and slot = any (v_slots);
    end if;
  end loop;

  select count(*) into v_conflicts from public.bookings
   where p_blocked and date between p_from and p_to
     and (v_slots is null or slot_start = any (v_slots))
     and (status = 'confirmed' or (status = 'pending' and (expires_at is null or expires_at > now())));
  return jsonb_build_object('ok', true, 'conflicts', v_conflicts);
end $$;
revoke execute on function public.admin_set_availability(date, date, text[], boolean, text, boolean) from public, anon;
grant execute on function public.admin_set_availability(date, date, text[], boolean, text, boolean) to authenticated;

-- Ingresos = citas confirmadas o atendidas cuya hora ya pasó (no cuenta canceladas ni «no asistió»).
create function public.admin_income() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamp := now() at time zone 'America/Bogota';
  v_today date := (now() at time zone 'America/Bogota')::date;
  v_week date := date_trunc('week', now() at time zone 'America/Bogota')::date;
  v_month date := date_trunc('month', now() at time zone 'America/Bogota')::date;
  v_res jsonb;
begin
  if not public.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  with done as (
    select date, price, service_name from public.bookings
     where status in ('confirmed', 'completed') and (date + slot_start) <= v_now
  )
  select jsonb_build_object(
    'today', (select jsonb_build_object('total', coalesce(sum(price), 0), 'count', count(*)) from done where date = v_today),
    'week',  (select jsonb_build_object('total', coalesce(sum(price), 0), 'count', count(*)) from done where date >= v_week),
    'month', (select jsonb_build_object('total', coalesce(sum(price), 0), 'count', count(*)) from done where date >= v_month),
    'upcoming', (select jsonb_build_object('total', coalesce(sum(price), 0), 'count', count(*)) from public.bookings
                  where status = 'confirmed' and (date + slot_start) > v_now),
    'services', (select coalesce(jsonb_agg(x order by x.total desc), '[]'::jsonb) from (
                  select service_name as name, count(*) as count, sum(price) as total
                    from done where date >= v_month group by service_name) x)
  ) into v_res;
  return v_res;
end $$;
revoke execute on function public.admin_income() from public, anon;
grant execute on function public.admin_income() to authenticated;
