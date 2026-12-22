// Sincroniza el Store local con la base compartida. Primero el teléfono: sin internet todo sigue funcionando.

const LOTE = 50;

/** Una pasada: baja lo nuevo (si se puede) y sube lo pendiente. */
export async function syncOnce(store, api, { pull = true, canApply = () => true, onPushed = () => {} } = {}) {
  let changed = false;
  if (pull) {
    for (;;) {
      const rows = await api.leer(store.cursor());
      if (!canApply()) break; // mientras llegaba la respuesta alguien empezó a escribir: queda para la próxima
      if (rows.length) changed = store.applyRemote(rows) || changed;
      if (rows.length < 500) break;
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
  let timer = null, running = false, again = false, stopped = false;

  const set = (state) => {
    status.state = state;
    if (state === 'ok') status.at = new Date();
    listeners.forEach((f) => f(status));
  };

  async function run() {
    if (stopped) return;
    if (running) { again = true; return; }
    running = true;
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
      set('ok');
    } catch (e) {
      console.warn('No se pudo sincronizar', e);
      set('error');
    }
    running = false;
    if (again) { again = false; schedule(); }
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
    now: run,
    schedule,
    hayNuevo() { avisado = true; schedule(300); },
    on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    stop() { stopped = true; off(); clearTimeout(timer); clearInterval(every); window.removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake); },
  };
}
