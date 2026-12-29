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

/** Una cuerda pulsada (Karplus-Strong): un periodo de sonido que da vueltas por un filtro y se va apagando,
 *  como la cuerda de verdad. La vuelta mide exactamente un periodo, así que sale afinada al `hz` pedido. */
export function cuerdaPulsada(hz, sr, { segundos = 4.5, donde = 1 / 6, brillo = 3500, dura = 7, roce = 0.25, caja = 1 } = {}) {
  const w = (2 * Math.PI * hz) / sr, total = Math.floor(sr * segundos), y = new Float32Array(total);
  const s = Math.min(0.5, Math.max(0.12, 60 / hz)); // las cuerdas agudas dan más vueltas: menos filtro en cada una
  const retardo = Math.atan2(s * Math.sin(w), 1 - s + s * Math.cos(w)) / w; // lo que atrasa el filtro
  const n = Math.floor(sr / hz - retardo - 0.3), d = sr / hz - retardo - n;
  const a = Math.sin(((1 - d) * w) / 2) / Math.sin(((1 + d) * w) / 2); // la fracción de muestra que falta
  const baja = 10 ** (-3 / (hz * Math.min(dura, Math.max(dura * 0.5, dura - hz / 110))));
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  // El tirón: los armónicos dependen de en qué punto de la cuerda se pulsa.
  const vuelta = new Float32Array(n);
  for (let k = 1; k * hz < Math.min(7000, sr * 0.45) && k <= 90; k++) {
    const amp = (Math.sin(k * Math.PI * donde) / k) * Math.exp((-k * hz) / brillo), fase = azar() * 2 * Math.PI;
    for (let i = 0; i < n; i++) vuelta[i] += amp * Math.sin((2 * Math.PI * k * i) / n + fase);
  }
  let p = 0, x1 = 0, ax = 0, ay = 0;
  for (let i = 0; i < total; i++) {
    const x = vuelta[p];
    const f = baja * ((1 - s) * x + s * x1); x1 = x;
    ay = a * f + ax - a * ay; ax = f;
    vuelta[p] = ay; p = p + 1 === n ? 0 : p + 1;
    y[i] = x + (i < sr * 0.012 ? (azar() - 0.5) * roce * (1 - i / (sr * 0.012)) : 0); // el roce del dedo
  }
  // La caja: dos resonancias suaves de madera, y volumen parejo entre cuerdas.
  const seca = Float32Array.from(y);
  for (const [f0, q, g] of [[105, 3, 0.5], [205, 4, 0.4]]) {
    const w0 = (2 * Math.PI * f0) / sr, al = Math.sin(w0) / (2 * q), c = Math.cos(w0);
    let a1 = 0, a2 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < total; i++) {
      const v = (al * (seca[i] - a2) + 2 * c * b1 - (1 - al) * b2) / (1 + al);
      a2 = a1; a1 = seca[i]; b2 = b1; b1 = v; y[i] += caja * g * v;
    }
  }
  let max = 0;
  for (const v of y) max = Math.max(max, Math.abs(v));
  const entra = sr * 0.002, sale = sr * 0.4;
  for (let i = 0; i < total; i++) y[i] *= (0.9 / max) * Math.min(1, i / entra, (total - 1 - i) / sale);
  return y;
}

/** Una cuerda frotada con arco: suena pareja mientras dura el arco, con la caja de un violín. Sin vibrato, para afinar. */
export function cuerdaConArco(hz, sr, { segundos = 4 } = {}) {
  const total = Math.floor(sr * segundos), y = new Float32Array(total);
  let semilla = 11;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const caja = (f) => 0.35 + [[290, 60, 1], [460, 90, 1.1], [1100, 350, 0.7], [2600, 800, 1]].reduce((t, [c, a, g]) => t + g * Math.exp(-(((f - c) / a) ** 2)), 0);
  for (let k = 1; k * hz < Math.min(9000, sr * 0.45); k++) {
    const f = k * hz, amp = (caja(f) / k) * Math.exp(-f / 5000), w = (2 * Math.PI * f) / sr, fase = azar() * 2 * Math.PI;
    const entra = sr * (0.09 + 0.012 * Math.min(k, 12)), vaiven = (2 * Math.PI * (0.7 + 2.5 * azar())) / sr, desde = azar() * 6;
    const c = 2 * Math.cos(w); let a = Math.sin(fase - w), b = Math.sin(fase - 2 * w); // todo por recurrencia: barato en el teléfono
    const cv = 2 * Math.cos(vaiven), cae = Math.exp(-1 / entra); let va = Math.sin(desde - vaiven), vb = Math.sin(desde - 2 * vaiven), e = 1;
    for (let i = 0; i < total; i++) {
      const v = c * a - b; b = a; a = v;
      const m = cv * va - vb; vb = va; va = m;
      y[i] += amp * v * (1 - e) * (1 + 0.12 * m); e *= cae;
    }
  }
  // El aire de las cerdas sobre la cuerda.
  let r = 0, r2 = 0;
  for (let i = 0; i < total; i++) { const n = azar() - 0.5; r += 0.35 * (n - r); r2 += 0.08 * (r - r2); y[i] += (r - r2) * 0.05 * Math.min(1, i / (sr * 0.05)); }
  let max = 0;
  for (const v of y) max = Math.max(max, Math.abs(v));
  const sale = sr * 0.35;
  for (let i = 0; i < total; i++) y[i] *= (0.7 / max) * Math.min(1, (total - 1 - i) / sale);
  return y;
}

/** Cómo suena una cuerda al aire de cada instrumento. */
export const sonidoDe = (instrumento, hz, sr) => (instrumento === 'violin' ? cuerdaConArco(hz, sr)
  : cuerdaPulsada(hz, sr, instrumento === 'bajo' ? { segundos: 5, donde: 1 / 4, brillo: 1500, dura: 9, roce: 0.12, caja: 0.3 }
    : instrumento === 'ukelele' ? { segundos: 3, donde: 1 / 3, brillo: 1800, dura: 5, roce: 0.15, caja: 1.2 } : {}));

/** Los pasos para afinar cada instrumento. */
export const GUIAS = {
  guitarra: ['Toca una cuerda sola, al aire, y espera a que la aguja se quede quieta.', 'Si está baja, aprieta la clavija; si está alta, suéltala un poco más de la cuenta y vuelve a subir: así no se corre.', 'Al terminar, repasa todas: al tensar unas, las otras se mueven.'],
  bajo: ['Sube el volumen del bajo o acerca el teléfono al parlante: las notas graves cuestan más de oír.', 'Toca una cuerda sola, al aire, y apaga las demás con la mano.', 'Llega a la nota siempre subiendo: si te pasas, suelta y vuelve a apretar.', 'Al terminar, repasa todas.'],
  violin: ['Empieza por la cuerda La; después Re, Sol y al final Mi.', 'Si está muy lejos, usa la clavija: gírala de a poco, empujándola hacia adentro para que no se suelte.', 'Si está cerca, usa el tornillito del cordal (el microafinador).', 'Pasa el arco suave y parejo, o pulsa la cuerda con el dedo. Cuidado con la Mi: es la que más se corta.'],
  ukelele: ['La cuerda de arriba (Sol) es aguda: no es la más grave.', 'Toca una cuerda sola, al aire, y llega a la nota subiendo.', 'Si las cuerdas son nuevas, se sueltan: repasa varias veces.'],
};
