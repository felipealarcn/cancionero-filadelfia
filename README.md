# Ministerio de Alabanza · Iglesia Bautista Filadelfia

Cancionero para el equipo de alabanza: canciones con acordes, versiones "cómo la cantamos", servicios con equipo, escalas, metrónomo y pads.
App web instalable (PWA), sin build ni dependencias.

## Dónde está
App: https://iglesia-filadelfia.github.io/cancionero-filadelfia/ · Código: https://github.com/iglesia-filadelfia/cancionero-filadelfia

## Probarla
Necesita servirse por http (los módulos no cargan con doble clic):

    python3 -m http.server 8765 --directory /Users/felipealarcon/Filadelfia/Ministerio-de-Alabanza/Cancionero

y abrir http://localhost:8765. Para instalarla en el celular hay que publicarla con https (Vercel, GitHub Pages…) y usar "Añadir a pantalla de inicio".

## Pruebas
    node --test tests/*.mjs

## Publicar
Subir el número de `CACHE` en `sw.js` (y agregar ahí los archivos nuevos) antes de `git push origin HEAD:main`. La app abre siempre desde lo guardado en el teléfono;
sin cambiar ese número, los teléfonos no se enteran de la versión nueva. En localhost no se usa lo guardado.

## Marca
El micrófono clásico (`icons/icon-v4-*.png`, `icons/ios-v4.png`), en el ícono, la portada, Ajustes y la hoja impresa. Es la imagen original tal cual, no un vector. El logo oficial del ministerio sigue en `assets/ministerio.svg`, sin usarse en la app. Para cambiar el ícono hay que subir el número del archivo (v4 → v5): Safari lo guarda por nombre.

## Estructura
- `js/chords.js` acordes (C D E y Do Re Mi), transposición, grados y escalas.
- `js/chordpro.js` formato `[G]letra`, importar texto con acordes sobre la letra, ChordPro.
- `js/tocar-acordes.js` poner acordes tocando las sílabas · `js/diagramas.js` posiciones de guitarra y piano.
- `js/views/persona.js` + `js/roles.js` quién soy, fichas, turnos e historial (sin contraseña).
- `js/cuenta.js` + `js/views/cuenta.js` cuenta con correo y contraseña, para los números de WhatsApp. En Filadelfia solo el administrador acepta y borra cuentas (`supabase/solo-admin-acepta.sql`; ver también `supabase/personas.sql`, `supabase/lider-fotos.sql` y `supabase/functions/crear-cuenta`).
- `js/views/perfil.js` + `js/foto.js` bienvenida, crear cuenta por pasos, entrar y editar perfil. La foto es un JPEG de 240 px dentro de la ficha: la ve cualquiera que tenga la app.
- El tono es uno para todos: se guarda al elegirlo (en el servicio, en el próximo culto que lleva la canción o en la canción). La cejilla es de cada teléfono.
- `js/views/nueva.js` agregar una alabanza.
- `js/memoria.js` + `js/views/novedades.js` quién hizo qué (`log[]` en cada canción y servicio, tope 30) y la pantalla «Qué ha pasado».
- `js/versiones.js` cómo estaba antes la letra: hasta 3 versiones por canción, guardadas solo en cada teléfono.
- `js/calendario.js` el servicio como evento `.ics` y la marca «ya ensayé». La función `supabase/functions/calendario` usa una copia exacta de este archivo (un test lo exige).
- `js/views/resumen.js` quién ha servido y qué se ha cantado · `js/views/historia.js` historia de una canción · `js/views/ayuda.js` «Cómo se usa».
- `js/historial.js` cuándo se cantó cada canción, cuáles no tienen acordes, búsqueda por letra.
- `js/envivo.js` modo en vivo: mensajes entre teléfonos por Supabase Realtime, no guarda nada en la base.
- `js/store.js` datos + adaptador de almacenamiento + enlaces para compartir.
- `js/sync.js` + `js/nube.js` base compartida (Supabase `cancionero`, cuenta personal). Se sube y baja solo; gana la versión más nueva.
  Abierta sin clave; versiones anteriores en la tabla `cancionero_historial`. El equipo y sus turnos se comparten; el número y el correo de cada uno no.
  El plan gratis pausa el proyecto tras una semana sin uso: se reactiva desde el panel de Supabase.
  Cuando alguien guarda, avisa por Realtime (canal `cancionero-cambios`) y los demás bajan el cambio al instante; mientras alguien escribe o tiene una hoja abierta, espera.
  Si dos personas cambian lo mismo a la vez se juntan los videos (por id), el historial y el tono, la voz, la nota y la cejilla de cada canción del servicio (`keyAt`, `leadAt`, `noteAt`, `capoAt`); en lo demás gana lo más nuevo.
- `js/videos.js` + `js/views/videos.js` videos de YouTube por parte (voces, guitarra, bajo…) y pantalla «Para ensayar» de cada servicio, con lista por instrumento. Sin cuenta ni clave de YouTube.
- `js/partituras.js` + `js/views/scores.js` partituras (PDF o foto); el archivo va a Supabase Storage (`supabase/partituras.sql`) y queda guardado en cada teléfono.
- `js/views/*` pantallas · `js/chart.js` dibujo de la canción · `js/audio.js` metrónomo y pads.
- `js/afinador.js` + `js/views/afinador.js` afinador con micrófono (el sonido no sale del teléfono) · `js/duracion.js` duración para el scroll.
- `docs/INTEGRACION.md` cómo meterla en la app de la iglesia.

## Modelo de datos
Canción: título, autor, tono original, bpm, compás, etiquetas, `sections[{id,name,text}]` y `arrangements[{name,key,capo,bpm,lead,notes,order:[{s,note}]}]`, `videos[{id,parte,vid,titulo,key,at,off}]` (`off` = quitado).
Servicio: nombre, fecha, hora, lugar, notas, `items[{id,songId,arrId,key,keyAt,capo,note,lead,leadAt}]` (`lead` = quién canta), `quitados{itemId:fecha}` (para que no reaparezcan al juntar), `orderAt` (último que ordenó la lista), `team[{pid,role,status,listo}]` (`listo` = canciones que ya ensayó). `team[]` lleva también `at`, la hora de cada respuesta. Canciones y servicios llevan `log[{a,p,k,q}]`. Persona: `{id,name,roles[],phone?,wa,updatedAt}`; `settings.yo` = quién usa este teléfono.

## Pendiente / ideas
Banda en vivo, proyección de letras para las pantallas, verificación en dispositivos reales.
