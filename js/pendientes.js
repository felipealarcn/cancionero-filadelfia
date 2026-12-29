// Lo que un líder tiene por hacer antes del próximo culto. Cada líder de área ve lo suyo; el del ministerio, todo.
import { convocado, puestosLibres } from './historial.js';
import { sinPartitura } from './partituras.js';
import { audiosDe } from './audios.js';
import { momentos } from './programa.js';

const AREA = { equipo: ['musicos', 'voces'], sonido: ['multimedia'], programa: ['multimedia'], partituras: ['musicos'], acordes: ['musicos'], guias: ['voces'], tildes: ['voces', 'multimedia'] };
export const meToca = (cargo, id) => cargo === 'ministerio' || !!AREA[id]?.includes(cargo);

const n = (k, uno, varios) => (k === 1 ? uno : `${k} ${varios}`);

/** [{ id, titulo, sub, ruta? , lista? }]: `ruta` abre una pantalla; `lista` abre las canciones ya filtradas. */
export function pendientes(cargo, { setlists, songs, scores, people, hoy, dia, sinAcordes, conTildes }) {
  if (!cargo) return [];
  const prox = setlists.filter((l) => l.date >= hoy && (l.team || []).some(convocado)).sort((a, b) => a.date.localeCompare(b.date))[0];
  const r = [];
  if (prox) {
    const del = `del ${dia(prox.date)}`, cs = [...new Set((prox.items || []).map((i) => i.songId))].map((id) => songs.find((s) => s.id === id)).filter(Boolean);
    const libres = puestosLibres(setlists, prox).map((x) => x.rol.toLowerCase());
    if (libres.length) r.push({ id: 'equipo', titulo: `Falta ${libres.join(', ')} ${del}`, sub: 'Toca para buscar quién puede', ruta: `/set/${prox.id}` });
    if (!prox.sonido?.length) r.push({ id: 'sonido', titulo: `Falta el sonido ${del}`, sub: 'Quién va en cada canal y dónde se pone', ruta: `/set/${prox.id}/sonido` });
    if (!momentos(prox).length) r.push({ id: 'programa', titulo: `Falta el programa ${del}`, sub: 'El orden del culto y quién hace cada cosa', ruta: `/set/${prox.id}/programa` });
    const part = sinPartitura(prox, scores, people);
    if (part.length) r.push({ id: 'partituras', titulo: `Faltan partituras ${del}`, sub: part.map((x) => x.instrumento).join(', '), ruta: `/set/${prox.id}` });
    const mudas = cs.filter((s) => !audiosDe(s).length);
    if (mudas.length) r.push({ id: 'guias', titulo: n(mudas.length, '1 canción del culto sin guía de voz', 'canciones del culto sin guía de voz'), sub: mudas.map((s) => s.title || 'Sin título').join(' · '), ruta: `/set/${prox.id}/ensayar` });
  }
  if (sinAcordes) r.push({ id: 'acordes', titulo: n(sinAcordes, '1 canción sin acordes', 'canciones sin acordes'), sub: 'Toca para verlas y ponérselos', lista: 'acordes' });
  if (conTildes) r.push({ id: 'tildes', titulo: n(conTildes, '1 canción con tildes por revisar', 'canciones con tildes por revisar'), sub: 'Toca para revisarlas una por una', lista: 'tildes' });
  return r.filter((x) => meToca(cargo, x.id));
}
