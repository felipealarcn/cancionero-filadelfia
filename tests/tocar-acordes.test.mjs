import test from 'node:test';
import assert from 'node:assert/strict';
import { leerLinea, escribirLinea, ponerAcorde, quitarAcorde, moverAcorde, partirSilabas, copiarAcordes, trozos } from '../js/tocar-acordes.js';

test('leerLinea separa letra y acordes', () => {
  assert.deepEqual(leerLinea('[G]Sublime [C]gracia'), { letra: 'Sublime gracia', acordes: [{ pos: 0, chord: 'G' }, { pos: 8, chord: 'C' }], especial: false });
});

test('líneas especiales', () => {
  for (const raw of ['', '   ', '> suave', '{c: x2}', '[G] [C]  [D]']) {
    const l = leerLinea(raw);
    assert.equal(l.especial, true, raw);
    assert.equal(escribirLinea(l), raw);
    assert.equal(ponerAcorde(raw, 0, 0, 'G'), raw);
  }
});

test('ida y vuelta exacta', () => {
  for (const raw of ['[G]Sublime [C]gracia', 'sin acordes', 'fin[D]', '[C][D]dos juntos', 'a[][Am7/G]b  [E] [F]', '  [Sol]con espacios  ']) {
    assert.equal(escribirLinea(leerLinea(raw)), raw);
  }
});

test('poner, reemplazar y quitar sin tocar las demás líneas', () => {
  const t = '> intro\nSanto santo\n\n[G]Gloria';
  const a = ponerAcorde(t, 1, 6, 'D');
  assert.equal(a, '> intro\nSanto [D]santo\n\n[G]Gloria');
  assert.equal(t, '> intro\nSanto santo\n\n[G]Gloria');
  assert.equal(ponerAcorde(a, 1, 6, 'Em'), '> intro\nSanto [Em]santo\n\n[G]Gloria');
  assert.equal(quitarAcorde(a, 1, 6), t);
  assert.equal(quitarAcorde(a, 1, 2), a);
  assert.equal(ponerAcorde(t, 9, 0, 'D'), t);
  assert.equal(ponerAcorde(t, 1, 0, ' '), t);
});

test('acordes después de la última palabra', () => {
  const a = ponerAcorde('amén', 0, 4, 'G');
  assert.equal(a, 'amén[G]');
  const b = ponerAcorde(a, 0, 5, 'C');
  assert.equal(b, 'amén[G] [C]');
  assert.equal(quitarAcorde(b, 0, 5), a);
});

test('mover se limita y no pisa', () => {
  assert.equal(moverAcorde('[G]ab', 0, 0, -1), '[G]ab');
  assert.equal(moverAcorde('[G]ab', 0, 0, 1), 'a[G]b');
  assert.equal(moverAcorde('[G]ab', 0, 0, 10), 'ab[G]');
  assert.equal(moverAcorde('[G]a[C]b', 0, 0, 1), '[G]a[C]b');
  assert.equal(moverAcorde('[G]e\u0301a', 0, 0, 1), 'e\u0301[G]a');
});

test('sílabas', () => {
  const casos = {
    Sublime: 'Su-bli-me', gracia: 'gra-cia', 'día': 'dí-a', 'María': 'Ma-rí-a', cielo: 'cie-lo', poder: 'po-der', 'océano': 'o-cé-a-no',
    leer: 'le-er', ciudad: 'ciu-dad', muchacho: 'mu-cha-cho', llama: 'lla-ma', tierra: 'tie-rra', queremos: 'que-re-mos', guitarra: 'gui-ta-rra',
    'pingüino': 'pin-güi-no', agua: 'a-gua', hombre: 'hom-bre', alabanza: 'a-la-ban-za', instante: 'ins-tan-te', entrega: 'en-tre-ga',
    'Señor': 'Se-ñor', 'CORAZÓN': 'CO-RA-ZÓN', hoy: 'hoy', y: 'y', reyes: 're-yes', muy: 'muy', 'aleluya': 'a-le-lu-ya', Israel: 'Is-ra-el',
    'oído': 'o-í-do', 'rey,': 'rey,', '¡Santo!': '¡San-to!', '(x2)': '(x2)', 'Cristo...': 'Cris-to...',
  };
  for (const [p, esperado] of Object.entries(casos)) {
    assert.equal(partirSilabas(p).join('-'), esperado, p);
  }
  for (const p of ['—¿Quién?—', 'Jesu-cristo', 'corazón'.normalize('NFD'), '123', '']) assert.equal(partirSilabas(p).join(''), p);
});

test('trozos cubren la letra y cortan en los acordes', () => {
  const g = trozos('Santo  es', [{ pos: 1, chord: 'G' }, { pos: 6, chord: 'C' }]);
  assert.equal(g.flat().map((t) => t.text).join(''), 'Santo  es');
  assert.deepEqual(g.flat().map((t) => t.pos), [0, 1, 3, 5, 6, 7]);
});

test('copiar acordes por sílaba', () => {
  assert.equal(copiarAcordes('[G]Sublime [C]gracia\n\n[D]del Señor', '> v2\nPerdido fui mas [A]él\nme halló'), '> v2\n[G]Perdido [C]fui mas él\n[D]me halló');
});

test('copiar: faltan sílabas, final y líneas de más', () => {
  assert.equal(copiarAcordes('uno dos [E]tres', 'sol'), 'sol[E]');
  assert.equal(copiarAcordes('amén[G] [C]', 'gloria[F]'), 'gloria[G] [C]');
  assert.equal(copiarAcordes('[G]a', 'b\n[F]c'), '[G]b\n[F]c');
  assert.equal(copiarAcordes('sin nada', '[F]c d'), 'c d');
  const origen = '[G]San[D]to san[C]to[Em]';
  assert.equal(copiarAcordes(origen, origen), origen);
});
