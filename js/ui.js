// Utilidades de interfaz sin dependencias.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (['value', 'checked', 'disabled', 'selected', 'innerHTML'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else el.append(c.nodeType ? c : document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}

const P = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  back: 'M15 18l-6-6 6-6', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  share: 'M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  play: 'M7 4l13 8-13 8z', pause: 'M7 4h3v16H7zM14 4h3v16h-3z', music: 'M9 18V5l12-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM21 16a3 3 0 11-6 0 3 3 0 016 0z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14 3h-4l-.6 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 000 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 002 1.2L10 21h4l.6-2.6a7 7 0 002-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3', check: 'M5 12l5 5 9-10', x: 'M6 6l12 12M18 6L6 18',
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', nota: 'M5 4h14v11l-5 5H5zM14 20v-5h5M9 9h6', texto: 'M5 6h14M5 11h14M5 16h8', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', chevR: 'M9 6l6 6-6 6', chevL: 'M15 18l-6-6 6-6',
  download: 'M12 3v12M8 11l4 4 4-4M5 21h14', upload: 'M12 15V3M8 7l4-4 4 4M5 21h14', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0', users: 'M9 12a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M17 4a4 4 0 010 7M22 21a7 7 0 00-4-6',
  sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4', text: 'M4 20l6-16 6 16M6.5 14h7M17 12h4M19 10v4',
  full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', metro: 'M8 21h8l-2-17h-4zM12 14l5-7M10 18h4', wave: 'M2 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0',
  wa: 'M17.472 14.382c-.297-.149-1.758-.867-2.030-.967-.273-.099-.471-.148-.670.150-.197.297-.767.966-.940 1.164-.173.199-.347.223-.644.075-.297-.150-1.255-.463-2.390-1.475-.883-.788-1.480-1.761-1.653-2.059-.173-.297-.018-.458.130-.606.134-.133.298-.347.446-.520.149-.174.198-.298.298-.497.099-.198.050-.371-.025-.520-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.500-.669-.510-.173-.008-.371-.010-.570-.010-.198 0-.520.074-.792.372-.272.297-1.040 1.016-1.040 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.200 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.360.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.570-.347m-5.421 7.403h-.004a9.870 9.870 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.860 9.860 0 01-1.510-5.260c.001-5.450 4.436-9.884 9.888-9.884 2.640 0 5.122 1.030 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.450-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.050 0C5.495 0 .160 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893a11.821 11.821 0 00-3.480-8.413Z',
  more: 'M5 12h.01M12 12h.01M19 12h.01', link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.700l-1 1M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1',
  print: 'M7 8V3h10v5M7 17H4v-7a2 2 0 012-2h12a2 2 0 012 2v7h-3M7 14h10v7H7z',
  bell: 'M6 9a6 6 0 0112 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 20a2 2 0 004 0',
  diapason: 'M8 3v7a4 4 0 008 0V3M12 14v7',
  stop: 'M6 6h12v12H6z',
  mic: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM5 11a7 7 0 0014 0M12 18v3', tag: 'M3 12V4h8l10 10-8 8L3 12zM7.500 8h.01',
  live: 'M12 13a1 1 0 100-2 1 1 0 000 2zM8.500 15.500a5 5 0 010-7M15.500 8.500a5 5 0 010 7M5.600 18.400a9 9 0 010-12.800M18.400 5.600a9 9 0 010 12.800',
  drag: 'M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01', book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
};
export function icon(name, size = 20) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', name === 'more' ? '3' : '2');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', P[name] || P.music);
  // El de WhatsApp es su logo, relleno: dibujado con líneas no se reconocía.
  if (name === 'wa') { s.setAttribute('fill', 'currentColor'); s.setAttribute('stroke', 'none'); s.classList.add('cn-wa'); }
  s.append(p); return s;
}

export const iconBtn = (name, label, onClick, cls = '') =>
  h('button', { class: 'cn-iconbtn ' + cls, 'aria-label': label, title: label, onclick: onClick }, icon(name));

/** Un botón de ícono con su nombre debajo: no todos reconocen el dibujo. */
export const conNombre = (btn, texto) => { btn.classList.add('con-nombre'); btn.append(h('small', { 'aria-hidden': 'true' }, texto)); return btn; };

/** Pantalla encendida mientras se mira una canción o partitura. El sistema la suelta al salir de la app: se pide de nuevo al volver. */
export function despierta(app) {
  let lock = null, fuera = false;
  const pedir = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { if (fuera) l.release(); else lock = l; }).catch(() => {}); };
  pedir(); document.addEventListener('visibilitychange', pedir);
  app.onCleanup(() => { fuera = true; document.removeEventListener('visibilitychange', pedir); lock?.release?.().catch(() => {}); });
}

/** accion: {texto, fn}, p. ej. «Deshacer». */
export function toast(root, msg, accion) {
  root.querySelectorAll('.cn-toast').forEach((x) => x.remove()); // uno a la vez
  const t = h('div', { class: 'cn-toast' + (accion ? ' accion' : ''), role: 'status' }, msg, accion ? h('button', { onclick: () => { t.remove(); accion.fn(); } }, accion.texto) : null);
  root.append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, accion ? 7000 : Math.min(8000, Math.max(2600, String(msg).length * 75)));
}

/** Borra, vuelve a la lista y deja unos segundos para arrepentirse. */
export function borrar(app, tipo, id, nombre, ir) {
  const volver = app.store.borrarConVuelta(tipo, id); app.nav(ir);
  setTimeout(() => app.toast(`Eliminaste «${nombre}»`, { texto: 'Deshacer', fn: volver }), 50);
}

/**
 * El iPhone a veces deja la pantalla pegada (sin poder subir ni bajar) al cerrar el teclado o al volver a la app.
 * Aquí se suelta sola. `pagina`: la app ocupa toda la página y se puede devolver la ventana a su lugar.
 */
export function destrabar(root, pagina) {
  const escribiendo = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  const soltar = () => {
    if (escribiendo()) return; // con el teclado abierto no se mueve nada
    if (pagina) window.scrollTo(0, 0);
    root.querySelectorAll('.cn-scroll, .cn-sheet-body').forEach((s) => {
      const y = s.scrollTop;
      s.style.overflowY = 'hidden'; void s.offsetHeight; s.style.overflowY = ''; s.scrollTop = y;
    });
  };
  const luego = () => setTimeout(soltar, 250);
  const volvio = () => { if (document.visibilityState === 'visible') luego(); };
  // Un fondo oscuro que quedó sin su hoja taparía toda la pantalla.
  const huerfanos = () => { if (!root.querySelector('.cn-sheet')) root.querySelectorAll('.cn-backdrop').forEach((b) => b.remove()); };
  document.addEventListener('focusout', luego); document.addEventListener('visibilitychange', volvio);
  window.addEventListener('pageshow', luego); window.addEventListener('orientationchange', luego);
  document.addEventListener('touchstart', huerfanos, { capture: true, passive: true });
  return () => {
    document.removeEventListener('focusout', luego); document.removeEventListener('visibilitychange', volvio);
    window.removeEventListener('pageshow', luego); window.removeEventListener('orientationchange', luego);
    document.removeEventListener('touchstart', huerfanos, { capture: true });
  };
}

/** Hoja inferior. content: nodo. Devuelve {close}. */
export function sheet(root, { title, content, wide = false, onClose }) {
  const back = h('div', { class: 'cn-backdrop' });
  const box = h('div', { class: 'cn-sheet' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', tabindex: '-1', 'aria-label': title || 'Opciones' },
    h('div', { class: 'cn-sheet-head' }, h('b', {}, title || ''), iconBtn('x', 'Cerrar', () => close())),
    h('div', { class: 'cn-sheet-body' }, content));
  root.querySelectorAll('.cn-toast.accion').forEach((x) => x.remove()); // un «Deshacer» anterior taparía la hoja
  const previo = document.activeElement;
  let cerrada = false;
  const teclas = (e) => {
    if (!box.isConnected) { document.removeEventListener('keydown', teclas); return; }
    if ([...root.querySelectorAll('.cn-sheet:not(.fuera)')].pop() !== box) return; // solo la de más arriba
    if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('button, a[href], input, select, textarea, summary, iframe')].filter((x) => !x.disabled && x.offsetParent);
    if (!f.length) return;
    const a = document.activeElement, fin = f[f.length - 1];
    if (!box.contains(a) || (e.shiftKey && (a === f[0] || a === box))) { e.preventDefault(); (e.shiftKey ? fin : f[0]).focus(); }
    else if (!e.shiftKey && a === fin) { e.preventDefault(); f[0].focus(); }
  };
  const close = () => {
    if (cerrada) return; cerrada = true;
    document.removeEventListener('keydown', teclas); box.classList.add('fuera');
    if (previo?.isConnected && (box.contains(document.activeElement) || document.activeElement === document.body)) previo.focus?.({ preventScroll: true });
    back.classList.remove('in'); box.classList.remove('in'); setTimeout(() => { back.remove(); box.remove(); }, 200); onClose?.();
  };
  box.cerrar = close; // el botón Atrás del teléfono (ver index.js)
  box.addEventListener('click', (e) => { if (cerrada) { e.preventDefault(); e.stopPropagation(); } }, true); // un segundo toque mientras se cierra no repite la acción
  document.addEventListener('keydown', teclas);
  const abierta = Date.now();
  back.addEventListener('click', () => { if (Date.now() - abierta > 400) close(); }); // un doble toque al abrirla no la cierra
  root.append(back, box);
  if (!box.contains(document.activeElement)) box.focus({ preventScroll: true });
  requestAnimationFrame(() => { back.classList.add('in'); box.classList.add('in'); });
  return { close, box };
}

/** true: aceptó; false: tocó el otro botón; null: cerró sin contestar. */
export function confirmDialog(root, { title, text, ok = 'Aceptar', cancel = 'Cancelar', danger = false }) {
  return new Promise((res) => {
    const s = sheet(root, {
      title,
      onClose: () => res(null),
      content: h('div', { class: 'cn-stack' }, h('p', {}, text),
        h('div', { class: 'cn-row end cn-decide' },
          h('button', { class: 'cn-btn', onclick: () => { res(false); s.close(); } }, cancel),
          h('button', { class: 'cn-btn ' + (danger ? 'danger' : 'primary'), onclick: () => { res(true); s.close(); } }, ok))),
    });
  });
}

export function field(label, input, hint) {
  return h('label', { class: 'cn-field' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);
}

export function segmented(options, value, onChange) {
  const wrap = h('div', { class: 'cn-seg' });
  const draw = (v) => { wrap.innerHTML = ''; options.forEach(([val, label]) => wrap.append(h('button', { type: 'button', class: val === v ? 'on' : '', 'aria-pressed': String(val === v), onclick: () => { onChange(val); draw(val); [...wrap.children].find((b) => b.classList.contains('on'))?.focus({ preventScroll: true }); } }, label))); };
  draw(value);
  return wrap;
}

export function toggle(label, value, onChange) {
  const b = h('button', { type: 'button', class: 'cn-switch' + (value ? ' on' : ''), role: 'switch', 'aria-label': label, 'aria-checked': String(!!value), onclick: () => { value = !value; b.classList.toggle('on', value); b.setAttribute('aria-checked', String(value)); onChange(value); } }, h('i'));
  return h('div', { class: 'cn-switchrow' }, h('span', { 'aria-hidden': 'true', onclick: () => b.click() }, label), b);
}

/** iPhone o iPad. El iPad se presenta como un Mac, pero con pantalla táctil. */
export const esIOS = (ua = navigator.userAgent, dedos = navigator.maxTouchPoints) => /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && dedos > 1);

export function download(filename, text, type = 'text/plain') {
  // En iPhone, la app instalada no siempre baja archivos: ahí se guarda con el menú de compartir (Guardar en Archivos).
  if (esIOS()) {
    const file = new File([text], filename, { type });
    if (navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
  }
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = h('textarea', { value: text, style: { position: 'fixed', opacity: 0 } });
    document.body.append(t); t.select(); const ok = document.execCommand?.('copy'); t.remove(); return !!ok;
  }
}

/** Copia y avisa; si el teléfono no deja (a Safari le pasa), muestra el texto para copiarlo a mano. */
export async function copiar(app, text, aviso) {
  if (await copyText(text)) { app.toast(aviso); return; }
  const t = h('textarea', { rows: 8, readonly: true, value: text, onfocus: () => t.select() });
  sheet(app.root, { title: 'Copia el texto', content: h('div', { class: 'cn-stack' }, field('Mantenlo presionado y elige Copiar', t)) });
}
/** Menú de compartir del teléfono; si no hay, copia. Cancelar el menú no copia nada. */
export async function compartir(app, datos, aviso) {
  if (navigator.share) { try { await navigator.share(datos); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await copiar(app, datos.text || datos.url, aviso);
}

export const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso + 'T12:00:00');
  return d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
};
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/** ¿Están todas las palabras buscadas? En cualquier orden, sin tildes y sin que estorbe un espacio de más. */
export const calza = (texto, busca) => { const t = norm(texto); return norm(busca).split(/\s+/).every((p) => t.includes(p)); };
/** «1 cambio», «3 cambios». */
export const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
