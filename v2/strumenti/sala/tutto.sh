#!/bin/sh
# Rifà la sala da capo e la mette nel gioco (circa 20 minuti con 4 processori, senza scheda grafica).
# La prima volta: python3 -m venv ~/blender && ~/blender/bin/pip install bpy pillow numpy ; poi PY=~/blender/bin/python sh tutto.sh
set -e
cd "$(dirname "$0")"; PY=${PY:-python3}; DOVE=../../public/v2/sala; mkdir -p uscita "$DOVE"
for g in retro banco terra; do $PY cuoci.py $g 2048 40; done
$PY impacca.py "$DOVE" banco terra retro
$PY ambiente.py && cp uscita/pano.png "$DOVE/riflessi.png"
$PY legno.py && $PY sedia.py
$PY -c "from PIL import Image as I; I.open('uscita/legno.png').save('$DOVE/legno.webp',quality=88,method=6); p=I.open('uscita/sedia.png').resize((512,512),1); f=I.linear_gradient('L').resize((512,150)).transpose(1).point(lambda v:min(255,int(v*1.15))); m=I.new('L',p.size,255); m.paste(f,(0,362)); from PIL import ImageChops as C; p.putalpha(C.multiply(p.getchannel('A'),m)); p.save('$DOVE/poltrona.webp',quality=86,method=6)"
$PY poltrona.py 1024 96
$PY -c "from PIL import Image as I
for n in ('tutta','davanti'): I.open(f'uscita/poltrona-{n}.png').save('$DOVE/poltrona-'+n+'.webp',quality=86,method=6)"
