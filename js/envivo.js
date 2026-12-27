// En vivo: uno dirige y los demás teléfonos siguen la misma canción, tono y sección.
// Usa los canales de mensajes de Supabase (Realtime): nada queda guardado en la base.
import { NUBE } from './nube.js';

const LATIDO = 25000;   // para que el servidor no corte la conexión
const REPETIR = 4000;   // el que dirige repite dónde va: así alcanza al que entra tarde o perdió la señal
const PERDIDO = 13000;  // sin noticias del que dirige en este tiempo: se avisa

/** Canal mínimo sobre WebSocket. Reconecta solo. */
export function canalRealtime(nombre, { onMsg, onEstado = () => {}, cfg = NUBE, WS = globalThis.WebSocket }) {
  const topic = `realtime:${nombre}`;
  const url = `${cfg.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(cfg.key)}&vsn=1.0.0`;
  let ws = null, ref = 0, sinEco = false, latido = null, espera = null, intentos = 0, cerrado = false, unido = false;

  const mandar = (event, payload, t = topic) => {
    if (ws?.readyState !== 1) return false;
    ws.send(JSON.stringify({ topic: t, event, payload, ref: String(++ref) }));
    return true;
  };
  function reintentar() {
    clearInterval(latido); unido = false;
    if (cerrado) return;
    onEstado('sin-conexion');
    clearTimeout(espera);
    espera = setTimeout(conectar, Math.min(8000, 500 * 2 ** intentos++));
  }
  function reiniciar() { const v = ws; ws = null; try { v?.close(); } catch {} reintentar(); }
  function conectar() {
    if (cerrado) return;
    const este = ws = new WS(url);
    este.onopen = () => {
      mandar('phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } });
      sinEco = false; clearInterval(latido);
      // Si el latido anterior no tuvo respuesta, la conexión está muerta aunque parezca abierta.
      latido = setInterval(() => { if (sinEco) { reiniciar(); return; } sinEco = true; mandar('heartbeat', {}, 'phoenix'); }, LATIDO);
    };
    este.onmessage = (e) => {
      if (este !== ws) return;
      sinEco = false;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.topic !== topic) return;
      if (m.event === 'phx_reply' && !unido) {
        if (m.payload?.status === 'ok') { unido = true; intentos = 0; onEstado('conectado'); } else este.close();
      } else if (m.event === 'broadcast') onMsg(m.payload?.payload);
      else if (m.event === 'phx_error' || m.event === 'phx_close') este.close();
    };
    este.onclose = () => { if (este === ws) reintentar(); };
    este.onerror = () => {};
  }
  conectar();
  return {
    enviar: (datos) => unido && mandar('broadcast', { type: 'broadcast', event: 'estado', payload: datos }),
    reiniciar,
    cerrar() { cerrado = true; clearInterval(latido); clearTimeout(espera); try { ws?.close(); } catch {} },
  };
}

const esEstado = (m) => !!m && typeof m.de === 'string' && Number.isFinite(m.desde) && (m.fin === true || (typeof m.item === 'string' && typeof m.key === 'string'));

/**
 * Sesión en vivo de un servicio. rol: '' | 'dirige' | 'sigue'.
 * estado = {item, key, sec} (id de la canción dentro del servicio, tono y sección del orden).
 */
export class EnVivo {
  constructor({ canal = canalRealtime, ahora = () => Date.now(), yo = Math.random().toString(36).slice(2) } = {}) {
    this.canal = canal; this.ahora = ahora; this.yo = yo;
    this.nombre = () => ''; // cómo me llamo, para que quienes siguen sepan a quién
    this.oyentes = new Set();
    this._limpio();
  }
  _limpio() { this.rol = ''; this.setId = ''; this.estado = null; this.conexion = ''; this.visto = 0; this.desde = 0; this.lider = ''; this.perdido = false; this.dirige = ''; }
  on(fn) { this.oyentes.add(fn); return () => this.oyentes.delete(fn); }
  _avisar(tipo) { [...this.oyentes].forEach((f) => f(tipo, this)); }

  _entrar(setId, rol) {
    this.salir();
    this.rol = rol; this.setId = setId; this.conexion = 'conectando';
    this._c = this.canal(`cancionero-${setId}`, {
      onMsg: (m) => this._recibir(m),
      onEstado: (s) => { this.conexion = s; if (s === 'conectado') this._emitir(); this._avisar('conexion'); },
    });
    this._t = setInterval(() => this._pulso(), REPETIR);
  }
  dirigir(setId, estado) { this._entrar(setId, 'dirige'); this.desde = this._tomado = this.ahora(); this._subio = false; this.estado = estado; this._avisar('rol'); }
  seguir(setId) { this._entrar(setId, 'sigue'); this._avisar('rol'); }
  salir() {
    if (!this.rol) return;
    if (this.rol === 'dirige') this._c?.enviar({ de: this.yo, desde: this.desde, fin: true });
    clearInterval(this._t); this._c?.cerrar(); this._c = null;
    this._limpio(); this._avisar('rol');
  }

  /** El que dirige cambió algo. */
  publicar(cambio) {
    if (this.rol !== 'dirige') return;
    this.estado = { ...this.estado, ...cambio };
    this._emitir();
  }
  _emitir() { if (this.rol === 'dirige' && this.estado) this._c?.enviar({ de: this.yo, desde: this.desde, ...this.estado, quien: this.nombre() || undefined }); }
  _pulso() {
    if (this.rol === 'dirige') this._emitir();
    else if (this.visto && !this.perdido && this.ahora() - this.visto > PERDIDO) { this.perdido = true; this._c?.reiniciar?.(); this._avisar('perdido'); }
  }

  _recibir(m) {
    if (!esEstado(m) || m.de === this.yo) return;
    if (this.rol === 'dirige') {
      // Dirige el último que tomó el mando; el anterior pasa a seguirlo.
      if (m.fin || m.desde < this.desde || (m.desde === this.desde && m.de < this.yo)) return;
      // Recién tomé el mando y el otro teléfono tiene el reloj adelantado: el mando es mío igual.
      if (!this._subio && this.ahora() - this._tomado < REPETIR + 1000) { this._subio = true; this.desde = m.desde + 1; this._emitir(); return; }
      this.rol = 'sigue'; this.dirige = typeof m.quien === 'string' ? m.quien.slice(0, 40) : ''; this._avisar('relevo');
    }
    // Un mando anterior que todavía repite no debe tironear a los que siguen.
    if (m.de !== this.lider && m.desde < this.desde) return;
    if (m.fin) { if (m.de === this.lider) { this.visto = 0; this.perdido = false; this.lider = ''; this.estado = null; this._avisar('fin'); } return; }
    this.dirige = typeof m.quien === 'string' ? m.quien.slice(0, 40) : '';
    this.lider = m.de; this.desde = m.desde; this.visto = this.ahora(); this.perdido = false;
    const nuevo = { item: m.item, key: m.key, sec: Number.isInteger(m.sec) ? m.sec : null };
    const igual = this.estado && ['item', 'key', 'sec'].every((k) => this.estado[k] === nuevo[k]);
    this.estado = nuevo;
    this._avisar(igual ? 'pulso' : 'estado');
  }
}
