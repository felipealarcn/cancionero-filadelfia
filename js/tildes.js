// Tildes que faltan (o sobran) en las letras. Solo propone lo que casi nunca tiene otra lectura;
// lo dudoso («mas», «el», «esta», «si») se deja como está. Funciones puras.

const PALABRAS = `ángel ángeles Jesús Belén María Mesías José corazón perdón razón también jamás aquí allí ahí así después detrás además
día días alegría melodía sabiduría todavía tenía había podría sería estaría están estás estén será serás serán estará estarás estarán estaré seré
daré iré vendrá vendrás vendrán vendré reinará reinarás cantará cantarán podrá podrán podré tendrá tendrán tendré habrá habré cantaré amaré
alabaré adoraré seguiré viviré haré diré veré verás verán único única último última árbol lágrimas música paraíso
Jehová Moisés Jerusalén Judá Salomón Josué Aarón Saúl Jordán faraón Gólgota Satanás discípulos judíos ejércitos tabernáculo príncipes
Benjamín Efraín Manasés Jeremías Ezequías impíos reunión varón oír oyó decía allá comenzó encontró recordó mostró perdió sintió
habían habéis éramos íbamos respondió aconteció volvió salió nació murió vivió sufrió subió abrió recibió cumplió escogió prometió descendió
ayúdame enséñame muéstrame óyeme escúchame lléname líbrame límpiame guárdame háblame llévame déjame tómame úsame sáname tócame renuévame
fácil difícil débil cárcel bálsamo océano santísima hermosísimo bellísimo
altísimo santísimo dulcísima dulcísimo poderosísimo cántico cánticos célica célicas júbilo príncipe espíritu víctima límite
según ningún algún común través quizás café país oído oídos caído río ríos mío míos mía mías tío envío confío guíame guía rocío vacío`.split(/\s+/);

const sin = (p) => p.normalize('NFD').replace(/[́]/g, '').normalize('NFC');
// «río», «guía», «envío» sin tilde también pueden ser otra cosa (rio, guia verbo): no se proponen solas.
const DUDOSAS = new Set(['rio', 'guia', 'envio', 'confio', 'cantara', 'cantaran', 'seria', 'habre',
  // «estas cosas», «para que yo reinara», «el que no amare»: se miran aparte o no se tocan.
  'estas', 'reinara', 'amare']);
const DIC = new Map(PALABRAS.map((p) => [sin(p).toLowerCase(), p]).filter(([k, v]) => k !== v.toLowerCase() && !DUDOSAS.has(k)));
const SOBRAN = new Map([['fé', 'fe'], ['dió', 'dio'], ['fué', 'fue'], ['fuí', 'fui'], ['vió', 'vio'], ['á', 'a'], ['dí', 'di']]);

/** «angeles» → «ángeles», respetando las mayúsculas de como estaba escrita. */
function comoEstaba(de, a) {
  if (de.length > 1 && de === de.toUpperCase()) return a.toUpperCase();
  const primera = de[0] === de[0].toUpperCase();
  return (primera ? a[0].toUpperCase() : a[0].toLowerCase()) + a.slice(1).toLowerCase();
}

/** La corrección para una palabra dentro de su línea, o ''. */
function corregida(palabra, antes, despues, resto, sigue) {
  const p = palabra.toLowerCase(), ant = antes.toLowerCase(), sig = despues.toLowerCase();
  let r = SOBRAN.get(p) || DIC.get(p) || '';
  if (p === 'veras' && ant === 'de') return '';
  if (!r && /^[a-zñ]{3,}(cion|sion)$/.test(p)) r = p.slice(0, -2) + 'ón';
  if (!r && p === 'estas' && (ant === 'tú' || ant === 'tu' || /(ando|iendo|yendo)$/.test(sig))) r = 'estás';
  if (!r && p === 'cuan' && sig) r = 'cuán';
  if (!r && p === 'tu' && /^(eres|estás|estas|reinas|reinarás|serás|seras|puedes|sabes|harás)$/.test(sig)) r = 'tú';
  if (!r && p === 'se' && ant === 'yo' && !/^(la|lo|las|los|le|les)$/.test(sig)) r = 'sé';
  // «para mí», «en él»: solo cuando ahí termina la frase. Un renglón cortado («en el / pesebre») no cuenta.
  if (!r && (p === 'mi' || p === 'el') && /^(a|de|en|por|para|con|sin)$/.test(ant) && (sigue ? /^\s*[.,;:!?)]/ : /^\s*([.,;:!?)]|$)/).test(resto)) {
    r = p === 'mi' ? (ant === 'con' ? '' : 'mí') : 'él';
  }
  if (!r) return '';
  r = comoEstaba(palabra, r);
  return r === palabra ? '' : r;
}

const LETRAS = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g;

/** Las correcciones de una línea, con la posición de cada una en el texto original (los [acordes] se saltan). */
function deLinea(linea, sigue = false) {
  let plano = ''; const pos = [];
  for (let i = 0; i < linea.length; i++) {
    if (linea[i] === '[') { const fin = linea.indexOf(']', i); if (fin > i) { i = fin; continue; } }
    plano += linea[i]; pos.push(i);
  }
  const palabras = [...plano.matchAll(LETRAS)];
  return palabras.map((m, i) => {
    const a = corregida(m[0], palabras[i - 1]?.[0] || '', palabras[i + 1]?.[0] || '', plano.slice(m.index + m[0].length), sigue);
    return a ? { de: m[0], a, en: [...m[0]].map((_, k) => pos[m.index + k]), linea: plano.trim() } : null;
  }).filter(Boolean);
}

export const clave = (x) => `${x.de}>${x.a}`;
const textos = (song) => [song.title || '', ...(song.sections || []).map((s) => s.text || '')];

const hechas = new WeakMap(); // la portada las pide en cada tecla: se recuerdan mientras la canción no cambie

/** Lo que se propone en una canción, agrupado: {clave, de, a, veces, linea}. Lo descartado no vuelve. */
export function sugerencias(song) {
  const firma = song.updatedAt ? `${song.updatedAt}:${song.tildesNo?.length || 0}` : '', y = firma && hechas.get(song);
  if (y && y.firma === firma) return y.r;
  const r = buscar(song);
  if (firma) hechas.set(song, { firma, r });
  return r;
}
/** Cada renglón y si la frase puede seguir en el de abajo. */
const renglones = (t) => t.split('\n').map((l, i, a) => [l, !!a[i + 1]?.trim()]);
function buscar(song) {
  const no = new Set(song.tildesNo || []), m = new Map();
  for (const t of textos(song)) {
    for (const [l, sigue] of renglones(t)) {
      for (const x of deLinea(l, sigue)) {
        const k = clave(x); if (no.has(k)) continue;
        const y = m.get(k); if (y) y.veces++; else m.set(k, { clave: k, de: x.de, a: x.a, linea: x.linea, veces: 1 });
      }
    }
  }
  return [...m.values()];
}

/** El texto con las correcciones aceptadas puestas. Las letras cambian una por una: los acordes no se mueven. */
export function corregirTexto(texto, aceptadas) {
  return renglones(String(texto || '')).map(([l, sigue]) => {
    const c = [...l];
    for (const x of deLinea(l, sigue)) if (aceptadas.has(clave(x))) x.en.forEach((i, k) => { l[i] !== undefined && (c[i] = x.a[k]); });
    return c.join('');
  }).join('\n');
}
