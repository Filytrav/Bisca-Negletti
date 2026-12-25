#!/usr/bin/env python3
"""Gli occhi veri anche ai busti fermi (manifesti sulle porte, ricercati, pagine vuote): stessi punti degli avatar in iridi.py,
spostati nella figura con le misure di src/tre/busti.json.

    python3 strumenti/occhi_busti.py <cartella dei busti originali> <cartella dei busti da correggere>
"""
import json, os, sys
from PIL import Image
QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
import iridi

prima, dopo = sys.argv[1:3]
misure = json.load(open(os.path.join(QUI, '../src/tre/busti.json')))
for nome, (k, x0, y0) in misure.items():
    if 'avatars/' + nome not in iridi.OCCHI:
        continue
    punti, colore, dove = iridi.OCCHI['avatars/' + nome]
    iridi.OCCHI[nome] = ([(x0 + x * k, y0 + y * k, w * k, h * k) for x, y, w, h in punti], colore, dove)
    da, a = (Image.open(os.path.join(c, nome + '.webp')).convert('RGBA') for c in (prima, dopo))
    alfa = a.getchannel('A')
    fatto = iridi.iridi(da, a.convert('RGB'), nome).convert('RGBA')
    fatto.putalpha(alfa)
    fatto.save(os.path.join(dopo, nome + '.webp'), quality=90, method=6)
