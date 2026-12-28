// Poner acordes tocando la letra, sin escribir corchetes.
// Arriba van funciones puras sobre el texto de una sección (formato [C]letra); abajo, el componente.
import { h, icon } from './ui.js';
import { parseLines } from './chordpro.js';
import { parseChord, renderChord, diatonic } from './chords.js';

// ---------- Líneas ----------
const CHORD_RE = /\[([^\]]*)\]/g;
const partes = (texto) => String(texto ?? '').replace(/\r/g, '').split('\n');

/** pos = índice en la letra sin acordes. Las líneas especiales quedan enteras en `letra`. */
export function leerLinea(raw = '') {
  raw = String(raw);
  const [p] = parseLines(raw);
  if (p.t !== 'lyric') return { letra: raw, acordes: [], especial: true };
  let letra = '', last = 0, m;
  const acordes = [];
  const re = new RegExp(CHORD_RE);
  while ((m = re.exec(raw))) {
    letra += raw.slice(last, m.index);
    acordes.push({ pos: letra.length, chord: m[1] });
    last = m.index + m[0].length;
  }
  return { letra: letra + raw.slice(last), acordes, especial: false };
}

export function escribirLinea({ letra = '', acordes = [] }) {
  let out = '', last = 0;
  for (const a of [...acordes].sort((x, y) => x.pos - y.pos)) { // orden estable
    const pos = Math.max(last, Math.min(a.pos, letra.length));
    out += letra.slice(last, pos) + `[${a.chord}]`;
    last = pos;
  }
  return out + letra.slice(last);
}

/** La letra sola y sus acordes con la posición en ese texto. Las líneas de puros acordes y las notas quedan escritas. */
export function separar(texto) {
  let letra = ''; const acordes = [];
  partes(texto).forEach((raw, i) => {
    const l = leerLinea(raw); if (i) letra += '\n';
    if (!l.especial) l.acordes.forEach((a) => acordes.push({ pos: letra.length + a.pos, chord: a.chord }));
    letra += l.letra;
  });
  return { letra, acordes };
}
/** Alguien corrigió la letra: los acordes siguen sobre las mismas palabras. Se van solo los de lo que se borró. */
export function corregirLetra({ letra, acordes }, nueva) {
  let a = 0, b = 0; const max = Math.min(letra.length, nueva.length);
  while (a < max && letra[a] === nueva[a]) a++;
  while (b < max - a && letra[letra.length - 1 - b] === nueva[nueva.length - 1 - b]) b++;
  const fin = letra.length - b, corre = nueva.length - letra.length;
  const medio = calzar(letra.slice(a, fin), nueva.slice(a, nueva.length - b));
  return { letra: nueva, acordes: acordes.flatMap((x) => {
    if (x.pos < a) return [x];
    if (x.pos >= fin) return [{ ...x, pos: x.pos + corre }];
    const q = medio(x.pos - a);
    return q === null ? [] : [{ ...x, pos: a + q }];
  }) };
}
/** Varios cambios de una vez (pegar, autocorrector): busca qué letras son las mismas para que cada acorde siga a la suya. */
function calzar(v, n) {
  const V = v.length, N = n.length;
  if (!N) return () => null;
  if (!V || V * N > 1e6) return (p) => Math.min(p, N);
  const W = N + 1, t = new Uint16Array((V + 1) * W);
  for (let i = V - 1; i >= 0; i--) for (let k = N - 1; k >= 0; k--) t[i * W + k] = v[i] === n[k] ? t[(i + 1) * W + k + 1] + 1 : Math.max(t[(i + 1) * W + k], t[i * W + k + 1]);
  const a = new Int32Array(V).fill(-1);
  for (let i = 0, k = 0; i < V && k < N;) { if (v[i] === n[k]) a[i++] = k++; else if (t[(i + 1) * W + k] >= t[i * W + k + 1]) i++; else k++; }
  return (p) => {
    if (a[p] >= 0) return a[p];
    let i = p, f = p; while (i > 0 && a[i - 1] < 0) i--; while (f < V && a[f] < 0) f++;
    const de = i ? a[i - 1] + 1 : 0, hasta = f < V ? a[f] : N;
    return hasta > de ? Math.min(de + p - i, hasta) : null;
  };
}

function editar(texto, linea, fn) {
  const lines = partes(texto);
  if (lines[linea] === undefined) return texto;
  const l = leerLinea(lines[linea]);
  if (l.especial || fn(l) === false) return texto;
  lines[linea] = escribirLinea(l);
  return lines.join('\n');
}

/** Pone (o reemplaza) el acorde en pos. Si pos pasa del final, rellena con espacios. */
export function ponerAcorde(texto, linea, pos, chord) {
  const c = String(chord ?? '').trim();
  if (!c || /[\[\]]/.test(c)) return texto;
  return editar(texto, linea, (l) => {
    const p = Math.max(0, pos);
    if (p > l.letra.length) l.letra = l.letra.padEnd(p, ' ');
    const i = l.acordes.findIndex((a) => a.pos === p);
    l.acordes = l.acordes.filter((a) => a.pos !== p);
    l.acordes.splice(i < 0 ? l.acordes.length : i, 0, { pos: p, chord: c });
  });
}

export function quitarAcorde(texto, linea, pos) {
  return editar(texto, linea, (l) => {
    if (!l.acordes.some((a) => a.pos === pos)) return false;
    const eraFinal = pos === l.letra.length;
    l.acordes = l.acordes.filter((a) => a.pos !== pos);
    // Sin el acorde del final, los espacios que lo separaban sobran.
    if (eraFinal) {
      const min = Math.max(l.letra.trimEnd().length, ...l.acordes.map((a) => a.pos));
      l.letra = l.letra.slice(0, min);
    }
  });
}

/** Índice al que llega el acorde de pos al moverlo delta caracteres (el mismo si no puede). */
export function destinoMover({ letra, acordes }, pos, delta) {
  let to = Math.max(0, Math.min(pos + delta, letra.length));
  // No quedar en medio de una tilde combinada ni de un par sustituto.
  while (to > 0 && to < letra.length && /^[\p{M}\udc00-\udfff]/u.test(letra.slice(to))) to += delta < 0 ? -1 : 1;
  return acordes.some((a) => a.pos === to) ? pos : to;
}

export function moverAcorde(texto, linea, pos, delta) {
  return editar(texto, linea, (l) => {
    const to = destinoMover(l, pos, delta);
    if (to === pos) return false;
    l.acordes = l.acordes.map((a) => (a.pos === pos ? { ...a, pos: to } : a));
  });
}

// ---------- Indicaciones y partes sin letra ----------
const INDICA = /^\s*>\s?/;
/** Las indicaciones que encabezan una parte («> suave, solo piano») y lo que viene después. */
export function sinIndicacion(texto) {
  const l = partes(texto); let n = 0;
  while (n < l.length && INDICA.test(l[n])) n++;
  return { indicacion: l.slice(0, n).map((x) => x.replace(INDICA, '')).join(' '), resto: l.slice(n).join('\n') };
}
export const conIndicacion = (indicacion, resto) => (String(indicacion).trim() ? `> ${indicacion}${resto ? `\n${resto}` : ''}` : resto);

/** Los acordes de una línea escrita sin corchetes («G  D | Em»), o null si ahí hay palabras. */
function sueltos(raw) {
  const t = raw.split(/[\s|\-–]+/).filter(Boolean);
  return t.length && t.every((x) => parseChord(x, true)) ? t : null;
}
/** Una parte sin letra (intro, instrumental…): sus líneas de acordes, o null si tiene letra. `suelto`: también vale escrito sin corchetes. */
export function filasDeAcordes(texto, suelto = false) {
  const filas = [];
  for (const raw of partes(sinIndicacion(texto).resto)) {
    const [p] = parseLines(raw);
    if (p.t === 'blank') continue;
    const f = p.t === 'chords' ? p.segs.map((s) => s.chord).filter(Boolean) : p.t === 'lyric' && suelto ? sueltos(raw) : null;
    if (!f) return null;
    filas.push(f);
  }
  return filas;
}
export const escribirFilas = (filas) => filas.filter((f) => f.length).map((f) => f.map((a) => `[${a}]`).join(' ')).join('\n');

// ---------- Sílabas ----------
const VOCALES = 'aeiouáéíóúü';
const FUERTES = 'aeoáéó';
const TILDADAS_DEBILES = 'íú';
const GRUPOS = new Set(['bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'kl', 'kr', 'pl', 'pr', 'tr']);

// Divide un tramo de letras (grafemas) en sílabas.
function silabasDeLetras(g) {
  const k = g.map((c) => c.normalize('NFC').toLowerCase());
  const esVocal = (i) => k[i] !== undefined && (VOCALES.includes(k[i]) || (k[i] === 'y' && (k[i + 1] === undefined || !VOCALES.includes(k[i + 1]))));
  const u = []; // unidades: {s, v: vocal, c: letra(s) en minúscula}
  for (let i = 0; i < g.length; i++) {
    const par = k[i] + (k[i + 1] ?? '');
    const digrafo = par === 'ch' || par === 'll' || par === 'rr'
      || ((par === 'qu' || par === 'gu') && k[i + 2] !== undefined && 'eiéí'.includes(k[i + 2]));
    if (digrafo) { u.push({ s: g[i] + g[i + 1], v: false, c: par }); i++; }
    else u.push({ s: g[i], v: esVocal(i), c: k[i] });
  }
  const cortes = [];
  let prev = -1; // última vocal vista
  for (let i = 0; i < u.length; i++) {
    if (!u[i].v) continue;
    if (prev >= 0) {
      const n = i - prev - 1;
      if (n === 0) {
        const a = u[prev].c, b = u[i].c;
        const hiato = (FUERTES.includes(a) || TILDADAS_DEBILES.includes(a)) && (FUERTES.includes(b) || TILDADAS_DEBILES.includes(b));
        if (hiato) cortes.push(i);
      } else if (n === 1) cortes.push(i - 1);
      else cortes.push(GRUPOS.has(u[i - 2].c + u[i - 1].c) ? i - 2 : i - 1);
    }
    prev = i;
  }
  const out = [];
  let desde = 0;
  for (const c of [...cortes, u.length]) { out.push(u.slice(desde, c).map((x) => x.s).join('')); desde = c; }
  return out;
}

/** Sílabas de una palabra; unidas dan la palabra exacta (la puntuación queda pegada). */
export function partirSilabas(palabra = '') {
  const tramos = String(palabra).match(/(?:\p{L}\p{M}*)+|(?:(?!\p{L}).)+/gsu) || [];
  const out = [];
  let antes = '';
  for (const t of tramos) {
    if (/^\p{L}/u.test(t)) {
      const s = silabasDeLetras(t.match(/\p{L}\p{M}*/gu));
      s[0] = antes + s[0];
      antes = '';
      out.push(...s);
    } else if (out.length) out[out.length - 1] += t;
    else antes += t;
  }
  if (antes) out.push(antes);
  return out;
}

// Posiciones donde empieza cada sílaba y donde termina la última.
function inicios(letra) {
  const starts = [];
  let end = 0;
  for (const m of letra.matchAll(/\S+/g)) {
    let p = m.index;
    for (const s of partirSilabas(m[0])) { starts.push(p); p += s.length; }
    end = p;
  }
  return { starts, end };
}

/**
 * Trozos tocables de una línea: sílabas y espacios, cortados además donde hay un acorde
 * (o en `extra`, la posición elegida). -> [[{pos, text, espacio}]] agrupados por palabra.
 */
export function trozos(letra, acordes = [], extra = []) {
  const marcas = [...new Set([...acordes.map((a) => a.pos), ...extra])];
  const grupos = [];
  for (const m of letra.matchAll(/\s+|\S+/g)) {
    const espacio = !m[0].trim();
    const base = espacio ? [m[0]] : partirSilabas(m[0]);
    const grupo = [];
    let p = m.index;
    for (const s of base) {
      const fin = p + s.length;
      let desde = p;
      for (const c of marcas.filter((x) => x > p && x < fin).sort((a, b) => a - b)) {
        grupo.push({ pos: desde, text: letra.slice(desde, c), espacio });
        desde = c;
      }
      grupo.push({ pos: desde, text: letra.slice(desde, fin), espacio });
      p = fin;
    }
    grupos.push(grupo);
  }
  return grupos;
}

/** Copia los acordes línea a línea (n-ésima de letra con n-ésima), sílaba por sílaba. */
export function copiarAcordes(textoOrigen, textoDestino) {
  const origen = partes(textoOrigen).map(leerLinea).filter((l) => !l.especial);
  let n = 0;
  return partes(textoDestino).map((raw) => {
    const d = leerLinea(raw);
    if (d.especial) return raw;
    const o = origen[n++];
    if (!o) return raw;
    const a = inicios(o.letra), b = inicios(d.letra);
    let letra = d.letra.trimEnd();
    const acordes = o.acordes.map(({ pos, chord }) => {
      let p;
      if (pos >= a.end) p = b.end + (pos - a.end); // acordes después de la última palabra
      else {
        let i = a.starts.findLastIndex((s) => s <= pos);
        // Sobre un espacio: pertenece a la sílaba que viene.
        if (i < 0 || (/^\s/.test(o.letra.slice(pos)) && i + 1 < a.starts.length)) i++;
        p = b.starts[i] ?? b.end;
      }
      if (p > letra.length) letra = letra.padEnd(p, ' ');
      return { pos: p, chord };
    });
    return escribirLinea({ letra, acordes });
  }).join('\n');
}

// ---------- Componente ----------
const VARIANTES = ['m', '7', 'm7', 'maj7', 'sus4'];
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const BORRAR = '\0';
let cerrarOtra = null; // una sola paleta abierta entre todas las partes de la canción
/**
 * Editor táctil de acordes. onChange(texto) se llama con cada cambio.
 * pincel(): acorde elegido de antemano (cada toque lo pone, o lo saca si ya estaba), BORRAR, o '' para elegir primero la sílaba.
 */
export function tapEditor({ text = '', key = 'C', notation = 'abc', recientes = [], onChange, pincel = () => '', onAbrir } = {}) {
  let texto = String(text);
  let sel = null; // {linea, pos}
  let bajo = false;
  const usados = [...recientes];

  const lineas = h('div', { class: 'cn-tap-lines' });
  const paleta = h('div', { class: 'cn-tap-pal', role: 'group', 'aria-label': 'Elegir acorde' });
  const el = h('div', { class: 'cn-tap' }, lineas, paleta);

  // Cómo se muestra y se guarda un acorde en la notación elegida.
  const ver = (c) => { const p = parseChord(c); return p ? renderChord(p, { notation }) : c; };
  const actual = () => {
    if (!sel) return { l: null, acordes: [] };
    const l = leerLinea(partes(texto)[sel.linea] ?? '');
    return { l, acordes: l.acordes.filter((a) => a.pos === sel.pos) };
  };

  function cambiar(nuevo) {
    if (nuevo === texto) return;
    texto = nuevo;
    draw();
    destapar();
    onChange?.(texto);
  }

  function poner(chord) {
    if (!sel) return;
    const c = ver(chord);
    const i = usados.indexOf(c);
    if (i >= 0) usados.splice(i, 1);
    usados.unshift(c);
    bajo = false;
    const nuevo = ponerAcorde(texto, sel.linea, sel.pos, c);
    if (nuevo === texto) draw(); else cambiar(nuevo);
  }

  function mover(delta) {
    const { l } = actual();
    if (!l) return;
    const to = destinoMover(l, sel.pos, delta);
    if (to === sel.pos) return;
    const desde = sel.pos;
    sel = { linea: sel.linea, pos: to };
    cambiar(moverAcorde(texto, sel.linea, desde, delta));
  }

  function pintar(linea, pos, c) {
    const hay = leerLinea(partes(texto)[linea] ?? '').acordes.some((a) => a.pos === pos && (c === BORRAR || ver(a.chord) === ver(c)));
    if (hay) cambiar(quitarAcorde(texto, linea, pos)); else if (c !== BORRAR) cambiar(ponerAcorde(texto, linea, pos, ver(c)));
  }

  function elegir(linea, pos) {
    const c = pincel(); if (c) { cerrarOtra?.(); cerrarOtra = null; sel = null; pintar(linea, pos, c); return; }
    sel = sel && sel.linea === linea && sel.pos === pos ? null : { linea, pos };
    bajo = false;
    if (cerrarOtra !== cerrar) { cerrarOtra?.(); cerrarOtra = cerrar; }
    draw();
    destapar(); onAbrir?.(!!sel);
  }
  function cerrar() { if (!sel) return; sel = null; bajo = false; onAbrir?.(false); if (el.isConnected) draw(); }

  // Que la paleta pegada abajo no tape la sílaba elegida.
  function destapar() {
    const b = lineas.querySelector('[aria-pressed="true"]');
    if (!b || !paleta.childElementCount) return;
    const tapa = b.getBoundingClientRect().bottom - paleta.getBoundingClientRect().top;
    const sc = contenedor();
    if (tapa > 0 && sc) sc.scrollTop += tapa + 8;
  }

  function contenedor() {
    for (let n = el.parentElement; n; n = n.parentElement) {
      if (n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
    }
    return globalThis.document?.scrollingElement ?? null;
  }

  function unidad(linea, pos, label, acordes, contenido, cls = '') {
    const on = sel?.linea === linea && sel.pos === pos;
    const nombres = acordes.map((a) => ver(a.chord)).join(' ');
    return h('button', {
      type: 'button', class: 'cn-tap-u' + cls + (on ? ' on' : ''), 'data-k': `u${linea}:${pos}`,
      'aria-pressed': String(on), 'aria-label': label + (nombres ? `, acorde ${nombres}` : ', sin acorde'),
      onclick: () => elegir(linea, pos),
    }, h('span', { class: 'cn-tap-ch' }, nombres), h('span', { class: 'cn-tap-ly' }, contenido));
  }

  /** Dedo grueso: un toque entre dos sílabas vale para la más cercana de ese renglón. */
  function masCerca(fila, x, y) {
    let mejor = null, d = 24;
    for (const b of fila.querySelectorAll('.cn-tap-u')) {
      const r = b.getBoundingClientRect(); if (y < r.top - 4 || y > r.bottom + 4) continue;
      const dx = Math.max(r.left - x, x - r.right, 0); if (dx < d) { d = dx; mejor = b; }
    }
    return mejor;
  }

  function dibujarLinea(raw, i) {
    const l = leerLinea(raw);
    if (l.especial) {
      const [p] = parseLines(raw);
      if (p.t === 'blank') return h('div', { class: 'cn-tap-gap' });
      return h('div', { class: 'cn-tap-special' }, p.t === 'note' ? p.text : raw.replace(CHORD_RE, (_, c) => ver(c)));
    }
    const elegido = sel?.linea === i ? [sel.pos] : [];
    const fila = h('div', { class: 'cn-tap-line', onclick: (e) => { if (e.target.closest('button')) return; masCerca(fila, e.clientX, e.clientY)?.click(); } });
    for (const grupo of trozos(l.letra, l.acordes, elegido)) {
      const palabra = h('span', { class: 'cn-tap-word' });
      for (const t of grupo) {
        const acordes = l.acordes.filter((a) => a.pos === t.pos);
        // Un espacio solo es tocable si tiene acorde o está elegido.
        if (t.espacio && !acordes.length && !elegido.includes(t.pos)) ((!palabra.childElementCount && fila.lastElementChild) || palabra).append(h('span', { class: 'cn-tap-sp' }, t.text)); // queda con la palabra anterior: así el renglón que baja no parte corrido
        else palabra.append(unidad(i, t.pos, t.espacio ? 'Espacio' : `Sílaba ${t.text}`, acordes, t.espacio ? '␣' : t.text));
      }
      if (palabra.childElementCount) fila.append(palabra);
    }
    const fin = l.letra.length;
    const enFin = l.acordes.filter((a) => a.pos === fin);
    if (enFin.length) fila.append(unidad(i, fin, 'Final de la línea', enFin, '␣'));
    // Con el final ocupado, el siguiente va un espacio más allá.
    const libre = enFin.length ? fin + 1 : fin;
    const nuevo = sel?.linea === i && sel.pos === libre;
    fila.append(h('button', {
      type: 'button', class: 'cn-tap-end' + (nuevo ? ' on' : ''), 'data-k': `f${i}`,
      'aria-pressed': String(nuevo), 'aria-label': `Agregar acorde al final de la línea: ${l.letra.trim()}`,
      onclick: () => elegir(i, libre),
    }, '+'));
    return fila;
  }

  const boton = (k, label, contenido, onclick, extra = {}) => {
    const { class: cls = '', ...rest } = extra;
    return h('button', { type: 'button', class: 'cn-tap-btn ' + cls, 'data-k': k, 'aria-label': label, onclick, ...rest }, contenido);
  };

  function dibujarPaleta() {
    paleta.innerHTML = '';
    paleta.hidden = !sel;
    if (!sel) return;
    const { acordes } = actual();
    const cur = acordes.length ? ver(acordes[acordes.length - 1].chord) : '';
    const ch = cur ? parseChord(cur) : null;
    const escala = diatonic(key || 'C', notation);
    const chordBtn = (k, c, grado) => boton(k + c, `Poner ${c}`, [c, grado ? h('small', {}, grado) : null], () => poner(c), { class: c === cur ? 'on' : '' });

    paleta.append(h('div', { class: 'cn-tap-row', 'data-row': 'tono' }, escala.map((d) => chordBtn('d', d.chord, d.deg))));

    const enTexto = [...texto.matchAll(CHORD_RE)].map((m) => ver(m[1]));
    const otros = [...new Set([...usados.map(ver), ...enTexto])]
      .filter((c) => parseChord(c) && !escala.some((d) => d.chord === c)).slice(0, 10);
    if (otros.length) paleta.append(h('div', { class: 'cn-tap-row', 'data-row': 'rec', 'aria-label': 'Usados recientemente' }, otros.map((c) => chordBtn('r', c))));

    if (ch) {
      const raiz = renderChord({ ...ch, suffix: '', bass: null }, { notation });
      const barra = ch.bass ? cur.slice(cur.lastIndexOf('/')) : '';
      const fila = h('div', { class: 'cn-tap-row', 'data-row': 'var' }, VARIANTES.map((v) => {
        const on = ch.suffix === v;
        return boton('v' + v, on ? `Quitar ${v}` : `Cambiar a ${raiz + v}`, v, () => poner(raiz + (on ? '' : v) + barra), { class: on ? 'on' : '', 'aria-pressed': String(on) });
      }), boton('bajo', 'Elegir bajo', '/bajo', () => { bajo = !bajo; draw(); }, { class: bajo || ch.bass ? 'on' : '', 'aria-expanded': String(bajo) }));
      paleta.append(fila);
      if (bajo) {
        const sinBajo = raiz + ch.suffix;
        paleta.append(h('div', { class: 'cn-tap-row', 'data-row': 'bajos' },
          ch.bass ? boton('b-', 'Sin bajo', 'Sin bajo', () => poner(sinBajo)) : null,
          escala.filter((d) => d.root !== raiz).map((d) => boton('b' + d.root, `Bajo en ${d.root}`, '/' + d.root, () => poner(sinBajo + '/' + d.root)))));
      }
    }

    const error = h('div', { class: 'cn-tap-error', role: 'alert' });
    const input = h('input', {
      class: 'cn-tap-input', 'aria-label': 'Escribir otro acorde', placeholder: 'Otro acorde', 'data-k': 'otro',
      autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done',
      oninput: () => { error.textContent = ''; },
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); otro(); } },
    });
    const otro = () => {
      const v = input.value.trim().split('/').map(mayus).join('/');
      if (!v) return;
      if (!parseChord(v)) { error.textContent = `«${input.value.trim()}» no es un acorde.`; return; }
      input.value = '';
      poner(v);
    };
    paleta.append(
      h('div', { class: 'cn-tap-row cn-tap-custom' }, input, boton('ok', 'Poner el acorde escrito', 'Poner', otro)),
      error,
      h('div', { class: 'cn-tap-row cn-tap-actions' },
        boton('quitar', 'Quitar acorde', 'Quitar', () => cambiar(quitarAcorde(texto, sel.linea, sel.pos)), { disabled: !acordes.length }),
        boton('izq', 'Mover acorde a la izquierda', icon('chevL'), () => mover(-1), { disabled: !acordes.length }),
        boton('der', 'Mover acorde a la derecha', icon('chevR'), () => mover(1), { disabled: !acordes.length }),
        boton('listo', 'Cerrar paleta', 'Cerrar', () => cerrar(), { class: 'cn-tap-done' })));
  }

  function draw() {
    const sc = el.isConnected ? contenedor() : null;
    const top = sc?.scrollTop;
    const foco = el.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') : null;
    const horiz = [...paleta.querySelectorAll('[data-row]')].map((r) => [r.dataset.row, r.scrollLeft]);

    // Alto fijo mientras se reemplaza, para que la página no salte.
    el.style.minHeight = el.offsetHeight ? el.offsetHeight + 'px' : '';
    lineas.innerHTML = '';
    if (!texto.trim()) lineas.append(h('p', { class: 'cn-tap-empty' }, 'Primero escribe o pega la letra; después toca una sílaba para ponerle acorde.'));
    else lineas.append(...partes(texto).map(dibujarLinea));
    dibujarPaleta();
    el.style.minHeight = '';

    for (const [row, x] of horiz) { const r = paleta.querySelector(`[data-row="${row}"]`); if (r) r.scrollLeft = x; }
    if (sc) sc.scrollTop = top;
    if (foco) el.querySelector(`[data-k="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
  }

  draw();
  return {
    el,
    cerrar,
    setText(t) {
      if (String(t) === texto) return;
      texto = String(t);
      sel = null;
      bajo = false;
      draw();
    },
  };
}
