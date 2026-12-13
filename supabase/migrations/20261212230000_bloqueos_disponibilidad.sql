-- =========================================================================
-- Disponibilidad controlada por el administrador
-- · public.blocks: día completo (slot null) u hora concreta
-- · La web pública no ofrece esas horas y la base de datos rechaza reservarlas
-- · Eliminar definitivamente solo reservas canceladas o vencidas
-- =========================================================================

create table public.blocks (
  id bigint generated always as identity primary key,
  date date not null,
  slot time,                       -- null = día completo
  reason text check (char_length(reason) <= 120),
  created_by uuid,
  created_at timestamptz not null default now()
);
create unique index blocks_day on public.blocks (date) where slot is null;
create unique index blocks_slot on public.blocks (date, slot) where slot is not null;
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
grant select on public.blocks to authenticated;
create policy "solo administradores leen bloqueos" on public.blocks for select to authenticated
  using ((select public.is_admin()));

create or replace function private.is_blocked(p_date date, p_slot time) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where date = p_date and (slot is null or slot = p_slot));
$$;
revoke all on function private.is_blocked(date, time) from public;

-- Bloqueos visibles para el público (sin motivo ni autor).
create or replace function public.get_blocks(p_from date, p_to date)
returns table (date date, slot text)
language sql stable security definer set search_path = '' as $$
  select b.date, to_char(b.slot, 'HH24:MI') from public.blocks b
  where b.date between p_from and least(p_to, p_from + 400)
  order by 1, 2;
$$;
revoke execute on function public.get_blocks(date, date) from public;
grant execute on function public.get_blocks(date, date) to anon, authenticated;

-- Horas no disponibles de una fecha: reservadas o bloqueadas.
create or replace function public.get_booked_slots(p_date date) returns setof text
language sql stable security definer set search_path = '' as $$
  select to_char(slot_start, 'HH24:MI') from public.bookings
   where date = p_date
     and (status in ('confirmed', 'completed', 'no_show')
          or (status = 'pending' and (expires_at is null or expires_at > now())))
  union
  select to_char(g.t, 'HH24:MI')
    from public.business_hours h,
         generate_series(p_date + h.first_slot, p_date + h.last_slot, interval '1 hour') as g(t)
   where h.weekday = extract(dow from p_date) and private.is_blocked(p_date, g.t::time)
  order by 1;
$$;

-- La función de reserva rechaza horas bloqueadas (con candado por día contra bloqueos simultáneos).
do $do$
declare
  d text := pg_get_functiondef('public.create_booking_secure(text,date,text,text,text,text,boolean)'::regprocedure);
  anchor text := 'perform private.expire_pending(p_date, v_slot);';
begin
  if position(anchor in d) = 0 then raise exception 'No se encontró el punto de inserción'; end if;
  execute replace(d, anchor,
    'perform pg_advisory_xact_lock(hashtextextended(''dia '' || p_date::text, 0));
  if private.is_blocked(p_date, v_slot) then return private.reject(v_ip, v_phone, ''BLOCKED''); end if;
  ' || anchor);
end $do$;

-- Bloquear o habilitar un rango de fechas; p_slots null = día completo.
create or replace function public.admin_set_availability(
  p_from date, p_to date, p_slots text[], p_blocked boolean, p_reason text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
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
      -- si el día ya está cerrado entero no hace falta añadir horas
      insert into public.blocks (date, slot, reason, created_by)
      select d, s, v_reason, auth.uid() from unnest(v_slots) s
       where not exists (select 1 from public.blocks where date = d and slot is null)
      on conflict do nothing;
    else
      -- habilitar horas de un día cerrado: se convierte en bloqueos de las demás horas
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

  -- reservas activas que quedan dentro de lo bloqueado (no se cancelan solas)
  select count(*) into v_conflicts from public.bookings
   where p_blocked and date between p_from and p_to
     and (v_slots is null or slot_start = any (v_slots))
     and (status = 'confirmed' or (status = 'pending' and (expires_at is null or expires_at > now())));
  return jsonb_build_object('ok', true, 'conflicts', v_conflicts);
end $$;
revoke execute on function public.admin_set_availability(date, date, text[], boolean, text) from public, anon;
grant execute on function public.admin_set_availability(date, date, text[], boolean, text) to authenticated;

create or replace function public.admin_delete_booking(p_booking uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_status text;
begin
  if not public.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  select status into v_status from public.bookings where id = p_booking for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;
  if v_status not in ('cancelled', 'expired') then return jsonb_build_object('ok', false, 'code', 'TRANSITION'); end if;
  delete from public.booking_events where booking_id = p_booking;
  delete from public.bookings where id = p_booking;
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.admin_delete_booking(uuid) from public, anon;
grant execute on function public.admin_delete_booking(uuid) to authenticated;

-- "Libres hoy" descuenta también las horas bloqueadas.
do $do$
declare
  d text := pg_get_functiondef('public.admin_stats()'::regprocedure);
  anchor text := 'where g.t > v_now and ';
begin
  if position(anchor in d) = 0 then raise exception 'No se encontró el punto de inserción'; end if;
  execute replace(d, anchor, anchor || 'not private.is_blocked(v_today, g.t::time) and ');
end $do$;
