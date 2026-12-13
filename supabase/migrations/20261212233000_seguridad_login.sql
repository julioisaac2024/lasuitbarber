-- =========================================================================
-- Acceso al panel
-- · 3 intentos de contraseña por IP cada 5 minutos (9 por correo, desde cualquier IP)
-- · Los datos y acciones de administrador exigen verificación en dos pasos (aal2)
-- =========================================================================
create table private.login_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  email_hash text not null,
  created_at timestamptz not null default now()
);
create index login_attempts_ip on private.login_attempts (ip_hash, created_at);
create index login_attempts_email on private.login_attempts (email_hash, created_at);

-- Cada intento se apunta ANTES de comprobar la contraseña (con candado), así
-- varias peticiones simultáneas no pueden superar el límite.
create or replace function public.admin_login_gate(p_ip text, p_email text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_salt text; v_ip text; v_mail text; v_since timestamptz := now() - interval '5 minutes';
  n_ip int; n_mail int; v_oldest timestamptz;
begin
  select ip_salt into v_salt from private.settings where id;
  v_ip := encode(extensions.digest(coalesce(btrim(p_ip), '') || v_salt, 'sha256'), 'hex');
  v_mail := encode(extensions.digest(lower(btrim(coalesce(p_email, ''))) || v_salt, 'sha256'), 'hex');
  perform pg_advisory_xact_lock(hashtextextended('admin-login', 0));
  delete from private.login_attempts where created_at < now() - interval '1 day';
  select count(*), min(created_at) into n_ip, v_oldest from private.login_attempts where ip_hash = v_ip and created_at > v_since;
  select count(*) into n_mail from private.login_attempts where email_hash = v_mail and created_at > v_since;
  if n_ip >= 3 or n_mail >= 9 then
    if n_ip < 3 then
      select min(created_at) into v_oldest from private.login_attempts where email_hash = v_mail and created_at > v_since;
    end if;
    return jsonb_build_object('ok', false, 'retryAfter', greatest(1, ceil(extract(epoch from (v_oldest + interval '5 minutes' - now())))));
  end if;
  insert into private.login_attempts (ip_hash, email_hash) values (v_ip, v_mail);
  return jsonb_build_object('ok', true, 'left', 2 - n_ip, 'ipHash', v_ip, 'emailHash', v_mail);
end $$;
revoke execute on function public.admin_login_gate(text, text) from public, anon, authenticated;
grant execute on function public.admin_login_gate(text, text) to service_role;

create or replace function public.admin_login_ok(p_ip_hash text, p_email_hash text)
returns void language sql security definer set search_path = '' as $$
  delete from private.login_attempts where ip_hash = p_ip_hash or email_hash = p_email_hash;
$$;
revoke execute on function public.admin_login_ok(text, text) from public, anon, authenticated;
grant execute on function public.admin_login_ok(text, text) to service_role;

-- ¿La cuenta está en la lista de administradores? (sin exigir todavía el segundo paso)
create or replace function public.is_admin_account() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke execute on function public.is_admin_account() from public, anon;
grant execute on function public.is_admin_account() to authenticated;

-- Todas las políticas y funciones del panel usan is_admin(): ahora exige el segundo paso.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and public.is_admin_account();
$$;
