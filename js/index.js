// Punto de entrada. Uso: import { mountCancionero } from './js/index.js'; mountCancionero(elemento, opciones)
// opciones: { storage, hashPrefix, onNavigate }
import { privacidadView } from './views/privacidad.js';
import { disponibilidadView } from './views/disponibilidad.js';
import { Store, LocalStorageAdapter, decodeShare } from './store.js';
import { Metronome, Pad, reanudarAudio } from './audio.js';
import { startSync } from './sync.js';
import { remoto } from './nube.js';
import { h, icon, toast, sheet, confirmDialog, destrabar } from './ui.js';
import { libraryView } from './views/library.js';
import { songView } from './views/song.js';
import { editorView } from './views/editor.js';
import { nuevaView } from './views/nueva.js';
import { setlistsView, setlistView, teamView } from './views/setlist.js';
import { settingsView } from './views/settings.js';
import { scoreView } from './views/scores.js';
import { localISO } from './dates.js';
import { descargarTodas } from './partituras.js';
import { EnVivo, canalRealtime } from './envivo.js';
import { textoImportado } from './views/import.js';
import { ensayarView } from './views/videos.js';
import { sonidoView } from './views/sonido.js';
import { programaView } from './views/programa.js';
import { entrarView, personaView, avatar } from './views/persona.js';
import { bienvenidaView, crearView, ingresarView, perfilView } from './views/perfil.js';
import { crearCuenta } from './cuenta.js';
import { crearPermisos } from './permisos.js';
import { corto } from './roles.js';
import { novedadesView } from './views/novedades.js';
import { resumenView } from './views/resumen.js';
import { adminView } from './views/admin.js';
import { accesoView } from './views/acceso.js';
import { CASA, actual as espacioElegido, elegir, llaveDatos, lista, guardarLista, nombreDe, sinAcceso, marcarAcceso } from './espacio.js';
import { uid } from './chordpro.js';

export function mountCancionero(container, opts = {}) {
  const prefix = opts.hashPrefix ?? '#';
  const guardadoDe = (e) => { try { return JSON.parse(localStorage.getItem(llaveDatos(e))); } catch { return null; } };
  // Un enlace de invitación o un aviso dicen de qué espacio son: #/e/campamento/…
  const conEspacio = location.hash.startsWith(`${prefix}/e/`) && location.hash.slice(prefix.length).match(/^\/e\/([a-z0-9-]{2,30})(\/.*)?$/);
  if (conEspacio) { elegir(conEspacio[1]); history.replaceState(null, '', prefix + (conEspacio[2] || '/')); }
  const espacio = opts.storage ? CASA : espacioElegido();
  // La primera vez en otro espacio se conservan el tema, el tamaño de letra y lo demás que se eligió en Filadelfia.
  if (espacio !== CASA && !guardadoDe(espacio)) {
    const { yo, ...ajustes } = guardadoDe(CASA)?.settings || {};
    try { localStorage.setItem(llaveDatos(espacio), JSON.stringify({ v: 1, songs: [], settings: { ...ajustes, bienvenida: true }, sync: { cursor: 0, sent: {}, v: 3 } })); } catch {}
  }
  const store = new Store(opts.storage || new LocalStorageAdapter(opts.storageKey || llaveDatos(espacio)));
  store.todos = espacio !== CASA;
  const root = h('div', { class: 'cn-app' });
  const main = h('div', { class: 'cn-main' });
  const tabs = h('nav', { class: 'cn-tabbar', 'aria-label': 'Secciones' });
  const sinRed = h('button', { class: 'cn-sinred', type: 'button', hidden: true, onclick: () => app.sync?.now() });
  root.append(sinRed, main, tabs);
  container.append(root);

  let cleanups = [], propia = 0, volviendo = 0; // propia: cuándo la app misma pidió cambiar de pantalla (0: fue el botón Atrás o un enlace)
  const app = {
    root, store, metro: new Metronome(), pad: new Pad(), live: new EnVivo(),
    nav: (path) => { const t = prefix + path; if (location.hash === t) route(); else { propia = Date.now(); location.hash = t; } },
    reemplazar: (path) => { propia = location.hash !== prefix + path ? Date.now() : 0; location.replace(prefix + path); }, // sin dejar la pantalla actual en «Volver»
    /** Flecha de volver: si se venía de ahí, retrocede; si no, abre esa pantalla. Así «Atrás» no da vueltas. */
    volverA: (path) => { if (app.anterior === path) history.back(); else app.nav(path); },
    recargar: () => route(),
    toast: (m, accion) => toast(root, m, accion),
    confirm: (o) => confirmDialog(root, o),
    onCleanup: (fn) => cleanups.push(fn),
    applyTheme() { const t = store.settings().theme; root.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t; },
  };

  const TABS = [['/', 'Inicio', 'home'], ['/sets', 'Servicios', 'cal'], ['/team', 'Equipo', 'users'], ['/yo', 'Yo', 'user']];
  const currentPath = () => (location.hash.startsWith(prefix) ? location.hash.slice(prefix.length) : '') || '/';

  // La barra se arma una sola vez: así el óvalo puede deslizarse de una sección a otra.
  const ovalo = h('span', { class: 'cn-ovalo', 'aria-hidden': 'true' }, h('i', {}));
  const enlaces = TABS.map(([p]) => h('a', { href: prefix + p }));
  tabs.append(ovalo, ...enlaces);
  let actual = -1;
  // Acostado o en pantallas anchas la barra va al costado: abajo tapaba la lista (mismo corte que en app.css).
  const lado = matchMedia('(orientation: landscape) and (min-width: 560px), (min-width: 700px)'), alGirar = () => { actual = -1; mover(TABS.findIndex((_, i) => enlaces[i].className === 'on')); };
  lado.addEventListener?.('change', alGirar);
  function mover(i) {
    ovalo.hidden = i < 0;
    if (i < 0 || i === actual) return;
    ovalo.style.transform = `translate${lado.matches ? 'Y' : 'X'}(${i * 100}%)`;
    if (actual >= 0) { ovalo.classList.remove('viaja'); void ovalo.offsetWidth; ovalo.classList.add('viaja'); }
    actual = i;
  }
  function drawTabs(path) {
    const yo = store.yo();
    const on = (p) => (p === '/' ? path === '/' : path.startsWith(p) || (p === '/yo' && path === '/settings'));
    TABS.forEach(([p, l, ic], i) => {
      const a = enlaces[i];
      a.className = on(p) ? 'on' : '';
      if (on(p)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      a.replaceChildren(p === '/yo' && yo ? avatar(yo, 'mini') : icon(ic, 24), h('span', {}, l));
    });
    mover(TABS.findIndex(([p]) => on(p)));
  }

  // Como en el iPhone: se puede dejar el dedo puesto y llevar el óvalo de un lado a otro.
  let arrastre = null, recienArrastrado = 0;
  const casilla = (x) => { const r = enlaces[0].getBoundingClientRect(); return { ancho: r.width, x: Math.max(0, Math.min(x - r.left - r.width / 2, r.width * (TABS.length - 1))) }; };
  tabs.addEventListener('pointerdown', (e) => { if (e.isPrimary && e.button === 0 && !lado.matches) arrastre = { desde: e.clientX, activo: false }; });
  tabs.addEventListener('pointermove', (e) => {
    if (!arrastre || (!arrastre.activo && Math.abs(e.clientX - arrastre.desde) < 8)) return;
    if (!arrastre.activo) { arrastre.activo = true; tabs.classList.add('arrastrando'); try { tabs.setPointerCapture(e.pointerId); } catch {} }
    const c = casilla(e.clientX); arrastre.i = Math.round(c.x / c.ancho);
    ovalo.hidden = false; ovalo.style.transform = `translateX(${c.x}px)`;
    enlaces.forEach((a, i) => a.classList.toggle('on', i === arrastre.i));
  });
  const soltar = () => {
    const a = arrastre; arrastre = null;
    if (!a?.activo) return;
    tabs.classList.remove('arrastrando'); recienArrastrado = Date.now(); actual = -1; mover(a.i); app.nav(TABS[a.i][0]);
  };
  tabs.addEventListener('pointerup', soltar);
  tabs.addEventListener('pointercancel', () => { if (arrastre?.activo) { tabs.classList.remove('arrastrando'); actual = -1; drawTabs(currentPath()); } arrastre = null; });
  tabs.addEventListener('click', (e) => { if (Date.now() - recienArrastrado < 400) e.preventDefault(); });

  app.live.nombre = () => { const p = store.yo(); return p ? corto(p, store.people()) : ''; };
  // Con un almacenamiento propio (app anfitriona) no se usa la base de la app.
  app.espacio = espacio; app.prefix = prefix;
  const propio = opts.cloud === undefined && !opts.storage;
  app.cuenta = opts.cuenta !== undefined ? opts.cuenta : propio ? crearCuenta({ espacio }) : null;
  const token = async () => { if (!app.cuenta?.sesion()) return null; try { return await app.cuenta.token(); } catch (e) { if (e.codigo === 'sesion') return null; throw e; } };
  app.remotoDe = (e) => (propio ? remoto(undefined, { espacio: e, token }) : opts.cloud);
  const cloud = opts.cloud !== undefined ? opts.cloud : opts.storage ? null : app.remotoDe(espacio);
  app.cloud = cloud;

  app.bloqueado = () => !!cloud && sinAcceso(espacio);
  const permisos = crearPermisos({ cuenta: app.cuenta, espacio, bloqueado: () => app.bloqueado() });
  /** ¿Puede eliminar y corregir fichas ajenas? */
  app.manda = permisos.manda;
  let preguntado = 0;
  const verPermisos = async () => {
    if (!app.cuenta?.sesion() || Date.now() - preguntado < 120000) return;
    preguntado = Date.now();
    try { if (await permisos.preguntar() && !escribiendo() && !root.querySelector('.cn-sheet') && /^\/(persona\/|$)/.test(currentPath())) route(); } catch { preguntado = 0; }
  };
  /** Quién es uno en Filadelfia, para no volver a preguntarlo en otro espacio. */
  app.miFicha = () => { const d = guardadoDe(CASA); return d?.people?.find((p) => p.id === d.settings?.yo) || null; };
  app.cancionesDe = (e) => guardadoDe(e)?.songs || [];
  app.tieneCasa = () => lista().some((x) => x.espacio === CASA) || !!guardadoDe(CASA)?.settings?.yo;
  app.pedirEntrar = async (ficha, numero) => {
    const id = ficha.id || uid();
    const m = await app.cuenta.pedir(id, ficha.name, ficha.roles, numero);
    if (m.persona === id) { if (!ficha.id) store.savePerson({ id, name: ficha.name, roles: ficha.roles, ...(ficha.foto ? { foto: ficha.foto } : {}) }); }
    else store.olvidar(id); // ya estaba anotado: se usa la ficha que hay allá
    store.setSetting('yo', m.persona); store.setSetting('bienvenida', true);
    app.refrescarEspacios(true);
    return m;
  };
  app.alSalir = () => { permisos.olvidar(); preguntado = 0; guardarLista([]); app.piden = null; app.sync?.schedule(0); };

  // Arriba de las secciones: en qué espacio se está. Solo lo ve quien pertenece a más de uno o está fuera de Filadelfia.
  const RAICES = ['/', '/sets', '/team', '/yo'];
  function pintarEspacios() {
    main.querySelector('.cn-espacios')?.remove();
    const l = lista();
    if (espacio !== CASA && !l.some((x) => x.espacio === espacio)) l.push({ espacio, nombre: nombreDe(espacio), aprobada: true });
    if (!RAICES.includes(currentPath()) || (l.length < 2 && espacio === CASA)) return;
    main.querySelector('.cn-scroll')?.prepend(h('div', { class: 'cn-espacios', role: 'group', 'aria-label': 'Espacio' },
      l.map((x) => h('button', { type: 'button', class: x.espacio === espacio ? 'on' : '', 'aria-pressed': String(x.espacio === espacio), onclick: () => { if (x.espacio !== espacio) app.cambiarEspacio(x.espacio, currentPath()); } }, x.nombre))));
  }
  let pedidosEspacios = 0;
  app.refrescarEspacios = async (ya) => {
    if (!app.cuenta?.sesion() || !app.cuenta.espacios || (!ya && Date.now() - pedidosEspacios < 120000)) return;
    pedidosEspacios = Date.now();
    try { const l = await app.cuenta.espacios(); if (Array.isArray(l) && JSON.stringify(l) !== JSON.stringify(lista())) { guardarLista(l); pintarEspacios(); } } catch { /* sin señal */ }
  };
  store.onFallo = () => app.toast('Este teléfono no tiene espacio: tus cambios no se están guardando. Descarga un respaldo en Ajustes');
  // Se puede recibir cambios mirando una canción o un servicio, pero no mientras alguien escribe o elige algo.
  const enTexto = () => root.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'search';
  const escribiendo = () => !!app.editando?.() || enTexto();
  const busy = () => escribiendo() || /^\/song\/[^/]+\/edit/.test(currentPath()) || !!root.querySelector('.cn-sheet') || !!document.querySelector('.cn-print');
  let avisos = null;
  if (cloud) {
    // refresh: se abrió un enlace directo a algo que aún no había bajado
    app.sync = startSync(store, cloud, { busy, escribiendo, refresh: () => { if (main.querySelector('.cn-empty')) route(); }, onPushed: () => avisos?.enviar({ nuevo: true }) });
    // Quien guarda algo avisa por aquí, y los demás lo bajan al instante (sin esto tardaría hasta 2 minutos).
    avisos = (opts.canal || canalRealtime)('cancionero-cambios', { onMsg: () => app.sync.hayNuevo() });
  }
  app.sync?.on((st) => {
    const antes = app.bloqueado();
    if (st.state === 'sinacceso') marcarAcceso(espacio, false); else if (st.state === 'ok' && st.bajo) marcarAcceso(espacio, true);
    if (antes !== app.bloqueado() && !escribiendo() && RAICES.includes(currentPath())) route();
    if (st.state === 'ok' || st.state === 'sinacceso') app.refrescarEspacios();
    if (st.state === 'ok' && st.bajo) { reconocer(); verPermisos(); }
  });
  // En un espacio nuevo en este teléfono, la cuenta ya sabe quién es uno.
  let reconocido = false;
  async function reconocer() {
    if (reconocido || store.settings().yo || !app.cuenta?.sesion()) return;
    reconocido = true;
    try {
      const m = await app.cuenta.mia();
      if (!m || !store.person(m.persona) || store.settings().yo) { reconocido = false; return; }
      store.setSetting('yo', m.persona); store.setSetting('bienvenida', true);
      if (!escribiendo() && RAICES.includes(currentPath())) route();
    } catch { reconocido = false; }
  }
  // Las partituras nuevas se bajan solas para tenerlas aunque después no haya señal.
  app.sync?.on((st) => { if (st.state === 'ok') { descargarTodas(store.scores(), cloud); } });

  // En vivo: el que sigue va a la canción del que dirige mientras esté dentro de ese servicio.
  app.live.on((tipo, v) => {
    if (tipo === 'relevo') app.toast(`${v.dirige || 'Otra persona'} tomó la dirección: ahora sigues`);
    if (tipo === 'fin') app.toast('Terminó el modo en vivo');
    if (tipo !== 'estado' || v.rol !== 'sigue' || !currentPath().startsWith(`/set/${v.setId}`)) return;
    const i = store.setlist(v.setId)?.items.findIndex((x) => x.id === v.estado.item) ?? -1;
    if (i < 0) { app.toast('Esa canción aún no llega a este teléfono'); return; }
    const dest = `/set/${v.setId}/play/${i}`;
    if (currentPath() !== dest) (currentPath().includes('/play/') ? app.reemplazar : app.nav)(dest);
  });

  // En las listas se vuelve al mismo lugar donde se iba.
  const lugares = new Map();
  const esLista = (p) => /^\/(sets|team|yo|set\/[^/]+)?$/.test(p);

  let routeSeq = 0;
  /** Si algo falla al abrir una pantalla, queda una salida a la vista en vez de una pantalla en blanco o la anterior pegada. */
  async function route() {
    try { await abrirRuta(); } catch (e) {
      console.error('No se pudo abrir', currentPath(), e);
      const aqui = currentPath();
      main.replaceChildren(h('div', { class: 'cn-view' }, h('div', { class: 'cn-empty' }, h('h3', {}, 'Esta pantalla no se pudo abrir'), h('p', {}, 'Lo que tenías guardado sigue en el teléfono.'),
        h('div', { class: 'cn-row center' }, h('button', { class: 'cn-btn', onclick: () => location.reload() }, 'Reintentar'), aqui === '/' ? null : h('button', { class: 'cn-btn primary', onclick: () => app.nav('/') }, 'Ir a las canciones')))));
      root.classList.remove('immersive'); try { drawTabs(aqui); } catch {}
    }
  }
  async function abrirRuta() {
    const mine = ++routeSeq;
    await store.ready;
    if (mine !== routeSeq) return; // llegó una navegación más nueva
    cleanups.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); cleanups = [];
    app.metro.onBeat = null; app.editando = null;
    root.querySelectorAll('.cn-sheet, .cn-backdrop').forEach((n) => n.remove());
    document.querySelectorAll('.cn-print').forEach((n) => n.remove()); // iOS a veces no avisa que terminó de imprimir
    const path = currentPath(), deslizable = main.querySelector('.cn-scroll');
    if (app.ruta && deslizable && esLista(app.ruta)) lugares.set(app.ruta, deslizable.scrollTop);
    if (path !== app.ruta) { app.anterior = app.ruta; app.ruta = path; }
    // Fuera de las canciones no hay cómo apagarlos.
    if (!/^\/(song\/|score\/|set\/[^/]+\/play)/.test(path)) { app.metro.stop(); if (app.pad.on) app.pad.stop(); }
    const seg = path.split('/').filter(Boolean);
    if (seg[0] === 'e') { // un enlace o aviso de otro espacio con la app ya abierta
      const resto = `/${seg.slice(2).join('/')}`;
      if (!opts.storage && seg[1] !== espacio) { store.flush(); elegir(seg[1]); location.replace(prefix + resto); location.reload(); return; }
      app.reemplazar(resto); return;
    }
    if (seg[0] === 'set' && !opts.storage && !store.setlist(seg[1])) {
      const otro = [CASA, ...lista().map((x) => x.espacio)].find((e) => e !== espacio && guardadoDe(e)?.setlists?.some((l) => l.id === seg[1]));
      if (otro) { store.flush(); elegir(otro); location.reload(); return; }
    }
    // Lo que se cambia queda con nombre: antes de editar hay que decir quién es uno.
    if (app.sync && !store.settings().yo && seg[0] === 'song' && (seg[1] === 'new' || seg[2] === 'edit')) { app.toast('Antes dinos quién eres: así queda quién hizo cada cambio'); app.reemplazar('/entrar'); return; }
    let view;
    // La primera vez, en un teléfono que no sabe de quién es, se saluda y se pregunta.
    const saludar = !seg.length && app.cuenta && !app.cuenta.sesion() && !store.settings().yo && !store.settings().bienvenida;
    const cerrado = app.bloqueado() && !['crear', 'ingresar', 'yo', 'settings', 'perfil', 'admin', 'novedades', 'privacidad'].includes(seg[0]);
    // Sin cuenta y sin acceso, se vuelve a la primera pantalla: ahí se puede cambiar de grupo.
    const portada = saludar || (cerrado && !!app.cuenta && !app.cuenta.sesion());
    if (portada) view = bienvenidaView(app);
    else if (cerrado) view = accesoView(app);
    else if (!seg.length) view = libraryView(app);
    else if (seg[0] === 'song' && seg[1] === 'new') view = nuevaView(app);
    else if (seg[0] === 'song' && seg[2] === 'edit') view = editorView(app, seg[1], seg[3]);
    else if (seg[0] === 'song') view = songView(app, seg[1]);
    else if (seg[0] === 'sets') view = setlistsView(app);
    else if (seg[0] === 'score') view = scoreView(app, seg[1]);
    else if (seg[0] === 'set' && seg[2] === 'play') { const l = store.setlist(seg[1]); view = l && l.items[+seg[3]] && store.song(l.items[+seg[3]].songId) ? songView(app, l.items[+seg[3]].songId, { setlist: l, index: +seg[3] }) : setlistView(app, seg[1]); }
    else if (seg[0] === 'set' && seg[2] === 'ensayar') view = ensayarView(app, seg[1]);
    else if (seg[0] === 'set' && seg[2] === 'sonido') view = sonidoView(app, seg[1]);
    else if (seg[0] === 'set' && seg[2] === 'programa') view = programaView(app, seg[1]);
    else if (seg[0] === 'set') view = setlistView(app, seg[1]);
    else if (seg[0] === 'team') view = teamView(app);
    else if (seg[0] === 'disponibilidad') view = disponibilidadView(app);
    else if (seg[0] === 'entrar') view = entrarView(app);
    else if (seg[0] === 'yo') view = personaView(app, 'yo');
    else if (seg[0] === 'persona') view = personaView(app, seg[1]);
    else if (seg[0] === 'settings') view = settingsView(app);
    else if (seg[0] === 'admin') view = adminView(app);
    else if (seg[0] === 'novedades') view = novedadesView(app);
    else if (seg[0] === 'privacidad') view = privacidadView(app);
    else if (seg[0] === 'bienvenida') view = bienvenidaView(app);
    else if (seg[0] === 'crear') view = crearView(app);
    else if (seg[0] === 'ingresar') view = ingresarView(app);
    else if (seg[0] === 'perfil') view = perfilView(app);
    else if (seg[0] === 'resumen') view = resumenView(app);
    else if (seg[0] === 'import') { view = await importView(app, seg[1]); if (mine !== routeSeq) return; }
    else view = libraryView(app);
    main.innerHTML = ''; main.append(view);
    if (!portada) pintarEspacios();
    // La portada parte de arriba, salvo al volver de una canción.
    if (esLista(path) && lugares.get(path) && (path !== '/' || /^\/song\//.test(app.anterior || ''))) { const s = main.querySelector('.cn-scroll'); if (s) s.scrollTop = lugares.get(path); }
    const immersive = !['sets', 'team', 'yo', 'settings', 'novedades', 'resumen', 'admin'].includes(seg[0]) && seg.length > 0 || portada;
    root.classList.toggle('immersive', immersive);
    drawTabs(path); pintarSinRed();
    opts.onNavigate?.(path);
  }

  // Sin señal, en cualquier pantalla: qué falta por subir. En la portada ya hay un aviso más completo.
  function pintarSinRed() {
    const n = app.sync?.status.state === 'error' || (app.sync && navigator.onLine === false) ? store.pending().length : 0;
    sinRed.hidden = !n || currentPath() === '/';
    if (!sinRed.hidden) sinRed.textContent = `${navigator.onLine === false ? 'Sin señal' : 'Sin conexión'} · ${n === 1 ? '1 cambio guardado aquí, falta subirlo' : `${n} cambios guardados aquí, falta subirlos`}`;
  }
  app.sync?.on(pintarSinRed); store.on(pintarSinRed);
  window.addEventListener('online', pintarSinRed); window.addEventListener('offline', pintarSinRed);

  // Atrás con una hoja abierta: se cierra la hoja y la pantalla queda como estaba.
  function alCambiarHash() {
    if (volviendo) { clearTimeout(volviendo); volviendo = 0; if (currentPath() === app.ruta) return; }
    const hoja = propia ? null : [...root.querySelectorAll('.cn-sheet:not(.fuera)')].pop(); propia = 0;
    if (hoja?.cerrar && currentPath() !== app.ruta) {
      hoja.cerrar();
      volviendo = setTimeout(() => { volviendo = 0; route(); }, 500); // no era Atrás sino un enlace nuevo: se abre
      history.forward(); return;
    }
    route();
  }
  // Abierta de un día para otro: «hoy» y el próximo culto se ponen al día al volver.
  let dia = localISO();
  const alVolver = () => {
    if (document.visibilityState !== 'visible') { store.flush(); return; } // el teléfono puede cerrarla sin avisar
    app.piden = null; // puede haber cuentas nuevas esperando
    if (dia === localISO()) return; dia = localISO();
    if (!busy() && esLista(currentPath())) route();
  };
  document.addEventListener('visibilitychange', alVolver);
  const noMasPegada = destrabar(root, getComputedStyle(container).position === 'fixed');
  // Doble toque: el segundo no cuenta si la pantalla ya está cambiando o si se abrió una hoja encima. Sin esto se creaba todo dos veces.
  root.addEventListener('click', (e) => {
    const hoja = root.querySelector('.cn-sheet:not(.fuera)'), encima = e.target.closest?.('.cn-sheet, .cn-backdrop, .cn-toast');
    if ((propia && Date.now() - propia < 1000) || (hoja && !encima)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.addEventListener('hashchange', alCambiarHash);
  const alNavegar = () => app.sync?.schedule(300), alCerrar = () => store.flush(), tema = matchMedia('(prefers-color-scheme: dark)'), alTema = () => app.applyTheme();
  window.addEventListener('hashchange', alNavegar);
  app.applyTheme(); store.on(() => app.applyTheme());
  let miFicha = ''; store.on(() => { const f = store.yo()?.name || ''; if (f !== miFicha) { miFicha = f; drawTabs(currentPath()); } });
  tema.addEventListener?.('change', alTema);
  window.addEventListener('pagehide', alCerrar);
  // Tras una llamada o bloquear el teléfono, iOS deja el audio en pausa.
  const sonar = () => { if (document.visibilityState === 'visible' && (app.metro.running || app.pad.on)) reanudarAudio(); };
  document.addEventListener('visibilitychange', sonar); document.addEventListener('pointerdown', sonar);
  store.ready.then(() => store.quitarEnBlanco(currentPath().match(/^\/song\/([^/]+)\/edit/)?.[1]));
  route();
  function destroy() {
    routeSeq++; cleanups.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); cleanups = [];
    noMasPegada(); app.live.salir(); avisos?.cerrar(); app.sync?.stop(); app.metro.stop(); app.pad.stop();
    document.removeEventListener('visibilitychange', sonar); document.removeEventListener('pointerdown', sonar); document.removeEventListener('visibilitychange', alVolver);
    window.removeEventListener('hashchange', alCambiarHash); window.removeEventListener('hashchange', alNavegar); window.removeEventListener('pagehide', alCerrar); tema.removeEventListener?.('change', alTema); lado.removeEventListener?.('change', alGirar); window.removeEventListener('online', pintarSinRed); window.removeEventListener('offline', pintarSinRed);
    // Lo que llegue tarde ya no se guarda: pisaría lo que escriba la app recién abierta.
    store.flush(); store.adapter = { load: () => null, save() {} };
    root.remove();
  }
  /** Pasa a otro espacio en el mismo lugar, sin recargar la página ni perder la sección en la que se está. */
  app.cambiarEspacio = (e, ruta = '/') => {
    if (opts.storage) return;
    store.flush(); elegir(e); destroy();
    history.replaceState(null, '', prefix + ruta);
    const nueva = mountCancionero(container, opts); // fuera de la llamada: sin alCambiar, `?.()` no la evaluaría
    opts.alCambiar?.(nueva);
  };
  return { app, store, navigate: (ruta) => app.nav(ruta), destroy };
}

async function importView(app, code) {
  const box = h('div', { class: 'cn-view' }, h('header', { class: 'cn-top' }, h('div', { class: 'cn-title' }, 'Importar')), h('div', { class: 'cn-scroll' }, h('div', { class: 'cn-page cn-stack' })));
  const page = box.querySelector('.cn-page');
  try {
    const bundle = await decodeShare(code);
    if (bundle.kind !== 'cancionero') throw new Error('x');
    page.append(h('div', { class: 'cn-card cn-stack' }, h('h3', {}, 'Te compartieron canciones'),
      h('ul', {}, bundle.songs.map((s) => h('li', {}, s.title || 'Sin título')), bundle.setlists.map((l) => h('li', {}, `Servicio: ${l.name}`))),
      h('div', { class: 'cn-row' }, h('button', { class: 'cn-btn', onclick: () => app.nav('/') }, 'Cancelar'),
        h('button', { class: 'cn-btn primary', onclick: () => { const r = app.store.importBundle(bundle, 'merge'); app.toast(textoImportado(r)); app.nav(bundle.setlists[0] ? `/set/${bundle.setlists[0].id}` : bundle.songs[0] ? `/song/${bundle.songs[0].id}` : '/'); } }, 'Importar'))));
  } catch { page.append(h('div', { class: 'cn-empty' }, 'El enlace no es válido o está incompleto.', h('button', { class: 'cn-btn', onclick: () => app.nav('/') }, 'Ir a las canciones'))); }
  return box;
}
