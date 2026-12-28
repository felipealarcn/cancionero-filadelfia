import test from 'node:test';
import assert from 'node:assert/strict';
import { formato, agregarAudio, quitarAudio, audiosDe, audiosPara, juntarAudios } from '../js/audios.js';
import { combinar, blankSong } from '../js/store.js';

test('reconoce los formatos del iPhone y del computador', () => {
  assert.deepEqual(formato('audio/x-m4a'), { ext: 'm4a', tipo: 'audio/mp4' });
  assert.equal(formato('audio/webm;codecs=opus').ext, 'webm');
  assert.equal(formato('', 'voz.MP3').ext, 'mp3');
  assert.equal(formato('video/mp4', 'a.mov'), null);
});
test('cada voz oye la suya, o la de Voces; lo quitado no vuelve al juntar', () => {
  const a = blankSong({ title: 'x' });
  const v = agregarAudio(a, { parte: 'voces', path: 'a.m4a' });
  assert.equal(audiosPara(a, 'soprano')[0].path, 'a.m4a');
  agregarAudio(a, { parte: 'soprano', path: 'b.m4a' });
  assert.equal(audiosPara(a, 'soprano')[0].path, 'b.m4a');
  const b = structuredClone(a); quitarAudio(b, v.id);
  assert.equal(audiosDe({ audios: juntarAudios(a.audios, b.audios) }).length, 1);
  assert.equal(audiosDe(combinar('song', a, b)).length, 1);
});
test('una ruta rara no entra', () => { assert.equal(juntarAudios([{ id: 'x', path: '../x.m4a' }]).length, 0); });
