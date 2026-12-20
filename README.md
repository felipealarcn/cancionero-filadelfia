# Cancionero · Iglesia Bautista Filadelfia

Cancionero para el equipo de alabanza: canciones con acordes, versiones "cómo la cantamos", servicios con equipo, escalas, metrónomo y pads.
App web instalable (PWA), sin build ni dependencias.

## Probarla
Necesita servirse por http (los módulos no cargan con doble clic):

    python3 -m http.server 8765 --directory /Users/felipealarcon/Filadelfia/Ministerio-de-Alabanza/Cancionero

y abrir http://localhost:8765. Para instalarla en el celular hay que publicarla con https (Vercel, GitHub Pages…) y usar "Añadir a pantalla de inicio".

## Pruebas
    node --test tests/*.mjs

## Marca
Logo propio (vino #5b1a2b + crema #f6e3d8: una "C" con una nota), distinto al de la iglesia a propósito. `assets/fuente/generar-logo.py` lo regenera en SVG; el logo de Filadelfia aparece solo en Ajustes > Acerca de y en la hoja impresa del servicio.

## Estructura
- `js/chords.js` acordes (C D E y Do Re Mi), transposición, grados y escalas.
- `js/chordpro.js` formato `[G]letra`, importar texto con acordes sobre la letra, ChordPro.
- `js/store.js` datos + adaptador de almacenamiento + enlaces para compartir.
- `js/sync.js` + `js/nube.js` base compartida (Supabase `cancionero`, cuenta personal). Se sube y baja solo; gana la versión más nueva.
  Abierta sin clave; versiones anteriores en la tabla `cancionero_historial`. El equipo y sus teléfonos no se suben.
  El plan gratis pausa el proyecto tras una semana sin uso: se reactiva desde el panel de Supabase.
- `js/partituras.js` + `js/views/scores.js` partituras (PDF o foto); el archivo va a Supabase Storage (`supabase/partituras.sql`) y queda guardado en cada teléfono.
- `js/views/*` pantallas · `js/chart.js` dibujo de la canción · `js/audio.js` metrónomo y pads.
- `docs/INTEGRACION.md` cómo meterla en la app de la iglesia.

## Modelo de datos
Canción: título, autor, tono original, bpm, compás, etiquetas, `sections[{id,name,text}]` y `arrangements[{name,key,capo,bpm,lead,notes,order:[{s,note}]}]`.
Servicio: nombre, fecha, hora, lugar, notas, `items[{songId,arrId,key,capo,note}]`, `team[{pid,role,status}]`. Equipo: `people[{name,role,phone}]`.

## Pendiente / ideas
Banda en vivo, proyección de letras para las pantallas, verificación en dispositivos reales.
