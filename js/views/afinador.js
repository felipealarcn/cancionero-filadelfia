// Hoja del afinador: micrófono solo al tocar «Empezar»; el audio no sale del teléfono.
import { sheet, h, segmented } from '../ui.js';
import { parseChord, renderChord } from '../chords.js';
import { modoAudio, audioCtx } from '../audio.js';
import { notaDe, INSTRUMENTOS, LA_MIN, LA_MAX, ZONA, limitarLa, normalizarAjustes, cuerdasDe,
  centsEntre, cuerdaCercana, estabilizador, detectorAfinada, consejo, seguidor, histeresis, sonidoDe, GUIAS } from '../afinador.js';

const NOMBRES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SVG = 'http://www.w3.org/2000/svg';
const GRADOS = 1.6; // grados del medidor por cada cent

function svg(tag, attrs, ...kids) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}

/** Punto del arco: cents y radio, con centro en (150, 150). */
const punto = (c, r) => [150 + r * Math.sin((c * GRADOS * Math.PI) / 180), 150 - r * Math.cos((c * GRADOS * Math.PI) / 180)];
const arco = (a, b, r) => `M${punto(a, r).join(' ')}A${r} ${r} 0 0 1 ${punto(b, r).join(' ')}`;

function estilos() {
  const href = new URL('../../css/afinador.css', import.meta.url).href;
  if (![...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => l.href === href)) document.head.append(h('link', { rel: 'stylesheet', href }));
}

export function afinadorSheet(app) {
  estilos();
  const nombre = (semi) => renderChord(parseChord(NOMBRES[semi]), { notation: app.store.settings().notation });
  const aj = normalizarAjustes(app.store.settings().afinador);
  let stream = null, ctx = null, timer = 0, turno = 0, activo = false, cerrado = false;
  let hz = 0, visto = 0, suavizar = estabilizador(), estable = detectorAfinada();
  let seguir = seguidor(), zona = histeresis(), oyendo = -1, bien = false;
  let manual = false, elegida = 0, lista = [], botones = [], hechas = new Set();
  let historial = [], tono = null, sordo = 0, cuadro = 0, angulo = 0, meta = 0, antes = 0;

  const aguja = svg('path', { class: 'cn-af2-aguja', d: 'M150 20 L153.2 74 A3.2 3.2 0 0 1 146.8 74 Z' });
  const marcas = [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50].map((c) => {
    const [x1, y1] = punto(c, c ? 126 : 118), [x2, y2] = punto(c, 134);
    return svg('line', { class: c ? 'cn-af2-marca' : 'cn-af2-marca cero', x1, y1, x2, y2 });
  });
  const rotulos = [-50, 0, 50].map((c) => {
    const [x, y] = punto(c, 144);
    return svg('text', { class: 'cn-af2-rotulo', x, y, 'text-anchor': 'middle' }, c > 0 ? `+${c}` : String(c));
  });
  const medidor = svg('svg', { class: 'cn-af2-medidor', viewBox: '0 0 300 158', 'aria-hidden': 'true' },
    svg('path', { class: 'cn-af2-arco', d: arco(-50, 50, 134) }), svg('path', { class: 'cn-af2-zona', d: arco(-ZONA, ZONA, 134) }),
    ...marcas, ...rotulos, aguja);
  const nota = h('div', { class: 'cn-af2-nota' }, '–');
  const detalle = h('div', { class: 'cn-af2-detalle' }, ' ');
  const estado = h('div', { class: 'cn-af2-estado' });
  const anuncio = h('div', { class: 'cn-af2-anuncio', role: 'status' });
  const lienzo = h('canvas', { class: 'cn-af2-historial', 'aria-hidden': 'true' });
  const cuerdas = h('div', { class: 'cn-af2-cuerdas' });
  const aviso = h('p', { class: 'cn-af2-error', role: 'alert' });
  const escuchar = h('button', { type: 'button', class: 'cn-btn cn-af2-tono', onclick: () => { if (tono) { callar(); pintar(); } else sonar(); } });
  const la = h('output', { class: 'cn-af2-la' });
  const menos = h('button', { type: 'button', class: 'cn-btn', 'aria-label': 'Bajar el La de referencia', onclick: () => calibrar(aj.la - 1) }, '−');
  const mas = h('button', { type: 'button', class: 'cn-btn', 'aria-label': 'Subir el La de referencia', onclick: () => calibrar(aj.la + 1) }, '+');
  const reponer = h('button', { type: 'button', class: 'cn-btn cn-af2-440', onclick: () => calibrar(440) }, 'Volver a 440');
  const boton = h('button', { type: 'button', class: 'cn-btn primary', onclick: () => (activo ? detener() : empezar()) }, 'Empezar');

  const instrumentos = h('div', { class: 'cn-af2-instrumentos', role: 'group', 'aria-label': 'Instrumento' },
    Object.entries(INSTRUMENTOS).map(([k, x]) => h('button', { type: 'button', 'data-k': k, onclick: () => elegir(k) }, x.nombre)));
  const pasosGuia = h('ol', {}), tituloGuia = h('summary', {});
  const guia = h('details', { class: 'cn-af2-guia' }, tituloGuia, pasosGuia);
  const selAfinacion = h('select', { 'aria-label': 'Afinación', onchange: (e) => elegir(aj.instrumento, e.target.value) });
  const modos = segmented([['auto', 'Automático'], ['manual', 'Manual']], 'auto', (v) => { manual = v === 'manual'; marcarModo(); reiniciarLectura(); pintar(); });
  const filaModo = h('div', { class: 'cn-af2-modo' }, modos);
  const panel = h('div', { class: 'cn-af2' },
    instrumentos, selAfinacion, filaModo,
    h('div', { class: 'cn-af2-cara' }, medidor, h('div', { class: 'cn-af2-centro' }, nota, detalle)),
    estado, anuncio, lienzo, cuerdas, escuchar,
    h('div', { class: 'cn-af2-calibre' }, menos, la, mas, reponer),
    guia,
    aviso,
    h('p', { class: 'cn-muted cn-af2-privado' }, 'El sonido no se graba ni sale de tu teléfono'),
    h('div', { class: 'cn-pie' }, boton)); // siempre a la vista, aunque Safari tape parte de la hoja

  function poner(el, texto) { if (el.textContent !== texto) el.textContent = texto; }
  const guardar = () => app.store.setSetting('afinador', { ...aj });
  const etiqueta = (c) => `${nombre(c.semi)}${c.octava}`;

  const marcarModo = () => [...modos.children].forEach((b, k) => {
    b.classList.toggle('on', k === (manual ? 1 : 0));
    b.setAttribute('aria-pressed', String(k === (manual ? 1 : 0)));
  });

  function reiniciarLectura() { zona = histeresis(); oyendo = -1; bien = false; hz = 0; historial = []; suavizar = estabilizador(); estable = detectorAfinada(); }

  function armar() {
    callar(); reiniciarLectura(); seguir = seguidor(); poner(anuncio, ''); marcarModo();
    lista = cuerdasDe(aj.instrumento, aj.afinacion, aj.la);
    hechas = new Set(); elegida = Math.min(elegida, Math.max(0, lista.length - 1));
    for (const b of instrumentos.children) { const on = b.dataset.k === aj.instrumento; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    const pasos = GUIAS[aj.instrumento];
    guia.hidden = !pasos; guia.open = false;
    poner(tituloGuia, `Cómo afinar ${aj.instrumento === 'guitarra' ? 'la' : 'el'} ${INSTRUMENTOS[aj.instrumento].nombre.toLowerCase()}`);
    pasosGuia.replaceChildren(...(pasos || []).map((p) => h('li', {}, p)));
    selAfinacion.textContent = '';
    selAfinacion.append(...Object.entries(INSTRUMENTOS[aj.instrumento].afinaciones).map(([k, [n]]) => h('option', { value: k }, n)));
    selAfinacion.value = aj.afinacion;
    selAfinacion.hidden = selAfinacion.options.length < 2;
    filaModo.hidden = !lista.length;
    botones = lista.map((c, i) => h('button', { type: 'button', onclick: () => {
      elegida = i; manual = true;
      marcarModo();
      reiniciarLectura(); pintar();
      if (tono) { callar(); sonar(); }
    } }, h('span', {}, nombre(c.semi), h('small', {}, String(c.octava))), h('i', { 'aria-hidden': 'true' })));
    cuerdas.textContent = '';
    cuerdas.append(...botones);
    pintar();
  }

  function elegir(instrumento, afinacion) {
    Object.assign(aj, normalizarAjustes({ instrumento, afinacion, la: aj.la }));
    elegida = 0; guardar(); armar();
  }

  function calibrar(valor) { aj.la = limitarLa(valor); guardar(); armar(); }

  /** Cents contra el objetivo actual (cuerda o nota más cercana). */
  function medir() {
    const oida = notaDe(hz, aj.la);
    if (!lista.length) return { oida, objetivo: { semi: oida.semi, octava: oida.octava }, cents: oida.cents, clave: `${oida.semi}/${oida.octava}` };
    if (!manual) elegida = oyendo >= 0 ? oyendo : cuerdaCercana(hz, lista);
    return { oida, objetivo: lista[elegida], cents: centsEntre(hz, lista[elegida].hz), clave: elegida };
  }

  function pintar() {
    const m = hz ? medir() : null;
    const objetivo = m?.objetivo || (manual ? lista[elegida] : null);
    bien = !!m && zona(m.clave, m.cents);
    nota.textContent = '';
    nota.append(objetivo ? nombre(objetivo.semi) : '–', objetivo ? h('small', {}, String(objetivo.octava)) : '');
    if (m) {
      const c = Math.round(m.cents);
      poner(detalle, `${hz.toFixed(1)} Hz · ` + (Math.abs(c) > 50 && lista.length ? `suena ${etiqueta(m.oida)}` : `${c > 0 ? '+' : ''}${c} cents`));
    } else poner(detalle, ' ');
    panel.classList.toggle('bien', bien);
    const completo = lista.length > 0 && hechas.size === lista.length;
    poner(estado, m
      ? (bien ? '✓ Afinada' : lista.length ? consejo(m.cents) : m.cents < 0 ? 'Muy baja' : 'Muy alta')
      : completo ? '✓ ¡Todas las cuerdas afinadas!'
        : tono ? 'Escucha la cuerda' : !activo ? 'Toca «Empezar»' : lista.length ? 'Toca una cuerda' : 'Toca o canta una nota');
    if (m && completo && bien) poner(estado, '✓ ¡Todas las cuerdas afinadas!');
    botones.forEach((b, i) => {
      const actual = i === elegida && (manual || !!m);
      b.classList.toggle('on', actual); b.classList.toggle('lista', hechas.has(i));
      b.setAttribute('aria-pressed', String(actual));
      b.setAttribute('aria-label', `Cuerda ${etiqueta(lista[i])}` + (hechas.has(i) ? ', afinada' : ''));
      poner(b.lastChild, hechas.has(i) ? '✓' : '');
    });
    poner(escuchar, tono ? 'Parar' : `Escuchar ${etiqueta(referencia())}`);
    poner(la, `La = ${aj.la} Hz`);
    menos.disabled = aj.la <= LA_MIN; mas.disabled = aj.la >= LA_MAX; reponer.disabled = aj.la === 440;
    aguja.classList.toggle('apagada', !m);
    mover(m ? Math.max(-50, Math.min(50, m.cents)) * GRADOS : 0);
  }

  function mover(grados) {
    meta = grados;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { angulo = meta; return girar(); }
    if (!cuadro) { antes = performance.now(); cuadro = requestAnimationFrame(animar); }
  }
  const girar = () => aguja.setAttribute('transform', `rotate(${angulo.toFixed(2)} 150 150)`);
  function animar(ahora) {
    angulo += (meta - angulo) * (1 - Math.exp(-Math.max(0, ahora - antes) / 90));
    antes = ahora;
    if (Math.abs(meta - angulo) < 0.1) angulo = meta;
    girar();
    cuadro = angulo === meta || !panel.isConnected ? 0 : requestAnimationFrame(animar);
  }

  /** Línea de los últimos 4 s (cents; null corta la línea). */
  function dibujar(ahora) {
    const w = lienzo.clientWidth, alto = lienzo.clientHeight, g = lienzo.getContext('2d');
    if (!g || !w) return;
    const r = window.devicePixelRatio || 1;
    if (lienzo.width !== Math.round(w * r)) { lienzo.width = Math.round(w * r); lienzo.height = Math.round(alto * r); }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, alto);
    const css = getComputedStyle(lienzo), y = (c) => alto / 2 - (Math.max(-50, Math.min(50, c)) / 50) * (alto / 2 - 3);
    g.fillStyle = css.getPropertyValue('--brand-soft').trim(); g.fillRect(0, y(ZONA), w, y(-ZONA) - y(ZONA));
    g.strokeStyle = css.getPropertyValue('--line').trim(); g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, alto / 2); g.lineTo(w, alto / 2); g.stroke();
    g.strokeStyle = css.getPropertyValue('--brand').trim(); g.lineWidth = 2; g.beginPath();
    let abierta = false;
    for (const p of historial) {
      if (p.c == null) { abierta = false; continue; }
      const x = w - ((ahora - p.t) / 4000) * w;
      if (abierta) g.lineTo(x, y(p.c)); else g.moveTo(x, y(p.c));
      abierta = true;
    }
    g.stroke();
  }

  function referencia() {
    if (lista.length) return lista[elegida];
    const n = hz ? notaDe(hz, aj.la) : { semi: 9, octava: 4 };
    return { ...n, hz: aj.la * 2 ** (((n.octava + 1) * 12 + n.semi - 69) / 12) };
  }

  function callar() {
    if (!tono) return;
    const { o, g, c, fin } = tono;
    tono = null; clearTimeout(fin);
    const t = c.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.04);
    try { o.stop(t + 0.25); } catch {}
    sordo = performance.now() + 350; // que el micrófono no lea la cola del tono
  }

  function sonar() {
    const ref = referencia();
    let c;
    try { c = audioCtx(); } catch { return; }
    if (activo || boton.disabled) modoAudio('play-and-record'); // crear el contexto de salida no debe cortar el micrófono
    c.resume?.()?.catch?.(() => {});
    const o = c.createBufferSource(), g = c.createGain(), t = c.currentTime;
    const y = sonidoDe(aj.instrumento, ref.hz, c.sampleRate), b = c.createBuffer(1, y.length, c.sampleRate);
    b.getChannelData(0).set(y); o.buffer = b; g.gain.value = 0.8;
    o.connect(g).connect(c.destination); o.start(t);
    reiniciarLectura();
    tono = { o, g, c, fin: setTimeout(() => { callar(); pintar(); }, b.duration * 1000) };
    pintar();
  }

  function soltar(s, c) {
    s?.getTracks().forEach((t) => t.stop());
    if (c && c.state !== 'closed') c.close().catch(() => {});
  }

  function detener() {
    turno++; // invalida un permiso que todavía esté pendiente
    clearInterval(timer);
    callar();
    cancelAnimationFrame(cuadro); cuadro = 0;
    soltar(stream, ctx);
    modoAudio('playback');
    stream = ctx = null; activo = false; reiniciarLectura();
    boton.textContent = 'Empezar'; boton.disabled = false;
    pintar();
  }

  async function empezar() {
    aviso.textContent = '';
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !AC) { aviso.textContent = 'Este navegador no permite usar el micrófono. Abre la app en Safari o Chrome.'; return; }
    if (app.metro?.running) app.metro.stop();
    if (app.pad?.on) app.pad.stop();
    callar();
    const mio = ++turno;
    boton.disabled = true; boton.textContent = 'Pidiendo permiso…';
    let s = null, c = null;
    try {
      modoAudio('play-and-record');
      c = new AC(); // dentro del toque: iOS lo exige
      s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (mio !== turno || !panel.isConnected) return soltar(s, c);
      c.resume?.()?.catch?.(() => {});
      const an = c.createAnalyser();
      an.fftSize = c.sampleRate > 50000 ? 8192 : 4096;
      c.createMediaStreamSource(s).connect(an); // nunca a la salida
      // iOS: una llamada deja el contexto «interrupted» y el micrófono mudo.
      c.onstatechange = () => {
        if (stream !== s || c.state !== 'interrupted') return;
        detener(); aviso.textContent = 'El micrófono se interrumpió. Toca «Empezar» de nuevo.';
      };
      const buf = new Float32Array(an.fftSize);
      stream = s; ctx = c; activo = true;
      boton.disabled = false; boton.textContent = 'Detener';
      s.getAudioTracks()[0]?.addEventListener('ended', () => { if (stream === s) { detener(); aviso.textContent = 'Se desconectó el micrófono. Toca «Empezar» de nuevo.'; } });
      reiniciarLectura();
      timer = setInterval(() => {
        if (!panel.isConnected) return limpiar(); // cambió la pantalla
        const ahora = performance.now();
        if (tono || ahora < sordo) return; // mientras suena la referencia no se lee
        an.getFloatTimeDomainData(buf);
        const oido = seguir(buf, c.sampleRate, lista, ahora, manual && lista.length ? elegida : null);
        const f = oido.f;
        historial = historial.filter((p) => ahora - p.t < 4000);
        if (f) {
          visto = ahora;
          if (oido.i !== oyendo) suavizar = estabilizador();
          oyendo = oido.i;
          hz = suavizar(f, ahora);
          const m = medir();
          historial.push({ t: ahora, c: m.cents });
          if (estable(m.clave, m.cents, ahora) && lista.length && oido.fresca && !hechas.has(m.clave)) {
            hechas.add(m.clave);
            poner(anuncio, hechas.size === lista.length ? '¡Todas las cuerdas afinadas!' : `Cuerda ${etiqueta(lista[m.clave])} lista`);
          }
          pintar();
        } else {
          historial.push({ t: ahora, c: null });
          if (hz && ahora - visto > 1500) { hz = 0; pintar(); }
        }
        dibujar(ahora);
      }, 60);
      pintar();
    } catch (e) {
      soltar(s, c);
      if (mio !== turno) return;
      detener();
      aviso.textContent = e?.name === 'NotAllowedError' || e?.name === 'SecurityError'
        ? 'No diste permiso para el micrófono. Actívalo en los ajustes del navegador para este sitio y vuelve a intentarlo.'
        : e?.name === 'NotFoundError' ? 'No encontré un micrófono en este equipo.'
          : 'No pude abrir el micrófono. Cierra otras apps que lo estén usando e inténtalo de nuevo.';
    }
  }

  const alOcultar = () => { if (document.hidden && (activo || boton.disabled)) detener(); };
  const alNavegar = () => { limpiar(); hoja.close(); };
  const alSalir = () => detener();
  function limpiar() {
    if (cerrado) return;
    cerrado = true; detener();
    document.removeEventListener('visibilitychange', alOcultar);
    window.removeEventListener('hashchange', alNavegar);
    window.removeEventListener('pagehide', alSalir);
  }
  document.addEventListener('visibilitychange', alOcultar);
  window.addEventListener('hashchange', alNavegar);
  window.addEventListener('pagehide', alSalir);
  const hoja = sheet(app.root, { title: 'Afinador', content: panel, onClose: limpiar });
  armar();
  requestAnimationFrame(() => dibujar(performance.now()));
  return hoja;
}
