// Traer canciones de Filadelfia a otro espacio (el campamento). Solo el administrador elige cuáles.
import { h, icon, norm, calza, cuantos, sheet } from '../ui.js';
import { CASA } from '../espacio.js';

export function traerSheet(app) {
  const ya = new Set(app.store.songs().map((s) => norm(s.title)));
  const todas = app.cancionesDe(CASA).filter((s) => s.title?.trim() && !ya.has(norm(s.title))).sort((a, b) => a.title.localeCompare(b.title, 'es'));
  const elegidas = new Set();
  const lista = h('div', { class: 'cn-list' });
  const boton = h('button', { class: 'cn-btn primary', disabled: true }, 'Elige las canciones');
  const marcar = () => { boton.disabled = !elegidas.size; boton.textContent = elegidas.size ? `Traer ${cuantos(elegidas.size, 'canción', 'canciones')}` : 'Elige las canciones'; };
  const pintar = (q = '') => {
    const filas = todas.filter((s) => !q || calza([s.title, s.artist].join(' '), q));
    lista.replaceChildren(...filas.map((s) => {
      const caja = h('input', { type: 'checkbox', checked: elegidas.has(s.id), onchange: () => { if (caja.checked) elegidas.add(s.id); else elegidas.delete(s.id); marcar(); } });
      return h('label', { class: 'cn-traer' }, caja, h('span', {}, h('b', {}, s.title), s.artist ? h('small', {}, s.artist) : null));
    }));
    if (!filas.length) lista.append(h('p', { class: 'cn-muted' }, todas.length ? 'Nada coincide con tu búsqueda.' : 'No quedan canciones de Filadelfia por traer. Si faltan, abre Filadelfia una vez para que bajen.'));
  };
  pintar();
  const buscar = h('input', { type: 'search', placeholder: 'Buscar canción', 'aria-label': 'Buscar canción', oninput: () => pintar(norm(buscar.value)) });
  const s = sheet(app.root, { title: 'Traer de Filadelfia', content: h('div', { class: 'cn-stack' }, buscar, lista, h('div', { class: 'cn-pie' }, boton)) });
  boton.onclick = async () => {
    boton.disabled = true; boton.textContent = 'Trayendo…';
    try {
      const n = await app.cuenta.copiarCanciones([...elegidas], app.espacio);
      s.close(); app.sync?.schedule(0);
      app.toast(n === 1 ? 'Llegó 1 canción' : `Llegaron ${n} canciones`);
    } catch { marcar(); app.toast('No se pudo. Revisa la señal e inténtalo de nuevo'); }
  };
}

/** El botón, que aparece solo al administrador cuando no está en Filadelfia. */
export function botonTraer(app) {
  const caja = h('div', { class: 'cn-traer-caja' });
  if (app.espacio && app.espacio !== CASA && app.cuenta?.sesion() && app.cuenta.copiarCanciones) {
    app.cuenta.soyAdmin().then((si) => { if (si) caja.append(h('button', { class: 'cn-btn sm', onclick: () => traerSheet(app) }, icon('plus', 16), 'Traer de Filadelfia')); }, () => {});
  }
  return caja;
}
