// «Cómo se usa»: lo justo, por tareas. Se abre desde Ajustes.
import { h, sheet } from '../ui.js';

const PASOS = [
  ['Crea tu cuenta', 'En «Yo», «Crear mi cuenta»: tu foto, en qué sirves y tu correo. El líder la acepta. Para mirar la app no hace falta.'],
  ['Invita al equipo', 'En «Equipo», «Invitar al equipo»: manda el enlace para que cada uno cree su cuenta.'],
  ['Tu perfil', 'En «Yo», «Editar perfil»: foto, nombre y lo que haces. Lo ve todo el equipo.'],
  ['Lo que ven todos', 'Canciones, letras, tonos, servicios, partituras y el equipo son iguales en todos los teléfonos. El tono se guarda al elegirlo (puedes deshacer). La cejilla y el tamaño de letra son solo tuyos.'],
  ['Partituras', 'Súbelas en «Partituras» con su canción e instrumento. Quien toca ese instrumento las ve en la portada antes del culto. El servicio avisa qué canciones no tienen partitura de violín o flauta, y cada partitura dice quién la subió.'],
  ['Confirma tu turno', 'En la portada o en «Yo»: «Sí, voy» o «No puedo». Para avisar con tiempo, abre ese servicio y toca «No puedo», aunque todavía no te hayan convocado.'],
  ['Ensaya', 'Abre el servicio y toca «Para ensayar»: están los videos de tu parte. Al terminar marca «Ya ensayé».'],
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
