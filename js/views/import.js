import { cuantos, h, sheet } from '../ui.js';
import { importPlainText, importChordPro, lyricsOnly } from '../chordpro.js';
import { blankSong, agregarPegado, quitarSeccion, setSongKey, marcarDato } from '../store.js';
import { parseChord } from '../chords.js';
import { leerPdf } from '../pdf.js';

/** Cómo contar lo que entró. */
export const textoImportado = (r) => (!r.songs && !r.setlists ? 'Ya las tenías al día' : r.songs ? cuantos(r.songs, 'canción importada', 'canciones importadas') : 'Servicio importado');

export const esChordPro = (t) => /\{\s*(title|t|soc|start_of_\w+|key|artist)\s*(:|\})/i.test(t);
function desdeChordPro(text, titulo, artista = '') {
  const r = importChordPro(text);
  const song = blankSong({ title: r.meta.title || titulo, artist: r.meta.artist || artista, key: r.meta.key || 'G', bpm: r.meta.bpm || 72, time: r.meta.time || '4/4', sections: r.sections });
  song.arrangements[0].order = r.order; song.arrangements[0].key = song.key; song.arrangements[0].capo = r.meta.capo || 0;
  return song;
}

export function createFromText(app, title, text, artist = '') {
  if (esChordPro(text)) return app.store.saveSong(desdeChordPro(text, title, artist));
  const r = importPlainText(text);
  const song = blankSong({ title, artist, key: r.key || 'G', sections: r.sections });
  const a = song.arrangements[0];
  a.order = r.order; a.key = song.key;
  app.store.saveSong(song);
  return song;
}

const igualTitulo = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const conLetra = (secs) => secs.some((s) => lyricsOnly(s.text).trim());
const conAcordes = (secs) => secs.some((s) => [...s.text.matchAll(/\[([^\]]+)\]/g)].some((m) => parseChord(m[1], true)));

/**
 * Lo leído de un PDF: canción nueva, o completa la que estaba sin letra o sin acordes.
 * Una completa solo se toca si se dice qué hacer: 'reemplazar' su letra o guardar otra 'aparte'.
 */
export function desdePdf(app, p, nombre, que) {
  const { store } = app, r = importPlainText(p.texto), titulo = p.titulo || nombre, key = p.tono || r.key;
  if (!r.sections.length) return null;
  const ya = store.songs().find((s) => igualTitulo(s.title) === igualTitulo(titulo));
  if (!ya || que === 'aparte') {
    const song = blankSong({ title: titulo, artist: p.autor, key: 'G', sections: r.sections });
    song.arrangements[0].order = r.order;
    if (key) setSongKey(song, key);
    store.anotar(song, 'creada', 'agregó la canción desde un PDF'); store.saveSong(song);
    return { song, como: 'nueva' };
  }
  const falta = (!conLetra(ya.sections) && conLetra(r.sections)) || (!conAcordes(ya.sections) && conAcordes(r.sections));
  const plano = (secs) => secs.map((s) => s.text.trim()).join('\n');
  if (!falta && plano(ya.sections) === plano(r.sections)) return { song: ya, como: 'igual' };
  if (!falta && que !== 'reemplazar') return { song: ya, como: 'preguntar' };
  const previo = JSON.parse(JSON.stringify(ya));
  store.guardarAntes(ya, previo, { siempre: true }); // para poder volver atrás
  while (ya.sections.length) quitarSeccion(ya, 0);
  agregarPegado(ya, { ...r, key });
  if (key) setSongKey(ya, key); // el tono es el de los acordes que entran
  if (/^Falta la letra/.test(ya.notes || '') && conLetra(r.sections)) { ya.notes = ''; marcarDato(ya, 'notes'); }
  store.anotar(ya, 'letra', 'cambió la letra'); store.saveSong(ya);
  return { song: ya, como: falta ? 'completada' : 'reemplazada' };
}

/** La alabanza del PDF ya está completa: qué hacer con ella. Cerrar la hoja es dejarla como está. */
function preguntar(app, titulo) {
  return new Promise((res) => {
    let s;
    const boton = (texto, valor, clase = '') => h('button', { class: 'cn-btn ' + clase, onclick: () => { res(valor); s.close(); } }, texto);
    s = sheet(app.root, { title: `Ya existe «${titulo}»`, onClose: () => res(null), content: h('div', { class: 'cn-stack' },
      h('p', {}, 'Ya tiene letra y acordes, distintos de los del PDF. Si la reemplazas, la versión de ahora se puede recuperar.'),
      boton('Reemplazar con el PDF', 'reemplazar', 'primary'), boton('Guardar aparte, como otra', 'aparte'), boton('Dejarla como está', null)) });
  });
}

export async function importFiles(app, files, alPdf) {
  let songs = 0, completas = 0, cambiadas = 0, other = 0, notas = 0; const malos = [], repetidas = [], dejadas = [];
  for (const f of files) {
    const name = f.name.replace(/\.[^.]+$/, '');
    try {
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
        const p = await leerPdf(f);
        let r = desdePdf(app, p, name);
        if (r?.como === 'preguntar') {
          const que = await preguntar(app, r.song.title);
          if (!que) { dejadas.push(r.song.title); continue; }
          r = desdePdf(app, p, name, que);
        }
        if (!r) malos.push(`${f.name} (no tiene texto: parece una foto)`);
        else if (r.como === 'igual') repetidas.push(r.song.title);
        else { if (r.como === 'nueva') songs++; else if (r.como === 'completada') completas++; else cambiadas++; alPdf?.(r.song); }
        continue;
      }
      const text = await f.text();
      if (/\.json$/i.test(f.name)) {
        const r = app.store.importBundle(JSON.parse(text), 'merge'); songs += r.songs; other += r.setlists + r.people; notas += r.notas || 0;
      } else if (/\.(cho|chordpro|pro|crd|chopro)$/i.test(f.name) ) {
        app.store.saveSong(desdeChordPro(text, name)); songs++;
      } else { createFromText(app, name, text); songs++; }
    } catch (e) { malos.push(f.name); }
  }
  const partes = [completas ? cuantos(completas, 'canción completada', 'canciones completadas') : '', cambiadas ? cuantos(cambiadas, 'canción reemplazada', 'canciones reemplazadas') : '', repetidas.length ? `Ya estaba igual: ${repetidas.join(', ')}` : '', dejadas.length ? `Sin cambios: ${dejadas.join(', ')}` : '', songs ? `${songs} ${songs === 1 ? 'canción importada' : 'canciones importadas'}` : '', other ? `${other} ${other === 1 ? 'servicio o músico importado' : 'servicios o músicos importados'}` : '', notas ? `${notas} ${notas === 1 ? 'nota personal' : 'notas personales'}` : '', malos.length ? `No pude leer: ${malos.join(', ')}` : ''].filter(Boolean);
  app.toast(partes.join(' · ') || 'No había nada nuevo que importar');
  return songs + completas + cambiadas;
}
