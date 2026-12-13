-- =========================================================================
-- LA SUITE BARBER STUDIO — Panel administrativo + anti-spam
-- · Estados: pending, confirmed, cancelled, completed, no_show, expired
-- · Reserva pendiente caduca (10 min por defecto, configurable en private.settings)
-- · Reserva pública SOLO vía Edge Function (CAPTCHA + IP) → create_booking_secure (service_role)
-- · Límites por IP, por teléfono y reservas activas, aplicados en la base de datos
-- · Administradores en public.admins (sin registro público) + RLS
-- · Historial de acciones en public.booking_events (las reservas no se borran)
-- =========================================================================

create extension if not exists pg_cron;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- Ajustes (una sola fila, fuera de la API pública) ----------
create table private.settings (
  id boolean primary key default true check (id),
  pending_ttl_minutes int not null default 10 check (pending_ttl_minutes between 1 and 1440),
  max_active_per_phone int not null default 2 check (max_active_per_phone >= 1),
  max_active_per_ip int not null default 3 check (max_active_per_ip >= 1),
  max_attempts_per_ip_10min int not null default 6 check (max_attempts_per_ip_10min >= 1),
  max_attempts_per_ip_day int not null default 20 check (max_attempts_per_ip_day >= 1),
  max_attempts_per_phone_hour int not null default 5 check (max_attempts_per_phone_hour >= 1),
  require_phone_verification boolean not null default false,
  -- Clave secreta de Cloudflare Turnstile. Valor inicial = clave OFICIAL DE PRUEBA (acepta todo).
  captcha_secret text not null,
  ip_salt text not null default encode(extensions.gen_random_bytes(16), 'hex'),
  updated_at timestamptz not null default now()
);
insert into private.settings (captcha_secret) values ('1x0000000000000000000000000000000AA');

create table private.booking_attempts (
  id bigint generated always as identity primary key,
  ip_hash text,
  phone text,
  outcome text not null,
  created_at timestamptz not null default now()
);
create index booking_attempts_ip on private.booking_attempts (ip_hash, created_at);
create index booking_attempts_phone on private.booking_attempts (phone, created_at);

-- ---------- Administradores ----------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
grant select on public.admins to authenticated;
create policy "cada admin ve su fila" on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- Reservas: nuevos estados y columnas ----------
alter table public.bookings drop constraint bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('pending', 'confirmed', 'cancelled', 'completed', 'no_show', 'expired'));
alter table public.bookings
  add column expires_at timestamptz,
  add column phone_verified_at timestamptz,
  add column ip_hash text,
  add column cancel_reason text,
  add column updated_at timestamptz not null default now();

-- Un bloque solo puede tener UNA reserva que lo ocupe. cancelled/expired lo liberan.
drop index public.bookings_one_per_slot;
create unique index bookings_one_per_slot on public.bookings (date, slot_start)
  where status in ('pending', 'confirmed', 'completed', 'no_show');
drop index public.bookings_phone_active;
create index bookings_phone_active on public.bookings (customer_phone) where status in ('pending', 'confirmed');
create index bookings_ip_active on public.bookings (ip_hash) where status in ('pending', 'confirmed');
create index bookings_date_slot on public.bookings (date, slot_start);
create index bookings_pending_exp on public.bookings (expires_at) where status = 'pending';

revoke all on public.bookings from anon, authenticated;
grant select on public.bookings to authenticated;
create policy "solo administradores leen reservas" on public.bookings for select to authenticated
  using ((select public.is_admin()));

-- ---------- Historial ----------
create table public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id) on delete restrict,
  action text not null check (action in ('created', 'confirm', 'cancel', 'complete', 'no_show', 'expire')),
  from_status text,
  to_status text not null,
  actor_id uuid,
  actor_email text,
  note text,
  created_at timestamptz not null default now()
);
create index booking_events_booking on public.booking_events (booking_id, created_at);
alter table public.booking_events enable row level security;
revoke all on public.booking_events from anon, authenticated;
grant select on public.booking_events to authenticated;
create policy "solo administradores leen el historial" on public.booking_events for select to authenticated
  using ((select public.is_admin()));

-- ---------- Caducidad de pendientes ----------
create or replace function private.expire_pending(p_date date default null, p_slot time default null)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with e as (
    update public.bookings set status = 'expired', updated_at = now()
    where status = 'pending' and expires_at is not null and expires_at <= now()
      and (p_date is null or (date = p_date and (p_slot is null or slot_start = p_slot)))
    returning id
  )
  insert into public.booking_events (booking_id, action, from_status, to_status, note)
  select id, 'expire', 'pending', 'expired', 'Caducó sin confirmarse' from e;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function private.expire_pending(date, time) from public;

-- ---------- Horas ocupadas (pública, sin datos personales) ----------
create or replace function public.get_booked_slots(p_date date) returns setof text
language sql stable security definer set search_path = '' as $$
  select to_char(slot_start, 'HH24:MI') from public.bookings
  where date = p_date
    and (status in ('confirmed', 'completed', 'no_show')
         or (status = 'pending' and (expires_at is null or expires_at > now())))
  order by slot_start;
$$;
revoke execute on function public.get_booked_slots(date) from public;
grant execute on function public.get_booked_slots(date) to anon, authenticated;

-- ---------- Crear reserva (solo Edge Function con service_role) ----------
drop function if exists public.create_booking(text, date, text, text, text);

create or replace function private.reject(p_ip_hash text, p_phone text, p_code text, p_field text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  insert into private.booking_attempts (ip_hash, phone, outcome) values (p_ip_hash, nullif(p_phone, ''), p_code);
  return jsonb_strip_nulls(jsonb_build_object('ok', false, 'code', p_code, 'field', p_field));
end $$;
revoke all on function private.reject(text, text, text, text) from public;

create or replace function public.create_booking_secure(
  p_service_id text, p_date date, p_time text, p_name text, p_phone text, p_ip text, p_captcha_ok boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s private.settings%rowtype;
  v_now timestamp := now() at time zone 'America/Bogota';
  v_slot time;
  v_service public.services%rowtype;
  v_hours public.business_hours%rowtype;
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_ip text;
  v_code text;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_id uuid;
  v_exp timestamptz;
  i int;
begin
  select * into s from private.settings where id;
  if v_phone ~ '^57[0-9]{10}$' then v_phone := substr(v_phone, 3); end if;
  v_ip := case when coalesce(btrim(p_ip), '') = '' then null
               else encode(extensions.digest(btrim(p_ip) || s.ip_salt, 'sha256'), 'hex') end;

  -- 1) Límite de solicitudes por IP (cuentan intentos válidos y fallidos)
  if v_ip is not null and (
       (select count(*) from private.booking_attempts
         where ip_hash = v_ip and outcome <> 'RATE_LIMIT' and created_at > now() - interval '10 minutes') >= s.max_attempts_per_ip_10min
    or (select count(*) from private.booking_attempts
         where ip_hash = v_ip and outcome <> 'RATE_LIMIT' and created_at > now() - interval '1 day') >= s.max_attempts_per_ip_day) then
    return private.reject(v_ip, v_phone, 'RATE_LIMIT');
  end if;

  -- 2) CAPTCHA verificado por la Edge Function
  if not coalesce(p_captcha_ok, false) then
    return private.reject(v_ip, v_phone, 'CAPTCHA');
  end if;

  -- 3) Intentos repetidos con el mismo número
  if v_phone ~ '^3[0-9]{9}$' and (select count(*) from private.booking_attempts
      where phone = v_phone and outcome <> 'RATE_LIMIT' and created_at > now() - interval '1 hour') >= s.max_attempts_per_phone_hour then
    return private.reject(v_ip, v_phone, 'RATE_LIMIT');
  end if;

  -- 4) Validación de datos (no se confía en el navegador)
  if coalesce(p_time, '') !~ '^[0-9]{2}:00$' then return private.reject(v_ip, v_phone, 'INVALID', 'time'); end if;
  v_slot := p_time::time;
  select * into v_service from public.services where id = p_service_id and active;
  if not found then return private.reject(v_ip, v_phone, 'INVALID', 'service'); end if;
  if char_length(v_name) < 3 or char_length(v_name) > 60 or v_name !~ '^[[:alpha:]'' .-]+$' or position(' ' in v_name) = 0 then
    return private.reject(v_ip, v_phone, 'INVALID', 'name');
  end if;
  if v_phone !~ '^3[0-9]{9}$' then return private.reject(v_ip, v_phone, 'INVALID', 'phone'); end if;
  if p_date is null or p_date < v_now::date or p_date > v_now::date + 45 then
    return private.reject(v_ip, v_phone, 'INVALID', 'date');
  end if;
  select * into v_hours from public.business_hours where weekday = extract(dow from p_date);
  if not found or v_slot < v_hours.first_slot or v_slot > v_hours.last_slot then
    return private.reject(v_ip, v_phone, 'INVALID', 'time');
  end if;
  if (p_date + v_slot) <= v_now then return private.reject(v_ip, v_phone, 'SLOT_PAST'); end if;

  -- 5) Una persona no puede ocupar muchos horarios
  if (select count(*) from public.bookings
      where customer_phone = v_phone and (date + slot_start) > v_now
        and (status = 'confirmed' or (status = 'pending' and (expires_at is null or expires_at > now())))) >= s.max_active_per_phone then
    return private.reject(v_ip, v_phone, 'LIMIT');
  end if;
  if v_ip is not null and (select count(*) from public.bookings
      where ip_hash = v_ip and (date + slot_start) > v_now
        and (status = 'confirmed' or (status = 'pending' and (expires_at is null or expires_at > now())))) >= s.max_active_per_ip then
    return private.reject(v_ip, v_phone, 'IP_LIMIT');
  end if;

  -- 6) Inserción atómica: bloqueo del bloque + liberar pendientes vencidas + índice único
  perform pg_advisory_xact_lock(hashtextextended(p_date::text || ' ' || v_slot::text, 0));
  perform private.expire_pending(p_date, v_slot);
  v_exp := now() + make_interval(mins => s.pending_ttl_minutes);

  for attempt in 1..5 loop
    v_code := 'LS-';
    for i in 1..5 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    begin
      insert into public.bookings (code, service_id, service_name, price, date, slot_start,
                                   customer_name, customer_phone, status, expires_at, ip_hash)
      values (v_code, v_service.id, v_service.name, v_service.price, p_date, v_slot,
              v_name, v_phone, 'pending', v_exp, v_ip)
      returning id into v_id;
      insert into public.booking_events (booking_id, action, to_status, note)
      values (v_id, 'created', 'pending', 'Reserva desde la web');
      insert into private.booking_attempts (ip_hash, phone, outcome) values (v_ip, v_phone, 'OK');
      return jsonb_build_object('ok', true, 'booking', jsonb_build_object(
        'code', v_code, 'serviceId', v_service.id, 'serviceName', v_service.name, 'price', v_service.price,
        'durationMin', v_service.duration_min, 'date', p_date, 'time', to_char(v_slot, 'HH24:MI'),
        'customerName', v_name, 'status', 'pending', 'expiresAt', v_exp, 'ttlMinutes', s.pending_ttl_minutes));
    exception when unique_violation then
      if exists (select 1 from public.bookings where date = p_date and slot_start = v_slot
                 and status in ('pending', 'confirmed', 'completed', 'no_show')) then
        return private.reject(v_ip, v_phone, 'SLOT_TAKEN');
      end if;
    end;
  end loop;
  return private.reject(v_ip, v_phone, 'ERROR');
end $$;
revoke execute on function public.create_booking_secure(text, date, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.create_booking_secure(text, date, text, text, text, text, boolean) to service_role;

create or replace function public.booking_captcha_secret() returns text
language sql stable security definer set search_path = '' as $$
  select captcha_secret from private.settings where id;
$$;
revoke execute on function public.booking_captcha_secret() from public, anon, authenticated;
grant execute on function public.booking_captcha_secret() to service_role;

-- ---------- Acciones del panel (verifican admin en el servidor) ----------
create or replace function public.admin_set_status(p_booking uuid, p_action text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings%rowtype;
  v_to text;
  v_started boolean;
  v_ok boolean;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  perform private.expire_pending();
  select * into b from public.bookings where id = p_booking for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'NOT_FOUND'); end if;

  v_to := case p_action when 'confirm' then 'confirmed' when 'cancel' then 'cancelled'
                        when 'complete' then 'completed' when 'no_show' then 'no_show' end;
  if v_to is null then return jsonb_build_object('ok', false, 'code', 'INVALID'); end if;
  v_started := (b.date + b.slot_start) <= (now() at time zone 'America/Bogota');
  v_ok := case p_action
    when 'confirm'  then b.status = 'pending'
    when 'cancel'   then b.status in ('pending', 'confirmed')
    when 'complete' then b.status in ('confirmed', 'no_show') and v_started
    when 'no_show'  then b.status in ('confirmed', 'completed') and v_started
  end;
  if not v_ok then
    return jsonb_build_object('ok', false, 'code',
      case when b.status = 'expired' then 'EXPIRED'
           when p_action in ('complete', 'no_show') and not v_started then 'NOT_STARTED'
           else 'TRANSITION' end, 'status', b.status);
  end if;

  update public.bookings set
    status = v_to,
    updated_at = now(),
    expires_at = case when v_to = 'confirmed' then null else expires_at end,
    cancel_reason = case when v_to = 'cancelled' then v_note else cancel_reason end
  where id = b.id;
  insert into public.booking_events (booking_id, action, from_status, to_status, actor_id, actor_email, note)
  values (b.id, p_action, b.status, v_to, auth.uid(), auth.jwt() ->> 'email', v_note);
  return jsonb_build_object('ok', true, 'status', v_to);
end $$;
revoke execute on function public.admin_set_status(uuid, text, text) from public, anon;
grant execute on function public.admin_set_status(uuid, text, text) to authenticated;

create or replace function public.admin_stats() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamp := now() at time zone 'America/Bogota';
  v_today date := (now() at time zone 'America/Bogota')::date;
  h public.business_hours%rowtype;
  v_total int := 0;
  v_free int := 0;
  s private.settings%rowtype;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  perform private.expire_pending();
  select * into s from private.settings where id;
  select * into h from public.business_hours where weekday = extract(dow from v_today);
  if found then
    select count(*), count(*) filter (where g.t > v_now and not exists (
             select 1 from public.bookings b where b.date = v_today and b.slot_start = g.t::time
               and b.status in ('pending', 'confirmed', 'completed', 'no_show')))
      into v_total, v_free
      from generate_series(v_today + h.first_slot, v_today + h.last_slot, interval '1 hour') as g(t);
  end if;
  return jsonb_build_object(
    'today',     (select count(*) from public.bookings where date = v_today and status in ('pending', 'confirmed', 'completed', 'no_show')),
    'pending',   (select count(*) from public.bookings where status = 'pending'),
    'confirmed', (select count(*) from public.bookings where status = 'confirmed' and date >= v_today),
    'cancelled', (select count(*) from public.bookings where status = 'cancelled' and date >= v_today),
    'freeToday', v_free,
    'slotsToday', v_total,
    'pendingTtlMinutes', s.pending_ttl_minutes,
    'captchaTestMode', s.captcha_secret in ('1x0000000000000000000000000000000AA', '2x0000000000000000000000000000000AA', '3x0000000000000000000000000000000AA'),
    'serverTime', now());
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- ---------- Tareas programadas ----------
select cron.schedule('la-suite-expirar-pendientes', '* * * * *', $$select private.expire_pending()$$);
select cron.schedule('la-suite-limpiar-intentos', '17 8 * * *',
  $$delete from private.booking_attempts where created_at < now() - interval '30 days'$$);
