import test from 'node:test';
import assert from 'node:assert/strict';
import { sugerencias, corregirTexto } from '../js/tildes.js';
const song = (text, extra = {}) => ({ title: '', sections: [{ id: 'a', text }], ...extra });
const pares = (t, e) => sugerencias(song(t, e)).map((x) => `${x.de}>${x.a}`);

test('propone las que faltan, respetando mayúsculas y contando repeticiones', () => {
  const r = sugerencias(song('Angeles cantando estan\nCuan glorioso es el cantar\nlos angeles de Belen'));
  assert.deepEqual(r.map((x) => `${x.de}>${x.a}`), ['Angeles>Ángeles', 'estan>están', 'Cuan>Cuán', 'angeles>ángeles', 'Belen>Belén']);
  assert.equal(pares('CORAZON y cancion')[0], 'CORAZON>CORAZÓN');
});
test('lo dudoso no se toca', () => {
  assert.deepEqual(pares('Mas su gloria es eternal\nEl rio de la vida, esta es mi casa, si tu quieres'), []);
  assert.deepEqual(pares('Fe en el Señor, por el camino, con mi Dios'), []);
});
test('él y mí solo al terminar la frase; sobran las tildes de fe y dio', () => {
  assert.deepEqual(pares('Vivo en el,\nmurió por mi.\ntu eres mi fé\nDios dió su amor'), ['el>él', 'mi>mí', 'tu>tú', 'fé>fe', 'dió>dio']);
});
test('corrige sin mover los acordes, aun dentro de la palabra', () => {
  const t = 'Mi co[G]ra[D]zon [C]canta';
  assert.equal(corregirTexto(t, new Set(['corazon>corazón'])), 'Mi co[G]ra[D]zón [C]canta');
  assert.equal(corregirTexto(t, new Set()), t);
});
test('lo que se dejó así no se vuelve a proponer', () => {
  assert.deepEqual(pares('Belen', { tildesNo: ['Belen>Belén'] }), []);
});
test('lo que está bien escrito en la Biblia no se toca', () => {
  assert.deepEqual(pares('Después de estas cosas\nEstas son las generaciones\nlos que le invocan de veras\nYo se la daré\npara que yo reinara\nel que no amare al Señor'), []);
  assert.deepEqual(pares('tu estas conmigo\ncomo estas cantando'), ['tu>tú', 'estas>estás']);
});
test('palabras de la Biblia y de los himnos que no tienen otra lectura', () => {
  assert.deepEqual(pares('Jehova es mi pastor\nllename y usame\nel nacio en Belen'), ['Jehova>Jehová', 'llename>lléname', 'usame>úsame', 'nacio>nació', 'Belen>Belén']);
});
test('un renglón cortado no se toma como final de frase', () => {
  assert.deepEqual(pares('Y al que está en el\ntrono'), []);
  assert.deepEqual(pares('yo confío en el'), ['el>él']);
  assert.deepEqual(pares('todo lo dio por mi.\nAmén'), ['mi>mí']);
});
