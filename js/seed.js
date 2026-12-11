import { blankSong } from './store.js';
import { uid } from './chordpro.js';

function build(meta, secs, order, arrExtra = {}) {
  const sections = secs.map(([name, text]) => ({ id: uid(), name, text }));
  const byName = Object.fromEntries(sections.map((s) => [s.name, s.id]));
  const song = blankSong({ ...meta, sections });
  const a = song.arrangements[0];
  a.order = order.map((n) => (typeof n === 'string' ? { s: byName[n], note: '' } : { s: byName[n[0]], note: n[1] }));
  Object.assign(a, { key: meta.key, bpm: meta.bpm, ...arrExtra });
  return song;
}

export function sampleSongs() {
  return [
    build(
      { title: 'Tu fidelidad (ejemplo)', artist: 'Ejemplo Filadelfia', key: 'D', bpm: 72, time: '4/4', tags: ['ejemplo', 'adoración'], notes: 'Canción de ejemplo con letra original para probar la app. Bórrala cuando quieras.' },
      [
        ['Intro', '[D] [A] [Bm] [G]'],
        ['Verso 1', '[D]Cada mañana [A]nueva\n[Bm]tu fidelidad me [G]sostiene\n[D]En medio de la [A]noche\n[Bm]tu luz me [G]guía hoy'],
        ['Coro', '[G]Fiel eres [D]Señor\n[A]Mi roca y mi [Bm]refugio\n[G]Fiel eres [D]Señor\n[A]Siempre has sido [D]fiel'],
        ['Verso 2', '[D]Cuando el camino es [A]largo\n[Bm]tú vas delante de [G]mí\n[D]Tu gracia es suficien[A]te\n[Bm]para seguir con[G]fiando'],
        ['Puente', '[Bm]Todo pasará, [A]tu amor queda\n[G]Todo pasará, [A]tu amor queda'],
      ],
      ['Intro', 'Verso 1', 'Coro', 'Verso 2', 'Coro', ['Puente', 'Subir intensidad, solo batería y voz'], 'Coro', ['Coro', 'Cierre suave, último verso a capela']],
      { lead: 'Voz: Ana', notes: 'Empezar suave con teclado y subir en el puente.' },
    ),
    build(
      { title: 'Amazing Grace', artist: 'John Newton (dominio público)', key: 'G', bpm: 66, time: '3/4', tags: ['himno', 'dominio público'] },
      [
        ['Verso 1', 'A[G]mazing [G7]grace, how [C]sweet the [G]sound\nThat [G]saved a [Em]wretch like [D]me\nI [G]once was [G7]lost, but [C]now am [G]found\nWas [Em]blind, but [D]now I [G]see'],
        ['Verso 2', "'Twas [G]grace that [G7]taught my [C]heart to [G]fear\nAnd [G]grace my [Em]fears re[D]lieved\nHow [G]precious [G7]did that [C]grace ap[G]pear\nThe [Em]hour I [D]first be[G]lieved"],
        ['Verso 3', 'When [G]we\'ve been [G7]there ten [C]thousand [G]years\nBright [G]shining [Em]as the [D]sun\nWe\'ve [G]no less [G7]days to [C]sing God\'s [G]praise\nThan [Em]when we\'d [D]first be[G]gun'],
      ],
      ['Verso 1', 'Verso 2', 'Verso 3', 'Verso 1'],
    ),
  ];
}
