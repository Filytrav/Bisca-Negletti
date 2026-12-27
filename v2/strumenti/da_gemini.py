#!/usr/bin/env python3
"""Monta nel gioco le immagini fatte con Gemini: toglie il fondo magenta, ritaglia i fogli e salva ogni pezzo col suo nome.

    python3 strumenti/da_gemini.py <cartella coi jpg> [nome ...]        (dalla cartella v2/; senza nomi: tutti quelli che trova)

Nomi dei file: quelli di FOGLI (medaglie-1, coppe-2...) e quelli dei giochi per le copertine (briscola, scopa...).
Gli originali stanno in /mnt/project-files/v2/immagini-gemini. Alla fine stampa i buchi delle cornici, da copiare in src/core/art.ts.
"""
import os
import sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/art')
FOGLI = {
    'medaglie-1': ('medals', ['first-win', 'scopa-1', 'streak-5', 'streak-10', 'prof', 'online', 'torneo', 'sfida-1', 'sfida-7']),
    'medaglie-2': ('medals', ['poteri-10', 'settimana-1', 'settimana-4', 'poteri-finale', 'cappotto', 'centoventi', 'scopa-3', 'settebello', 'napoli']),
    'medaglie-3': ('medals', ['tressette-lezione', 'reale', 'settemezzo-raddoppio', 'tombola-tombola', 'tombola-cinquina', 'blackjack-21', 'blackjack-banco', 'presa-3', 'dama-5']),
    'medaglie-4': ('medals', ['forza4-lampo', 'forza4-diagonale', 'occhio-falco', 'dadi-ultimo', 'faccia-bronzo', 'bugie-intatto', 'rubamazzo-ladro', 'rubamazzo-gigante', 'chiamata-chiamante']),
    'medaglie-5': ('medals', ['chiamata-socio', 'memory-filotto', 'memory-elefante', 'intesa-telepatia', 'intesa-dieci', 'navale-intatta', 'navale-cecchino', 'comune-prof', 'comune-serie']),
    'medaglie-6': ('medals', ['comune-veterano', 'natale-albero', 'natale-re', 'natale-2026']),
    # rifatte: vanno passate dopo i fogli qui sopra
    'rifatte-1': ('medals', ['streak-5', 'poteri-finale', 'dama-5', 'forza4-lampo']),
    'rifatte-2': ('medals', ['presa-3', 'forza4-diagonale']),
    'rifatte-3': ('medals', ['occhio-falco', 'memory-elefante', 'intesa-telepatia', 'navale-intatta', 'comune-veterano']),
    'impossibili-1': ('medals', ['imp-cappotto', 'imp-scopa', 'imp-reali', 'imp-blackjack', 'imp-rubamazzo', 'imp-dadi']),
    'impossibili-2': ('medals', ['imp-memory', 'imp-navale', 'imp-dama', 'imp-bugie', 'imp-giro', 'imp-platini']),
    'veterani': ('medals', ['dalla-uno', 'frame-dalla-uno']),  # una medaglia e una cornice nello stesso foglio
    'coppe-1': ('platinum', ['briscola', 'scopa', 'tressette', 'settemezzo', 'blackjack', 'dama', 'forza4', 'dadi', 'bugie']),
    'coppe-2': ('platinum', ['rubamazzo', 'chiamata', 'navale', 'memory', 'intesa']),
    'cornici-1': ('frames', ['frame-' + g for g in ('briscola', 'scopa', 'tressette', 'settemezzo', 'blackjack', 'dama', 'forza4', 'dadi', 'bugie')]),
    'cornici-2': ('frames', ['frame-' + g for g in ('rubamazzo', 'chiamata', 'navale', 'memory', 'intesa', 'evento', 'natale-ghirlanda', 'natale-re')]),
    'adesivi': ('stickers', ['ride', 'piange', 'rabbia', 'shock', 'occhiolino', 'sbadiglio', 'scopa', 'gg', 'natale-renna']),
}
LATO = {'medals': 288, 'platinum': 400, 'frames': 320, 'stickers': 256}
COPERTINA = (1024, 768)
# Gemini ha disegnato carte francesi sulle coppe di due giochi italiani: qui sopra ci vanno le nostre
CARTE = {'briscola': ['C1', 'S1'], 'tressette': ['C1', 'S1', 'B1']}
TONDO = (197, 139, 54)  # il tondo della coppa, su 400
NEON = ['scopa-3', 'frame-dama']  # qui sono rimaste delle lucine celesti e verdi: diventano d'ottone


def viola(c):
    return np.minimum(c[..., 0], c[..., 2]) - c[..., 1]


def senza_fondo(im):
    """toglie il magenta: quanto ce n'è in ogni punto dice quanto il punto è trasparente"""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    fondo = np.median(a[:12].reshape(-1, 3), 0)
    alfa = 1 - np.clip((viola(a) - 24) / (viola(fondo) - 60), 0, 1)
    # il magenta vero sta attaccato al fondo: dentro ai disegni non si buca niente
    fuori = nd.binary_dilation(nd.binary_propagation(alfa < .02, mask=alfa < .98), iterations=2)
    alfa = np.where(fuori, alfa, 1)
    rgb = np.where(alfa[..., None] > .02, (a - (1 - alfa[..., None]) * fondo) / np.maximum(alfa[..., None], .02), 0).clip(0, 255)
    # sul filo del contorno il jpg sporca di viola: lì rosso e blu non superano il verde
    filo = nd.binary_dilation(alfa < .5, iterations=5) & (viola(rgb) > 0)
    giu = np.where(filo, viola(rgb), 0)
    rgb[..., 0] -= giu
    rgb[..., 2] -= giu
    return rgb, alfa


def spento(rgb, neon):
    """nel bar non c'è viola, e dove serve nemmeno il celeste acceso"""
    giu = np.clip(viola(rgb), 0, None)
    rgb = rgb - np.stack([giu, giu * 0, giu], -1)
    if neon:
        r, g, b = (rgb[..., i] for i in range(3))
        acceso = np.clip((np.minimum(g, b) - r - 10) / 20, 0, 1) * np.clip((rgb.max(-1) - 105) / 30, 0, 1)
        acceso = nd.maximum_filter(acceso, 3)[..., None]
        luce = rgb.max(-1, keepdims=True) / 255
        rgb = rgb * (1 - acceso) + luce * np.array([255, 196, 96]) * acceso
    return rgb


def carte(coppa, semi):
    """un ventaglio di assi del mazzo da bar nel tondo della coppa"""
    K = 4
    cx, cy, r = (v * K for v in TONDO)
    im = coppa.resize((LATO['platinum'] * K,) * 2, Image.LANCZOS)
    # le carte di prima si coprono con l'ottone del tondo, preso dal suo bordo
    a = np.asarray(im.convert('RGB')).astype(np.float32)[::K, ::K]
    y, x = np.mgrid[:a.shape[0], :a.shape[1]]
    d = np.hypot(x - TONDO[0], y - TONDO[1])
    bordo = ((d > TONDO[2] * .9) & (d < TONDO[2])).astype(np.float32)
    liscio = np.stack([nd.gaussian_filter(a[..., i] * bordo, 16) for i in range(3)], -1) / np.maximum(nd.gaussian_filter(bordo, 16), 1e-4)[..., None]
    sotto = Image.fromarray(liscio.clip(0, 255).astype(np.uint8)).resize(im.size, Image.BICUBIC)
    m = Image.new('L', im.size)
    ImageDraw.Draw(m).ellipse([cx - r * .93, cy - r * .93, cx + r * .93, cy + r * .93], fill=255)
    im.paste(sotto, (0, 0), m.filter(ImageFilter.GaussianBlur(4)))
    w, h, n = int(r * .84), int(r * 1.3), len(semi)
    for i, s in enumerate(semi):
        t = i - (n - 1) / 2
        c = Image.new('RGBA', (w, h))
        ImageDraw.Draw(c).rounded_rectangle([1, 1, w - 2, h - 2], 18, fill=(250, 238, 212, 255), outline=(52, 30, 16, 255), width=8)
        f = Image.open(f'{os.path.dirname(os.path.abspath(__file__))}/mazzo-bar/art/{s}.webp').convert('RGBA')
        f.thumbnail((w * .68, h * .8), Image.LANCZOS)
        c.alpha_composite(f, ((w - f.width) // 2, (h - f.height) // 2))
        c = c.rotate(-t * 15, expand=True, resample=Image.BICUBIC)
        dove = (round(cx + t * r * (.8 if n == 2 else .5) - c.width / 2), round(cy + abs(t) * r * .1 - c.height / 2))
        o = Image.new('RGBA', im.size)
        o.paste((40, 20, 5, 130), (dove[0] + 5, dove[1] + 7), c.getchannel('A'))
        im.alpha_composite(o.filter(ImageFilter.GaussianBlur(6)))
        im.alpha_composite(c, dove)
    return im.resize(coppa.size, Image.LANCZOS)


def nastro(p):
    """della cornice degli eventi il gioco colora solo il nastro: qui il rosso da solo, in grigio chiaro"""
    a = np.asarray(p).astype(np.float32)
    rosso = np.clip((a[..., 0] - np.maximum(a[..., 1], a[..., 2]) - 62) / 34, 0, 1)
    luce = (a[..., :3] @ [.5, .4, .1]) / 255
    a[..., :3] = (np.clip(luce * 1.35, 0, 1) * 255)[..., None]
    a[..., 3] *= rosso
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def pezzi(alfa, quanti):
    """una maschera per ogni disegno del foglio, da sinistra a destra e dall'alto in basso"""
    nomi, n = nd.label(alfa > .3)
    aree = nd.sum(alfa > .3, nomi, range(1, n + 1))
    grandi = sorted(np.argsort(aree)[::-1][:quanti] + 1)
    centri = {k: nd.center_of_mass(nomi == k) for k in grandi}
    alto = max(s[0].stop - s[0].start for s in (nd.find_objects(nomi)[k - 1] for k in grandi))
    righe = []
    for k in sorted(grandi, key=lambda k: centri[k][0]):
        if righe and centri[k][0] - centri[righe[-1][0]][0] < alto * .5:
            righe[-1].append(k)
        else:
            righe.append([k])
    # le briciole vanno col disegno più vicino
    for k in range(1, n + 1):
        if k not in centri and aree[k - 1] > 30:
            y, x = nd.center_of_mass(nomi == k)
            nomi[nomi == k] = min(centri, key=lambda g: np.hypot(centri[g][0] - y, centri[g][1] - x))
    return [nd.binary_dilation(nomi == k, iterations=3) for r in righe for k in sorted(r, key=lambda k: centri[k][1])]


def foglio(da, nome):
    cartella, chi = FOGLI[nome]
    rgb, alfa = senza_fondo(Image.open(da))
    buchi = {}
    maschere = pezzi(alfa, len(chi))
    assert len(maschere) == len(chi), f'{nome}: trovati {len(maschere)} disegni invece di {len(chi)}'
    for id_, m in zip(chi, maschere):
        cartella = 'frames' if id_.startswith('frame-') else FOGLI[nome][0]
        lato = LATO[cartella]
        al = np.where(m, alfa, 0)
        ys, xs = np.nonzero(al > .3)
        if cartella == 'frames':  # centrata sul buco, così l'avatar ci sta giusto in mezzo
            dentro, n = nd.label(~(al > .3))
            quali = [k for k in range(1, n + 1) if k != dentro[0, 0]]
            buco = dentro == max(quali, key=lambda k: (dentro == k).sum())
            cy, cx = nd.center_of_mass(buco)
            mezzo = max(cx - xs.min(), xs.max() - cx, cy - ys.min(), ys.max() - cy) + 2
            buchi[id_[6:]] = round(float(np.sqrt(buco.sum() / np.pi) / mezzo), 3)
        else:
            cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
            mezzo = max(xs.max() - xs.min(), ys.max() - ys.min()) / 2 + 3
        # si rimpicciolisce coi colori già moltiplicati, se no dal bordo rientra il fondo
        colori = rgb if cartella == 'stickers' else spento(rgb, id_ in NEON)
        q = np.dstack([colori * al[..., None], al * 255]).clip(0, 255).astype(np.uint8)
        quadro = (cx - mezzo, cy - mezzo, cx + mezzo, cy + mezzo)
        p = Image.fromarray(q, 'RGBa').crop([round(v) for v in quadro]).resize((lato, lato), Image.LANCZOS).convert('RGBA')
        if cartella == 'platinum' and id_ in CARTE:
            p = carte(p, CARTE[id_])
        if id_ == 'frame-evento':
            nastro(p).save(f'{ART}/{cartella}/frame-evento-nastro.webp', quality=90, method=6)
        p.save(f'{ART}/{cartella}/{id_}.webp', quality=90, method=6)
    return nome, buchi


def uno(voce):
    da, nome = voce
    if nome in FOGLI:
        return foglio(da, nome)
    Image.open(da).convert('RGB').resize(COPERTINA, Image.LANCZOS).save(f'{ART}/covers/{nome}.webp', quality=86, method=6)
    return nome, {}


if __name__ == '__main__':
    cartella = sys.argv[1]
    nomi = sys.argv[2:] or sorted(f[:-4] for f in os.listdir(cartella) if f.endswith('.jpg'))
    with Pool(4) as p:
        for nome, buchi in p.imap_unordered(uno, [(f'{cartella}/{n}.jpg', n) for n in nomi]):
            print(nome, buchi or '')
