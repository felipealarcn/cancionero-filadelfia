// Detector de afinación (YIN). Puro: sin DOM ni audio.
const F_MIN = 28, F_MAX = 1200;

export function frecuencia(muestras, sampleRate) {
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
  for (let t = tMin; t < tMax; t++) {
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
  return sampleRate / (t + ajuste);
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
    if (d <= 150) { saltos = []; lecturas.push(f); if (lecturas.length > tam) lecturas.shift(); return mediana(lecturas); }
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
