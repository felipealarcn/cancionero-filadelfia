// La fila para activar los avisos y el botón del líder para mandarlos.
import { h, icon, sheet } from '../ui.js';
import { cargoDe } from '../cuenta.js';
import { soportados, faltaInstalar, activos, activar, desactivar, avisar, probar } from '../avisos.js';

/** La sesión, si hay: con el acceso cerrado la base la pide para apuntar el teléfono. */
const sesion = async (app) => (app.cuenta?.sesion() ? app.cuenta.token().catch(() => null) : null);

export function filaAvisos(app) {
  const sub = h('small', { class: 'cn-wraptext' }, 'Servicios nuevos, sonido y lo que te toca en el culto');
  const titulo = h('b', {}, 'Avisos en este teléfono');
  let prendidos = false;
  const fila = h('button', { class: 'cn-rowbtn', onclick: tocar }, icon('bell'), h('div', {}, titulo, sub));
  // Comprobar que de verdad llegan: el aviso viaja por el servidor, igual que los del culto.
  const ensayo = h('button', { class: 'cn-rowbtn', hidden: true, onclick: () => mandarPrueba() }, icon('share'), h('div', {}, h('b', {}, 'Mandarme un aviso de prueba'), h('small', { class: 'cn-wraptext' }, 'Debería llegarte en unos segundos')));
  async function mandarPrueba() {
    ensayo.disabled = true;
    try {
      const r = await probar();
      app.toast(r.enviados ? 'Prueba enviada' : r.codigo === 'espera' ? 'Espera medio minuto y prueba de nuevo' : 'La prueba no salió. Apaga los avisos y actívalos otra vez');
    } catch { app.toast('La prueba no salió. Revisa la señal'); }
    ensayo.disabled = false;
  }
  const pintar = () => { titulo.textContent = prendidos ? 'Avisos activados' : 'Activar avisos en este teléfono'; sub.textContent = prendidos ? 'Toca para apagarlos' : 'Servicios nuevos, sonido y lo que te toca en el culto'; ensayo.hidden = !prendidos; };
  async function tocar() {
    if (!soportados()) { app.toast(faltaInstalar() ? 'Primero pon la app en tu pantalla de inicio (Compartir → Agregar a inicio) y ábrela desde ahí' : 'Este navegador no permite avisos'); return; }
    if (fila.disabled) return; fila.disabled = true;
    try {
      if (prendidos) { await desactivar(); prendidos = false; app.toast('Avisos apagados'); }
      else {
        // El iPhone solo muestra la pregunta si se pide apenas se toca el botón.
        await Notification.requestPermission();
        const yo = app.store.yo(); if (!yo.updatedAt) app.store.savePerson(yo); await app.sync?.now();
        const r = await activar(yo.id, await sesion(app));
        prendidos = r === true;
        if (prendidos) { app.toast('Avisos activados. Va uno de prueba'); await mandarPrueba(); } else porQueNo(app, r);
      }
    } catch (e) { porQueNo(app, `error ${e?.name || ''}`.trim()); }
    fila.disabled = false; pintar();
  }
  pintar(); activos().then((v) => {
    prendidos = v; pintar();
    // Si el teléfono cambió de persona, los avisos pasan a la nueva.
    const yo = app.store.yo(); if (v && yo?.updatedAt) sesion(app).then((t) => activar(yo.id, t)).catch(() => {});
  }, () => {});
  return h('div', { class: 'cn-avisos' }, fila, ensayo);
}

const MENSAJES = { espera: 'Ya se avisó hace poco. Espera unos minutos', sesion: 'Vuelve a entrar a tu cuenta', falta: 'Espera a que el servicio suba y prueba de nuevo', no: 'Solo los líderes pueden avisar' };

/** Por qué no se activaron y qué hacer, con calma: en un globito no cabe y se va antes de leerlo. */
function porQueNo(app, motivo) {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent);
  const [texto, pasos] = motivo === 'bloqueado' ? [`El ${ios ? 'iPhone' : 'teléfono'} los tiene bloqueados para esta app.`, ios
    ? ['Abre Ajustes → Notificaciones y busca «Alabanza».', 'Enciende «Permitir notificaciones».', 'Cierra la app por completo, ábrela y toca de nuevo «Activar avisos».', 'Si no sale en la lista, borra el ícono de la app y agrégalo otra vez desde Safari.']
    : ['Mantén apretado el ícono de la app → Información → Notificaciones.', 'Enciéndelas y toca de nuevo «Activar avisos».']]
    : motivo === 'sinrespuesta' ? ['El teléfono no mostró la pregunta del permiso, o se cerró sin responder.', ['Cierra la app por completo y ábrela.', 'Toca de nuevo «Activar avisos» y responde «Permitir».']]
      : ['El permiso está bien, pero no se pudo registrar este teléfono.', ['Revisa la señal y prueba de nuevo en un momento.']];
  const s = sheet(app.root, { title: 'No se activaron los avisos', content: h('div', { class: 'cn-stack' }, h('p', {}, texto), h('ol', { class: 'cn-pasos' }, pasos.map((x) => h('li', {}, x))),
    h('small', { class: 'cn-muted' }, `Detalle: ${motivo}`), h('button', { class: 'cn-btn primary', onclick: () => s.close() }, 'Entendido')) });
}

/** El botón solo aparece si la cuenta es de un líder. */
export function botonAvisar(app, servicio, tipo) {
  const hueco = h('div', { class: 'cn-hueco' });
  if (!app.cuenta?.sesion()) return hueco;
  const correo = app.cuenta.sesion().correo; // se vuelve a preguntar si entró otra cuenta
  if (app.cargo?.correo !== correo) app.cargo = { correo, p: app.cuenta.mia().then(async (m) => cargoDe(m) || (await app.cuenta.soyAdmin?.() ? 'admin' : '')).catch(() => { app.cargo = null; return ''; }) };
  app.cargo.p.then((cargo) => {
    if (!cargo) return;
    const b = h('button', { class: 'cn-btn primary', onclick: async () => {
      const s = tipo === 'programa' ? { title: 'Avisar lo que toca', text: 'Le llega a cada persona que tiene algo en el programa, con lo que le toca. Revisa que esté todo bien antes.' } : tipo === 'sonido' ? { title: 'Avisar el sonido', text: 'Le llega a cada persona de la lista, con su canal y dónde se pone. Revisa que esté todo bien antes.' } : { title: 'Avisar que se abrió', text: 'Le llega a todos los que activaron los avisos, para que se anoten.' };
      if (!(await app.confirm({ ...s, ok: 'Avisar' }))) return;
      b.disabled = true;
      try {
        await app.sync?.now();
        if (app.store.pending().some((x) => x.id === servicio)) { app.toast(MENSAJES.falta); b.disabled = false; return; }
        const r = await avisar(await app.cuenta.token(), servicio, tipo);
        app.toast(r.codigo ? MENSAJES[r.codigo] || 'No se pudo avisar' : r.enviados ? `Aviso enviado a ${r.enviados === 1 ? '1 teléfono' : `${r.enviados} teléfonos`}` : 'Nadie de la lista ha activado los avisos todavía');
      } catch { app.toast('No se pudo avisar. Revisa la señal'); }
      b.disabled = false;
    } }, icon('bell', 18), tipo === 'sonido' ? 'Avisar al equipo' : tipo === 'programa' ? 'Avisar a quienes les toca' : 'Avisar que se abrió');
    hueco.append(b);
  });
  return hueco;
}
