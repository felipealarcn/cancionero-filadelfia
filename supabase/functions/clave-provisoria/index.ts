// El administrador deja una contraseña provisoria a quien olvidó la suya (no hay servidor de correo para recuperarla).
// Solo el administrador: se comprueba con SU sesión antes de usar la llave secreta.
const LLAVE = 'sb_publishable_OPh9pTO63yURfJ7Qt66wFA_aE8WBn6w'; // la misma llave pública de la app
const SITIOS = ['https://iglesia-filadelfia.github.io', 'https://felipealarcn.github.io'];
const base = Deno.env.get('SUPABASE_URL')!, clave = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default;
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789'; // sin las que se confunden al copiarlas

Deno.serve(async (req: Request) => {
  const origen = req.headers.get('origin') ?? '';
  const cors = { 'Access-Control-Allow-Origin': SITIOS.includes(origen) ? origen : SITIOS[0], 'Access-Control-Allow-Headers': 'apikey, content-type, authorization', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' };
  const di = (status: number, codigo: string, mas = {}) => new Response(JSON.stringify({ codigo, ...mas }), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const sesion = req.headers.get('authorization') ?? '';
  if (req.method !== 'POST' || req.headers.get('apikey') !== LLAVE || !sesion.startsWith('Bearer ')) return di(401, 'no');
  try {
    const quien = await fetch(`${base}/rest/v1/rpc/admin_soy`, { method: 'POST', headers: { apikey: LLAVE, Authorization: sesion, 'Content-Type': 'application/json' }, body: '{}' });
    if (!quien.ok || (await quien.json()) !== true) return di(403, 'no');
    const id = String((await req.json())?.cuenta ?? '');
    if (!/^[0-9a-f-]{36}$/.test(id)) return di(400, 'cuenta');
    const secreta = { apikey: clave, 'Content-Type': 'application/json' };
    const filas = async (ruta: string) => { const r = await fetch(base + ruta, { headers: secreta }); if (!r.ok) throw new Error('lectura'); return (await r.json()) as unknown[]; };
    if (!(await filas(`/rest/v1/cancionero_cuentas?usuario=eq.${id}&select=usuario`)).length) return di(404, 'cuenta');
    // A otro administrador no: cada uno cambia la suya.
    if ((await filas(`/rest/v1/cancionero_admin?usuario=eq.${id}&select=usuario`)).length) return di(403, 'admin');
    const azar = crypto.getRandomValues(new Uint32Array(10));
    const nueva = Array.from(azar, (n) => LETRAS[n % LETRAS.length]).join('');
    const r = await fetch(`${base}/auth/v1/admin/users/${id}`, { method: 'PUT', headers: secreta, body: JSON.stringify({ password: nueva }) });
    return r.ok ? di(200, 'ok', { clave: nueva }) : di(500, 'error');
  } catch { return di(500, 'error'); }
});
