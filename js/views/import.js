import { h, icon, sheet, field, cuantos } from '../ui.js';
import { importPlainText, importChordPro } from '../chordpro.js';
import { blankSong } from '../store.js';

/** Cómo contar lo que entró. */
export const textoImportado = (r) => (!r.songs && !r.setlists ? 'Ya las tenías al día' : r.songs ? cuantos(r.songs, 'canción importada', 'canciones importadas') : 'Servicio importado');

const esChordPro = (t) => /\{\s*(title|t|soc|start_of_\w+|key|artist)\s*(:|\})/i.test(t);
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

export function pasteSheet(app) {
  const title = h('input', { placeholder: 'Título', autocomplete: 'off' });
  const artist = h('input', { placeholder: 'Autor / grupo (opcional)', autocomplete: 'off' });
  const ta = h('textarea', { rows: 12, placeholder: 'Verso 1\nG        C\nSublime gracia\n…\n\nCoro\n…', spellcheck: 'false', class: 'cn-mono' });
  const s = sheet(app.root, {
    title: 'Pegar canción', wide: true,
    content: h('div', { class: 'cn-stack' },
      h('p', { class: 'cn-muted' }, 'Pega la letra con los acordes encima (como en cualquier cifrado) o ya en formato [G]letra. Detecto las secciones (Verso, Coro, Puente…) y las que se repiten.'),
      field('Título', title), field('Autor', artist), ta,
      h('button', { class: 'cn-btn primary', onclick: () => {
        if (!ta.value.trim()) { app.toast('Pega primero la canción'); return; }
        const song = createFromText(app, title.value.trim() || 'Canción nueva', ta.value, artist.value.trim());
        s.close(); app.nav(`/song/${song.id}/edit`); app.toast('Revisa el tono y las secciones');
      } }, 'Convertir y revisar')),
  });
}

export async function importFiles(app, files) {
  let songs = 0, other = 0, notas = 0; const malos = [];
  for (const f of files) {
    const text = await f.text();
    const name = f.name.replace(/\.[^.]+$/, '');
    try {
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

export function newSongSheet(app) {
  const file = h('input', { type: 'file', accept: '.cho,.chordpro,.pro,.crd,.txt,.json', multiple: true, hidden: true, onchange: async (e) => { await importFiles(app, [...e.target.files]); s.close(); app.nav('/'); } });
  const s = sheet(app.root, {
    title: 'Nueva canción',
    content: h('div', { class: 'cn-list' },
      h('button', { class: 'cn-rowbtn', onclick: () => { s.close(); app.nav('/song/new'); } }, icon('edit'), h('div', {}, h('b', {}, 'Escribirla desde cero'), h('small', {}, 'Secciones y acordes con teclas rápidas'))),
      h('button', { class: 'cn-rowbtn', onclick: () => { s.close(); pasteSheet(app); } }, icon('copy'), h('div', {}, h('b', {}, 'Pegar con acordes'), h('small', {}, 'Texto con acordes arriba de la letra'))),
      h('button', { class: 'cn-rowbtn', onclick: () => file.click() }, icon('upload'), h('div', {}, h('b', {}, 'Importar archivo'), h('small', {}, 'ChordPro (.cho), texto o respaldo .json'))), file),
  });
}
