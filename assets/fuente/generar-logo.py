#!/usr/bin/env python3
"""Arma el ícono de la app con la cruz del logo oficial del Ministerio de Alabanza (assets/ministerio.svg).
Uso: python3 assets/fuente/generar-logo.py  →  icons/icon-v3.svg y assets/marca.svg
Los PNG (icon-v3-192, icon-v3-512, ios-v3) salen de icon-v3.svg."""
import re, pathlib
RAIZ = pathlib.Path(__file__).resolve().parents[2]
svg = (RAIZ / 'assets/ministerio.svg').read_text()
# La cruz ocupa x 0–156 del logo; el corazón es el último trazo.
trazos = re.findall(r'<path d="([^"]+)"', svg)
cruz = [d for d in trazos if re.match(r'm(38\.53,92|153\.63,66\.99|90\.63,1|155\.22,255\.3)', d)]
corazon = [d for d in trazos if d.startswith('m110.9,72')]
assert len(cruz) == 4 and len(corazon) == 1
marca = '<g fill="#194F90">' + ''.join(f'<path d="{d}"/>' for d in cruz) + f'</g><path fill="#8C98A4" d="{corazon[0]}"/>'
(RAIZ / 'assets/marca.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 155.9 265">{marca}</svg>')
alto = 350; e = alto / 265; x = (512 - 155.9 * e) / 2; y = (512 - alto) / 2
(RAIZ / 'icons/icon-v3.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#fff"/><g transform="translate({x:.2f} {y:.2f}) scale({e:.4f})">{marca}</g></svg>')
