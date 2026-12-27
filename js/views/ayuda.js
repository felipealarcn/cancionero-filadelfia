// «Cómo se usa»: lo justo, por tareas. Se abre desde Ajustes.
import { h, sheet } from '../ui.js';

const PASOS = [
  ['Di quién eres', 'En la pestaña «Yo». La app recuerda tus turnos, tu parte, lo que cantas y lo que has servido. No pide contraseña.'],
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
  ['La cuenta', 'Solo sirve para escribirse por WhatsApp entre quienes sirven. El resto funciona sin ella.'],
];
export const ayudaSheet = (app) => sheet(app.root, { title: 'Cómo se usa', wide: true, content: h('ol', { class: 'cn-ayuda' }, PASOS.map(([t, d]) => h('li', {}, h('b', {}, t), h('p', {}, d)))) });
