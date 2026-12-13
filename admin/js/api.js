/**
 * Cliente mínimo de Supabase para el PANEL (sin dependencias).
 * - Autenticación: Supabase Auth (correo + contraseña) vía /auth/v1. No hay registro público:
 *   las cuentas se crean en el panel de Supabase y se autorizan en la tabla public.admins.
 * - Datos: /rest/v1 con el token del usuario. La base de datos decide qué puede ver o hacer
 *   (RLS + funciones que comprueban public.is_admin()). El navegador solo tiene la clave PUBLICABLE.
 */
import { SUPABASE } from '../../js/agenda/config.js';

const STORAGE_KEY = 'la-suite-admin-session';
const BASE = SUPABASE.URL;
const KEY = SUPABASE.PUBLISHABLE_KEY;

export class AuthError extends Error {}
export class LoginError extends Error {
  constructor(code, info) { super(code); this.code = code; this.info = info || {}; }
}
export class ApiError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

let session = load();
let refreshing = null;

function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null; } catch { return null; }
}
function save(s) {
  session = s;
  if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  else localStorage.removeItem(STORAGE_KEY);
}
function fromTokenResponse(data) {
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: { id: data.user?.id, email: data.user?.email },
  };
}

async function http(path, { method = 'GET', body, token, headers = {} } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SUPABASE.TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        apikey: KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      const msg = data?.msg || data?.message || data?.error_description || data?.error || `Error ${res.status}`;
      throw new ApiError(msg, res.status, data?.code || data?.error_code || data?.error);
    }
    return data;
  } finally { clearTimeout(timer); }
}

export const currentUser = () => session?.user || null;

/** La contraseña pasa por la función admin-login, que limita los intentos. */
export async function signIn(email, password) {
  const res = await http('/functions/v1/admin-login', { method: 'POST', body: { email, password } });
  if (!res?.ok) throw new LoginError(res?.code, res);
  save(fromTokenResponse(res.session));
  return session.user;
}

/* ---------- Verificación en dos pasos (app autenticadora) ---------- */
export const listFactors = async () => (await authed('/auth/v1/user'))?.factors || [];
export const enrollTotp = () => authed('/auth/v1/factors', { method: 'POST', body: { factor_type: 'totp', friendly_name: 'Panel' } });
export const removeFactor = (id) => authed(`/auth/v1/factors/${id}`, { method: 'DELETE' });
export async function verifyTotp(factorId, code) {
  const challenge = await authed(`/auth/v1/factors/${factorId}/challenge`, { method: 'POST', body: {} });
  const data = await authed(`/auth/v1/factors/${factorId}/verify`, { method: 'POST', body: { challenge_id: challenge.id, code } });
  save(fromTokenResponse(data));
}

export async function signOut() {
  const token = session?.access_token;
  save(null);
  if (token) await http('/auth/v1/logout', { method: 'POST', token }).catch(() => {});
}

async function refresh() {
  if (!session?.refresh_token) throw new AuthError('Sin sesión');
  if (!refreshing) {
    refreshing = http('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token } })
      .then((data) => save(fromTokenResponse(data)))
      .catch((err) => { save(null); throw new AuthError(err.message); })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

async function token() {
  if (!session) throw new AuthError('Sin sesión');
  if (session.expires_at - 60 < Date.now() / 1000) await refresh();
  return session.access_token;
}

/** Petición autenticada; si el token caducó, renueva una vez y reintenta. */
async function authed(path, opts = {}) {
  try {
    return await http(path, { ...opts, token: await token() });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      await refresh();
      return http(path, { ...opts, token: session.access_token });
    }
    throw err;
  }
}

export const rpc = (fn, args = {}) => authed(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args });
export const select = (query) => authed(`/rest/v1/${query}`);
