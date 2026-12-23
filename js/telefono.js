/** Número para wa.me: solo dígitos con código de país. Los celulares chilenos escritos sin él reciben el 56. */
export function telWhatsApp(texto) {
  const crudo = String(texto || '').trim();
  let n = crudo.replace(/\D/g, '');
  if (crudo.startsWith('+')) return n;
  if (n.startsWith('00')) return n.slice(2);
  n = n.replace(/^0+/, '');
  if (n.length === 8) return '569' + n;
  if (n.length === 9 && n.startsWith('9')) return '56' + n;
  return n;
}
