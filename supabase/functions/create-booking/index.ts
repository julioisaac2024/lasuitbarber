// =========================================================================
// LA SUITE BARBER STUDIO — Edge Function "create-booking"
// Única puerta pública para crear reservas:
//   1. Verifica el token de Cloudflare Turnstile EN EL SERVIDOR (siteverify).
//   2. Toma la IP real del visitante (cf-connecting-ip; Cloudflare impide falsificarla).
//   3. Llama a public.create_booking_secure con la clave secreta del proyecto (solo aquí,
//      nunca en el navegador). La base de datos aplica límites, validación y bloqueo atómico.
// La clave secreta de Turnstile se guarda en private.settings (no en el código).
// =========================================================================

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info',
  'Access-Control-Max-Age': '86400',
};

function serviceKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    const k = keys.default ?? Object.values(keys)[0];
    if (typeof k === 'string' && k) return k;
  } catch { /* sin claves nuevas: usar la heredada */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
}

async function rpc(fn: string, args: Record<string, unknown>) {
  const key = serviceKey();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`rpc ${fn} ${res.status} ${await res.text()}`);
  return res.json();
}

async function verifyCaptcha(token: string, ip: string | null): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const secret = await rpc('booking_captcha_secret', {});
  if (typeof secret !== 'string' || !secret) return false;
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: form, signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    return data?.success === true;
  } catch {
    return false;
  }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, code: 'METHOD' }, 405);
  if (Number(req.headers.get('content-length') ?? 0) > 4096) return json({ ok: false, code: 'INVALID' }, 413);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ ok: false, code: 'INVALID' }, 400); }

  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
  const date = str(body.date, 10);

  // Sin autorización expresa no se guardan datos personales (Ley 1581 de 2012).
  if (body.consent !== true) return json({ ok: false, code: 'INVALID', field: 'consent' });

  try {
    const captchaOk = await verifyCaptcha(str(body.captchaToken, 2048), ip);
    const result = await rpc('create_booking_secure', {
      p_service_id: str(body.serviceId, 40),
      p_date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
      p_time: str(body.time, 5),
      p_name: str(body.name, 80),
      p_phone: str(body.phone, 20),
      p_ip: ip,
      p_captcha_ok: captchaOk,
    });
    return json(result);
  } catch (err) {
    console.error(err);
    return json({ ok: false, code: 'ERROR' }, 500);
  }
});
