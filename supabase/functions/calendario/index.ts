// Entrega un culto como evento (.ics) para que el iPhone ofrezca «Agregar al calendario» y cada uno elija en cuál.
// Solo recibe los identificadores del servicio y de la persona: el texto sale de la base, nadie puede escribir un evento propio.
import { icsDeServicio } from './calendario.js';

const base = Deno.env.get('SUPABASE_URL')!, clave = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default;
const rest = async (ruta: string) => {
  const r = await fetch(`${base}/rest/v1/${ruta}`, { headers: { apikey: clave } });
  if (!r.ok) throw new Error(`base ${r.status}`);
  return r.json();
};
const ID = /^[A-Za-z0-9_-]{1,80}$/;
const texto = (status: number, t: string) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

Deno.serve(async (req: Request) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return texto(405, 'No se puede.');
  const q = new URL(req.url).searchParams, id = q.get('s') ?? '', persona = q.get('p') ?? '';
  if (!ID.test(id) || (persona && !ID.test(persona))) return texto(400, 'El enlace está incompleto.');
  try {
    const [fila] = await rest(`cancionero_items?select=data&tipo=eq.setlist&id=eq.${id}&deleted=eq.false`);
    const l = fila?.data;
    if (!l || !/^\d{4}-\d{2}-\d{2}$/.test(l.date ?? '')) return texto(404, 'Ese servicio todavía no está en la nube. Espera unos segundos y vuelve a intentarlo.');
    const ids: string[] = (l.items ?? []).map((i: any) => String(i.songId)).filter((x: string) => ID.test(x));
    const canciones = ids.length ? await rest(`cancionero_items?select=id,data&tipo=eq.song&deleted=eq.false&id=in.(${ids.join(',')})`) : [];
    const titulo = new Map(canciones.map((c: any) => [c.id, String(c.data?.title ?? '')]));
    const ics = icsDeServicio(l, {
      rol: persona ? String((l.team ?? []).find((t: any) => t.pid === persona)?.role ?? '') : '',
      partes: persona ? (Array.isArray(l.programa) ? l.programa : []).filter((m: any) => m?.pid === persona).map((m: any) => String(m.que ?? '')) : [],
      canciones: ids.map((x) => titulo.get(x)).filter(Boolean) as string[],
      enlace: `https://iglesia-filadelfia.github.io/cancionero-filadelfia/#/set/${id}`,
    });
    return new Response(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `inline; filename="culto-${l.date}.ics"`, 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error(String((e as Error)?.message ?? e));
    return texto(500, 'No se pudo armar el evento. Vuelve a intentarlo.');
  }
});
