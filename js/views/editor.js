import { h, icon, iconBtn, field, debounce, sheet, segmented } from '../ui.js';
import { tapEditor, copiarAcordes, separar, corregirLetra, sinIndicacion, conIndicacion, filasDeAcordes, escribirFilas, BORRAR } from '../tocar-acordes.js';
import { sonarAcorde } from '../audio.js';
import { uid, importPlainText, sectionKind } from '../chordpro.js';
import { sigueA, heredado, cambiarTexto, rellenar, conAcordes } from '../gemelas.js';
import { fotoCancion, cambios } from '../memoria.js';
import { letraDe } from '../versiones.js';
import { agregarPegado, marcarDato, marcarParte, quitarSeccion, duplicarSeccion, moverSeccion, setSongKey } from '../store.js';
import { KEYS_MAJOR, KEYS_MINOR, diatonic, formatKey, parseChord, renderChord } from '../chords.js';
import { urlBuscar, videosDe } from '../videos.js';
import { videosSheet } from './videos.js';

const QUICK = [['Intro', 'Intro'], ['Verso', 'Verso'], ['Pre-coro', 'Pre-coro'], ['Coro', 'Coro'], ['Puente', 'Puente'], ['Instrumental', 'Instrumental'], ['Final', 'Final']];

const hasChord = (t) => /\[[^\]]+\]/.test(t);
// Las que suelen ir sin letra: ahí los acordes se ponen en fila, aunque se hayan escrito sin corchetes.
const SIN_LETRA = ['intro', 'inst', 'outro'];
const filasDe = (sec) => filasDeAcordes(sec.text, SIN_LETRA.includes(sectionKind(sec.name)));
/** Sin letra: está vacía y es de las que van así, o solo tiene acordes e indicaciones. */
const esSinLetra = (sec) => { const f = filasDe(sec); return !!f && (f.length > 0 || SIN_LETRA.includes(sectionKind(sec.name))); };
const NOMBRES = ['Intro', 'Verso 1', 'Verso 2', 'Verso 3', 'Verso 4', 'Pre-coro', 'Coro', 'Coro 2', 'Puente', 'Instrumental', 'Final'];

export function editorView(app, id, startTab) {
  const { store } = app;
  const song = store.song(id);
  if (!song) return h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, 'Canción no encontrada.'));
  let tab = ['letra', 'acordes', 'orden', 'datos'].includes(startTab) ? startTab : song.sections.some((x) => x.text.trim()) ? 'acordes' : 'letra';
  let filaNueva = ''; // parte que espera el primer acorde de una línea nueva
  let curArr = song.arrangements.find((a) => a.id === song.defaultArr) || song.arrangements[0];
  let pincel = ''; // acorde elegido abajo: cada sílaba que se toca lo recibe
  // Solo se guarda si algo cambió: entrar y salir no debe pisar lo que otro haya hecho.
  let sucio = false;
  const foto = fotoCancion(song); // para anotar al guardar qué se cambió
  const alAbrir = JSON.parse(JSON.stringify(song)); // y para poder volver a como estaba
  const guardar = () => { if (!sucio) return; sucio = false; if (!store.song(song.id)) return; if (song.title.trim()) for (const [k, q] of cambios(foto, song)) store.anotar(song, k, q); if (letraDe(alAbrir) !== letraDe(song)) store.guardarAntes(song, alAbrir); store.saveSong(song); };
  const luego = debounce(guardar, 350);
  const save = () => { deshacerBarra.hidden = false; sucio = true; store.tocar(song); luego(); };
  const dato = (campo) => { marcarDato(song, campo); save(); };
  app.editando = () => sucio;
  // Todo se guarda solo, así que tiene que haber cómo volver: a como estaba al abrir.
  const deshacerBarra = h('div', { class: 'cn-deshacer', hidden: true }, h('span', {}, 'Cambiaste esta canción'), h('button', { class: 'cn-btn sm', type: 'button', onclick: async () => {
    if (!(await app.confirm({ title: 'Deshacer mis cambios', text: 'La canción vuelve a como estaba cuando la abriste.', ok: 'Deshacer' }))) return;
    volverAlAbrir();
  } }, 'Deshacer'));
  function volverAlAbrir() {
    const antes = JSON.parse(JSON.stringify(alAbrir)), ahora = new Map(song.sections.map((x) => [x.id, x]));
    const habia = new Set(antes.sections.map((x) => x.id)), quitadas = (song.partesQuitadas ||= {}), nuevas = new Map();
    for (const id of ahora.keys()) if (!habia.has(id)) quitadas[id] = Date.now();
    antes.sections.forEach((x) => {
      // Una parte que se quitó vuelve con otro nombre interno: el anterior ya está anotado como quitado.
      if (quitadas[x.id]) { const nuevo = uid(); nuevas.set(x.id, nuevo); x.id = nuevo; } else x.at = Math.max(x.at || 0, ahora.get(x.id)?.at || 0);
      marcarParte(x);
    });
    antes.arrangements.forEach((a) => a.order.forEach((o) => { if (nuevas.has(o.s)) o.s = nuevas.get(o.s); }));
    song.sections = antes.sections; song.arrangements = antes.arrangements;
    for (const k of ['title', 'artist', 'key', 'keyOk', 'bpm', 'time', 'tags', 'notes']) {
      if (JSON.stringify(song[k]) === JSON.stringify(antes[k])) continue;
      song[k] = antes[k]; marcarDato(song, k);
    }
    curArr = song.arrangements.find((a) => a.id === curArr?.id) || song.arrangements[0];
    save(); guardar(); deshacerBarra.hidden = true; render(); app.toast('Quedó como estaba');
  }
  // Las partes repetidas quedan con sus acordes escritos: así corregir la letra de una no se los quita.
  rellenar(song).forEach(marcarParte);
  const nueva = !song.title.trim() && !song.sections.some((s) => s.text.trim());
  // Se abrió directo en el editor y recién llegó la canción de la base: se muestra lo nuevo.
  app.onCleanup(store.onRemote((claves) => { if (claves.has(`song:${id}`) && !sucio) setTimeout(() => app.recargar()); }));
  const body = h('div', { class: 'cn-scroll' });
  const n = () => store.settings().notation;

  const tabs = h('nav', { class: 'cn-tabs2' });
  const TABS = [['letra', 'Letra'], ['acordes', 'Acordes'], ['orden', 'Orden'], ['datos', 'Datos']];
  function drawTabs() { tabs.innerHTML = ''; TABS.forEach(([k, l]) => tabs.append(h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; render(); } }, l))); }

  const top = h('header', { class: 'cn-top' }, iconBtn('back', 'Listo', () => finish()),
    h('div', { class: 'cn-titlewrap' }, h('div', { class: 'cn-title' }, song.title || 'Canción'), h('div', { class: 'cn-sub', id: 'savedmsg' }, 'Se guarda solo')),
    h('button', { class: 'cn-btn primary sm', onclick: () => finish() }, 'Listo'));

  function finish() {
    guardar();
    // Vuelve a donde estaba (la canción o el servicio), sin dejar el editor en el camino.
    if (app.anterior === `/song/${song.id}` || /^\/set\/[^/]+\/play\//.test(app.anterior || '')) history.back();
    else app.reemplazar(`/song/${song.id}`);
  }

  // ---------- Datos
  function renderDatos() {
    const keys = [...KEYS_MAJOR, ...KEYS_MINOR];
    const keySel = h('select', { onchange: (e) => { setSongKey(song, e.target.value); save(); } },
      keys.map((k) => h('option', { value: k, selected: k === song.key }, formatKey(k, n()))));
    const timeSel = h('select', { onchange: (e) => { song.time = e.target.value; dato('time'); } }, ['4/4', '3/4', '6/8', '2/4', '12/8', '5/4'].map((t) => h('option', { value: t, selected: t === song.time }, t)));
    body.append(h('div', { class: 'cn-page cn-stack' },
      field('Título', h('input', { value: song.title, placeholder: 'Nombre de la canción', autocomplete: 'off', oninput: (e) => { song.title = e.target.value; dato('title'); } })),
      field('Autor / grupo', h('input', { value: song.artist, placeholder: 'Quién la escribió o la canta', autocomplete: 'off', oninput: (e) => { song.artist = e.target.value; dato('artist'); } })),
      h('div', { class: 'cn-grid3' },
        field('Tono original', keySel),
        field('BPM', h('input', { type: 'number', inputmode: 'numeric', min: 30, max: 240, value: song.bpm || '', oninput: (e) => { song.bpm = +e.target.value || 0; dato('bpm'); } })),
        field('Compás', timeSel)),
      h('p', { class: 'cn-muted cn-pista' }, 'El tono en que están escritos los acordes.'),
      etiquetas(),
      field('Enlace de referencia', h('input', { type: 'url', value: song.link || '', placeholder: 'YouTube, Spotify…', oninput: (e) => { song.link = e.target.value; dato('link'); } })),
      field('Notas generales', h('textarea', { rows: 3, value: song.notes || '', placeholder: 'Detalles que todos deben saber', oninput: (e) => { song.notes = e.target.value; dato('notes'); } }))));
  }

  /** Las etiquetas, con las que ya se usan a un toque: así no quedan «Himno» e «himnos» por separado. */
  function etiquetas() {
    const llave = (t) => t.toLocaleLowerCase('es');
    const input = h('input', { value: (song.tags || []).join(', '), placeholder: 'adoración, himno, navidad…', autocomplete: 'off', oninput: (e) => { song.tags = e.target.value.split(',').map((t) => t.trim()).filter(Boolean); dato('tags'); pintar(); } });
    const usadas = [...new Map(store.songs().flatMap((x) => x.tags || []).map((t) => [llave(t), t])).values()].sort((a, b) => a.localeCompare(b, 'es'));
    const chips = h('div', { class: 'cn-chips wrap' });
    function pintar() {
      const ya = new Set((song.tags || []).map(llave));
      chips.replaceChildren(...usadas.filter((t) => !ya.has(llave(t))).slice(0, 8).map((t) => h('button', { type: 'button', class: 'cn-pill', 'aria-label': `Agregar etiqueta ${t}`, onclick: () => { song.tags = [...(song.tags || []), t]; input.value = song.tags.join(', '); dato('tags'); pintar(); } }, `+ ${t}`)));
      chips.hidden = !chips.children.length;
    }
    pintar();
    return h('div', { class: 'cn-stack' }, field('Etiquetas', input, 'Separadas por coma'), chips);
  }

  // ---------- Letra
  function addSection(name) {
    const count = song.sections.filter((s) => sectionKind(s.name) === sectionKind(name)).length;
    const label = ['Verso', 'Coro', 'Puente', 'Pre-coro'].includes(name) && count ? `${name} ${count + 1}` : name === 'Verso' ? 'Verso 1' : name;
    const sec = { id: uid(), name: label, text: '' };
    marcarParte(sec); song.sections.push(sec);
    const a = song.arrangements.find((x) => x.id === song.defaultArr) || song.arrangements[0];
    a?.order.push({ s: sec.id, note: '' });
    save(); render();
    setTimeout(() => body.querySelector(`[data-sec="${sec.id}"] textarea`)?.focus(), 50);
  }
  /** La letra se escribe limpia, sin corchetes; los acordes la siguen (ver corregirLetra). */
  function cuadroLetra(sec) {
    const filas = filasDe(sec);
    if (filas?.length) return h('div', { class: 'cn-stack' }, h('p', { class: 'cn-muted' }, `Sin letra: ${filas.flat().map(mostrar).join(' · ')}`),
      h('button', { class: 'cn-btn sm', onclick: () => { tab = 'acordes'; render(); } }, 'Cambiar en «Acordes»'));
    // La indicación se escribe en «Acordes»: aquí va solo la letra.
    const { indicacion, resto } = sinIndicacion(sec.text);
    let m = separar(resto);
    const alAbrir = m; // los acordes que había, por si la letra se borra para escribirla de nuevo
    const aviso = h('div', { class: 'cn-perdidos', role: 'status', hidden: true });
    const avisar = () => {
      const n = alAbrir.acordes.length - m.acordes.length;
      aviso.hidden = n < 1 || (n < 2 && m.acordes.length > 0);
      if (!aviso.hidden) aviso.replaceChildren(h('span', {}, n === 1 ? 'Se quitó 1 acorde' : `Se quitaron ${n} acordes`),
        h('button', { class: 'cn-btn sm', type: 'button', onclick: () => { m = alAbrir; ta.value = m.letra; guardarParte(); avisar(); } }, 'Recuperar la letra con acordes'));
    };
    const guardarParte = () => { sec.text = conIndicacion(indicacion, unir(m)); marcarParte(sec); crecer([ta]); save(); };
    const unir = ({ letra, acordes }) => [...acordes].reverse().reduce((t, a) => `${t.slice(0, a.pos)}[${a.chord}]${t.slice(a.pos)}`, letra);
    const ta = h('textarea', { spellcheck: 'false', value: m.letra, placeholder: SIN_LETRA.includes(sectionKind(sec.name)) ? 'Si no lleva letra, déjalo así: sus acordes van en «Acordes»' : 'Escribe o pega la letra de esta parte', 'aria-label': `Letra de ${sec.name}`,
      oninput: () => { m = corregirLetra(m, ta.value); guardarParte(); avisar(); },
      onpaste: (e) => {
        // Pegaron un cifrado: los acordes de encima quedan en su sílaba en vez de volverse letra.
        const t = e.clipboardData?.getData('text') || '', r = importPlainText(t).sections.map((x) => x.text).join('\n');
        if (/\[/.test(t) || !hasChord(r)) return;
        e.preventDefault();
        const antes = corregirLetra(m, ta.value.slice(0, ta.selectionStart) + ta.value.slice(ta.selectionEnd)), i = ta.selectionStart, p = separar(r);
        m = { letra: antes.letra.slice(0, i) + p.letra + antes.letra.slice(i), acordes: [...antes.acordes.filter((a) => a.pos < i), ...p.acordes.map((a) => ({ ...a, pos: a.pos + i })), ...antes.acordes.filter((a) => a.pos >= i).map((a) => ({ ...a, pos: a.pos + p.letra.length }))] };
        ta.value = m.letra; guardarParte(); app.toast('Los acordes quedaron en su lugar');
      } });
    return h('div', { class: 'cn-stack' }, ta, aviso);
  }
  function nombreParte(sec) {
    const sel = h('select', { class: 'cn-secname', 'aria-label': 'Qué parte es', onchange: () => {
      if (sel.value !== '\0') { sec.name = sel.value; marcarParte(sec); save(); return; }
      const inp = h('input', { class: 'cn-secname', value: sec.name, maxlength: 40, 'aria-label': 'Nombre de la parte', oninput: () => { sec.name = inp.value; marcarParte(sec); save(); } });
      sel.replaceWith(inp); inp.focus(); inp.select();
    } }, [...new Set([sec.name, ...NOMBRES])].map((v) => h('option', { value: v, selected: v === sec.name }, v)), h('option', { value: '\0' }, 'Otro nombre…'));
    return sel;
  }
  function renderLetra() {
    const wrap = h('div', { class: 'cn-page cn-stack' });
    song.sections.forEach((sec, i) => wrap.append(h('section', { class: 'cn-card sec', 'data-sec': sec.id },
      h('div', { class: 'cn-row between' }, nombreParte(sec), h('div', { class: 'cn-row tight' },
        i ? iconBtn('up', 'Subir parte', () => move(i, -1)) : null, i < song.sections.length - 1 ? iconBtn('down', 'Bajar parte', () => move(i, 1)) : null, iconBtn('copy', 'Duplicar parte', () => dup(i)), iconBtn('trash', 'Eliminar parte', () => del(i), 'danger'))), cuadroLetra(sec))));
    wrap.append(h('div', { class: 'cn-card' }, h('b', {}, song.sections.length ? 'Agregar otra parte' : 'Parte por parte'), h('div', { class: 'cn-chips wrap' }, QUICK.map(([v, l]) => h('button', { class: 'cn-pill', onclick: () => addSection(v) }, l))),
      h('button', { class: 'cn-btn', onclick: () => pasteInto() }, icon('copy', 18), 'Pegar canción completa')));
    body.append(wrap);
    requestAnimationFrame(() => crecer());
  }

  // ---------- Acordes: se elige uno abajo y se tocan las sílabas donde entra
  const muelle = h('div', { class: 'cn-muelle', role: 'group', 'aria-label': 'Acordes' });
  const mostrar = (c) => { const p = parseChord(c); return p ? renderChord(p, { notation: n() }) : c; };
  function dibujarMuelle() {
    muelle.hidden = tab !== 'acordes' || !song.sections.some((x) => x.text.trim() || esSinLetra(x));
    if (muelle.hidden) return;
    const x = [...muelle.querySelectorAll('.cn-muelle-fila')].map((f) => f.scrollLeft), escala = diatonic(song.key, n());
    const otros = [...new Set(song.sections.flatMap((s) => [...s.text.matchAll(/\[([^\]]+)\]/g)].map((m) => mostrar(m[1]))))].filter((c) => parseChord(c) && !escala.some((d) => d.chord === c));
    if (pincel && pincel !== BORRAR && !escala.some((d) => d.chord === pincel) && !otros.includes(pincel)) otros.unshift(pincel);
    const usar = (c) => { pincel = pincel === c ? '' : c; if (pincel && c !== BORRAR) sonarAcorde(c); editores.forEach((e) => e.cerrar()); dibujarMuelle(); filasPintar.forEach((f) => f()); };
    const b = (c, sub) => h('button', { class: 'cn-acorde' + (pincel === c ? ' on' : ''), 'aria-pressed': String(pincel === c), onclick: () => usar(c) }, h('b', {}, c), sub ? h('small', {}, sub) : null);
    muelle.replaceChildren(h('p', { role: 'status' }, pincel === BORRAR ? 'Toca los acordes que quieras quitar' : pincel ? ['Toca cada sílaba donde entra ', h('b', {}, pincel)].reduce((s, y) => { s.append(y); return s; }, h('span', {})) : 'Elige un acorde y toca la sílaba donde va'),
      h('div', { class: 'cn-muelle-fila tono' }, escala.map((d) => b(d.chord, d.deg))),
      h('div', { class: 'cn-muelle-fila' }, otros.slice(0, 12).map((c) => b(c)), h('button', { class: 'cn-acorde texto', onclick: otroAcorde }, 'Otro acorde'),
        h('button', { class: 'cn-acorde texto' + (pincel === BORRAR ? ' on' : ''), 'aria-pressed': String(pincel === BORRAR), onclick: () => usar(BORRAR) }, 'Borrar')));
    muelle.querySelectorAll('.cn-muelle-fila').forEach((f, i) => { f.scrollLeft = x[i] || 0; });
  }
  /** Armar un acorde fuera del tono sin saber escribirlo: nota, tipo y bajo. */
  function otroAcorde() {
    const base = parseChord(pincel === BORRAR ? '' : pincel), notas = KEYS_MAJOR.map((k) => mostrar(k)), tipos = [['', 'Mayor'], ['m', 'Menor'], ['7', '7'], ['m7', 'm7'], ['maj7', 'maj7'], ['sus4', 'sus4'], ['sus2', 'sus2'], ['add9', 'add9'], ['dim', 'dim']];
    let raiz = base ? mostrar(renderChord({ ...base, suffix: '', bass: null }, { notation: 'abc' })) : mostrar(song.key.replace(/m$/, '')), tipo = tipos.some(([t]) => t === base?.suffix) ? base.suffix : '', bajo = '';
    const caja = h('div', { class: 'cn-stack' }), nombre = () => raiz + tipo + (bajo && bajo !== raiz ? `/${bajo}` : '');
    const pintar = () => {
      const op = (v, l, on, fn) => h('button', { class: 'cn-key' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { fn(v); sonarAcorde(nombre()); pintar(); } }, l);
      caja.replaceChildren(h('div', { class: 'cn-keygrid' }, notas.map((k) => op(k, k, k === raiz, (v) => { raiz = v; }))),
        h('div', {}, h('b', {}, 'Tipo'), h('div', { class: 'cn-keygrid tres' }, tipos.map(([t, l]) => op(t, l, t === tipo, (v) => { tipo = v; })))),
        field('Con otro bajo', h('select', { onchange: (e) => { bajo = e.target.value; sonarAcorde(nombre()); pintar(); } }, h('option', { value: '' }, 'No'), notas.filter((k) => k !== raiz).map((k) => h('option', { value: k, selected: k === bajo }, `${raiz}${tipo}/${k}`)))),
        h('div', { class: 'cn-pie' }, h('button', { class: 'cn-btn primary', onclick: () => { pincel = nombre(); s.close(); editores.forEach((e) => e.cerrar()); dibujarMuelle(); filasPintar.forEach((f) => f()); } }, `Usar ${nombre()}`)));
    };
    const s = sheet(app.root, { title: 'Otro acorde', content: caja }); pintar();
  }
  let editores = [], filasPintar = [];
  /** El campo de la indicación de una parte: «suave», «solo piano», «se repite»… */
  function campoIndicacion(sec) {
    return h('input', { class: 'cn-indica', value: sinIndicacion(sec.text).indicacion, maxlength: 120, placeholder: 'Indicación (opcional): suave, solo piano…', 'aria-label': `Indicación de ${sec.name}`,
      oninput: (e) => { sec.text = conIndicacion(e.target.value, sinIndicacion(sec.text).resto); marcarParte(sec); save(); } });
  }
  /** Intro, instrumental y demás: los acordes uno tras otro, sin letra debajo. */
  function parteSinLetra(sec) {
    const caja = h('div', { class: 'cn-stack' });
    const poner = (filas) => { sec.text = conIndicacion(sinIndicacion(sec.text).indicacion, escribirFilas(filas)); song.keyOk = true; marcarParte(sec); save(); pintar(); dibujarMuelle(); };
    function pintar() {
      const filas = filasDe(sec) || [], con = pincel && pincel !== BORRAR, nueva = filaNueva === sec.id;
      const agregar = () => {
        if (!con) { app.toast('Primero elige un acorde abajo'); return; }
        const f = filas.map((x) => [...x]); if (nueva || !f.length) f.push([]);
        f[f.length - 1].push(pincel); filaNueva = ''; sonarAcorde(pincel); poner(f);
      };
      const mas = () => h('button', { type: 'button', class: 'cn-fac mas', onclick: agregar }, con ? `+ ${pincel}` : '+ Acorde');
      caja.replaceChildren(...filas.map((f, i) => h('div', { class: 'cn-fila' }, f.map((a, k) => h('button', { type: 'button', class: 'cn-fac', 'aria-label': `Quitar ${mostrar(a)}`, onclick: () => poner(filas.map((x, j) => (j === i ? x.filter((_, q) => q !== k) : x))) }, mostrar(a), h('i', { 'aria-hidden': 'true' }, '×'))),
        i === filas.length - 1 && !nueva ? mas() : null)),
        ...[!filas.length || nueva ? h('div', { class: 'cn-fila' }, mas()) : null,
          h('p', { class: 'cn-muted cn-pista' }, filas.length ? 'Toca un acorde para quitarlo.' : 'Elige un acorde abajo y toca «+ Acorde».'),
          filas.length && !nueva ? h('button', { type: 'button', class: 'cn-btn sm cn-otralinea', onclick: () => { filaNueva = sec.id; pintar(); } }, 'Otra línea') : null].filter(Boolean));
    }
    pintar(); filasPintar.push(pintar);
    return [campoIndicacion(sec), caja];
  }
  function renderAcordes() {
    filasPintar = [];
    if (!song.sections.some((s) => s.text.trim() || esSinLetra(s))) { body.append(h('div', { class: 'cn-empty' }, h('h3', {}, 'Primero va la letra'), h('p', {}, 'Cuando esté, aquí le pones los acordes.'), h('button', { class: 'cn-btn primary', onclick: () => { tab = 'letra'; render(); } }, 'Escribir la letra'))); return; }
    const keys = [...KEYS_MAJOR, ...KEYS_MINOR], hayVideo = videosDe(song).length;
    const wrap = h('div', { class: 'cn-page cn-stack' }, h('div', { class: 'cn-row between' },
      h('label', { class: 'cn-row' }, h('span', { class: 'cn-muted' }, 'Tono'), h('select', { onchange: (e) => { setSongKey(song, e.target.value); pincel = ''; save(); render(); } }, keys.map((k) => h('option', { value: k, selected: k === song.key }, formatKey(k, n()))))),
      hayVideo ? h('button', { class: 'cn-btn sm', onclick: () => videosSheet(app, song) }, icon('play', 16), 'Escucharla') : song.title ? h('a', { class: 'cn-btn sm', href: urlBuscar(song, 'general'), target: '_blank', rel: 'noopener' }, icon('play', 16), 'Escucharla') : null));
    const pintores = [];
    editores = song.sections.filter((s) => s.text.trim() || esSinLetra(s)).map((sec) => {
      if (esSinLetra(sec)) { wrap.append(h('section', { class: 'cn-card sec', 'data-sec': sec.id }, h('span', { class: 'cn-chip k-' + sectionKind(sec.name) }, sec.name), parteSinLetra(sec))); return { cerrar() {} }; }
      const caja = h('section', { class: 'cn-card sec', 'data-sec': sec.id });
      wrap.append(caja);
      const p = tarjetaConLetra(sec, caja, (otras) => pintores.forEach((q) => { if (q !== p) q.refrescar(otras); }));
      pintores.push(p);
      return p;
    });
    body.append(wrap);
  }
  /** Los acordes de una parte, en una línea, para reconocerlos sin abrirla. */
  const resumen = (sec) => [...sec.text.matchAll(/\[([^\]]+)\]/g)].map((m) => mostrar(m[1])).join(' · ');
  /** Una parte con letra: se le ponen acordes, o dice de cuál los toma si es una repetida. */
  function tarjetaConLetra(sec, caja, avisar) {
    // Se cambió aparte pero quedó igual que la original: vuelve a seguirla.
    if (sec.propia) { delete sec.propia; if (!sigueA(song, sec)) sec.propia = true; }
    let ed = null, de = null;
    const titulo = h('span', { class: 'cn-chip k-' + sectionKind(sec.name) }, sec.name);
    // La indicación tiene su campo arriba: al editor va solo lo demás.
    const sin = () => sinIndicacion(sec.text).resto;
    const copy = h('div', { class: 'cn-chips wrap' });
    const drawCopy = () => {
      copy.innerHTML = '';
      const from = song.sections.filter((s) => s !== sec && hasChord(s.text) && sectionKind(s.name) === sectionKind(sec.name));
      if (ed && !hasChord(sec.text)) from.slice(0, 2).forEach((s) => copy.append(h('button', { class: 'cn-pill', onclick: () => { poner(copiarAcordes(s.text, sec.text)); ed.setText(sin()); app.toast('Acordes copiados. Revisa que calcen'); } }, `Los mismos de ${s.name}`)));
    };
    function poner(texto) {
      const otras = cambiarTexto(song, sec, texto);
      [sec, ...otras].forEach(marcarParte);
      titulo.textContent = sec.name;
      song.keyOk = true; save(); avisar(otras); drawCopy(); dibujarMuelle();
    }
    function pintar() {
      de = sigueA(song, sec);
      titulo.textContent = sec.name;
      if (de) {
        ed = null;
        caja.replaceChildren(titulo, campoIndicacion(sec),
          h('p', { class: 'cn-muted' }, `Mismos acordes que ${de.name === sec.name ? 'la primera vez' : de.name}: ${resumen(conAcordes(sec) ? sec : { text: heredado(de, sec) })}`),
          h('button', { type: 'button', class: 'cn-btn sm cn-otralinea', onclick: () => { if (!conAcordes(sec)) sec.text = heredado(de, sec); sec.propia = true; marcarParte(sec); save(); pintar(); dibujarMuelle(); } }, 'Cambiar solo en esta'));
        return;
      }
      ed = tapEditor({ text: sin(), key: song.key, notation: n(), recientes: [...new Set(song.sections.flatMap((s) => [...s.text.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])))].slice(0, 8), pincel: () => pincel, onAbrir: (si) => { muelle.classList.toggle('fuera', si); },
        onChange: (t) => poner(conIndicacion(sinIndicacion(sec.text).indicacion, t)) });
      drawCopy();
      caja.replaceChildren(titulo, campoIndicacion(sec), ...(sec.propia ? [h('p', { class: 'cn-muted cn-pista' }, 'Esta tiene sus propios acordes.')] : []), copy, ed.el);
    }
    pintar();
    return {
      cerrar: () => ed?.cerrar(),
      // Otra parte cambió: puede que esta la siga, o que haya recibido sus acordes.
      refrescar(otras) {
        if (!!sigueA(song, sec) !== !!de || de) pintar();
        else { if (otras.includes(sec)) ed?.setText(sin()); drawCopy(); }
      },
    };
  }
  /** Cada cuadro mide lo que su letra: las líneas largas bajan en vez de cortarse. */
  function crecer(cuales = body.querySelectorAll('.cn-card.sec textarea')) {
    const y = body.scrollTop;
    cuales.forEach((ta) => { ta.rows = 3; ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; });
    body.scrollTop = y;
  }
  function move(i, d) { if (moverSeccion(song, i, d)) { save(); render(); } }
  function dup(i) { duplicarSeccion(song, i); save(); render(); }
  async function del(i) {
    const s = song.sections[i];
    if (s.text.trim() && !(await app.confirm({ title: 'Eliminar parte', text: `Se borrará «${s.name}» y saldrá del orden.`, ok: 'Eliminar', danger: true }))) return;
    quitarSeccion(song, i); save(); render();
  }
  function pasteInto() {
    const ta = h('textarea', { rows: 12, class: 'cn-mono', spellcheck: 'false', placeholder: 'Con o sin los acordes encima' });
    const s = sheet(app.root, { title: 'Pegar canción completa', wide: true, content: h('div', { class: 'cn-stack' },
      h('p', { class: 'cn-muted' }, 'Se suma al final de lo que ya está.'), ta,
      h('button', { class: 'cn-btn primary', onclick: () => {
        const r = importPlainText(ta.value); if (!r.sections.length) { app.toast('No encontré texto'); return; }
        agregarPegado(song, r); save(); s.close(); render();
      } }, 'Agregar')) });
  }

  // ---------- Orden / versiones
  function renderOrden() {
    const wrap = h('div', { class: 'cn-page cn-stack' });
    const vers = h('div', { class: 'cn-chips wrap' }, song.arrangements.map((a) => h('button', { class: 'cn-pill' + (a === curArr ? ' on' : ''), onclick: () => { curArr = a; render(); } }, a.name + (a.id === song.defaultArr ? ' ★' : ''))),
      h('button', { class: 'cn-pill', onclick: () => { const c = JSON.parse(JSON.stringify(curArr)); c.id = uid(); c.name = 'Versión nueva'; song.arrangements.push(c); curArr = c; save(); render(); } }, icon('plus', 16), 'Nueva versión'));
    wrap.append(h('p', { class: 'cn-muted' }, 'Una versión es cómo la cantan: el orden de las partes, el tono, la cejilla y las notas. Puedes tener una para el domingo, otra para jóvenes…'), vers);
    const keys = [...KEYS_MAJOR, ...KEYS_MINOR];
    wrap.append(h('div', { class: 'cn-card cn-stack' },
      field('Nombre de la versión', h('input', { value: curArr.name, oninput: (e) => { curArr.name = e.target.value; save(); } })),
      h('div', { class: 'cn-grid3' },
        field('Tono', h('select', { onchange: (e) => { curArr.key = e.target.value; song.keyOk = true; save(); } }, keys.map((k) => h('option', { value: k, selected: k === curArr.key }, formatKey(k, n()))))),
        field('Cejilla', h('select', { onchange: (e) => { curArr.capo = +e.target.value; save(); } }, Array.from({ length: 8 }, (_, i) => h('option', { value: i, selected: i === (curArr.capo || 0) }, i || 'Sin')))),
        field('BPM', h('input', { type: 'number', inputmode: 'numeric', value: curArr.bpm || '', oninput: (e) => { curArr.bpm = +e.target.value || 0; save(); } }))),
      field('Quién dirige / voz', h('input', { value: curArr.lead || '', placeholder: 'Ej. Voz: Ana', oninput: (e) => { curArr.lead = e.target.value; save(); } })),
      field('Notas de la versión', h('textarea', { rows: 2, value: curArr.notes || '', placeholder: 'Dinámicas, quién entra cuándo…', oninput: (e) => { curArr.notes = e.target.value; save(); } })),
      h('div', { class: 'cn-row wrap' },
        curArr.id !== song.defaultArr ? h('button', { class: 'cn-btn', onclick: () => { song.defaultArr = curArr.id; save(); render(); } }, 'Hacer predeterminada') : null,
        song.arrangements.length > 1 ? h('button', { class: 'cn-btn danger', onclick: async () => { if (!(await app.confirm({ title: 'Eliminar versión', text: `Se borrará «${curArr.name}» con su orden, tono y notas. La letra queda igual.`, ok: 'Eliminar', danger: true }))) return; song.arrangements = song.arrangements.filter((a) => a !== curArr); if (song.defaultArr === curArr.id) song.defaultArr = song.arrangements[0].id; curArr = song.arrangements[0]; save(); render(); } }, 'Eliminar versión') : null)));
    const list = h('div', { class: 'cn-card cn-stack' }, h('b', {}, 'Orden en que se canta'));
    if (!curArr.order.length) list.append(h('p', { class: 'cn-muted' }, 'Nada en el orden todavía. Agrega las partes abajo.'));
    curArr.order.forEach((o, i) => {
      const sec = song.sections.find((s) => s.id === o.s);
      if (!sec) return;
      list.append(h('div', { class: 'cn-orderrow' },
        h('span', { class: 'cn-num' }, i + 1), h('span', { class: 'cn-chip k-' + sectionKind(sec.name) }, sec.name),
        h('input', { class: 'cn-ordernote', value: o.note || '', placeholder: 'Nota', 'aria-label': 'Nota', oninput: (e) => { o.note = e.target.value; save(); } }),
        iconBtn('up', 'Subir', () => mv(i, -1)), iconBtn('down', 'Bajar', () => mv(i, 1)), iconBtn('x', 'Quitar', () => { curArr.order.splice(i, 1); save(); render(); })));
    });
    list.append(h('div', {}, h('small', { class: 'cn-muted' }, 'Agregar al orden:'), h('div', { class: 'cn-chips wrap' }, song.sections.map((s) => h('button', { class: 'cn-pill', onclick: () => { curArr.order.push({ s: s.id, note: '' }); save(); render(); } }, '+ ' + s.name)))));
    wrap.append(list); body.append(wrap);
  }
  function mv(i, d) { const j = i + d, o = curArr.order; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; save(); render(); }

  function render() {  editores = []; muelle.classList.remove('fuera'); drawTabs(); body.innerHTML = ''; ({ datos: renderDatos, letra: renderLetra, acordes: renderAcordes, orden: renderOrden })[tab](); dibujarMuelle(); }
  const view = h('div', { class: 'cn-view cn-editor' }, top, tabs, deshacerBarra, body, muelle);
  render();
  const alGirar = () => crecer();
  window.addEventListener('resize', alGirar); app.onCleanup(() => window.removeEventListener('resize', alGirar));
  app.onCleanup(() => {
    const empty = !song.title.trim() && !song.sections.some((s) => s.text.trim());
    if (empty && nueva) store.descartar(song.id); else guardar();
  });
  return view;
}
