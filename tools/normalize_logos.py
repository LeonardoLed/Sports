#!/usr/bin/env python3
"""Homologa el tamaño de los logos: todos quedan en un lienzo cuadrado transparente de 192x192.

Qué hace con cada PNG:
  1. Recorta el espacio transparente sobrante alrededor del logo.
  2. Lo escala para que su tamaño VISUAL sea parecido al de los demás: un logo redondo, uno
     ancho y uno alto ocupan una superficie comparable (sin pasarse del lienzo).
  3. Lo centra en un lienzo cuadrado de 192x192.

Uso (desde la carpeta del proyecto, requiere Pillow: pip install pillow):
  python3 tools/normalize_logos.py                      # todos los de logos/equipos, rivales y torneos
  python3 tools/normalize_logos.py logos/rivales/x.png  # solo ese archivo (por ejemplo, uno nuevo)
Es seguro repetirlo: volver a procesar un logo ya homologado no lo cambia.
"""
import os, sys
from PIL import Image

CANVAS = 192      # tamaño final (cuadrado); se muestran a <60 px, así que sobra para pantallas retina
MAX_SIDE = 180    # ningún lado pasa de esto (deja margen)
TARGET = 154     # lado del cuadrado de igual superficie al que se aspira
FOLDERS = ['logos/equipos', 'logos/rivales', 'logos/torneos']

def normalize(path):
    im = Image.open(path).convert('RGBA')
    alpha = im.getchannel('A')
    if alpha.getextrema()[0] < 250:                       # tiene transparencia: recortar al contenido
        bbox = alpha.point(lambda v: 255 if v > 10 else 0).getbbox()
        if bbox:
            im = im.crop(bbox)
    w, h = im.size
    scale = min(MAX_SIDE / max(w, h), TARGET / ((w * h) ** 0.5))
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    im = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.paste(im, ((CANVAS - nw) // 2, (CANVAS - nh) // 2), im)
    canvas.save(path, optimize=True)
    return (w, h), (nw, nh)

def main(args):
    files = args or [os.path.join(d, f) for d in FOLDERS if os.path.isdir(d)
                     for f in sorted(os.listdir(d)) if f.lower().endswith('.png')]
    for p in files:
        normalize(p)
    print(f'{len(files)} logos homologados a {CANVAS}x{CANVAS}')

if __name__ == '__main__':
    main(sys.argv[1:])
