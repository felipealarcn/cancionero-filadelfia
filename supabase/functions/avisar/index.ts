// Avisos al teléfono (Web Push). Solo cosas del programa: se abrió un servicio, está el sonido, o lo que te toca en el culto.
// Los manda un líder; el texto lo arma esta función con lo que hay en la base: nadie puede escribir un mensaje propio.
import webpush from 'npm:web-push@3.6.7';

const LLAVE = 'sb_publishable_OPh9pTO63yURfJ7Qt66wFA_aE8WBn6w'; // la misma llave pública de la app
const SITIOS = ['https://iglesia-filadelfia.github.io', 'https://felipealarcn.github.io'];
const base = Deno.env.get('SUPABASE_URL')!, clave = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default;
const rest = async (ruta: string, init: RequestInit = {}) => {
  const r = await fetch(`${base}/rest/v1/${ruta}`, { ...init, headers: { apikey: clave, 'Content-Type': 'application/json', ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`base ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};

async function llaves() {
  let [k] = await rest('cancionero_push_llaves?select=publica,privada');
  if (!k) {
    const n = webpush.generateVAPIDKeys();
    await rest('cancionero_push_llaves?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ id: 1, publica: n.publicKey, privada: { k: n.privateKey } }) });
    [k] = await rest('cancionero_push_llaves?select=publica,privada');
  }
  return k;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fecha = (s: string) => { const d = new Date(`${s}T12:00:00Z`); return Number.isNaN(+d) ? '' : `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`; };
const LUGAR: Record<string, string> = { ai: 'atrás izquierda', ac: 'atrás al centro', ad: 'atrás derecha', di: 'adelante izquierda', dc: 'adelante al centro', dd: 'adelante derecha' };

Deno.serve(async (req: Request) => {
  const origen = req.headers.get('origin') ?? '';
  const cors = { 'Access-Control-Allow-Origin': SITIOS.includes(origen) ? origen : SITIOS[0], 'Access-Control-Allow-Headers': 'apikey, content-type, authorization', 'Access-Control-Allow-Methods': 'GET, POST', Vary: 'Origin' };
  const di = (status: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.headers.get('apikey') !== LLAVE) return di(401, { codigo: 'no' });
  try {
    if (req.method === 'GET') return di(200, { publica: (await llaves()).publica });
    if (req.method !== 'POST') return di(405, { codigo: 'no' });

    const d = await req.json();
    // La prueba es solo para el mismo teléfono que la pide: hay que conocer su dirección secreta y el texto es fijo.
    if (d?.tipo === 'prueba') {
      const endpoint = String(d.endpoint ?? '');
      if (!endpoint || endpoint.length > 1000) return di(400, { codigo: 'datos' });
      const [s] = await rest(`cancionero_push?select=endpoint,p256dh,auth&endpoint=eq.${encodeURIComponent(endpoint)}`);
      if (!s) return di(404, { codigo: 'falta' });
      const huella = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
      const [antes] = await rest(`cancionero_avisos?select=enviado&servicio=eq.p-${huella}&tipo=eq.prueba`);
      if (antes && Date.now() - Date.parse(antes.enviado) < 30000) return di(429, { codigo: 'espera' });
      await rest('cancionero_avisos?on_conflict=servicio,tipo', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ servicio: `p-${huella}`, tipo: 'prueba', enviado: new Date().toISOString() }) });
      const k = await llaves();
      webpush.setVapidDetails('https://iglesia-filadelfia.github.io/cancionero-filadelfia/', k.publica, k.privada.k);
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ titulo: 'Aviso de prueba', texto: 'Listo: los avisos te llegan a este teléfono.', ruta: '#/yo' }), { TTL: 300 });
      } catch (e: any) {
        console.error(`prueba ${e?.statusCode} ${e?.body ?? e?.message ?? ''}`);
        return di(502, { codigo: 'rechazado' });
      }
      return di(200, { enviados: 1 });
    }

    // Quién lo pide: tiene que ser un líder con su sesión.
    const u = await fetch(`${base}/auth/v1/user`, { headers: { apikey: clave, Authorization: req.headers.get('authorization') ?? '' } });
    if (!u.ok) return di(401, { codigo: 'sesion' });
    const { id: usuario } = await u.json();
    const tipo = ['servicio', 'sonido', 'programa'].includes(d?.tipo) ? String(d.tipo) : '';
    const id = String(d?.servicio ?? '');
    if (!tipo || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) return di(400, { codigo: 'datos' });
    const [fila] = await rest(`cancionero_items?select=data,espacio&tipo=eq.setlist&id=eq.${id}&deleted=eq.false`);
    if (!fila) return di(404, { codigo: 'falta' });
    // Manda el líder del espacio de ese servicio, o el administrador.
    const uid = encodeURIComponent(usuario), espacio = encodeURIComponent(fila.espacio);
    const [admin] = await rest(`cancionero_admin?select=usuario&usuario=eq.${uid}`);
    const [c] = await rest(`cancionero_cuentas?select=aprobada,lider,area&usuario=eq.${uid}&espacio=eq.${espacio}`);
    const [e] = await rest(`cancionero_espacios?select=nombre,abierto,abre,cierra&id=eq.${espacio}`);
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
    const activo = !!e?.abierto && (!e.abre || hoy >= e.abre) && (!e.cierra || hoy <= e.cierra);
    if (!admin && !(activo && c?.aprobada && (c.lider || c.area))) return di(403, { codigo: 'no' });
    const casa = fila.espacio === 'filadelfia';
    const l = fila.data, nombre = String(l.name || 'Servicio').slice(0, 60);

    // Un mismo aviso, a lo más cada 10 minutos.
    const [previo] = await rest(`cancionero_avisos?select=enviado&servicio=eq.${id}&tipo=eq.${tipo}`);
    if (previo && Date.now() - Date.parse(previo.enviado) < 600000) return di(429, { codigo: 'espera' });
    await rest('cancionero_avisos?on_conflict=servicio,tipo', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ servicio: id, tipo, enviado: new Date().toISOString() }) });

    const k = await llaves();
    webpush.setVapidDetails('https://iglesia-filadelfia.github.io/cancionero-filadelfia/', k.publica, k.privada.k);
    const canales = new Map<string, string>();
    for (const x of Array.isArray(l.sonido) ? l.sonido : []) {
      if (x.pid) canales.set(x.pid, [`Tu canal: ${String(x.canal || '?').slice(0, 6)}`, String(x.que || '').slice(0, 40), LUGAR[x.lugar] ?? ''].filter(Boolean).join(' · '));
    }
    const partes = new Map<string, string[]>();
    for (const x of Array.isArray(l.programa) ? l.programa : []) {
      if (x?.pid) partes.set(x.pid, [...(partes.get(x.pid) ?? []), String(x.que || '').slice(0, 60)]);
    }
    const gente = new Set((await rest(`cancionero_items?select=id&tipo=eq.person&deleted=eq.false&espacio=eq.${espacio}&limit=3000`)).map((x: any) => x.id));
    const subs = (await rest('cancionero_push?select=endpoint,p256dh,auth,persona&limit=600')).filter((s: any) => gente.has(s.persona));
    let enviados = 0;
    await Promise.all(subs.filter((s: any) => tipo === 'servicio' || (tipo === 'sonido' ? canales : partes).has(s.persona)).map(async (s: any) => {
      const aviso = tipo === 'servicio'
        ? { titulo: `Se abrió: ${nombre}`, texto: `${fecha(l.date)}. Si puedes servir, anótate.` }
        : tipo === 'sonido'
          ? { titulo: `Sonido del ${fecha(l.date)}`, texto: canales.get(s.persona) }
          : { titulo: `Culto del ${fecha(l.date)}`, texto: `Te toca: ${partes.get(s.persona)!.join(', ')}` };
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...aviso, ruta: `#${casa ? '' : `/e/${fila.espacio}`}/set/${id}${tipo === 'servicio' ? '' : `/${tipo}`}`, ...(casa ? {} : { titulo: `${e.nombre} · ${aviso.titulo}` }) }), { TTL: 259200 });
        enviados++;
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await rest(`cancionero_push?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' });
      }
    }));
    return di(200, { enviados });
  } catch (e) {
    console.error(String((e as Error)?.message ?? e));
    return di(500, { codigo: 'error' });
  }
});
