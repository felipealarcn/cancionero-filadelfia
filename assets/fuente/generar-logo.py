import math
BG, FG = "#5B1A2B", "#F6E3D8"
import os
SHIFT = float(os.environ.get('SHIFT','-26'))
TH_ = float(os.environ.get('TH','36'))
CX, CY, R, r, TH = 282+SHIFT, 256, 154, 92, TH_
MARGIN = 17          # aire mínimo entre la nota y la C
def pt(rad, ang): a = math.radians(ang); return CX + rad*math.cos(a), CY - rad*math.sin(a)
k = 2.5
Ro, ri = R - k, r + k
o1, o2 = pt(Ro, TH), pt(Ro, -TH); i1, i2 = pt(ri, -TH), pt(ri, TH)
C = (f"M{o1[0]:.2f} {o1[1]:.2f} A{Ro} {Ro} 0 1 0 {o2[0]:.2f} {o2[1]:.2f} "
     f"L{i1[0]:.2f} {i1[1]:.2f} A{ri} {ri} 0 1 1 {i2[0]:.2f} {i2[1]:.2f} Z")
# Nota en coordenadas locales
HX, HY, HRX, HRY, HROT = -22, 44, 33, 25, -22          # cabeza
SX0, SW, TOP, BASE = -10, 16, -64, 36                   # asta
SX1 = SX0 + SW
POLY = [(SX0,TOP),(SX1,TOP),(SX1+42,TOP+22),(SX1+42,TOP+58),(SX1,TOP+36),(SX1,BASE),(SX0,BASE)]
def hpts():
    c,s_=math.cos(math.radians(HROT)),math.sin(math.radians(HROT)); o=[]
    for t in range(360):
        a=math.radians(t); x=HRX*math.cos(a); y=HRY*math.sin(a); o.append((HX+x*c-y*s_, HY+x*s_+y*c))
    return o
P = hpts() + POLY
xs=[p[0] for p in P]; ys=[p[1] for p in P]
bx, by = (min(xs)+max(xs))/2, (min(ys)+max(ys))/2
DX = 0
maxr = max(math.hypot(x-bx+DX, y-by) for x,y in P)
NS = (ri - MARGIN) / maxr
def T(x,y): return f"{CX+DX+(x-bx)*NS:.2f} {CY+(y-by)*NS:.2f}"
hx, hy = CX+DX+(HX-bx)*NS, CY+(HY-by)*NS
head = f'<ellipse cx="{hx:.2f}" cy="{hy:.2f}" rx="{HRX*NS:.2f}" ry="{HRY*NS:.2f}" transform="rotate({HROT} {hx:.2f} {hy:.2f})"/>'
note = head + '<path d="M' + " L".join(T(x,y) for x,y in POLY) + ' Z"/>'
def svg(body, vb="0 0 512 512"): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{body}</svg>'
sym = f'<path d="{C}" stroke="{FG}" stroke-width="{2*k}" stroke-linejoin="round"/>{note}'
def icon(rx): return svg(f'<rect width="512" height="512" rx="{rx}" fill="{BG}"/><g fill="{FG}">{sym}</g>')
open("icon.svg","w").write(icon(112)); open("full.svg","w").write(icon(0))
open("marca.svg","w").write(svg(f'<g fill="{FG}">{sym}</g>', vb=os.environ.get("VB","98 98 316 316")))
print("escala nota", round(NS,3))
