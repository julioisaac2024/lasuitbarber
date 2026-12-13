// Inicio de sesión del panel con límite de intentos (3 por IP cada 5 minutos).
// La contraseña solo se reenvía a Supabase Auth; no se guarda ni se registra.
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'apikey, authorization, content-type',
  'Access-Control-Max-Age': '86400',
};

function serviceKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    const k = keys.default ?? Object.values(keys)[0];
    if (typeof k === 'string' && k) return k;
  } catch { /* usar la heredada */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function rpc(fn: string, args: Record<string, unknown>) {
  const key = serviceKey();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`rpc ${fn} ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, code: 'METHOD' }, 405);
  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 2048) return json({ ok: false, code: 'INVALID' }, 413);
    body = JSON.parse(raw);
  } catch { return json({ ok: false, code: 'INVALID' }, 400); }
  const email = typeof body.email === 'string' ? body.email.slice(0, 120) : '';
  const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
  if (!email || !password) return json({ ok: false, code: 'INVALID' }, 400);
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';

  try {
    const gate = await rpc('admin_login_gate', { p_ip: ip, p_email: email });
    if (!gate.ok) return json({ ok: false, code: 'LOCKED', retryAfter: gate.retryAfter });
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: req.headers.get('apikey') ?? '', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.access_token) return json({ ok: false, code: 'BAD', left: gate.left });
    await rpc('admin_login_ok', { p_ip_hash: gate.ipHash, p_email_hash: gate.emailHash });
    return json({ ok: true, session: data });
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    return json({ ok: false, code: 'ERROR' }, 500);
  }
});
