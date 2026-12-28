// Revisar las tildes de una canción: cada propuesta se acepta o se deja como está.
import { h, sheet } from '../ui.js';
import { marcarDato, marcarParte } from '../store.js';
import { sugerencias, corregirTexto } from '../tildes.js';

export function corregir(app, song, lista) {
  const { store } = app, aceptadas = new Set(lista.map((x) => x.clave));
  store.guardarAntes(song, structuredClone(song), { siempre: true }); // se puede volver atrás desde «Historia»
  for (const s of song.sections) {
    const t = corregirTexto(s.text, aceptadas);
    if (t !== s.text) { s.text = t; marcarParte(s); }
  }
  const titulo = corregirTexto(song.title, aceptadas);
  if (titulo !== song.title) { song.title = titulo; marcarDato(song, 'title'); }
  store.anotar(song, 'tildes', 'corrigió las tildes');
  store.saveSong(song); app.sync?.schedule(0);
}

export function tildesSheet(app, song, alCambiar = () => {}) {
  const { store } = app;
  if (app.sync && !store.settings().yo) { app.toast('Antes dinos quién eres: así queda quién hizo cada cambio'); app.nav('/entrar'); return; }
  const lista = h('div', { class: 'cn-stack' });
  let hoja = null;
  function pintar() {
    const s = sugerencias(song);
    if (!s.length) { hoja?.close(); return; }
    lista.replaceChildren(
      h('p', { class: 'cn-muted' }, 'Revisa cada una. Lo que corrijas lo ve todo el equipo, y puedes volver atrás desde «Historia».'),
      ...s.map((x) => h('div', { class: 'cn-tilde' },
        h('div', {}, h('b', {}, h('s', {}, x.de), ' → ', x.a), h('small', {}, `«${x.linea}»${x.veces > 1 ? ` · ${x.veces} veces` : ''}`)),
        h('div', { class: 'cn-row' },
          h('button', { class: 'cn-btn sm', onclick: () => { song.tildesNo = [...new Set([...(song.tildesNo || []), x.clave])]; store.saveSong(song); pintar(); alCambiar(); } }, 'Dejar así'),
          h('button', { class: 'cn-btn sm primary', onclick: () => { corregir(app, song, [x]); pintar(); alCambiar(); } }, 'Corregir')))),
      s.length > 1 ? h('button', { class: 'cn-btn primary', onclick: () => { corregir(app, song, s); app.toast('Tildes corregidas'); pintar(); alCambiar(); } }, `Corregir las ${s.length}`) : null);
  }
  pintar();
  hoja = sheet(app.root, { title: 'Tildes', content: lista });
}
