// Agregar una alabanza: título y letra en una sola pantalla. Si lo pegado trae los acordes, se reconocen solos.
import { h, icon, iconBtn, field, norm, cuantos } from '../ui.js';
import { importPlainText, importChordPro, lineasDudosas } from '../chordpro.js';
import { blankSong } from '../store.js';
import { formatKey } from '../chords.js';
import { esChordPro, importFiles } from './import.js';

let borrador = { titulo: '', autor: '', letra: '' }; // si se sale sin terminar, al volver sigue ahí

/** Partes sin nombre: la que se repite es el coro; las demás, versos en orden. */
export function nombrar(r) {
  if (!r.sections.length || !r.sections.every((s) => /^Parte \d+$/.test(s.name))) return r;
  const iguales = new Map(), queda = [], cambia = new Map();
  for (const s of r.sections) { const k = norm(s.text).replace(/\W+/g, ' ').trim(), ya = iguales.get(k); if (ya) cambia.set(s.id, ya); else { iguales.set(k, s.id); queda.push(s); } }
  const order = r.order.map((o) => ({ ...o, s: cambia.get(o.s) || o.s })), veces = (id) => order.filter((o) => o.s === id).length;
  const coro = queda.length > 1 && [...queda].sort((a, b) => veces(b.id) - veces(a.id))[0], hay = coro && veces(coro.id) > 1; let n = 0;
  return { ...r, order, sections: queda.map((s) => ({ ...s, name: hay && s === coro ? 'Coro' : `Verso ${++n}` })) };
}

export function leerPegado(texto) {
  if (!texto.trim()) return { sections: [], order: [], key: '', meta: {} };
  if (esChordPro(texto)) { const r = importChordPro(texto); return { ...r, key: r.meta.key }; }
  return { ...nombrar(importPlainText(texto)), meta: {} };
}

export function nuevaView(app) {
  const { store } = app, b = borrador;
  const aviso = h('div', { class: 'cn-leido', role: 'status' }), repetida = h('div'), dudas = h('div', { class: 'cn-dudas', role: 'status' });
  const titulo = h('input', { value: b.titulo, autocomplete: 'off', placeholder: 'Cómo se llama', oninput: () => { b.titulo = titulo.value; mirar(); } });
  const autor = h('input', { value: b.autor, autocomplete: 'off', placeholder: 'Opcional', oninput: () => { b.autor = autor.value; } });
  const letra = h('textarea', { class: 'cn-letranueva', value: b.letra, rows: 8, spellcheck: 'false', placeholder: 'Señor, mi Dios, al contemplar los cielos\nel firmamento y las estrellas mil…\n\nDeja una línea en blanco entre cada parte', oninput: () => { b.letra = letra.value; mirar(); } });
  const seguir = h('button', { class: 'cn-btn primary', onclick: crear });
  const buscar = h('a', { class: 'cn-btn', target: '_blank', rel: 'noopener' }, icon('search', 18), 'Buscar la letra');
  const archivo = h('input', { type: 'file', accept: '.pdf,application/pdf,.cho,.chordpro,.pro,.crd,.txt,.json', multiple: true, hidden: true, onchange: async () => { const pdf = []; const n = await importFiles(app, [...archivo.files], (s) => pdf.push(s)); archivo.value = ''; if (n) app.nav(n === 1 && pdf.length ? `/song/${pdf[0].id}` : '/'); } });

  function mirar() {
    const r = leerPegado(b.letra), t = b.titulo.trim() || r.meta.title || '', acordes = r.sections.reduce((n, s) => n + (s.text.match(/\[[^\]]+\]/g) || []).length, 0);
    const igual = t && store.songs().find((s) => norm(s.title).trim() === norm(t).trim());
    repetida.replaceChildren(...(igual ? [h('button', { class: 'cn-btn cn-texto', onclick: () => app.nav(`/song/${igual.id}`) }, `Ya está «${igual.title}». Verla`)] : []));
    buscar.hidden = !t || !!r.sections.length;
    buscar.href = `https://www.google.com/search?q=${encodeURIComponent(`${t} ${b.autor} letra y acordes`.replace(/\s+/g, ' '))}`;
    aviso.hidden = !r.sections.length;
    const nombre = new Map(r.sections.map((s) => [s.id, s.name]));
    aviso.replaceChildren(h('b', {}, r.order.map((o) => nombre.get(o.s)).filter(Boolean).join(' · ')), h('span', {}, acordes ? `Con ${cuantos(acordes, 'acorde', 'acordes')}, en ${formatKey(r.key, store.settings().notation)}` : 'Sin acordes todavía: los pones en el paso que sigue'));
    const raras = lineasDudosas(b.letra, r.sections); dudas.hidden = !raras.length;
    dudas.replaceChildren(h('b', {}, raras.length === 1 ? 'Hay una línea que no entendí' : `Hay ${raras.length} líneas que no entendí`), ...raras.slice(0, 4).map((x) => h('code', {}, x.length > 60 ? `${x.slice(0, 60)}…` : x)), h('span', {}, 'Si son acordes, corrígelas aquí arriba: si no, quedan como letra y no cambian de tono.'));
    seguir.textContent = acordes ? 'Guardar y revisar' : r.sections.length ? 'Seguir con los acordes' : 'Guardar'; seguir.disabled = !t;
  }
  function crear() {
    const r = leerPegado(b.letra), key = r.key || 'G';
    const song = blankSong({ title: b.titulo.trim() || r.meta.title || '', artist: b.autor.trim() || r.meta.artist || '', key, bpm: r.meta.bpm || 72, time: r.meta.time || '4/4', sections: r.sections });
    Object.assign(song.arrangements[0], { order: r.order, key, bpm: song.bpm, capo: r.meta.capo || 0 });
    store.anotar(song, 'creada', 'agregó la canción'); store.saveSong(song); borrador = { titulo: '', autor: '', letra: '' };
    app.reemplazar(`/song/${song.id}/edit/${r.sections.length ? 'acordes' : 'letra'}`);
  }
  mirar();
  return h('div', { class: 'cn-view cn-nueva' }, h('header', { class: 'cn-top' }, iconBtn('back', 'Volver', () => (app.anterior ? history.back() : app.nav('/'))), h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, 'Agregar alabanza')), iconBtn('upload', 'Desde un archivo', () => archivo.click()), archivo),
    h('div', { class: 'cn-scroll' }, h('div', { class: 'cn-page cn-stack' }, h('button', { class: 'cn-btn', onclick: () => archivo.click() }, icon('upload', 18), 'Cargar un PDF con letra y acordes'), field('Título', titulo), repetida, field('Autor o grupo', autor), field('Letra', letra, 'Puedes pegarla con los acordes encima, tal como sale en internet.'), buscar, dudas, aviso)),
    h('div', { class: 'cn-muelle solo' }, seguir));
}
