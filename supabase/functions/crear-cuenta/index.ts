// Crea una cuenta con correo y contraseña sin mandar correo de confirmación (el proyecto no tiene servidor de correo propio).
// Por eso una cuenta nueva no ve ningún número hasta que alguien del equipo la acepta (ver supabase/personas.sql).
const LLAVE = 'sb_publishable_OPh9pTO63yURfJ7Qt66wFA_aE8WBn6w'; // la misma llave pública de la app
const SITIOS = ['https://iglesia-filadelfia.github.io', 'https://felipealarcn.github.io'];
const base = Deno.env.get('SUPABASE_URL')!, clave = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default;
const servicio = (ruta: string, body: unknown) => fetch(base + ruta, { method: 'POST', headers: { apikey: clave, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

Deno.serve(async (req: Request) => {
  const origen = req.headers.get('origin') ?? '';
  const cors = { 'Access-Control-Allow-Origin': SITIOS.includes(origen) ? origen : SITIOS[0], 'Access-Control-Allow-Headers': 'apikey, content-type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' };
  const di = (status: number, codigo: string) => new Response(JSON.stringify({ codigo }), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST' || req.headers.get('apikey') !== LLAVE) return di(401, 'no');
  try {
    const d = await req.json();
    const correo = String(d?.correo ?? '').trim().toLowerCase(), pass = String(d?.clave ?? '');
    if (correo.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return di(400, 'correo');
    if (pass.length < 8 || pass.length > 72) return di(400, 'clave');
    const freno = await servicio('/rest/v1/rpc/cancionero_freno', {});
    if (!freno.ok) return di(500, 'error');
    if (!(await freno.json())) return di(429, 'espera');
    const r = await servicio('/auth/v1/admin/users', { email: correo, password: pass, email_confirm: true });
    if (r.ok) return di(200, 'ok');
    const e = await r.json().catch(() => ({}));
    return e?.error_code === 'email_exists' ? di(409, 'existe') : e?.error_code === 'weak_password' ? di(400, 'clave') : di(500, 'error');
  } catch { return di(400, 'error'); }
});
