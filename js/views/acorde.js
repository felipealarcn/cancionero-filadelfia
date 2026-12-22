import { h, sheet } from '../ui.js';
import { notasDe, guitarra, svgGuitarra, svgPiano } from '../diagramas.js';

/** Cómo se hace un acorde, en guitarra y piano. */
export function chordSheet(app, chord) {
  const notas = notasDe(chord);
  if (!notas) return;
  const pos = guitarra(chord);
  sheet(app.root, { title: chord, content: h('div', { class: 'cn-stack' },
    h('div', { class: 'cn-card' }, h('b', {}, 'Guitarra'),
      pos.length ? h('div', { class: 'cn-diagrow' }, pos.map((p) => svgGuitarra(p))) : h('p', { class: 'cn-muted' }, 'No tengo una posición para este acorde.'),
      pos[0]?.sinBajo ? h('p', { class: 'cn-muted' }, 'Sin el bajo indicado: ese lo hace el bajista o el teclado.') : null),
    h('div', { class: 'cn-card' }, h('b', {}, 'Piano'), h('div', { class: 'cn-diagrow' }, svgPiano(notas))),
    notas.exacto ? null : h('p', { class: 'cn-muted' }, 'Mostrado en su forma más simple.')) });
}
