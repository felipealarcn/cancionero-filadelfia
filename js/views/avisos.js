// La fila para activar los avisos y el botón del líder para mandarlos.
import { h, icon } from '../ui.js';
import { cargoDe } from '../cuenta.js';
import { soportados, faltaInstalar, activos, activar, desactivar, avisar } from '../avisos.js';

export function filaAvisos(app) {
  const sub = h('small', { class: 'cn-wraptext' }, 'Servicios nuevos, sonido y lo que te toca en el culto');
  const titulo = h('b', {}, 'Avisos en este teléfono');
  let prendidos = false;
  const fila = h('button', { class: 'cn-rowbtn', onclick: tocar }, icon('bell'), h('div', {}, titulo, sub));
  const pintar = () => { titulo.textContent = prendidos ? 'Avisos activados' : 'Activar avisos en este teléfono'; sub.textContent = prendidos ? 'Toca para apagarlos' : 'Servicios nuevos, sonido y lo que te toca en el culto'; };
  async function tocar() {
    if (!soportados()) { app.toast(faltaInstalar() ? 'Primero pon la app en tu pantalla de inicio (Compartir → Agregar a inicio) y ábrela desde ahí' : 'Este navegador no permite avisos'); return; }
    if (fila.disabled) return; fila.disabled = true;
    try {
      if (prendidos) { await desactivar(); prendidos = false; app.toast('Avisos apagados'); }
      else {
        // El iPhone solo muestra la pregunta si se pide apenas se toca el botón.
        await Notification.requestPermission();
        const yo = app.store.yo(); if (!yo.updatedAt) app.store.savePerson(yo); await app.sync?.now();
        prendidos = await activar(yo.id);
        app.toast(prendidos ? 'Listo: te van a llegar los avisos' : 'No se activaron. Revisa que la app tenga permiso para avisar');
      }
    } catch { app.toast('No se pudo. Revisa la señal y prueba de nuevo'); }
    fila.disabled = false; pintar();
  }
  pintar(); activos().then((v) => {
    prendidos = v; pintar();
    // Si el teléfono cambió de persona, los avisos pasan a la nueva.
    const yo = app.store.yo(); if (v && yo?.updatedAt) activar(yo.id).catch(() => {});
  }, () => {});
  return fila;
}

const MENSAJES = { espera: 'Ya se avisó hace poco. Espera unos minutos', sesion: 'Vuelve a entrar a tu cuenta', falta: 'Espera a que el servicio suba y prueba de nuevo', no: 'Solo los líderes pueden avisar' };

/** El botón solo aparece si la cuenta es de un líder. */
export function botonAvisar(app, servicio, tipo) {
  const hueco = h('div', { class: 'cn-hueco' });
  if (!app.cuenta?.sesion()) return hueco;
  const correo = app.cuenta.sesion().correo; // se vuelve a preguntar si entró otra cuenta
  if (app.cargo?.correo !== correo) app.cargo = { correo, p: app.cuenta.mia().then(cargoDe).catch(() => { app.cargo = null; return ''; }) };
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
