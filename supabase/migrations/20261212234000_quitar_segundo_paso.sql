-- El dueño pidió quitar la verificación en dos pasos: is_admin() vuelve a exigir solo la cuenta.
-- El límite de intentos del panel (admin_login_gate) se mantiene.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
drop function public.is_admin_account();
