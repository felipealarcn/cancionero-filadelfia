import { cuantos, h, sheet } from '../ui.js';
import { importPlainText, importChordPro, lyricsOnly } from '../chordpro.js';
import { blankSong, agregarPegado, quitarSeccion, setSongKey, marcarDato, marcarParte } from '../store.js';
import { parseChord } from '../chords.js';
import { leerPdf } from '../pdf.js';
import { ponerAcordes } from '../poner-acordes.js';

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
 * Lo leído de un PDF: canción nueva; si ya está con su letra, le pone los acordes encima sin cambiarla.
 * Una con acordes solo se toca si se dice qué hacer: 'acordes', 'reemplazar' todo o guardar otra 'aparte'.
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
  const plano = (secs) => secs.map((s) => s.text.trim()).join('\n');
  const cambiaTono = !!key && key !== ya.key && conAcordes(ya.sections);
  const sobre = conLetra(ya.sections) && conAcordes(r.sections) && ponerAcordes(ya.sections.map((s) => s.text), r.sections, { quitarViejos: cambiaTono });
  const calza = sobre && sobre.total && sobre.puestas >= sobre.total * 0.6; // menos que eso es otra letra
  const falta = (!conLetra(ya.sections) && conLetra(r.sections)) || (!conAcordes(ya.sections) && conAcordes(r.sections));
  if (!que) {
    if (!falta && (plano(ya.sections) === plano(r.sections) || (calza && !cambiaTono && sobre.textos.every((t, i) => t.trim() === ya.sections[i].text.trim())))) return { song: ya, como: 'igual' };
    if (conLetra(ya.sections) && !conAcordes(ya.sections) && calza) que = 'acordes';
    else if (!falta || conLetra(ya.sections)) return { song: ya, como: 'preguntar', sobre: calza ? sobre : null };
  }
  if (que === 'acordes') {
    store.guardarAntes(ya, ya, { siempre: true });
    ya.sections.forEach((s, i) => { if (s.text !== sobre.textos[i]) { s.text = sobre.textos[i]; marcarParte(s); } });
    if (key) setSongKey(ya, key);
    store.anotar(ya, 'letra', 'puso los acordes'); store.saveSong(ya);
    return { song: ya, como: 'acordes', sobre };
  }
  const previo = JSON.parse(JSON.stringify(ya));
  store.guardarAntes(ya, previo, { siempre: true }); // para poder volver atrás
  while (ya.sections.length) quitarSeccion(ya, 0);
  agregarPegado(ya, { ...r, key });
  if (key) setSongKey(ya, key); // el tono es el de los acordes que entran
  if (/^Falta la letra/.test(ya.notes || '') && conLetra(r.sections)) { ya.notes = ''; marcarDato(ya, 'notes'); }
  store.anotar(ya, 'letra', 'cambió la letra'); store.saveSong(ya);
  return { song: ya, como: que === 'reemplazar' ? 'reemplazada' : 'completada' };
}

/** La alabanza del PDF ya está completa: qué hacer con ella. Cerrar la hoja es dejarla como está. */
function preguntar(app, titulo, sobre) {
  return new Promise((res) => {
    let s;
    const boton = (texto, valor, clase = '') => h('button', { class: 'cn-btn ' + clase, onclick: () => { res(valor); s.close(); } }, texto);
    s = sheet(app.root, { title: `Ya existe «${titulo}»`, onClose: () => res(null), content: h('div', { class: 'cn-stack' },
      h('p', {}, sobre ? `Puedo poner los acordes del PDF sobre tu letra (${sobre.puestas} de ${sobre.total} líneas), sin cambiar las palabras ni el orden. La versión de ahora se puede recuperar.` : 'La letra del PDF es distinta a la que tienes. La versión de ahora se puede recuperar.'),
      sobre ? boton('Poner solo los acordes', 'acordes', 'primary') : null, boton('Reemplazar todo con el PDF', 'reemplazar', sobre ? '' : 'primary'), boton('Guardar aparte, como otra', 'aparte'), boton('Dejarla como está', null)) });
  });
}

export async function importFiles(app, files, alPdf) {
  let songs = 0, completas = 0, cambiadas = 0, other = 0, notas = 0; const malos = [], repetidas = [], dejadas = [], conSusAcordes = [];
  for (const f of files) {
    const name = f.name.replace(/\.[^.]+$/, '');
    try {
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
        const p = await leerPdf(f);
        let r = desdePdf(app, p, name);
        if (r?.como === 'preguntar') {
          const que = await preguntar(app, r.song.title, r.sobre);
          if (!que) { dejadas.push(r.song.title); continue; }
          r = desdePdf(app, p, name, que);
        }
        if (!r) malos.push(`${f.name} (no tiene texto: parece una foto)`);
        else if (r.como === 'igual') repetidas.push(r.song.title);
        else { if (r.como === 'nueva') songs++; else if (r.como === 'completada') completas++; else if (r.como === 'acordes') conSusAcordes.push(`${r.song.title} (${r.sobre.puestas} de ${r.sobre.total} líneas)`); else cambiadas++; alPdf?.(r.song); }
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
  const partes = [conSusAcordes.length ? `Acordes puestos: ${conSusAcordes.join(', ')}` : '', completas ? cuantos(completas, 'canción completada', 'canciones completadas') : '', cambiadas ? cuantos(cambiadas, 'canción reemplazada', 'canciones reemplazadas') : '', repetidas.length ? `Ya estaba igual: ${repetidas.join(', ')}` : '', dejadas.length ? `Sin cambios: ${dejadas.join(', ')}` : '', songs ? `${songs} ${songs === 1 ? 'canción importada' : 'canciones importadas'}` : '', other ? `${other} ${other === 1 ? 'servicio o músico importado' : 'servicios o músicos importados'}` : '', notas ? `${notas} ${notas === 1 ? 'nota personal' : 'notas personales'}` : '', malos.length ? `No pude leer: ${malos.join(', ')}` : ''].filter(Boolean);
  app.toast(partes.join(' · ') || 'No había nada nuevo que importar');
  return songs + completas + cambiadas + conSusAcordes.length;
}
