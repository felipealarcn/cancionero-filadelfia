// Un PDF con letra y acordes → el mismo texto que se pega a mano (acordes encima de la letra).
import { isChordLine, headerName } from './chordpro.js';

const ANCHO = (c) => (/[ .,;:'’!¡|ijlIítf]/.test(c) ? 0.55 : /[mwMW@]/.test(c) ? 1.5 : /[A-ZÁÉÓÚÑ]/.test(c) ? 1.2 : 1);

/** Cada letra con el lugar donde cae en la hoja: así un acorde se pone sobre su sílaba aunque la letra no sea de ancho fijo. */
function letras(trozos, fijo) {
  const r = [], ancho = fijo ? () => 1 : ANCHO;
  for (const t of [...trozos].sort((a, b) => a.x - b.x)) {
    const total = [...t.str].reduce((n, c) => n + ancho(c), 0) || 1, uno = t.w / total;
    const fin = r.length ? r[r.length - 1].fin : null;
    if (fin !== null && t.x - fin > t.h * 0.2 && !/\s$/.test(r[r.length - 1].c) && !/^\s/.test(t.str)) {
      const n = Math.max(1, Math.round((t.x - fin) / (t.h * 0.5)));
      for (let i = 0; i < n; i++) r.push({ c: ' ', x: fin + ((t.x - fin) * i) / n, fin: fin + ((t.x - fin) * (i + 1)) / n });
    }
    let x = t.x;
    for (const c of t.str) { const w = uno * ancho(c); r.push({ c, x, fin: x + w }); x += w; }
  }
  return r;
}
const texto = (l) => l.map((p) => p.c).join('').replace(/\s+$/, '');

/** Escribe la línea de acordes de modo que cada uno empiece en la columna de la letra que tiene debajo. */
function encima(acordes, letra, h) {
  let out = '';
  for (const m of texto(acordes).matchAll(/\S+/g)) {
    const x = acordes[m.index].x;
    let col = letra.findIndex((p) => x < p.x + (p.fin - p.x) / 2);
    if (col < 0) col = letra.length + Math.max(1, Math.round((x - letra[letra.length - 1].fin) / (h * 0.5)));
    out = out.padEnd(out ? Math.max(col, out.length + 1) : col) + m[0];
  }
  return out;
}

/** Dos columnas: hay una franja en el medio que nada cruza y varias líneas parten justo a la derecha. */
function columnas(trozos, ancho) {
  for (let x = ancho * 0.4; x <= ancho * 0.62; x += 4) {
    if (trozos.some((t) => t.x < x && t.x + t.w > x)) continue;
    const der = trozos.filter((t) => t.x >= x), izq = trozos.length - der.length;
    const borde = Math.min(...der.map((t) => t.x));
    if (izq >= 5 && der.filter((t) => t.x - borde < 3).length >= 5 && borde - x < ancho * 0.1) return [trozos.filter((t) => t.x < x), der];
  }
  return [trozos];
}

/** Letra de máquina (todas las letras igual de anchas): todos los trozos miden lo mismo por letra. */
const anchoFijo = (trozos) => {
  const v = trozos.filter((t) => t.str.length > 5).map((t) => t.w / t.str.length / t.h).sort((a, b) => a - b), medio = v[v.length >> 1];
  return v.length > 2 && v.filter((x) => Math.abs(x - medio) < 0.01).length >= v.length * 0.7; // el título puede ir en otra letra
};

function lineas(trozos) {
  const fijo = anchoFijo(trozos);
  const r = [];
  for (const t of [...trozos].sort((a, b) => b.y - a.y)) { // en un PDF la «y» crece hacia arriba
    const l = r[r.length - 1];
    if (l && Math.abs(l.y - t.y) < t.h * 0.45) l.trozos.push(t); else r.push({ y: t.y, trozos: [t] });
  }
  return r.map((l) => ({ y: l.y, h: Math.max(...l.trozos.map((t) => t.h)), l: letras(l.trozos, fijo) })).filter((l) => texto(l.l).trim());
}

const PARTES = [[/^intro/, 'Intro'], [/pr[eé].?(estribillo|coro|refr)/, 'Pre-coro'], [/estribillo|refr[aã]o|^coro/, 'Coro'], [/^(primera|primeira) parte/, 'Verso 1'], [/^segunda parte/, 'Verso 2'], [/^(tercera|terceira) parte/, 'Verso 3'], [/^(cuarta|quarta) parte/, 'Verso 4'], [/puente|ponte/, 'Puente'], [/interl|^solo|instrumental/, 'Instrumental'], [/^final|^outro/, 'Final'], [/^verso \d/, null], [/^verso|estrofa/, null]];
const SOBRA = /^(composici[oó]n de|afinaci[oó]n|capo\b|cejilla|\((sem capotraste|sin cejilla)\)|parte \d+ de \d+$|\[ritmo|[1-4](\s+[1-4]){3}$)/i;

/**
 * Las hojas bajadas de internet traen tablaturas, datos de la página y títulos en otro idioma, y separan cada
 * frase: queda solo la canción, una parte por título. Sin títulos no se toca nada (los espacios separan las partes).
 */
export function ordenar(texto) {
  const lineas = texto.split('\n');
  let autor = '';
  const c = lineas.findIndex((l) => /^composici[oó]n de/i.test(l.trim()));
  if (c > 0 && lineas[c - 1].trim()) { autor = lineas[c - 1].trim(); lineas.splice(c - 1, 1); }
  const partes = [{ nombre: '', lineas: [] }];
  let tab = false;
  for (const cruda of lineas) {
    let l = cruda.replace(/\s+$/, '');
    const m = /^\s*\[([^\]]+)\]\s*(.*)$/.exec(l), n = m && m[1].trim().toLowerCase();
    if (m && /^tab\b/.test(n)) { tab = true; continue; }
    const p = m && PARTES.find(([re]) => re.test(n));
    if (p) { tab = false; partes.push({ nombre: p[1] || m[1].trim(), lineas: m[2] ? [m[2]] : [] }); continue; }
    if (tab || SOBRA.test(l.trim()) || /^[EADGBe]\|/.test(l.trim())) continue;
    const sinAdorno = l.replace(/^\s*(\/\/|\()|(\/\/|\))\s*$/g, ' ');
    if (sinAdorno !== l && isChordLine(sinAdorno.trim())) l = sinAdorno.trim();
    partes[partes.length - 1].lineas.push(l);
  }
  if (partes.length === 1) return { autor, texto: partes[0].lineas.join('\n').trim() };
  const ultima = partes[partes.length - 1].lineas; // al final suelen venir los dibujos de los acordes
  while (ultima.length && (!ultima[ultima.length - 1].trim() || (isChordLine(ultima[ultima.length - 1].trim()) && /\S\s{10,}\S/.test(ultima[ultima.length - 1])))) ultima.pop();
  const salida = partes.map(({ nombre, lineas: ls }) => {
    let v = ls.filter((l) => l.trim());
    if (v.length && v.every((l) => isChordLine(l.trim()))) v = v.filter((l, i) => v.findIndex((x) => x.split(/\s+/).join(' ').trim() === l.split(/\s+/).join(' ').trim()) === i);
    const titulo = nombre || (v.some((l) => !isChordLine(l.trim())) ? 'Verso 1' : 'Intro');
    return v.length ? [`[${titulo}]`, ...v].join('\n') : '';
  });
  return { autor, texto: salida.filter(Boolean).join('\n\n') };
}

const TONO = /^\s*(?:tono|tonalidad|key)\s*:\s*((?:Do|Re|Mi|Fa|Sol|La|Si|[A-G])[#b]?m?)\b.*$/i;
const BASURA = /^\s*(?:https?:\/\/\S+|www\.\S+|p[aá]g(?:ina|\.)?\s*\d+.*|\d+\s*(?:\/|de)\s*\d+|\d+)\s*$/i;

/** paginas: [{ancho, trozos: [{str, x, y, w, h}]}] → {titulo, autor, tono, texto} */
export function textoDePaginas(paginas) {
  const bloques = paginas.flatMap((p) => columnas(p.trozos.filter((t) => t.str.trim()), p.ancho).map(lineas)).filter((b) => b.length);
  if (!bloques.length) return { titulo: '', autor: '', tono: '', texto: '' };
  const altos = bloques.flat().map((l) => l.h).sort((a, b) => a - b), normal = altos[altos.length >> 1];
  let titulo = '', autor = '', tono = '';
  const primero = bloques[0], t0 = texto(primero[0].l).trim();
  if (primero[0].h > normal * 1.15 && !isChordLine(t0) && !headerName(t0)) {
    titulo = t0; primero.shift();
    const a = primero[0] && texto(primero[0].l).trim(), sigue = primero[1];
    if (a && !isChordLine(a) && !headerName(a) && !TONO.test(a) && (!sigue || primero[0].y - sigue.y > primero[0].h * 2)) { autor = a; primero.shift(); }
  }
  const out = [];
  for (const b of bloques) {
    const pasos = b.slice(1).map((l, i) => b[i].y - l.y).sort((x, y) => x - y), paso = pasos[Math.floor(pasos.length / 4)] || normal * 1.3;
    if (out.length && out[out.length - 1] !== '') out.push('');
    for (let i = 0; i < b.length; i++) {
      const linea = b[i], s = texto(linea.l), k = TONO.exec(s);
      if (k) { tono = k[1]; continue; }
      if (BASURA.test(s)) continue;
      if (i && b[i - 1].y - linea.y > paso * 1.6 && out.length && out[out.length - 1] !== '') out.push('');
      const sig = b[i + 1], abajo = sig && texto(sig.l);
      if (sig && isChordLine(s) && !isChordLine(abajo) && !headerName(abajo) && linea.y - sig.y < linea.h * 2.2) out.push(encima(linea.l, sig.l, linea.h));
      else out.push(s);
    }
  }
  const o = ordenar(out.join('\n').trim());
  return { titulo, autor: autor || o.autor, tono, texto: o.texto };
}

/** Lee el archivo en el teléfono (no se sube a ninguna parte). El lector se carga solo cuando hace falta. */
export async function leerPdf(archivo) {
  const lib = await import('../vendor/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
  const tarea = lib.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()), isEvalSupported: false });
  const doc = await tarea.promise, paginas = [];
  for (let n = 1; n <= Math.min(doc.numPages, 12); n++) {
    const pag = await doc.getPage(n), items = [];
    // Con getReader y no getTextContent(): Safari no sabe recorrer un flujo con «for await» y en iPhone fallaba.
    const lector = pag.streamTextContent().getReader();
    for (let r = await lector.read(); !r.done; r = await lector.read()) items.push(...r.value.items);
    paginas.push({ ancho: pag.view[2] - pag.view[0], trozos: items.filter((i) => i.str).map((i) => ({ str: i.str.replace(/[\u200b\ufeff]/g, ''), x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || i.height || 10 })) });
  }
  await tarea.destroy();
  return textoDePaginas(paginas);
}
