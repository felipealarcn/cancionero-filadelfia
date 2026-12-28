// Sincroniza el Store local con la base compartida. Primero el teléfono: sin internet todo sigue funcionando.

const LOTE = 50;

/** Una pasada: baja lo nuevo (si se puede) y sube lo pendiente. */
export async function syncOnce(store, api, { pull = true, canApply = () => true, onPushed = () => {} } = {}) {
  let changed = false;
  if (pull) {
    for (;;) {
      const rows = await api.leer(store.cursor());
      if (!canApply()) break; // mientras llegaba la respuesta alguien empezó a escribir: queda para la próxima
      const antes = store.cursor();
      if (rows.length) changed = store.applyRemote(rows) || changed;
      if (rows.length < 500 || store.cursor() <= antes) break; // sin avanzar, pediría lo mismo para siempre
    }
  }
  const pend = store.pending();
  for (let i = 0; i < pend.length; i += LOTE) {
    const lote = pend.slice(i, i + LOTE);
    await api.subir(lote);
    store.markSent(lote);
  }
  if (pend.length) onPushed();
  return changed;
}

/** Mantiene la sincronización andando. busy(): true mientras se edita o se toca, para no cambiar nada bajo los pies. */
export function startSync(store, api, { busy = () => false, escribiendo = () => false, refresh = () => {}, onPushed } = {}) {
  const listeners = new Set();
  const status = { state: 'idle', at: null };
  let avisado = false; // otro teléfono dijo que hay algo nuevo
  let timer = null, enCurso = null, again = false, stopped = false, fallas = 0;

  const set = (state) => {
    status.state = state;
    if (state === 'ok') status.at = new Date();
    listeners.forEach((f) => { try { f(status); } catch (e) { console.error(e); } }); // una pantalla con un error no detiene la sincronización
  };

  function run() {
    if (stopped) return Promise.resolve();
    if (enCurso) { again = true; return enCurso; }
    enCurso = pasada().finally(() => { enCurso = null; if (again) { again = false; schedule(); } });
    return enCurso;
  }
  /** Termina cuando lo que hay ahora ya se intentó subir y bajar, aunque hubiera otra pasada a medias. */
  async function now() { if (enCurso) await enCurso; await run(); }
  async function pasada() {
    set('sync');
    try {
      await store.ready;
      // La primera vez se baja siempre (aún no se ha tocado nada) y se redibuja si hacía falta.
      const first = !status.at;
      const libre = () => (first ? !escribiendo() : !busy());
      const pull = libre();
      const changed = await syncOnce(store, api, { pull, canApply: libre, onPushed });
      if (first && changed) refresh();
      if (pull && libre()) avisado = false; else if (avisado) schedule(3000);
      status.bajo = pull; // se comprobó contra la base que este teléfono puede leer
      fallas = 0; set('ok');
    } catch (e) {
      if (e?.sinAcceso) { set('sinacceso'); schedule(60000); return; } // lo pendiente queda guardado para cuando lo acepten
      console.warn('No se pudo sincronizar', e);
      set('error');
      // Se cortó la señal: se intenta de nuevo solo, cada vez más espaciado.
      schedule(Math.min(120000, 5000 * 2 ** fallas++));
    }
  }
  function schedule(ms = 1500) { clearTimeout(timer); timer = setTimeout(run, ms); }

  const off = store.on(() => { if (store.pending().length) schedule(); });
  const wake = () => { if (document.visibilityState === 'visible') schedule(200); };
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);
  const every = setInterval(wake, 120000);
  schedule(0);

  return {
    status,
    now,
    schedule,
    hayNuevo() { avisado = true; schedule(300); },
    on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    stop() { stopped = true; off(); clearTimeout(timer); clearInterval(every); window.removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake); },
  };
}
