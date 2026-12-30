# Cancionero · Iglesia Bautista Filadelfia (plan)

Decisiones (11/12/2026): PWA instalable · compartir por enlaces/archivos (sync después) · acordes C D E por defecto (Do Re Mi seleccionable).
Referencia: En Tarima (no encontrada; falta enlace o capturas para analizarla con REA).

## Producto
- Canciones: título, autor, tono, BPM, compás, etiquetas, notas; secciones (Intro, Verso, Coro, Puente…) con acordes en ChordPro `[G]letra`.
- Versiones "cómo la cantamos": orden de secciones, tono, cejilla, voz principal, notas por sección.
- Servicios: lista ordenada, tono por canción, nota; presentar, imprimir, compartir texto/enlace.
- Tocar: transponer, cejilla, Nashville, Do Re Mi/C D E, scroll automático, metrónomo + tap tempo, pantalla encendida, pedal bluetooth (flechas/PageUp/PageDown).
- Entrada: pegar texto con acordes arriba de la letra (auto-convierte y detecta secciones), importar ChordPro.
- Respaldo JSON, enlaces para compartir canción/servicio.

## Técnica
- Sin build: ES modules, `js/chords.js`, `chordpro.js`, `store.js` (adaptador de almacenamiento), `views/*`.
- Embebible: `mountCancionero(el, {storage, base})`, clases `cn-*`, variables CSS temables.
- Marca propia del Cancionero (vino #5b1a2b + crema #f6e3d8, "C" con nota; distinta de la de la iglesia). Logo en `assets/` e `icons/`.

## Fases
1. Motor de acordes + ChordPro + store, con pruebas.
2. Biblioteca, vista de canción, editor.
3. Servicios, modo presentar, metrónomo, impresión.
4. Ajustes, import/export, offline, docs de integración.
5. Verificación en navegador (celular y tablet).

## Referencia vista: entarima.cl (11/12/2026)
Web app (también escritorio Mac/Win). Planes: Gratis (8 canciones, 1 repertorio), Básico 3 USD, Pro 4 USD, Iglesia 2 USD/cuenta.
Lo que ofrece: letras+acordes con secciones (Intro, Verso, Precoro, Coro, Puente, Final), transposición con selector de 12 tonos,
escala diatónica (C D E, Do Re Mi y grados I–VII), scroll automático, MIDI/pedal, modo ensayo, proyección AV (hasta 4 pantallas,
solo letra, versículos YouVersion, mensajes), bandas con código de invitación y repertorios sincronizados en vivo (cada músico ve
el mismo tono/capo), agenda de servicios con convocatoria y confirmación por WhatsApp, comunidad de canciones, pads de fondo por tono,
secuenciador de pistas (solo Pro), click.

## Qué tomar y qué dejar
- Núcleo (fase 1–4): lo del plan de arriba + escala diatónica con grados.
- Fase 5 (opcional, lo que lo hace "equipo"): bandas con código y sincronía en vivo + agenda con confirmaciones (requiere Supabase).
- Fase 6 (opcional): vista de proyección de letras (solo letra) para las pantallas del culto.
- Fuera por ahora: secuenciador de pistas, pads, comunidad pública, MIDI avanzado.

## Alcance decidido (11/12/2026)
Núcleo sólido sin servidor + (a) agenda de servicios con músicos por instrumento, estado confirmado/pendiente/no puede y convocatoria por WhatsApp (wa.me; estados se marcan a mano hasta tener sync),
(b) pads de fondo por tono (sintetizados con WebAudio, cruce suave al cambiar de tono) y metrónomo con tap tempo, (c) escala diatónica con grados I–VII en C D E / Do Re Mi.
Banda en vivo (Supabase) y proyección quedan para después, con el almacenamiento ya desacoplado.

## Hecho el 22/12/2026 (versión 1.3)
Acordes tocando la letra (y copiar de un verso a otro), modo en vivo (dirigir/seguir canción, tono y parte), mapa de partes,
diagramas de guitarra y piano, búsqueda por letra, última vez cantada, filtro «Sin acordes», guardar tempo, enlace «Escuchar».
Sigue pendiente: proyección y que cada músico confirme desde su teléfono.

### Tono del equipo y videos para ensayar (22/12/2026, también en la 1.3)
- Tono: al probar otro aparece «Estás en E · solo lo ves tú», con «Guardar para todos» y «Volver a D». Lo guardado llega al instante a los demás teléfonos. La cejilla es personal.
- Videos por parte en cada canción y pantalla «Para ensayar» en cada servicio: reproductor, lista en YouTube y compartir por WhatsApp.
- El editor ya no guarda si no se cambió nada (antes podía pisar lo que otro acababa de guardar).
- Por probar en un iPhone real: el reproductor y cómo abre la lista la app de YouTube.

## Hecho el 22/12/2026 (versión 1.4)
Referencias: Chord Collect (afinador), Planning Center Music Stand (notas personales).
- Nuevo: afinador, «Mi nota» personal por canción, qué canción sigue y en qué tono, scroll según la duración de la canción, el pedal pasa a la canción siguiente al llegar al final.
- Datos: agregar canciones a un servicio desde dos teléfonos conserva ambas; borrar o importar ya no se lleva cambios ajenos, el equipo ni los videos; aviso si el teléfono no tiene espacio.
- Pegar canciones: tono bien detectado con acordes raros, N.C., x2, «Intro: G D Em C».
- Uso: volver desde el editor al servicio, metrónomo sin ráfagas ni sonando fuera de la canción, partituras con pantalla encendida, abre rápido con mala señal y se actualiza sola.

## Hecho el 22/12/2026 (versión 1.5)
- «Deshacer» al quitar una canción de un servicio y duración total de la música.
- El orden de las canciones no se pierde si otro edita el servicio a la vez; restaurar un respaldo devuelve las canciones a sus servicios. Prueba al azar con tres teléfonos.
- Los acordes puestos tocando la letra ya no se pueden perder al volver a «Escribir»; vaciar una canción existente no la borra.
- La app ya no borra lo que otras apps del mismo sitio (filadelfia-web) guardan, y se repone sola si le borran lo suyo. Pendiente: corregir lo mismo en filadelfia-web (su `sw.js` borra todas las cachés ajenas).

## Hecho el 22/12/2026 (versión 1.6)
- Una canción que falta en un teléfono ya no traba el servicio: se salta al presentar y se avisa en la lista.
- ChordPro: se exporta en el tono de la versión, los coros repetidos vuelven bien y se entienden las etiquetas nuevas. Se reconocen Cmi7, Co7 y C^7.
- El pedal no actúa con una hoja abierta; «Deshacer» recupera la cejilla; mensajes de importación claros; botones legibles en oscuro y barra que cabe en 375 px.
- Auditado: diagramas de guitarra y piano, cejilla y transposición suenan correctos. Por gusto se dejó F (y no E#) en F# mayor.

## Hecho el 22/12/2026 (versión 1.7)
- Al terminar el modo en vivo, quien seguía ve si quedó en un tono distinto al del equipo y puede volver.
- El pad y el metrónomo siguen sonando al abrir una partitura.
- Reponer lo guardado sin conexión ya no se puede cortar a medias; importar archivos con partes sin identificador conserva la letra.

## Hecho el 22/12/2026 (versión 1.8)
- Dos servicios el mismo día se ordenan por hora; el encabezado cambia al cambiar la fecha.
- Restaurar un respaldo devuelve el equipo convocado; duplicar un servicio conserva tu cejilla; al ordenar por tono, las canciones sin tono van al final.

## Hecho el 22/12/2026 (versión 2.0)
- La app se llama «Ministerio de Alabanza y Adoración» (ícono: «Alabanza»). El logo oficial del ministerio va en Acerca de. La dirección y los datos guardados no cambian.
- Aspecto nuevo: títulos en Instrument Serif, próximo servicio con fecha grande, listas agrupadas. Salió de dos láminas hechas con Gemini.
- Afinador rehecho: medidor, historial, cuerda por cuerda, tono de referencia, afinaciones, ukelele y violín, calibración del La.
- La app de la iglesia (filadelfia-web) solo tiene un enlace a esta, y ya no le borra lo guardado.

## Hecho el 22/12/2026 (versión 2.1)
- Servicios con la fecha en grande; «Para ensayar» muestra las acciones solo cuando hay videos.
- Bordes de campos e interruptores con contraste 3:1 y zonas de toque de 40 px o más.

## Hecho el 22/12/2026 (versión 2.2)
- La fecha del próximo servicio se lee en modo oscuro.
- Celular acostado: la letra pasa de 145 a 233 px de alto al presentar.

## Hecho el 22/12/2026 (versión 2.3)
- Afinador: otra cuerda que quedó sonando ya no se marca como afinada; más exacto con cuerdas rígidas; ignora el zumbido eléctrico; el estado no parpadea.
- Pedales que mandan flechas ↑/↓ también pasan la página.
- Límite conocido: en bajo, E1 puede marcar hasta 9 cents de más con cuerdas muy rígidas (medido en simulación).

## Hecho el 22/12/2026 (versión 2.4)
- «Duplicar servicio» de un culto pasado queda con la fecha del próximo mismo día de la semana.
- WhatsApp: a los celulares chilenos escritos sin código se les agrega el 56.
- Ventanas: se cierran con Escape y el foco del teclado no se escapa detrás.

## Hecho el 22/12/2026 (versión 2.5)
- Servicio: los datos se pliegan cuando ya hay canciones, así la lista queda arriba.

## Hecho el 22/12/2026 (versión 2.6)
- Agregar canciones: marca las que ya están, el botón queda siempre a la vista y dice cuántas van.
- Celular acostado: «En vivo» con nombre largo ya no pisa el título.

## Hecho el 22/12/2026 (versión 2.7)
- La convocatoria y la lista que se comparten llevan un enlace que abre el servicio con sus tonos y videos.

## Hecho el 22/12/2026 (versión 2.8)
- Con la pantalla acostada, las ventanas conservan su margen lateral.

## Hecho el 22/12/2026 (versión 2.9)
- Visto en el simulador de iPhone (Safari): «Empezar» del afinador queda siempre a la vista y los menús desplegables tienen 44 px de alto.

## Hecho el 22/12/2026 (versión 3.0) · aspecto nuevo
- A Felipe no le convenció el aspecto 2.0 (bloques vino y crema, títulos con serifa). Reemplazado por uno minimalista: fondo blanco, tinta casi negra, Inter Tight (incluida en `fonts/`), listas con líneas finas y sin tarjetas. El vino solo marca acordes y tonos.
- En el servicio, una línea por canción; las flechas y la ✕ aparecen con «Ordenar o quitar».
- Agregar canción o servicio pasa del botón flotante al + de la cabecera.

## Hecho el 22/12/2026 (versión 3.1)
- Metrónomo rearmado con el pulso en grande; equipo con nombre completo y respuesta en palabras; «Vista» y «Ajustes» con etiqueta a la izquierda y opción a la derecha; solo «En vivo» encendido va en color.

## Hecho el 22/12/2026 (versión 3.2)
- «Para ensayar» con acciones en texto en vez de botones llenos; diagramas de acordes más finos y tres por fila; afinador en dos columnas con el celular acostado; opción elegida más visible en oscuro; celulares de 320 px sin nada cortado.

## Hecho el 22/12/2026 (versión 3.3)
- Menús compactos sin líneas y con un icono distinto por acción; confirmaciones con dos botones iguales; en el editor los «+» van en una columna a la derecha; «No puede» en una línea en tablet.

## Hecho el 22/12/2026 (versión 3.4)
- En la portada el título grande se va con la lista; al bajar quedan la barra con «Alabanza y Adoración» y el buscador. El próximo servicio en dos líneas cortas.

## Hecho el 22/12/2026 (versión 3.5)
- Editor: campos alineados y tono, BPM y compás en una fila; filas del orden y del modo «Ordenar o quitar» en una sola línea; «Importar» deja de ser el botón más fuerte de Ajustes.

## Hecho el 22/12/2026 (versión 3.6)
- Presentar: fuera el lápiz (está en •••), «Agregar video» y el nombre de la versión cuando hay una sola; en tablet los botones van junto al título. Más letra a la vista.

## Hecho el 22/12/2026 (versión 3.7)
- Hoja impresa con el aspecto nuevo; selector de archivos integrado; sin línea sobrante al final de los menús.

## Hecho el 22/12/2026 (versión 3.8)
- Afinador: cuerdas centradas, con el ✓ en la esquina, y todo cabe sin cortes en iPhone.

## Hecho el 22/12/2026 (versión 3.9)
- Las secciones sin acordes ya no dejan un renglón vacío entre líneas: la letra queda junta.

## Hecho el 22/12/2026 (versión 3.10)
- Sin guiones «–» en la lista; en el servicio, una canción sin tono muestra «Tono». El aviso de sin acordes ya no parece una nota.

## Hecho el 22/12/2026 (versión 3.11)
- Ajustes con aire parejo y sin botón negro; confirmados en su propia línea; en un servicio vacío, «Agregar canciones» es la acción principal.

## Hecho el 22/12/2026 (versión 3.12)
- En computador y tablet acostada, las barras de arriba y abajo usan la misma columna que el contenido.

## Hecho el 22/12/2026 (versión 3.13)
- A dos columnas, ambas parten a la misma altura; en el metrónomo solo «Iniciar» va en negro.

## Hecho el 22/12/2026 (versión 3.14)
- «Para ensayar»: la cuenta de videos aparece solo en las partes que tienen alguno, y hay más aire arriba.

## Hecho el 22/12/2026 (versión 3.15)
- Editor: las sílabas de cada palabra van juntas, así la letra se lee de corrido y se sigue tocando igual.

## Hecho el 22/12/2026 (versión 3.16)
- Editor, modo «Escribir»: acordes para insertar en cuadrícula pareja. La paleta se cierra con «Cerrar» (antes había dos «Listo»).

## Hecho el 22/12/2026 (versión 3.17)
- «Listo» alineado con la columna en teléfono.

## Hecho el 22/12/2026 (versión 3.18)
- Logo oficial del Ministerio de Alabanza (cruz azul, corazón gris plata) en portada, Ajustes, hoja impresa e ícono (v3).
- El respaldo incluye las notas personales.
- El proyecto vive en la organización `iglesia-filadelfia`; la dirección anterior muestra un aviso que lleva a la nueva.

## Hecho el 22/12/2026 (versión 3.19)
- Primera vez que se abre: «Bajando las canciones…» en vez de «Todavía no hay canciones»; igual en servicios, partituras y enlaces compartidos.
- Hoja impresa en dos columnas con letra más grande (18 px).
- Los enlaces que se comparten desde la dirección anterior llevan a la nueva.

## Hecho el 22/12/2026 (versión 3.20)
- Aviso «Instala la app» con los pasos para iPhone y Android; solo en el navegador del teléfono, se cierra para siempre.

## Hecho el 22/12/2026 (versión 3.21)
- Ajustes: controles alineados al borde derecho y hora en formato de 24 horas; ícono de impresora en «Imprimir o guardar PDF».

## Hecho el 22/12/2026 (versión 3.22)
- «Imprimir o guardar PDF» también en cada canción, con el tono y la cejilla que se están viendo.
- Al crear una canción, el editor dice «Canción nueva».

## Hecho el 22/12/2026 (versión 3.23)
- Corregido: cerrar la app con una canción nueva en blanco dejaba una canción sin nombre para todo el equipo. Ya no se sube y se descarta al volver.

## Hecho el 22/12/2026 (versión 3.24)
- Servicio nuevo: propone el primer domingo que todavía no tiene uno.
- «Añadir a un servicio»: solo los próximos, el más cercano primero, y dice si ya tiene la canción.

## Hecho el 22/12/2026 (versión 3.25)
- Al buscar una canción se esconden el título, el aviso y el próximo servicio, para que los resultados se vean con el teclado abierto.
- Partituras: el buscador aparece solo cuando hay partituras.

## Hecho el 22/12/2026 (versión 3.26)
- Editor, «Escribir»: las líneas largas bajan en vez de cortarse y cada cuadro crece con su letra.

## Hecho el 22/12/2026 (versión 3.27)
- Pegar canciones: reconoce «Coro (x2)», «Puente 3x» y «Final 2 veces» y deja la repetición como nota en el orden; entiende acordes entre paréntesis, con barras de compás y golpes; los títulos en inglés quedan en español.

## Hecho el 22/12/2026 (versión 3.28)
- Exportar e importar ChordPro conserva las notas de cada parte («x2», «solo voces») como comentario antes de la parte.

## Hecho el 22/12/2026 (versión 3.29)
- El texto que se copia para WhatsApp dice las notas de cada parte («CORO (x2)»).
- Interruptores: responde toda la fila y el lector de pantalla dice su nombre.

## Hecho el 22/12/2026 (versión 3.30)
- Reconoce acordes escritos «CMaj7», «CmMaj7», «DMin7» y «E7alt», con su diagrama.

## Hecho el 22/12/2026 (versión 3.31)
- Buscar canciones: primero los títulos, al final las que solo calzan en la letra. Medido con 500 canciones: menos de 0,1 s por letra escrita.

## Hecho el 22/12/2026 (versión 3.32)
- Presentar: en la última canción el botón dice «Listo» y vuelve al servicio, en vez de quedar apagado.
- Canción sin acordes: el menú dice «Copiar la letra».

## Hecho el 22/12/2026 (versión 3.33)
- **Error grave:** las canciones del Culto de Navidad llegaron a la base sin id, así que compartían cejilla y tono de prueba, y en vivo todos iban a la primera. Ahora cada teléfono les calcula el mismo id (`ponerIds`).
- Presentar: el zoom con dos dedos y el gesto de volver del teléfono ya no cambian de canción.
- Copiar y compartir: cancelar no copia; si el teléfono no deja copiar, muestra el texto. El texto de una canción lleva título, autor, tono y cejilla.
- Avance automático: si ya estabas al final, parte de nuevo.
- Un dato dañado en la base compartida se ignora en vez de romper las pantallas. Equipo en orden alfabético.

## Hecho el 22/12/2026 (versión 3.34)
- Editor: al pegar una canción que ya tenía título, el tono sale de lo pegado (antes quedaba en G).
- Editor: subir o bajar una parte mueve también el orden en que se canta, si nadie lo había cambiado; la parte duplicada entra al orden.
- «Pegar canción» reconoce también el formato ChordPro (`{title: …}`), con su título, autor, tono y cejilla.
- Arreglado «Compartir» en Para ensayar, que se rompió en la 3.33. Poner acordes: una sola paleta abierta a la vez.
- «Eliminar versión» pide confirmación. Una canción nueva sin escribir se descarta sin dejar rastro en la base.

## Hecho el 22/12/2026 (versión 3.35)
- Al volver de una canción, la lista conserva la búsqueda, el filtro, el orden y el lugar. También los servicios y las partituras.
- Buscar: las palabras calzan en cualquier orden y no estorba el espacio que agrega el teclado del iPhone.
- «Himno» e «himno» son una sola etiqueta. Mensajes en singular o plural según corresponda.

## Hecho el 22/12/2026 (versión 3.36)
- iPad y computador: dos columnas solas cuando así la canción cabe entera sin deslizar (Vista → Columnas: Auto, 1 o 2).
- Un acorde al final de la línea va a la altura de los demás, no a la de la letra.

## Hecho el 22/12/2026 (versión 3.37)
- Al pegar o importar, el tono se deduce de todos los acordes y no solo del primero (`adivinarTono`). El usuario lo puede corregir como siempre.

## Hecho el 22/12/2026 (versión 3.38)
- iPad: aparece el aviso para instalar y los archivos se guardan con el menú de compartir (se presenta como un Mac).
- Versión nueva: el aviso trae el botón «Actualizar»; al volver a la app se pone al día sola, menos en medio de una canción.

## Hecho el 22/12/2026 (versión 3.39)
- Equipo: cada músico muestra su próximo servicio y si confirmó; «Eliminar» pasa a su ficha; un rol fuera de la lista ya no aparece como «Voz principal».

## Hecho el 22/12/2026 (versión 3.40)
- Servicio: se agregan varios músicos de una vez, con un botón para repetir a los del servicio anterior; quitar a alguien se puede deshacer.

## Hecho el 22/12/2026 (versión 3.41)
- Partituras: se puede corregir el título, el instrumento y la canción sin volver a subir el archivo; «Eliminar» queda dentro de esa hoja.

## Hecho el 22/12/2026 (versión 3.42)
- Un servicio nuevo que se deja vacío avisa al salir y se puede quitar con un toque (`descartarSetlist`).
- Corregido: lo que se escribía justo cuando respondía la nube se perdía, en servicios y canciones. El cambio se marca con cada letra (`store.tocar`).
- Prueba al azar: 1.429 toques por toda la app sin errores y con los datos íntegros.

## Hecho el 22/12/2026 (versión 3.43)
- Dos personas pueden trabajar en partes distintas de la misma canción: al juntar queda lo último que se escribió en cada parte (`juntarPartes`, `marcarParte`, `quitarSeccion`). Antes ganaba entera la última guardada.
- `tests/azar-sync.test.mjs`: tres teléfonos con relojes distintos editan al azar; siempre deben terminar iguales y sin perder nada. Con `AZAR=1500` corre más veces.

## Hecho el 22/12/2026 (versión 3.44)
- Copiar con acordes: dos acordes seguidos ya no salen pegados («G C» y no «GC»). `tests/ida-y-vuelta.test.mjs` copia y vuelve a pegar canciones al azar.

## Hecho el 22/12/2026 (versión 3.45)
- Eliminar una canción, un servicio o una partitura se puede deshacer (`store.borrarConVuelta`): vuelve para todo el equipo y a su lugar en los servicios.
- «C4» se muestra como Csus4 en los diagramas.

## Hecho el 22/12/2026 (versión 3.46)
- Ajustes más corto: «Importar con enlace» es un botón, los ejemplos solo se ofrecen si no hay canciones y «Borrar todo» se llama «Vaciar este teléfono», que es lo que hace.

## Hecho el 22/12/2026 (versión 3.47)
- La nota y la cejilla de cada canción del servicio se juntan por separado (`noteAt`, `capoAt`), como ya pasaba con el tono.

## Hecho el 22/12/2026 (versión 3.48)
- Dos personas pueden cambiar a la vez datos distintos del mismo servicio (nombre, fecha, hora, lugar, notas) o de la misma canción (título, autor, tempo, compás, etiquetas, enlace, notas, duración): se conservan ambos (`marcarDato`, `datosAt`).

## Hecho el 24/12/2026 (versión 3.49)
- Ícono nuevo elegido por Felipe: el micrófono clásico (imagen original de Gemini, sin redibujar), en el ícono, la portada, Ajustes y la hoja impresa. Reemplaza al logo del ministerio, que sigue en `assets/ministerio.svg`.
- La app se llama «Ministerio de Alabanza» (en el ícono, «Alabanza»).

## 24/12/2026 (versión 4.0) · publicada
- **Quién soy** (`js/views/persona.js`, `js/roles.js`): cada uno elige su nombre, marca sus roles y el teléfono lo recuerda, sin contraseña. Pestaña «Yo»: lo que viene, dónde puede anotarse e historial de turnos por rol. Ajustes queda en el engranaje de esa pestaña.
- **Turnos conectados:** «Anotarme», «Sí, voy», «No puedo» en la portada, en el servicio y en «Yo». Se comparten entre teléfonos; cada turno lleva su hora (`at`), así dos personas pueden responder a la vez. El enlace de la convocatoria abre el servicio y, si no sabe quién es, se lo pregunta y vuelve ahí.
- **Cuenta con correo y contraseña, solo para los números** (`js/cuenta.js`, `js/views/cuenta.js`, `supabase/personas.sql`, `supabase/functions/crear-cuenta`): el correo lo ve solo su dueño. El número nunca aparece escrito junto al nombre: «Convocar por WhatsApp», dentro de un servicio que viene, abre el chat. Lo reciben solo cuentas aceptadas por alguien del equipo (cualquiera puede crear una cuenta). La primera cuenta se acepta a mano en Supabase (`aprobada = true` en `cancionero_cuentas`).
- **4.0.1:** en Equipo aparece quién pide entrar, y al volver a la app se ve si ya te aceptaron.
- **4.0.2:** se puede ver la contraseña al escribirla; «Vaciar este teléfono» también cierra la cuenta.
- **Sin correo de recuperación:** el proyecto no tiene servidor de correo; una contraseña olvidada se cambia desde el panel de Supabase.
- **Agregar alabanza** (`js/views/nueva.js`): título y letra en una pantalla; reconoce partes, coro repetido, acordes y tono; avisa si ya existe.
- **Acordes:** se elige uno abajo y se toca cada sílaba donde entra. La letra se corrige sin ver corchetes y los acordes siguen a su palabra (`corregirLetra`).
- **Aspecto:** terracota y crema del micrófono, tarjeta del próximo servicio tipo afiche, texto gris más oscuro, botones de turno grandes.
- **Que no se quede pegada (revisión completa, 24/12):** toda consulta a la red tiene límite propio (`conLimite`, `js/nube.js`; los iPhone antiguos no traen `AbortSignal.timeout`); la sincronización reintenta sola; si una pantalla falla o la app no alcanza a bajar, aparece una salida; los datos dañados se guardan aparte (`cancionero.v1.danado`) y se vuelven a bajar.
- **Toques:** el botón Atrás cierra la hoja abierta; un doble toque ya no crea dos veces lo mismo (`js/index.js`, `js/ui.js`).
- **Al pegar una letra,** el acorde que cae en la coma o el espacio va con la palabra que viene (`aLaPalabra`, `js/chordpro.js`).
- Pruebas de esto: `tests/no-pegarse.test.mjs`, `tests/pegar-formatos.test.mjs`.
- `supabase/personas.sql` y la función `crear-cuenta` ya están aplicados en la base (24/12/2026).

## 27/12/2026 (versión 4.1) · memoria del equipo
- **Qué ha pasado** (`js/memoria.js`, `js/views/novedades.js`): cada canción y servicio guarda quién hizo qué (hasta 30 anotaciones). Campana en la portada con lo que no has visto y aviso con lo último.
- **Quién canta** cada canción del servicio; al elegir el tono aparece en cuál la cantó cada uno.
- **Historia de una canción** (menú •••): cuántas veces, cuándo, en qué tono, quién la cantó y quién la cambió.
- **Resumen del ministerio** (desde Equipo): quién ha servido, lo más cantado, lo que hace rato no se canta.
- En un servicio: qué rol suele haber y todavía falta; al convocar, cuándo sirvió cada uno.
- Sin cambios en Supabase: todo viaja dentro de canciones y servicios. Los teléfonos con 4.0.2 siguen funcionando.

## 27/12/2026 (versión 4.2) · turnos, ensayo y cuenta
- **«No puedo» por adelantado** en cualquier servicio que viene, sin que lo hayan convocado.
- **Al calendario:** con el turno confirmado, baja el evento con aviso el día antes (`js/calendario.js`).
- **«Ya ensayé»** en «Para ensayar»; en el equipo del servicio se ve quién ensayó. Si agregan una canción, se vuelve a pedir.
- **Cambiar contraseña** de la cuenta.
- **Cómo se usa** en Ajustes.

## 27/12/2026 (versión 4.3) · cada persona
- La ficha dice **lo que canta** cada uno y en qué tono la última vez; al presentar se ve quién canta (también en el texto que se comparte y en la hoja impresa).
- En cada servicio, **«Lo que ha pasado»**. Lo que otro hizo sobre ti se dice en segunda persona («te convocó») y va primero en la portada.
- La campana cuenta como mucho las últimas dos semanas. Sin culto a la vista, la portada pregunta quién eres. Las partituras de tu instrumento van arriba.

## 27/12/2026 (versión 4.4) · menos pasos
- Un culto nuevo toma la hora y el lugar del anterior. Al elegir canciones: A–Z, hace rato o más cantadas.
- Filtro «Las que canto» y aviso en la portada de turnos sin responder. «Sigue» alineado en tableta.

## 27/12/2026 (versión 4.5) · cada lista dice lo tuyo
- En Servicios cada fila muestra si vas, sirves o falta responder; buscador por nombre, fecha o canción y anteriores plegados.
- Avisos de la portada más compactos para que las canciones se vean.

## 27/12/2026 (versión 4.6) · cuentas y quién es cada uno
- No se crean dos fichas de la misma persona sin preguntar. Entrar con una cuenta dice qué pasó y explica qué hacer si se olvidó la contraseña.
- La portada avisa a quien ya está aceptado que hay cuentas esperando.

## 27/12/2026 (versión 4.7) · repartir y estudiar
- Equipo: quien no tiene turno muestra hace cuánto sirvió.
- Partituras: primero las del próximo culto, en el orden en que se cantan.

## 27/12/2026 (versión 4.8) · la memoria a la vista
- Cada canción dice hace cuánto se cantó y en qué tono la canta cada voz; tocarlo abre su historia.
- El resumen del ministerio se comparte como texto.

## 27/12/2026 (versión 4.9) · que nada se caiga
- Un historial dañado se salta: la canción y el servicio se abren igual.

## 27/12/2026 (versión 5.0) · que no llegue de sorpresa el domingo
- En el servicio se marca cuando quien iba a cantar avisó que no puede.
- La ayuda explica la memoria de las canciones y el resumen.

## 27/12/2026 (versión 5.1) · más memoria
- Los videos y partituras que se agregan o quitan quedan en la historia de la canción y en «Qué ha pasado».

## 27/12/2026 (versión 5.2) · revisión
- Duplicar un servicio ya no copia la marca «ya ensayé».

## 27/12/2026 (versión 5.3) · quién es cada persona
- Si dos comparten el nombre de pila se muestran con la inicial del apellido («Ana R.»), y el historial guarda el nombre completo para no decirle «te puso a cantar» a la persona equivocada.

## 27/12/2026 (versión 5.4) · en vivo y dedos
- «Sigues a Anto»: en vivo se ve quién dirige.
- Botones de las partes de la canción más anchos.

## 27/12/2026 (versión 5.5) · lo que me toca cantar
- Si te toca cantar, la portada, «Yo» y el servicio dicen cuáles y en qué tono.

## 27/12/2026 (versión 5.6) · cómo estaba antes
- Antes de cada cambio de letra o acordes (propio o llegado de otro teléfono) se guarda cómo estaba: en la historia de la canción se ven las últimas 3 versiones y se pueden recuperar.
- Se guardan solo en cada teléfono; la recuperación sí le llega a todo el equipo.

## 27/12/2026 (versión 5.7) · repartir turnos
- El resumen muestra aparte quién no ha servido en el periodo y cuándo fue su última vez.

## 27/12/2026 (versión 5.8) · cuentas
- Al cambiar la contraseña por la misma, lo dice así (antes decía que era muy corta o fácil).

## 27/12/2026 (versión 5.9)
- Donde cantas tú dice «Cantas tú» en vez de tu nombre.

## 27/12/2026 (versión 6.0)
- «Tú recuperaste…» (decía «Tú recuperó»); una prueba revisa que todo lo que se anota se pueda decir en segunda persona.

## 27/12/2026 (versión 6.1)
- La ayuda explica cómo recuperar una canción y el resumen.

## 27/12/2026 (versión 6.2)
- Guardar la versión anterior ya no redibuja la pantalla a mitad de una sincronización.

## 27/12/2026 (versión 6.3)
- «Para ensayar» marca las canciones que te toca cantar.

## 27/12/2026 (versión 6.4)
- La ayuda dice dónde avisar con tiempo que no puedes.

## 27/12/2026 (versión 6.5)
- Versiones anteriores: cambios seguidos (10 minutos) cuentan como una sola edición, así no se pierde la original mientras otro escribe.

## 27/12/2026 (versión 6.6)
- «Recordar a quienes faltan»: mensaje para el grupo con los nombres que no han respondido y el enlace.

## 27/12/2026 (versión 6.7)
- En «Datos» de una canción, las etiquetas que ya se usan se agregan con un toque.

## 27/12/2026 (versión 6.8)
- Al elegir quién canta, si el servicio no tiene tono puesto, se pone el que usó esa persona la última vez y se avisa.

## 27/12/2026 (versión 6.9)
- «Qué ha pasado» tiene el filtro «Sobre mí».

## 27/12/2026 (versión 7.0)
- Deshacer «Quitar de este servicio» devuelve también la marca de ensayo.

## 27/12/2026 (versión 7.1)
- Sin señal, la portada avisa cuántos cambios faltan por subir.

## 27/12/2026 (versión 7.2)
- El aviso de «sin subir» ya no parpadea en cada reintento.

## 27/12/2026 (versión 7.3)
- El pedal bluetooth (o las flechas) también pasa las partituras.

## 27/12/2026 (versión 7.4)
- Al agregar canciones a un servicio también se busca por la letra y la etiqueta, y muestra la frase encontrada.

## 27/12/2026 (versión 7.5)
- Portada: botón «Presentar las canciones» el día del culto, o «Ensayar para este culto» si te toca.

## 27/12/2026 · documentación
- README al día con los módulos y campos nuevos.

## 27/12/2026 (versión 7.6)
- En horizontal el atajo de la portada se oculta para no tapar el buscador.

## 27/12/2026 (versión 7.7)
- Cada ficha dice desde cuándo sirve la persona (la primera vez anotada).

## 27/12/2026 (versión 7.8)
- La convocatoria por WhatsApp dice quién canta cada canción («cantas tú» en el mensaje personal).

## 27/12/2026 (versión 7.9)
- La ayuda explica qué pasa sin señal y el uso de pedal.

## 27/12/2026 (versión 8.0)
- Quien avisó «No puedo» sin estar convocado ya no aparece convocado al duplicar el servicio ni en «Los del …».

## 27/12/2026 (versión 8.1)
- El «van X de N» cuenta solo a los convocados.

## 27/12/2026 (versión 8.2)
- Al pasar de «No puedo» a «Sí puedo» quedas con tu rol principal.

## 27/12/2026 (versión 8.3)
- Un culto que ya pasó no vuelve a preguntar «¿Puedes?».

## 27/12/2026 (versión 8.4)
- En cultos pasados ya no se ofrece convocar.

## 28/12/2026 (versión 9.0)
- Rol de líder (solo él acepta y borra cuentas). Migración en supabase/lider-fotos.sql, ya aplicada.
- Foto de perfil compartida con el equipo (cuadrado JPEG chico dentro de la ficha).
- Bienvenida, creación de cuenta en 3 pasos, pantalla para entrar y editar perfil.

## 28/12/2026 (versión 9.1)
- Un solo tono para todos: se guarda al elegirlo (con «Deshacer»). La biblioteca muestra el tono del próximo culto.

## 28/12/2026 (versión 9.2)
- Cada músico ve sus partituras del próximo culto (inicio, servicio y visor con anterior/siguiente y el tono).

## 28/12/2026 (versión 9.3)
- Las versiones anteriores de la letra viajan con la canción y dicen quién la cambió.
- Para editar o cambiar el tono hay que decir quién es uno.

## 28/12/2026 (versión 9.4)
- Una sola forma de anotarse (la nueva). Ayuda al día. Aviso para poner foto, caras de quienes van, estado «compartido con el equipo» en «Yo».

## 28/12/2026 (versión 9.5)
- Elegir otra versión de una canción ya no cambia el tono del equipo.
- Se ve quién hizo el último cambio de la canción y del tono.

## 28/12/2026 (versión 9.6)
- Con pedal, al final de una partitura se pasa a la siguiente del culto.

## 28/12/2026 (versión 9.7)
- En la canción del servicio se ve quién puso el tono; también ahí hay que decir quién es uno.

## 28/12/2026 (versión 9.8)
- En el último paso del registro, salida para quien ya tenía cuenta.

## 28/12/2026 (versión 9.9)
- «Yo» sin identificar ofrece crear cuenta, entrar o elegir el nombre.

## 28/12/2026 (versión 10.0)
- «Invitar al equipo» en la pestaña Equipo: comparte el enlace para crear la cuenta.

## 28/12/2026 (versión 10.1)
- En un culto pasado, probar otro tono ya no reescribe la historia.

## 28/12/2026 (versión 10.2)
- Cada partitura muestra quién la subió; para subir hay que decir quién eres.

## 28/12/2026 (versión 10.3)
- En Novedades, una canción sin título ya no aparece como «».

## 28/12/2026 (versión 10.4)
- El culto avisa qué canciones no tienen partitura para violín o flauta, con botón para subirla.

## 28/12/2026 (versión 10.5)
- Ayuda al día: invitar al equipo, partituras que faltan y quién las subió.

## 28/12/2026 (versión 10.6)
- Quitar una partitura queda anotado en la canción con el nombre de quien lo hizo.

## 28/12/2026 (versión 10.7)
- Un título largo ya no se sale de la pantalla en el aviso de partituras.

## 28/12/2026 (versión 10.8)
- Las barras de abajo quedan unos 8 puntos más arriba en el iPhone (pedido de Felipe).

## 28/12/2026 (versión 11.0)
- Tildes: la app propone correcciones en cada canción y se aceptan o se dejan así; filtro «Tildes» en la portada.
- Encabezado de la portada un 5% más chico.

## 28/12/2026 (versión 11.5)
- Líderes por área (multimedia, músicos, voces): los nombra solo el líder del ministerio; aceptan cuentas y mandan avisos.
- «¿Qué domingos puedes?»: disponibilidad del mes, sin motivos; al armar el equipo van primero quienes pueden.
- «Púlpito y sonido» en cada servicio: lugar y canal de la mesa de cada uno.
- Guías de voz por canción y parte (grabar o subir; depósito «audios»).
- Archivo de FreeShow con las canciones del servicio (2 líneas, asterisco al final).
- Avisos al teléfono (solo servicio abierto y sonido; función «avisar»). El texto lo arma el servidor.
- Respaldo semanal dentro de la base (lunes, 12 copias, tabla cancionero_respaldos). Falta una copia fuera de Supabase.
- Pendientes del líder en «Yo»: canciones sin acordes y con tildes por revisar.
- Sin probar en un teléfono real: llegada de un aviso, grabación en iPhone y abrir el archivo en FreeShow.

## 28/12/2026 (versión 11.6)
- El corrector de tildes se probó contra la RVR1960 y la NVI (62.206 versículos): dejó de proponer «estás cosas» y «de verás».
- Pantallas: las líneas largas van un poco más chicas en vez de partirse.

## 28/12/2026 (versión 11.7)
- La portada muestra tu canal de la mesa cuando el sonido del próximo culto está armado.
- En el equipo de un servicio se ve quién marcó que no puede ese día.
- Los «Pendientes» abren Canciones con el filtro puesto.
- La hoja para grabar una guía queda por delante de la de la canción.

## 28/12/2026 (versión 11.8)
- Al cerrar sesión o vaciar el teléfono se apagan sus avisos.
- «Duplicar servicio» no copia la distribución del sonido.
- No se avisa si el servicio todavía no termina de subir.
- Los avisos de la portada van al ancho de la tarjeta.

## 28/12/2026 (versión 11.9)
- Tildes: más palabras (Jehová, Moisés, lléname, úsame, nació…). Probado quitando las tildes a la RVR1960: repone el 45% y de cada 1.000 cambios que propone, menos de 1 está mal.

## 28/12/2026 (versión 12.0)
- En «Pendientes» de los líderes aparece cuando al próximo culto le falta ordenar el sonido.

## 28/12/2026 (versión 12.1)
- Las guías de voz se graban en AAC (MP4) cuando el teléfono puede, para que suenen en todos.

## 28/12/2026 (versión 12.2)
- Tildes: si otro teléfono cambia la canción con la hoja abierta, corregir ya no pisa ese cambio.

## 28/12/2026 (versión 12.3)
- Sonido: quien respondió «No puedo» ya no recibe canal al armar con el equipo, y se avisa si alguien de la lista no va.

## 28/12/2026 (versión 12.4)
- El enlace para compartir un servicio no lleva la distribución del sonido (igual que no lleva el equipo).

## 28/12/2026 (versión 12.5)
- «¿Qué domingos puedes?» va por mes (unos tres meses), con «Puedo todo el mes».

## 28/12/2026 (versión 12.6)
- Tildes: «en el» o «en mi» al final de un renglón cortado ya no se proponen como «él» o «mí».
- `supabase/restaurar-respaldo.sql`: cómo recuperar algo del respaldo semanal.

## 28/12/2026 (versión 12.7)
- Sin errores si alguien borra un servicio o una canción mientras está abierta su ficha de sonido o de tildes (y la canción borrada no revive).

## 28/12/2026 (versión 12.8)
- Archivo para FreeShow: las intros solo con acordes ya no generan diapositivas con barras o guiones.

## 28/12/2026 (versión 12.9)
- Sincronización: si un teléfono borra algo y otro lo edita en el mismo instante, todos quedan iguales (antes el que borró quedaba distinto para siempre). Encontrado en la ronda 86.965 de la prueba al azar.

## 28/12/2026 (versión 13.0)
- Programa del culto dentro de cada servicio: momentos (bienvenida, lectura, ofrenda, prédica…) entre las canciones, con quién hace cada cosa. Se puede partir del orden habitual o copiar el anterior, compartir e imprimir.
- Aviso al teléfono «lo que te toca» (función `avisar` actualizada).

## 28/12/2026 (versión 13.1)
- El archivo para FreeShow incluye los momentos del programa en su orden (una diapositiva con el nombre y el detalle).
- El programa avisa si algo quedó asignado a alguien que no va.
- Recordatorio mensual en el inicio para quien no ha marcado sus domingos.

## 28/12/2026 (versión 13.2)
- «Pendientes» por área: cada líder ve lo suyo antes del próximo culto (sonido, programa, partituras, guías de voz, acordes, tildes).
- «Te toca» del programa también en cada turno.

## 28/12/2026 (versión 13.3)
- Al elegir quién hace un momento se ve cuándo lo hizo por última vez y si no puede ese día.
- El día del culto, en el inicio, «Ver el programa de hoy».

## 28/12/2026 (versión 13.4)
- El evento que se guarda en el calendario dice también lo que te toca en el programa.

## 28/12/2026 (versión 13.5)
- Disponibilidad del equipo: cada domingo dice qué puesto de siempre no cubre nadie de los que pueden.
- «Pedir que respondan»: mensaje listo para mandar con quienes faltan.

## 28/12/2026 (versión 13.6)
- «Compartir todo»: lista, programa y sonido del culto en un solo mensaje.

## 28/12/2026 (versión 13.7)
- Barra de secciones flotante como la de Instagram, solo íconos.
- «Calendario» deja elegir: el del teléfono (en iPhone se abre el evento y se escoge el calendario; función `calendario`) o Google Calendar.

## 28/12/2026 (versión 13.8)
- Ayuda sobre el calendario.

## 28/12/2026 (versión 13.9)
- Al activar los avisos llega uno de prueba, y hay un botón para mandarlo cuando se quiera.
- Si no se activan, una ventana explica por qué y qué hacer. El globo de mensajes dura según el texto y ya no se aprieta.

## 28/12/2026 (versión 14.0)
- Barra de abajo con nombres y un óvalo sólido que se desliza (también arrastrando el dedo). Sin desenfoque.
- «Partituras» sale de la barra: dentro de cada canción se elige Letra o la partitura.
- «Calendario» abre directo el calendario del teléfono.

## 28/12/2026 (versión 14.1)
- iPhone: «Calendario» abre el evento directo (armado en el teléfono), sin el aviso de permitir ni la página en blanco.
- Los domingos que vienen quedan a la vista en Servicios, y en la portada mientras falte marcarlos.

## 28/12/2026 (versión 14.2)
- La primera sección se llama «Inicio» (casita); la lista lleva el título «Canciones».

## 28/12/2026 (versión 15.0)
- Espacios separados (Filadelfia, Campamento y los que se creen): canciones, servicios, equipo, líderes y avisos propios; la misma cuenta. La base decide quién ve cada uno (supabase/espacios.sql). Cambia la decisión del 20/12 de «cualquiera con la app puede ver y editar».
- «Administrar la app» (solo el administrador): crear, abrir, cerrar, fechas, recibir gente nueva, invitar, copiar canciones y eliminar un espacio. Filadelfia no se cierra ni se elimina; solo se decide si se ve sin cuenta.
- No se guardan datos de los niños del campamento: se anotan solo los adultos que sirven.

## 28/12/2026 (versión 15.1)
- El grupo (Filadelfia o Campamento) se elige en la primera pantalla, antes de crear la cuenta o entrar. Con cuenta, se pide entrar a otro desde «Yo».

## 28/12/2026 (versión 15.2)
- La primera pantalla vuelve a ser la de antes; abajo un enlace cambia a «Campamento de Niños», con su propio título y textos (jóvenes de distintas iglesias), y otro para volver.

## 28/12/2026 (versión 15.3)
- Felipe: no se ve nada sin cuenta. Filadelfia quedó cerrada (publico=false) y se quitaron «Mirar sin cuenta» y «Guardar mi perfil sin cuenta».

## 28/12/2026 (versión 15.4)
- Portada del campamento: «Un solo equipo» (le dio cringe a Felipe) pasa a «El equipo · Quiénes sirven, con su nombre y su foto».

## 28/12/2026 (versión 16.0)
- Fuera de Filadelfia (campamento): sin «¿Qué domingos puedes?», todos en todos los servicios (sin confirmar ni quitar), un solo cargo «Líder de …» y el administrador no figura como líder.

## 28/12/2026 (versión 16.1)
- Cambiar entre Filadelfia y Campamento ya no recarga ni manda al inicio: queda en la misma sección.

## 28/12/2026 (versión 16.2)
- Editor: intro, instrumental y finales sin letra aparecen en «Acordes», con sus acordes en fila («+ Acorde», «Otra línea») y un campo de indicación en cada parte.

## 28/12/2026 (versión 16.3)
- Pantalla pegada en el iPhone (no subía ni bajaba): la página ya no se puede mover, las listas no arrastran a la página, y al cerrar el teclado o volver a la app se sueltan solas.

## 28/12/2026 (versión 16.4)
- Lo que se agrega en el campamento queda también en Filadelfia (supabase/campamento.sql). La copia sigue los cambios del campamento hasta que alguien la edita o borra en la iglesia.
- «Traer de Filadelfia» en la lista del campamento, solo para el administrador.

## 28/12/2026 (versión 16.5)
Partes repetidas (`js/gemelas.js`): mismo tipo y misma letra llevan los mismos acordes. La vista los muestra aunque no estén escritos; en «Acordes» la repetida dice de cuál los toma, con «Cambiar solo en esta», y si queda distinta toma otro nombre («Coro 2», o «Coro 1*»). No cambia las que ya tenían acordes distintos.

## 28/12/2026 · Filtro de entrada
En Filadelfia solo el administrador de la app acepta o borra cuentas (`supabase/solo-admin-acepta.sql`, aplicado). Los líderes de área ya no aceptan. En el Campamento siguen decidiendo sus líderes.

## Cargar PDF (29/12/2026)

«Agregar alabanza» lee un PDF con letra y acordes en el teléfono (`js/pdf.js`, librería en `vendor/`). Completa la canción del mismo título si está sin letra o sin acordes; si ya está completa y es distinta, pregunta: reemplazar, guardar aparte o dejarla.

## Oír los acordes (29/12/2026, 16.7)

Botón «Oír acordes» en la canción (y en ••• al presentar): toca el acompañamiento en el tono que se ve, marcando el acorde que suena (`js/escuchar.js`). Cada acorde dura un compás o medio, a elección: la app no guarda duraciones. Sin melodía.

Si la canción ya tiene letra, el PDF pone solo los acordes encima (`js/poner-acordes.js`), sin cambiar palabras ni orden. Las hojas de internet se ordenan antes: sin tablaturas ni datos, una parte por título.

## Afinador con cuerdas reales y semestre completo (29/12/2026, 16.8)

- «Escuchar» suena como la cuerda del instrumento: guitarra, bajo y ukelele pulsados, violín con arco (`sonidoDe` en `js/afinador.js`, calculado en el teléfono, sin archivos). Instrumentos a la vista como botones y «Cómo afinar» con pasos.
- Los domingos se marcan hasta el fin del semestre (junio o diciembre, siempre al menos tres meses). El recordatorio de la portada sigue hasta completarlo.

## Tono, «No puedo» y permisos (29/12/2026, 16.9)

- **Tono:** «−/+» y la lista de tonos solo prueban en ese teléfono; una barra ofrece «Volver a C» o «Guardar para todos». Quien dirige en vivo lo sigue cambiando directo. Sigue habiendo un solo tono por servicio.
- **«No puedo» en el calendario** también saca del culto de ese día (`calzarTurnos`), con «Deshacer». Al arrepentirse vuelve como «por confirmar».
- **Permisos** (`js/permisos.js`, `supabase/solo-lideres-borran.sql`): eliminar canciones, servicios, partituras o fichas, y corregir la ficha de otra persona, solo los líderes y el administrador. Lo recién creado y vacío lo puede quitar cualquiera. Si un teléfono con la versión vieja borra, la base no lo acepta y se lo devuelve.
- Eliminar una ficha se puede deshacer: vuelve con sus turnos.

## Lo que quedaba de las críticas (29/12/2026, 17.0)

- **Pegar:** «[Intro] G D/F# Em7» en una línea, «Ebº», «A7(4/9)» y «[Primera Parte]» se reconocen. Lo que parece acorde y no se entiende se avisa antes de guardar (`lineasDudosas`).
- **Palabras partidas:** una palabra con un acorde al medio va en un solo bloque (`enteras` en `js/chart.js`).
- **Falta un músico:** los líderes lo ven en la portada, en el servicio y en Pendientes, con quién más lo hace (`puestosLibres`, `reemplazoSheet`). «Pide entrar» lleva a la solicitud.
- **Nombres:** los íconos llevan su nombre; «Presentar» es «Tocar el culto»; «Letras para la pantalla» está a la vista en el servicio.
- **Recién llegados:** «¿Primera vez aquí?», «Canto, aún no sé mi voz» y una espera de aprobación más clara.
- **Otras:** la foto queda al elegirla; «Deshacer» al avisar que no puedo; aviso sin señal en todas las pantallas; «Todavía sin acordes» en el servicio; velocidad y compás grandes para batería; «Atrás» vuelve al servicio; Fa♯ con Mi♯.
- **Desde 1000 px de ancho:** la barra va al costado.
- **Pendiente:** letra que siga el tamaño del sistema. Dos columnas automáticas quedan como estaban, por decisión anterior.

## Arreglos de las 40 críticas (30/12/2026, 17.2)
- **Permisos:** la lista y los tonos de un culto los cambia quien tiene «Dirección» en él, o un líder; «Va / No puedo» solo la persona o un líder; solo un líder pone «Dirección» y crea servicios (`supabase/permisos-culto.sql`, aplicado).
- **WhatsApp:** el que anota un líder queda para el equipo (`supabase/numeros-equipo.sql`, aplicado).
- **Voces:** quien solo canta ve la letra sin acordes; «Ver la letra» en «Para ensayar»; partes de violín, flauta y percusión.
- **Otros:** recuperar acordes borrados, confirmar el cambio de tono, «Sí, voy» marca el domingo, aviso de canciones sin acordes, «Elegir a otra persona».
- **Pendiente:** aviso de privacidad en la app (hay borrador), borrar la ficha, deshacer en el editor, primer día, clave olvidada.

## 17.3 (30/12/2026)
- En la ficha de cada persona, «Escribirle por WhatsApp» (`supabase/numero-ficha.sql`, aplicado): abre el chat sin mostrar el número; lo puede usar cualquier cuenta aceptada. Logo real de WhatsApp.

## 17.4 (30/12/2026): lo importante que quedaba de las críticas
- Aviso de privacidad en la app, con casilla al registrarse (`js/views/privacidad.js`).
- Al eliminar la cuenta se puede borrar la ficha (`supabase/borrar-ficha.sql`, aplicado).
- «Deshacer» en el editor: la canción vuelve a como estaba al abrirla.
- Clave olvidada: el administrador saca una provisoria en «Cuentas del equipo» (función `clave-provisoria`, desplegada).
- Avisar los cambios del culto, fecha en el archivo de FreeShow y aviso si quedó viejo, «Para ensayar» más limpio (se arregló «Ver la letra», que no se veía), «A quién no hemos visto» solo para quien lidera.

## 17.5 (30/12/2026)
- Con el teléfono acostado, en tablet y en computador, la barra de secciones va al costado, parada y más chica.
