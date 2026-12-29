// «Cómo se usa»: lo justo, por tareas. Se abre desde Ajustes.
import { h, sheet } from '../ui.js';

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
  ['Pantallas', 'En ••• del servicio, «Archivo para las pantallas (FreeShow)». En el computador de la iglesia: Archivo → Importar.'],
  ['Tildes', 'Si a una letra le falta una tilde, la canción lo avisa: «Corregir» o «Dejar así».'],
  ['Líderes', 'El líder del ministerio nombra, en «Cuentas del equipo», a quienes lideran multimedia, músicos y voces. Solo los líderes pueden eliminar canciones, servicios, partituras y fichas, o corregir la ficha de otra persona.'],
  ['Agrega una canción', 'El + de la portada. Pega la letra; si trae los acordes encima, se reconocen solos.'],
  ['Arma el culto', 'En «Servicios», el +. Elige las canciones, el tono, quién canta cada una y el equipo.'],
  ['Toca en vivo', 'Dentro del servicio, «Presentar». Con «En vivo» los demás teléfonos siguen al que dirige.'],
  ['Recuerda', 'Cada canción dice hace cuánto se cantó y en qué tono la canta cada uno. En ••• está su historia completa, y en «Equipo» el resumen: quién ha servido y quién no.'],
  ['¿Se desarmó una canción?', 'En ••• de la canción, «Historia»: abajo está cómo estaba antes, y se puede recuperar.'],
  ['Entérate', 'La campana de la portada cuenta lo que hicieron los demás desde la última vez.'],
  ['Sin señal', 'Todo sigue funcionando. La portada avisa cuántos cambios faltan por subir; se suben solos cuando vuelve internet.'],
  ['Con pedal', 'Un pedal bluetooth (o las flechas del teclado) pasa las canciones y las partituras.'],
  ['¿Olvidaste la contraseña?', 'Pídele al líder que borre tu cuenta (en «Yo», «Cuentas del equipo») y créala de nuevo. Tu ficha y tus turnos siguen.'],
];
export const ayudaSheet = (app) => sheet(app.root, { title: 'Cómo se usa', wide: true, content: h('ol', { class: 'cn-ayuda' }, PASOS.map(([t, d]) => h('li', {}, h('b', {}, t), h('p', {}, d)))) });
