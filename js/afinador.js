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
