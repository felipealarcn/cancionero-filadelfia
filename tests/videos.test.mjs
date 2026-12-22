import { test } from 'node:test';
import assert from 'node:assert/strict';
import { idYouTube, videosDe, videoPara, agregarVideo, quitarVideo, juntarVideos, urlLista, urlBuscar } from '../js/videos.js';

const V = 'jNQXAC9IVRw', W = 'aqz-KE-bpKQ';
test('reconoce los enlaces de YouTube y rechaza lo demás', () => {
  for (const u of [`https://www.youtube.com/watch?v=${V}&t=3s`, `https://youtu.be/${V}?si=x`, `https://youtube.com/shorts/${V}`, `https://m.youtube.com/watch?app=desktop&v=${V}`,
    `https://music.youtube.com/watch?v=${V}&list=R`, `https://www.youtube.com/live/${V}`, `youtu.be/${V}`, `Mira esto: https://youtu.be/${V}`]) assert.equal(idYouTube(u), V, u);
  for (const u of ['', 'hola', 'https://youtube.com/@canal', `https://malo.com/watch?v=${V}`, `https://youtube.com.malo.com/watch?v=${V}`, 'https://youtu.be/corto', 'javascript:alert(1)']) assert.equal(idYouTube(u), '', u);
});
test('cada parte cae en la más cercana', () => {
  const s = { title: 'X', link: `https://youtu.be/${V}` };
  assert.deepEqual([videoPara(s, 'tenor').de, videoPara(s, 'tenor').video.vid], ['general', V]);
  agregarVideo(s, { parte: 'voces', vid: W });
  assert.equal(videoPara(s, 'tenor').de, 'voces');
  assert.equal(videoPara(s, 'bajo').de, 'general');
  assert.equal(videoPara({ title: 'Y' }, 'bajo'), null);
});
test('dos personas agregan a la vez y nadie pierde el suyo; lo quitado no revive', () => {
  const a = { title: 'X' }, b = { title: 'X' };
  const va = agregarVideo(a, { parte: 'bajo', vid: V }); agregarVideo(b, { parte: 'voces', vid: W });
  const j = juntarVideos(a.videos, b.videos);
  assert.equal(j.length, 2);
  const c = { videos: j }; quitarVideo(c, va.id);
  assert.deepEqual(videosDe({ videos: juntarVideos(c.videos, a.videos) }).map((v) => v.parte), ['voces']);
  assert.deepEqual(juntarVideos(a.videos, c.videos), juntarVideos(c.videos, a.videos));
});
test('enlaces de lista y búsqueda', () => {
  assert.equal(urlLista([V, W]), `https://www.youtube.com/watch_videos?video_ids=${V},${W}`);
  assert.ok(urlBuscar({ title: 'Año & fe', artist: '' }, 'bajo').endsWith('A%C3%B1o%20%26%20fe%20bajo%20el%C3%A9ctrico%20tutorial'));
});
