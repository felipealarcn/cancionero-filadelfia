# Integrar el cancionero en la app de la iglesia

## Montarla en cualquier página
```js
import { mountCancionero } from './js/index.js';
const cn = mountCancionero(document.getElementById('cancionero'), {
  hashPrefix: '#/cancionero',        // las rutas internas cuelgan de aquí
  storage: miAdaptador,              // opcional; por defecto localStorage
  onNavigate: (ruta) => {},          // opcional
});
cn.navigate('/sets'); cn.destroy();
```
Todo el CSS usa el prefijo `cn-` y variables en `.cn-app` (`--brand`, `--bg`, `--surface`, `--text`, `--chord`…), así que se puede temar desde la app anfitriona.

## Cambiar dónde se guardan los datos
Un adaptador es `{ load(): db|null|Promise, save(db) }`. `db = {v, songs, setlists, people, settings}`.
Para sincronizar con Supabase se implementa `load` (select) y `save` (upsert) sin tocar las vistas; la sincronía en vivo entre músicos se agregaría como un adaptador que escucha cambios.

## Datos entre dispositivos hoy
Respaldo `.json` (Ajustes) y enlaces de canción o servicio (menú ⋯), que viajan comprimidos en la URL.
