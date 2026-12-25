#!/bin/sh
# Rifà la sala da capo e la mette nel gioco (circa 20 minuti con 4 processori, senza scheda grafica).
# La prima volta: python3 -m venv ~/blender && ~/blender/bin/pip install bpy pillow numpy ; poi PY=~/blender/bin/python sh tutto.sh
set -e
cd "$(dirname "$0")"; PY=${PY:-python3}; DOVE=../../public/v2/sala; mkdir -p uscita "$DOVE"
for g in retro banco terra; do $PY cuoci.py $g 2048 40; done
$PY impacca.py "$DOVE" banco terra retro
$PY ambiente.py && cp uscita/pano.png "$DOVE/riflessi.png"
$PY legno.py && $PY sedia.py
$PY -c "from PIL import Image as I; I.open('uscita/legno.png').save('$DOVE/legno.webp',quality=88,method=6); I.open('uscita/sedia.png').resize((512,512),1).save('$DOVE/poltrona.webp',quality=86,method=6)"
