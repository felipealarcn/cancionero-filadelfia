import test from 'node:test';
import assert from 'node:assert/strict';
import { notasDe, guitarra, teclasDe, CALIDADES, ABIERTAS, MOVIBLES } from '../js/diagramas.js';

const RAICES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const AFIN = [4, 9, 2, 7, 11, 4];

function verificar(chord, pos) {
  const n = notasDe(chord);
  const donde = `${chord} ${JSON.stringify(pos)}`;
  assert.equal(pos.trastes.length, 6, donde);
  assert.ok(pos.trastes.every((f) => Number.isInteger(f) && f >= -1), donde);
  const suenan = pos.trastes.flatMap((f, i) => (f < 0 ? [] : [(AFIN[i] + f) % 12]));
  const bajo = pos.sinBajo ? null : n.bass;
  const validas = new Set([...n.pcs, ...(bajo != null ? [bajo] : [])]);
  assert.ok(suenan.every((pc) => validas.has(pc)), `nota ajena: ${donde}`);
  assert.ok(suenan.includes(n.root), `sin tónica: ${donde}`);
  const ivs = n.pcs.map((pc) => (pc - n.root + 12) % 12);
  const tercera = ivs.includes(4) ? 4 : ivs.includes(3) ? 3 : null;
  if (tercera != null) assert.ok(suenan.includes((n.root + tercera) % 12), `sin tercera: ${donde}`);
  // La cuerda más grave (índice menor) es la tónica o el bajo pedido.
  assert.equal(suenan[0], bajo ?? n.root, `bajo incorrecto: ${donde}`);

  const pisadas = pos.trastes.filter((f) => f > 0);
  if (pisadas.length) assert.ok(Math.max(...pisadas) - Math.min(...pisadas) <= 3, `extensión: ${donde}`);
  let dedos = pisadas.length;
  if (pos.cejilla) {
    // La cejilla cubre un tramo contiguo sin notas más abajo; hacia la 1.ª cuerda tampoco puede haberlas.
    const c = pos.cejilla;
    let cubiertas = 0, tramo = 0, fin = -1;
    pos.trastes.forEach((f, i) => {
      if (f >= 0 && f < c) tramo = 0;
      else if (f === c && ++tramo > cubiertas) { cubiertas = tramo; fin = i; }
    });
    assert.ok(cubiertas >= 2, `cejilla vacía: ${donde}`);
    assert.ok(pos.trastes.slice(fin + 1).every((f) => f < 0 || f >= c), `cejilla tapa notas: ${donde}`);
    dedos -= cubiertas - 1;
  }
  assert.ok(dedos <= 4, `${dedos} dedos: ${donde}`);
  if (pisadas.length) {
    assert.ok(Math.min(...pisadas) >= pos.base && Math.max(...pisadas) <= pos.base + 3, `fuera del dibujo: ${donde}`);
  }
}

test('notasDe: calidades, notación latina y simplificaciones', () => {
  assert.deepEqual(notasDe('C'), { root: 0, bass: null, pcs: [0, 4, 7], exacto: true });
  assert.deepEqual(notasDe('Sol#m7/Re#'), { root: 8, bass: 3, pcs: [8, 11, 3, 6], exacto: true });
  const casos = {
    Cm: [0, 3, 7], C7: [0, 4, 7, 10], Cmaj7: [0, 4, 7, 11], CM7: [0, 4, 7, 11], 'CΔ': [0, 4, 7, 11], 'CΔ7': [0, 4, 7, 11],
    Cm7: [0, 3, 7, 10], 'C-7': [0, 3, 7, 10], Cm7b5: [0, 3, 6, 10], 'Cø': [0, 3, 6, 10], Cdim: [0, 3, 6], 'C°': [0, 3, 6],
    Cdim7: [0, 3, 6, 9], Caug: [0, 4, 8], 'C+': [0, 4, 8], Csus2: [0, 2, 7], Csus4: [0, 5, 7], Csus: [0, 5, 7], C7sus4: [0, 5, 7, 10],
    C6: [0, 4, 7, 9], Cm6: [0, 3, 7, 9], C9: [0, 4, 7, 10, 2], Cmaj9: [0, 4, 7, 11, 2], Cm9: [0, 3, 7, 10, 2], Cadd9: [0, 4, 7, 2],
    Cadd2: [0, 4, 7, 2], 'C6/9': [0, 4, 7, 9, 2], C5: [0, 7], C11: [0, 4, 7, 10, 2, 5], C13: [0, 4, 7, 10, 2, 9],
    C7b5: [0, 4, 6, 10], 'C7#5': [0, 4, 8, 10], C7b9: [0, 4, 7, 10, 1], 'C7(#9)': [0, 4, 7, 10, 3], Domaj7: [0, 4, 7, 11],
  };
  for (const [c, pcs] of Object.entries(casos)) assert.deepEqual(notasDe(c), { root: 0, bass: null, pcs, exacto: true }, c);
  for (const [c, igual] of [['Cm11', 'Cm7'], ['Cmaj13', 'Cmaj7'], ['C7#11', 'C7'], ['C9sus4', 'C7sus4'], ['Cadd11', 'C']]) {
    assert.deepEqual(notasDe(c).pcs, notasDe(igual).pcs, c);
    assert.equal(notasDe(c).exacto, false, c);
  }
  assert.equal(notasDe('Dios'), null);
  assert.deepEqual(guitarra('N.C.'), []);
});

test('todas las posiciones de las 12 raíces y calidades son correctas y tocables', () => {
  for (const r of RAICES) {
    for (const q of Object.keys(CALIDADES)) {
      const lista = guitarra(r + q);
      assert.ok(lista.length >= 1 && lista.length <= 3, `sin forma: ${r + q}`);
      assert.equal(notasDe(r + q).exacto, true, r + q);
      lista.forEach((p) => verificar(r + q, p));
    }
  }
});

test('la tabla de abiertas es correcta y sale primero', () => {
  for (const [nombre, def] of Object.entries(ABIERTAS)) {
    const trastes = [...def.split(':')[0]].map((x) => (x === 'x' ? -1 : Number(x)));
    const primera = guitarra(nombre)[0];
    assert.deepEqual(primera.trastes, trastes, nombre);
    assert.ok(!primera.sinBajo, nombre);
    verificar(nombre, primera);
  }
});

test('cada forma movible es correcta en las 12 raíces, también las que no salen entre las 3', () => {
  for (const { cuerda, formas } of MOVIBLES) {
    for (const [q, def] of Object.entries(formas)) {
      for (const r of RAICES) {
        const off = def.split(' ').map((x) => (x === 'x' ? null : Number(x)));
        assert.equal(off.length, 6, q);
        let t0 = (notasDe(r).root - AFIN[cuerda] + 12) % 12;
        if (off.some((o) => o != null && t0 + o < 0)) t0 += 12;
        const n = notasDe(r + q);
        const suenan = off.flatMap((o, i) => (o == null ? [] : [(AFIN[i] + t0 + o) % 12]));
        assert.ok(suenan.every((pc) => n.pcs.includes(pc)), `${r + q} cuerda ${cuerda}: nota ajena`);
        assert.equal(suenan[0], n.root, `${r + q} cuerda ${cuerda}: bajo`);
      }
    }
  }
});

test('acordes con bajo invertido', () => {
  const calidades = ['', 'm', '7', 'm7', 'maj7', 'sus4'];
  for (const r of RAICES) {
    for (const q of calidades) {
      for (const b of RAICES) {
        const c = `${r}${q}/${b}`;
        const lista = guitarra(c);
        assert.ok(lista.length, c);
        lista.forEach((p) => verificar(c, p));
      }
    }
  }
});

test('teclas del piano: dos octavas y el bajo por debajo', () => {
  for (const r of RAICES) {
    for (const q of Object.keys(CALIDADES)) {
      for (const b of ['', ...RAICES.map((x) => '/' + x)]) {
        const n = notasDe(r + q + b);
        const { teclas, bajo } = teclasDe(n);
        assert.ok(teclas.every((k) => k >= 0 && k <= 23 && (bajo == null || k > bajo)), r + q + b);
        assert.deepEqual(new Set([...teclas, ...(bajo == null ? [] : [bajo])].map((k) => k % 12)), new Set([...n.pcs, ...(bajo == null ? [] : [bajo])]));
      }
    }
  }
});
test('Maj y maj son lo mismo; alt conserva la séptima', () => {
  for (const [a, b] of [['CMaj7', 'Cmaj7'], ['CmMaj7', 'Cm(maj7)'], ['DMin7', 'Dm7'], ['FMAJ9', 'Fmaj9'], ['E7alt', 'E7']]) assert.deepEqual(notasDe(a).pcs, notasDe(b).pcs, a);
});
