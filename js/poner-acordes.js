// Poner sobre la letra que ya está los acordes que trae otra versión (un PDF): no cambia palabras, partes ni orden. Funciones puras.
const plana = (c) => c.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const esLetra = (c) => /[\p{L}\p{N}]/u.test(c);

/** «Te [C]doy» → sus letras solas («tedoy») y en cuál de ellas cae cada acorde. */
function separar(linea) {
  let letras = ''; const acordes = [];
  for (const [t, a] of linea.matchAll(/\[([^\]]*)\]|[\s\S]/g)) {
    if (a !== undefined) acordes.push({ i: letras.length, a });
    else if (esLetra(t)) letras += plana(t)[0];
  }
  return { letras, acordes };
}

/** Dónde está la línea dentro de toda la letra del PDF, aunque allá venga junta con otra o escrita un poco distinto. */
function buscar(linea, todo) {
  const n = linea.length, m = todo.length;
  const d = Array.from({ length: n + 1 }, (_, i) => { const f = new Int32Array(m + 1); f[0] = i; return f; });
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j - 1] + (linea[i - 1] === todo[j - 1] ? 0 : 1), d[i - 1][j] + 1, d[i][j - 1] + 1);
  let fin = 0; for (let j = 1; j <= m; j++) if (d[n][j] < d[n][fin]) fin = j;
  if (d[n][fin] > n * 0.2) return null;
  const donde = new Map(); // letra del PDF → letra de la línea
  let i = n, j = fin;
  while (i > 0 && j > 0) {
    if (d[i][j] === d[i - 1][j - 1] + (linea[i - 1] === todo[j - 1] ? 0 : 1)) { donde.set(j - 1, i - 1); i--; j--; }
    else if (d[i][j] === d[i - 1][j] + 1) i--;
    else { donde.set(j - 1, i); j--; }
  }
  return { ini: j, fin, donde };
}

function escribir(linea, acordes) {
  const limpia = linea.replace(/\[[^\]]*\]/g, ''), lugares = [];
  for (let k = 0; k < limpia.length; k++) if (esLetra(limpia[k])) lugares.push(k);
  let out = '', desde = 0;
  for (const { i, a } of acordes) {
    const k = Math.max(desde, lugares[i] ?? limpia.length);
    out += limpia.slice(desde, k) + `[${a}]`; desde = k;
  }
  return out + limpia.slice(desde);
}

const soloAcordes = (t) => t.includes('[') && !separar(t).letras;

/**
 * textos: el texto de cada parte que ya existe; otras: las partes leídas del PDF.
 * → {textos, puestas, total}: cuántas líneas de letra había y en cuántas se pusieron acordes.
 * Las que no se encuentran quedan como estaban, salvo que cambie el tono (quitarViejos): ahí no se mezclan.
 */
export function ponerAcordes(textos, otras, { quitarViejos = false } = {}) {
  let todo = ''; const marcas = [];
  for (const linea of otras.flatMap((s) => s.text.split('\n'))) {
    const { letras, acordes } = separar(linea);
    if (!letras) continue;
    for (const x of acordes) marcas.push({ i: todo.length + x.i, a: x.a, cola: x.i >= letras.length });
    todo += letras;
  }
  const intro = otras.find((s) => s.text.trim() && s.text.split('\n').every(soloAcordes))?.text;
  let puestas = 0, total = 0;
  const nuevos = textos.map((texto) => {
    if (!texto.trim()) return intro || texto;
    return texto.split('\n').map((linea) => {
      const { letras } = separar(linea);
      if (!letras) return linea;
      total++;
      const r = letras.length > 3 && buscar(letras, todo);
      const son = r ? marcas.filter((x) => (x.cola ? x.i > r.ini && x.i <= r.fin : x.i >= r.ini && x.i < r.fin)).map((x) => ({ a: x.a, i: x.cola && x.i === r.fin ? letras.length : r.donde.get(x.i) ?? 0 })) : [];
      if (!son.length) return quitarViejos ? linea.replace(/\[[^\]]*\]/g, '') : linea;
      puestas++;
      return escribir(linea, son);
    }).join('\n');
  });
  return { textos: nuevos, puestas, total };
}
