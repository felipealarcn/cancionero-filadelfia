// «Cómo se usa»: lo justo, por tareas. Se abre desde Ajustes.
import { h, sheet, icon } from '../ui.js';
import { turnosDe } from '../historial.js';
import { localISO } from '../dates.js';

const PASOS = [
  ['Crea tu cuenta', 'En «Yo», «Crear mi cuenta»: tu foto, en qué sirves y tu correo. El administrador la acepta y desde ahí ves todo.'],
  ['Espacios', 'Filadelfia, el Campamento y los que se creen son aparte: cada uno con sus canciones, servicios, equipo y avisos. Si estás en más de uno, se eligen arriba. Los abre, los cierra y les pone fechas solo el administrador, en «Yo», «Administrar la app».'],
  ['Invita al equipo', 'En «Equipo», «Invitar al equipo»: manda el enlace para que cada uno cree su cuenta.'],
  ['Tu perfil', 'En «Yo», «Editar perfil»: foto, nombre y lo que haces. Lo ve todo el equipo.'],
  ['Lo que ven todos', 'Canciones, letras, tonos, servicios, partituras y el equipo son iguales en todos los teléfonos. Al probar otro tono lo ves solo tú, hasta que toques «Guardar para todos». La cejilla y el tamaño de letra son solo tuyos.'],
  ['Partituras', 'Se suben desde la canción (botón ••• → «Agregar partitura»). Al abrirla puedes elegir entre la letra y la partitura. Si tocas ese instrumento, también te aparecen en la portada antes del culto.'],
  ['Confirma tu turno', 'En la portada o en «Yo»: «Sí, voy» o «No puedo». Para avisar con tiempo, abre ese servicio y toca «No puedo», aunque todavía no te hayan convocado.'],
  ['Ensaya', 'Abre el servicio y toca «Para ensayar»: están los videos de tu parte. Al terminar marca «Ya ensayé».'],
  ['Qué domingos puedes', 'En «Servicios», arriba, «¿Qué domingos puedes?»: marca «Puedo» o «No puedo», o «Puedo todo el mes». Si ese día ya te tocaba servir, «No puedo» también te saca de ese culto. Al armar el equipo aparecen primero quienes pueden.'],
  ['Avisos al teléfono', 'En «Yo», «Activar avisos». En el iPhone, primero pon la app en la pantalla de inicio. Llegan solo cosas del programa: un servicio nuevo, tu canal de sonido y lo que te toca en el culto. Los manda un líder.'],
  ['Pendientes de los líderes', 'En «Yo», cada líder ve lo que falta antes del próximo culto: multimedia, el sonido y el programa; músicos, acordes y partituras; voces, las guías. El líder del ministerio ve todo.'],
  ['¿Cómo paso un culto a mi calendario?', 'En el servicio, toca «Calendario»: se abre el evento en el calendario de tu teléfono y lo agregas.'],
  ['Programa del culto', 'Dentro de cada servicio: el culto de corrido (bienvenida, lectura, ofrenda, prédica y las canciones) y quién hace cada cosa. Si te toca algo, lo ves en el inicio.'],
  ['Púlpito y sonido', 'Dentro de cada servicio: dónde se pone cada uno y en qué canal de la mesa se conecta. Se puede copiar la del domingo anterior.'],
  ['Guías de voz', 'En una canción, «Video o audio», o en «Para ensayar»: graba o sube la línea de cada voz.'],
  ['Pantallas', 'En el servicio, «Letras para la pantalla»: baja un archivo con las letras para FreeShow, el programa que proyecta. En el computador de la iglesia: Archivo → Importar.'],
  ['Tildes', 'Si a una letra le falta una tilde, la canción lo avisa: «Corregir» o «Dejar así».'],
  ['Líderes', 'El líder del ministerio nombra, en «Cuentas del equipo», a quienes lideran multimedia, músicos y voces. Solo los líderes pueden eliminar canciones, servicios, partituras y fichas, o corregir la ficha de otra persona.'],
  ['Agrega una canción', 'El + de la portada. Pega la letra; si trae los acordes encima, se reconocen solos.'],
  ['Arma el culto', 'En «Servicios», el +. Elige las canciones, el tono, quién canta cada una y el equipo.'],
  ['Toca en vivo', 'Dentro del servicio, «Tocar el culto»: abre las canciones en orden, con acordes. Con «En vivo» los demás teléfonos siguen al que dirige.'],
  ['Recuerda', 'Cada canción dice hace cuánto se cantó y en qué tono la canta cada uno. En ••• está su historia completa, y en «Equipo» el resumen: quién ha servido y quién no.'],
  ['¿Se desarmó una canción?', 'En ••• de la canción, «Historia»: abajo está cómo estaba antes, y se puede recuperar.'],
  ['Entérate', 'La campana de la portada cuenta lo que hicieron los demás desde la última vez.'],
  ['Sin señal', 'Todo sigue funcionando. Un aviso te dice cuántos cambios faltan por subir; se suben solos cuando vuelve internet.'],
  ['Si falta un músico', 'Los líderes ven en la portada «Falta batería» cuando alguien avisa que no puede. Al tocarlo aparece quién más lo hace.'],
  ['Palabras que se usan', 'Cejilla: la pieza que se pone en la guitarra para subir el tono. FreeShow: el programa que proyecta las letras. ChordPro: un archivo de letra con acordes que leen otras aplicaciones. En vivo: todos los teléfonos siguen la canción de quien dirige.'],
  ['Con pedal', 'Un pedal bluetooth (o las flechas del teclado) pasa las canciones y las partituras.'],
  ['¿Olvidaste la contraseña?', 'Pídele al administrador una contraseña provisoria (la saca en «Yo», «Cuentas del equipo»). Entra con ella y cámbiala en «Cambiar contraseña».'],
];
/** Quien todavía no ha servido ninguna vez y no ha cerrado el aviso. */
export const esNuevo = (store) => !store.settings().sinPrimerosPasos && !!store.yo() && !turnosDe(store.setlists(), store.yo().id, localISO()).hechos.length;
const PRIMEROS = [
  ['check', 'Responde cuando te toque', 'En la portada: «Sí, voy» o «No puedo». Si no puedes, avisar a tiempo ya ayuda.'],
  ['play', 'Ensaya antes', 'En el servicio, «Para ensayar»: los videos de tu parte y las canciones en el tono del culto.'],
  ['cal', 'Marca qué domingos puedes', 'Solo los que ya sepas. Los demás, más adelante.'],
  ['music', 'Mira sin miedo', 'Probar un tono o agrandar la letra cambia solo tu teléfono.'],
  ['wa', '¿Dudas?', 'Pregúntale a quien dirige el culto: su nombre está en «Equipo», dentro del servicio.'],
];
export function primerosPasos(app) {
  const s = sheet(app.root, { title: 'Bienvenida al equipo', content: h('div', { class: 'cn-stack' },
    h('ul', { class: 'cn-primeros' }, PRIMEROS.map(([ic, t, d]) => h('li', {}, icon(ic, 22), h('div', {}, h('b', {}, t), h('small', {}, d))))),
    h('button', { class: 'cn-btn primary', onclick: () => { app.store.setSetting('sinPrimerosPasos', true); s.close(); } }, 'Entendido'),
    h('button', { class: 'cn-btn cn-texto', onclick: () => { s.close(); ayudaSheet(app); } }, 'Ver la ayuda completa')) });
}
export const ayudaSheet = (app) => sheet(app.root, { title: 'Cómo se usa', wide: true, content: h('ol', { class: 'cn-ayuda' }, PASOS.map(([t, d]) => h('li', {}, h('b', {}, t), h('p', {}, d)))) });
