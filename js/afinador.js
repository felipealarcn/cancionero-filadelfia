// Detector de afinación (YIN). Puro: sin DOM ni audio.
const F_MIN = 28, F_MAX = 1200;

export function frecuencia(muestras, sampleRate, { cerca = 0 } = {}) {
  const n = muestras.length;
  if (n < 512 || !(sampleRate > 0)) return 0;
  let media = 0;
  for (let i = 0; i < n; i++) media += muestras[i];
  media /= n;
  let energia = 0;
  for (let i = 0; i < n; i++) energia += (muestras[i] - media) ** 2;
  if (!(Math.sqrt(energia / n) >= 0.002)) return 0; // silencio

  // Búsqueda gruesa a media resolución (promedio de pares): 4 veces menos cálculo.
  const paso = sampleRate >= 32000 ? 2 : 1;
  const m = Math.floor(n / paso), sr = sampleRate / paso;
  const x = new Float32Array(m);
  for (let i = 0; i < m; i++) x[i] = paso === 2 ? (muestras[2 * i] + muestras[2 * i + 1]) / 2 : muestras[i];
  const tMin = Math.max(2, Math.floor(sr / F_MAX));
  const tMax = Math.min(Math.ceil(sr / F_MIN), Math.floor(m * 0.6));
  const w = m - tMax;
  const d = new Float32Array(tMax + 1);
  d[0] = 1;
  let suma = 0;
  for (let t = 1; t <= tMax; t++) {
    let s = 0;
    for (let i = 0; i < w; i++) { const e = x[i] - x[i + t]; s += e * e; }
    suma += s;
    d[t] = suma > 0 ? (s * t) / suma : 1; // diferencia normalizada acumulada
  }
  // Valles con su fondo interpolado: un periodo no entero no debe perder contra su doble.
  const valles = [];
  let min = Infinity;
  // Con `cerca` solo se buscan periodos a ±3 semitonos (otra cuerda no puede ganar).
  const desdeT = cerca ? Math.max(tMin, Math.floor(sr / (cerca * 1.19))) : tMin;
  const hastaT = cerca ? Math.min(tMax, Math.ceil((sr / cerca) * 1.19)) : tMax;
  for (let t = desdeT; t < hastaT; t++) {
    if (!(d[t] <= d[t - 1] && d[t] < d[t + 1])) continue;
    const den = d[t - 1] - 2 * d[t] + d[t + 1];
    const fondo = den > 0 ? Math.max(0, d[t] - (d[t - 1] - d[t + 1]) ** 2 / (8 * den)) : d[t];
    valles.push([t, fondo]);
    if (fondo < min) min = fondo;
  }
  if (!(min <= 0.3)) return 0; // ruido: no hay periodo claro
  // El primer valle casi tan bueno como el mejor: evita caer una octava abajo o arriba.
  const tau = valles.find(([, fondo]) => fondo <= min + 0.04)[0];

  // Ajuste fino a resolución completa + interpolación parabólica.
  const centro = tau * paso, largo = n - centro - 4;
  const dif = (t) => { let s = 0; for (let i = 0; i < largo; i++) { const e = muestras[i] - muestras[i + t]; s += e * e; } return s; };
  let t = centro, v = dif(t), a = dif(t - 1), b = dif(t + 1);
  for (let k = 0; k < 3 && (a < v || b < v); k++) {
    if (a < b) { t--; b = v; v = a; a = dif(t - 1); } else { t++; a = v; v = b; b = dif(t + 1); }
  }
  const den = a - 2 * v + b;
  const ajuste = den > 0 ? Math.max(-1, Math.min(1, (a - b) / (2 * den))) : 0;
  const f = parcialUno(muestras, sampleRate, sampleRate / (t + ajuste));
  return cerca && Math.abs(1200 * Math.log2(f / cerca)) > 320 ? 0 : f;
}

/** Potencia (ventana Hann) de una sola frecuencia. */
function potencia(x, sr, f) {
  const n = x.length, k = 2 * Math.cos((2 * Math.PI * f) / sr), h = (2 * Math.PI) / (n - 1);
  const c = 2 * Math.cos(h);
  let s1 = 0, s2 = 0, a = 1, b = Math.cos(h);
  for (let i = 0; i < n; i++) {
    const s = x[i] * (0.5 - 0.5 * a) + k * s1 - s2;
    s2 = s1; s1 = s;
    const sig = c * b - a; a = b; b = sig;
  }
  return s1 * s1 + s2 * s2 - k * s1 * s2;
}

/** La inarmonicidad sube el periodo común: si el parcial 1 se oye bien, manda su pico. */
function parcialUno(x, sr, f) {
  if ((f * x.length) / sr < 6) return f; // muy pocos ciclos para separar parciales
  let paso = 2 ** (15 / 1200), centro = f, pico = 0;
  for (let k = 0; k < 4; k++) {
    let a = potencia(x, sr, centro / paso), b = potencia(x, sr, centro), c = potencia(x, sr, centro * paso);
    if (a > b || c > b) { centro = a > c ? centro / paso : centro * paso; continue; }
    const la = Math.log(a), lb = Math.log(b), lc = Math.log(c), den = la - 2 * lb + lc;
    if (den < 0) centro *= paso ** ((la - lc) / (2 * den));
    pico = b; paso = Math.sqrt(paso);
  }
  // Fundamental débil (micrófono de teléfono) o pico lejano: queda el método anterior.
  if (!pico || Math.abs(1200 * Math.log2(centro / f)) > 25) return f;
  return pico > 0.04 * potencia(x, sr, 2 * centro) ? centro : f;
}

const nivel = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / x.length); };
export const esZumbido = (f) => Math.abs(f - 50) <= 0.8 || Math.abs(f - 100) <= 1.6;

/** Fuerza de cada cuerda en la señal: amplitud de sus primeros parciales. */
const parciales = (x, sr, lista) => lista.map((c) => [1, 2, 3, 4, 5].map((n) =>
  Math.max(...[0.985, 1, 1.015].map((k) => potencia(x, sr, c.hz * n * k)))));
const puntaje = (ahora, antes) => ahora.reduce((s, p, n) => s + Math.sqrt(Math.max(0, p - (antes ? antes[n] : 0)) / (n + 1)), 0);
const mayor = (v) => v.reduce((m, x, i) => (x > v[m] ? i : m), 0);

/**
 * Escucha cuadro a cuadro y decide qué suena. Solo un ataque (o un cambio claro de nota cuya energía sube)
 * elige cuerda y permite la ✓ (`fresca`). `manual` es el índice elegido a mano o null.
 */
export function seguidor() {
  let niveles = [], previo = null, cuerdaI = -1, fresca = false, ataque = -Infinity, base = 0, otra = 0;
  return (x, sr, lista, ahora, manual = null) => {
    const rms = nivel(x), piso = niveles.length ? Math.min(...niveles) : Infinity;
    const golpe = rms > 0.004 && rms > piso * 1.5 && ahora - ataque > 250;
    niveles.push(rms); if (niveles.length > 4) niveles.shift();
    if (golpe) ataque = ahora;
    const reciente = ahora - ataque < 4000;
    const filtrar = (f) => (f && !reciente && esZumbido(f) ? 0 : f);
    if (!lista.length) return { f: filtrar(frecuencia(x, sr)), i: -1, fresca: false };
    if (manual != null) {
      const f = frecuencia(x, sr, { cerca: lista[manual].hz }) || frecuencia(x, sr);
      return { f: filtrar(f), i: manual, fresca: true };
    }
    const p = parciales(x, sr, lista);
    // Durante 200 ms tras el golpe se compara contra lo que ya sonaba antes.
    if (ahora - ataque < 200) {
      cuerdaI = mayor(p.map((v, i) => puntaje(v, previo?.[i])));
      fresca = true; base = puntaje(p[cuerdaI]); otra = 0;
    } else previo = p;
    let f = cuerdaI >= 0 ? frecuencia(x, sr, { cerca: lista[cuerdaI].hz }) : 0;
    const libre = !f || otra ? filtrar(frecuencia(x, sr)) : 0;
    if (!f && libre) {
      // La cuerda elegida ya no se oye (o está muy desafinada).
      const j = cuerdaCercana(libre, lista);
      if (j !== cuerdaI && ++otra >= 3) {
        const s = puntaje(p[j]);
        fresca = s > base * 0.7; cuerdaI = j; base = s; otra = 0;
      }
      if (j === cuerdaI) f = libre;
    } else if (f) otra = 0;
    f = filtrar(f);
    return { f, i: f ? cuerdaI : -1, fresca };
  };
}

/** «Afinada» entra en ±3 y sale recién en ±6, para que el texto no parpadee. */
export function histeresis(entra = ZONA, sale = 6) {
  let clave = null, dentro = false;
  return (k, cents) => {
    if (k !== clave) { clave = k; dentro = false; }
    dentro = Math.abs(cents) <= (dentro ? sale : entra);
    return dentro;
  };
}

export function notaDe(hz, la = 440) {
  const midi = 69 + 12 * Math.log2(hz / la);
  const cercana = Math.round(midi);
  return { semi: ((cercana % 12) + 12) % 12, octava: Math.floor(cercana / 12) - 1, cents: Math.round((midi - cercana) * 1000) / 10 };
}

const cuerda = (semi, octava) => ({ semi, octava, hz: 440 * 2 ** ((12 * (octava + 1) + semi - 69) / 12) });
export const CUERDAS = {
  guitarra: [cuerda(4, 2), cuerda(9, 2), cuerda(2, 3), cuerda(7, 3), cuerda(11, 3), cuerda(4, 4)],
  bajo: [cuerda(4, 1), cuerda(9, 1), cuerda(2, 2), cuerda(7, 2)],
};

// ---- Instrumentos, afinaciones y estabilidad (puro) ----
export const INSTRUMENTOS = {
  guitarra: { nombre: 'Guitarra', afinaciones: {
    estandar: ['Estándar', [40, 45, 50, 55, 59, 64]], medio: ['Medio tono abajo', [39, 44, 49, 54, 58, 63]],
    dropd: ['Drop D', [38, 45, 50, 55, 59, 64]], dadgad: ['DADGAD', [38, 45, 50, 55, 57, 62]] } },
  bajo: { nombre: 'Bajo', afinaciones: { cuatro: ['4 cuerdas', [28, 33, 38, 43]], cinco: ['5 cuerdas', [23, 28, 33, 38, 43]] } },
  ukelele: { nombre: 'Ukelele', afinaciones: { estandar: ['Estándar', [67, 60, 64, 69]] } },
  violin: { nombre: 'Violín', afinaciones: { estandar: ['Estándar', [55, 62, 69, 76]] } },
  cromatico: { nombre: 'Cromático', afinaciones: { libre: ['Todas las notas', []] } },
};
export const LA_MIN = 430, LA_MAX = 450, ZONA = 3;

export const limitarLa = (la) => (Number.isFinite(la) ? Math.min(LA_MAX, Math.max(LA_MIN, Math.round(la))) : 440);

/** Ajustes guardados -> ajustes válidos (datos raros caen al valor por defecto). */
export function normalizarAjustes(a) {
  const instrumento = a && Object.hasOwn(INSTRUMENTOS, a.instrumento) ? a.instrumento : 'guitarra';
  const af = INSTRUMENTOS[instrumento].afinaciones;
  const afinacion = a && Object.hasOwn(af, a.afinacion) ? a.afinacion : Object.keys(af)[0];
  return { instrumento, afinacion, la: limitarLa(a?.la) };
}

export const cuerdasDe = (instrumento, afinacion, la = 440) => INSTRUMENTOS[instrumento].afinaciones[afinacion][1]
  .map((m) => ({ semi: m % 12, octava: Math.floor(m / 12) - 1, hz: la * 2 ** ((m - 69) / 12) }));

export const centsEntre = (hz, ref) => 1200 * Math.log2(hz / ref);

export const cuerdaCercana = (hz, lista) => lista.reduce((mejor, c, i) =>
  (mejor < 0 || Math.abs(centsEntre(hz, c.hz)) < Math.abs(centsEntre(hz, lista[mejor].hz)) ? i : mejor), -1);

export const mediana = (v) => {
  const o = [...v].sort((a, b) => a - b), m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

/** Suaviza por mediana y descarta saltos aislados (octava o nota suelta): un cambio se acepta solo si se repite. */
export function estabilizador({ tam = 5, pausa = 400 } = {}) {
  let lecturas = [], saltos = [], visto = -Infinity;
  return (f, ahora) => {
    if (ahora - visto > pausa) { lecturas = []; saltos = []; }
    visto = ahora;
    if (!lecturas.length) { lecturas = [f]; return f; }
    const ref = mediana(lecturas), d = Math.abs(centsEntre(f, ref));
    if (d <= 150) {
      saltos = []; lecturas.push(f);
      const max = d <= 10 ? tam + 4 : tam; // cerca del valor, ventana más larga
      while (lecturas.length > max) lecturas.shift();
      return mediana(lecturas);
    }
    if (saltos.length && Math.abs(centsEntre(f, saltos[0])) > 150) saltos = [];
    saltos.push(f);
    // La octava es el error típico del detector: exige más repeticiones.
    if (saltos.length >= (Math.abs(d - 1200) < 80 ? 4 : 2)) { lecturas = saltos; saltos = []; }
    return mediana(lecturas);
  };
}

/** Devuelve true cuando la misma clave lleva `ms` seguidos dentro de la zona afinada. */
export function detectorAfinada(ms = 700, hueco = 250) {
  let clave = null, desde = 0, ultimo = 0;
  return (k, cents, ahora) => {
    if (k == null || !(Math.abs(cents) <= ZONA)) { clave = null; return false; }
    if (k !== clave || ahora - ultimo > hueco) { clave = k; desde = ahora; }
    ultimo = ahora;
    return ahora - desde >= ms;
  };
}

export const consejo = (cents) => (Math.abs(cents) <= ZONA ? 'Afinada' : cents < 0 ? 'Aprieta la cuerda' : 'Suelta la cuerda');
