import { h, icon, sheet } from '../ui.js';

/** Texto del botón según cómo va la sesión. */
export function liveLabel(live) {
  if (!live.rol) return { text: 'En vivo', on: false };
  if (live.conexion !== 'conectado') return { text: 'Conectando…', on: true, warn: true };
  if (live.rol === 'dirige') return { text: 'Dirigiendo', on: true };
  if (live.perdido) return { text: 'Sin señal', on: true, warn: true };
  return { text: !live.estado ? 'Esperando' : live.dirige ? `Sigues a ${live.dirige}` : 'Siguiendo', on: true };
}

/** estadoActual(): {item, key, sec} de lo que se ve ahora; sin él se parte por la primera canción. */
export function liveSheet(app, setlist, estadoActual) {
  const { live } = app;
  const mine = live.setId === setlist.id ? live.rol : '';
  const row = (ic, title, text, fn, danger) => h('button', { class: 'cn-rowbtn' + (danger ? ' danger' : ''), onclick: () => { s.close(); fn(); } }, icon(ic), h('div', {}, h('b', {}, title), h('small', { class: 'cn-wraptext' }, text)));
  const s = sheet(app.root, { title: 'En vivo', content: h('div', { class: 'cn-list' },
    h('p', { class: 'cn-muted' }, 'Una persona dirige y los demás teléfonos cambian solos a la misma canción, tono y parte. Todos necesitan internet y abrir este mismo servicio. Sin señal, cada uno avanza a mano: las canciones siguen en el teléfono.'),
    mine !== 'dirige' ? row('mic', 'Dirigir', mine ? 'Tomo la dirección: los demás me siguen a mí' : 'Los demás ven la canción, el tono y la parte que yo marque', () => {
      const actual = estadoActual?.();
      const first = setlist.items.findIndex((it) => app.store.song(it.songId));
      if (!actual && first < 0) { app.toast('Este servicio no tiene canciones'); return; }
      const it = setlist.items[first], song = it && app.store.song(it.songId);
      live.dirigir(setlist.id, actual || { item: it.id, key: it.key || song.arrangements.find((a) => a.id === (it.arrId || song.defaultArr))?.key || song.key, sec: null });
      if (!actual) app.nav(`/set/${setlist.id}/play/${first}`);
      app.toast('Diriges: toca una parte arriba para llevar a todos');
    }) : null,
    mine !== 'sigue' ? row('users', 'Seguir', 'Mi teléfono va donde esté quien dirige. Mi cejilla y mi tamaño de letra no cambian', () => live.seguir(setlist.id)) : null,
    mine ? row('x', mine === 'dirige' ? 'Terminar' : 'Dejar de seguir', mine === 'dirige' ? 'Se corta para todos' : 'Vuelvo a moverme por mi cuenta', () => live.salir(), true) : null) });
}
