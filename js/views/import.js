import { cuantos } from '../ui.js';
import { importPlainText, importChordPro } from '../chordpro.js';
import { blankSong } from '../store.js';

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

export async function importFiles(app, files) {
  let songs = 0, other = 0, notas = 0; const malos = [];
  for (const f of files) {
    const name = f.name.replace(/\.[^.]+$/, '');
    try {
      const text = await f.text();
      if (/\.json$/i.test(f.name)) {
        const r = app.store.importBundle(JSON.parse(text), 'merge'); songs += r.songs; other += r.setlists + r.people; notas += r.notas || 0;
      } else if (/\.(cho|chordpro|pro|crd|chopro)$/i.test(f.name) ) {
        app.store.saveSong(desdeChordPro(text, name)); songs++;
      } else { createFromText(app, name, text); songs++; }
    } catch (e) { malos.push(f.name); }
  }
  const partes = [songs ? `${songs} ${songs === 1 ? 'canción importada' : 'canciones importadas'}` : '', other ? `${other} ${other === 1 ? 'servicio o músico importado' : 'servicios o músicos importados'}` : '', notas ? `${notas} ${notas === 1 ? 'nota personal' : 'notas personales'}` : '', malos.length ? `No pude leer: ${malos.join(', ')}` : ''].filter(Boolean);
  app.toast(partes.join(' · ') || 'No había nada nuevo que importar');
  return songs;
}
