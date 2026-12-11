import test from 'node:test';
import assert from 'node:assert/strict';
import { parseChord, renderChord, transposeKey, semisBetween, formatKey, diatonic, keyInfo } from '../js/chords.js';

const t = (s, shift, key, notation = 'abc') => renderChord(parseChord(s), { shift, flats: keyInfo(key).flats, notation });

test('lee C D E y Do Re Mi', () => {
  assert.equal(parseChord('G#m7').suffix, 'm7');
  assert.equal(parseChord('Sol#m7').n, 4);
  assert.equal(parseChord('Lam').suffix, 'm');
  assert.equal(parseChord('Fadd9').n, 3);
  assert.equal(parseChord('C6/9').suffix, '6/9');
  assert.equal(parseChord('D/F#').bass.n, 3);
  assert.equal(parseChord('Dios'), null);
  assert.equal(parseChord('N.C.'), null);
  assert.equal(parseChord('mi', true), null);
});
test('transpone con la grafía del tono destino', () => {
  assert.equal(t('G', 2, 'A'), 'A');
  assert.equal(t('E', 3, 'G'), 'G');
  assert.equal(t('B', 1, 'C'), 'C');
  assert.equal(t('C', 2, 'Bb'), 'D');
  assert.equal(t('G', 3, 'Bb'), 'Bb');
  assert.equal(t('D/F#', 2, 'E'), 'E/G#');
  assert.equal(t('Em7', 5, 'A'), 'Am7');
});
test('notación latina', () => {
  assert.equal(t('G#m', 0, 'E', 'latin'), 'Sol#m');
  assert.equal(t('Bb', 0, 'F', 'latin'), 'Sib');
  assert.equal(formatKey('Em', 'latin'), 'Mim');
});
test('tonos', () => {
  assert.equal(transposeKey('G', 7), 'D');
  assert.equal(transposeKey('Em', 3), 'Gm');
  assert.equal(semisBetween('G', 'A'), 2);
  assert.equal(keyInfo('Dm').flats, true);
});
test('escala diatónica', () => {
  const d = diatonic('G').map((x) => x.chord).join(' ');
  assert.equal(d, 'G Am Bm C D Em F#dim');
  assert.equal(diatonic('Am').map((x) => x.deg).join(' '), 'i ii° III iv v VI VII');
});
