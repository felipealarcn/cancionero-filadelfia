// Hoja del afinador: micrófono solo al tocar «Empezar»; el audio no sale del teléfono.
import { sheet, h, segmented } from '../ui.js';
import { parseChord, renderChord } from '../chords.js';
import { modoAudio } from '../audio.js';
import { frecuencia, notaDe, CUERDAS } from '../afinador.js';

const NOMBRES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
let modoPrevio = 'guitarra';

export function afinadorSheet(app) {
  const nombre = (semi) => renderChord(parseChord(NOMBRES[semi]), { notation: app.store.settings().notation });
  let modo = modoPrevio, stream = null, ctx = null, timer = 0, turno = 0, activo = false, cerrado = false;
  let lecturas = [], hz = 0, visto = 0;

  const nota = h('div', { class: 'cn-afi-nota' }, '–');
  const detalle = h('div', { class: 'cn-afi-detalle' }, ' ');
  const aguja = h('i', { class: 'cn-afi-aguja' });
  const barra = h('div', { class: 'cn-afi-barra', 'aria-hidden': 'true' }, h('span', { class: 'cn-afi-zona' }), aguja);
  const estado = h('div', { class: 'cn-afi-estado', role: 'status' }, 'Toca «Empezar»');
  const cuerdas = h('div', { class: 'cn-afi-cuerdas' });
  const aviso = h('p', { class: 'cn-afi-error', role: 'alert' });
  const boton = h('button', { type: 'button', class: 'cn-btn primary', onclick: () => (activo ? detener() : empezar()) }, 'Empezar');
  const panel = h('div', { class: 'cn-afi' },
    segmented([['guitarra', 'Guitarra'], ['bajo', 'Bajo'], ['cromatico', 'Cromático']], modo, (v) => { modo = modoPrevio = v; pintar(); }),
    nota, detalle, barra,
    h('div', { class: 'cn-afi-escala', 'aria-hidden': 'true' }, h('span', {}, '-50'), h('span', {}, '0'), h('span', {}, '+50')),
    estado, cuerdas, aviso, boton,
    h('p', { class: 'cn-muted cn-afi-privado' }, 'El sonido no se graba ni sale de tu teléfono'));

  function poner(el, texto) { if (el.textContent !== texto) el.textContent = texto; }

  function pintar() {
    const lista = CUERDAS[modo] || [];
    let meta = null, cents = 0, semi = 0, octava = 0;
    if (hz) {
      const oida = notaDe(hz);
      if (lista.length) {
        meta = lista.reduce((a, b) => (Math.abs(Math.log2(hz / b.hz)) < Math.abs(Math.log2(hz / a.hz)) ? b : a));
        ({ semi, octava } = meta);
        cents = 1200 * Math.log2(hz / meta.hz);
      } else ({ semi, octava, cents } = oida);
      const lejos = meta && Math.abs(cents) > 50;
      poner(detalle, `${hz.toFixed(1)} Hz` + (lejos ? ` · suena ${nombre(oida.semi)}${oida.octava}` : ` · ${cents > 0 ? '+' : ''}${Math.round(cents)} cents`));
    } else poner(detalle, ' ');
    nota.textContent = '';
    nota.append(hz ? nombre(semi) : '–', hz ? h('small', {}, String(octava)) : '');
    const bien = !!hz && Math.abs(cents) <= 5;
    panel.classList.toggle('bien', bien);
    aguja.hidden = !hz;
    aguja.style.left = `${50 + Math.max(-50, Math.min(50, cents))}%`;
    poner(estado, !hz ? (activo ? 'Toca una cuerda o canta una nota' : 'Toca «Empezar»') : bien ? '✓ Afinada' : cents < 0 ? '↑ Muy baja' : '↓ Muy alta');
    cuerdas.textContent = '';
    cuerdas.append(...lista.map((c) => h('span', { class: meta === c ? 'on' : '' }, nombre(c.semi), h('small', {}, String(c.octava)))));
  }

  function soltar(s, c) {
    s?.getTracks().forEach((t) => t.stop());
    if (c && c.state !== 'closed') c.close().catch(() => {});
  }

  function detener() {
    turno++; // invalida un permiso que todavía esté pendiente
    clearInterval(timer);
    soltar(stream, ctx);
    modoAudio('playback');
    stream = ctx = null; activo = false; lecturas = []; hz = 0;
    boton.textContent = 'Empezar'; boton.disabled = false;
    pintar();
  }

  async function empezar() {
    aviso.textContent = '';
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !AC) { aviso.textContent = 'Este navegador no permite usar el micrófono. Abre la app en Safari o Chrome.'; return; }
    if (app.metro?.running) app.metro.stop();
    if (app.pad?.on) app.pad.stop();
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
      const buf = new Float32Array(an.fftSize);
      stream = s; ctx = c; activo = true;
      boton.disabled = false; boton.textContent = 'Detener';
      s.getAudioTracks()[0]?.addEventListener('ended', () => { if (stream === s) { detener(); aviso.textContent = 'Se desconectó el micrófono. Toca «Empezar» de nuevo.'; } });
      timer = setInterval(() => {
        if (!panel.isConnected) return limpiar(); // cambió la pantalla
        an.getFloatTimeDomainData(buf);
        const f = frecuencia(buf, c.sampleRate), ahora = performance.now();
        if (f) {
          if (ahora - visto > 400) lecturas = [];
          visto = ahora;
          lecturas.push(f); if (lecturas.length > 5) lecturas.shift();
          hz = [...lecturas].sort((a, b) => a - b)[lecturas.length >> 1];
        } else if (hz && ahora - visto > 1500) { hz = 0; lecturas = []; } else return;
        pintar();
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
  pintar();
  return hoja;
}
