// Foto de perfil: un cuadrado chico (JPEG) que viaja dentro de la ficha y lo ven todos los teléfonos.
export const fotoValida = (s) => typeof s === 'string' && s.length <= 60000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s);
/** El cuadrado del centro de una imagen: { x, y, lado }. */
export const recorte = (ancho, alto) => { const lado = Math.min(ancho, alto); return { x: (ancho - lado) / 2, y: (alto - lado) / 2, lado }; };

export async function hacerFoto(file, tam = 240) {
  const img = await createImageBitmap(file);
  const { x, y, lado } = recorte(img.width, img.height), t = Math.min(tam, Math.round(lado));
  const cv = Object.assign(document.createElement('canvas'), { width: t, height: t });
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, t, t); g.drawImage(img, x, y, lado, lado, 0, 0, t, t);
  for (const q of [0.82, 0.7, 0.55, 0.4]) { const d = cv.toDataURL('image/jpeg', q); if (fotoValida(d)) return d; }
  throw new Error('foto demasiado grande');
}
