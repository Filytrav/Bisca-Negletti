"""Gli occhi dei disegni fissi: negli originali erano lampadine azzurre senza pupilla. Qui diventano occhi veri.

Per ogni disegno le palpebre aperte, in parti della figura: (centro x, centro y, larghezza, altezza), poi il colore
dell'iride e dove guarda (-1 a sinistra, 1 a destra). I personaggi animati non passano di qui: vedi occhi.py.
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

NOCE, AMBRA, VERDE, GRIGIO, NERO = (104, 62, 32), (164, 104, 38), (84, 118, 76), (110, 122, 128), (58, 36, 24)
OCCHI = {
    'art/stickers/gg': ([(.44, .464, .068, .031), (.646, .453, .073, .031)], NOCE, 0),
    'art/stickers/natale-babbo': ([(.503, .438, .036, .021)], NOCE, 0),
    'art/stickers/occhiolino': ([(.276, .536, .073, .031)], NOCE, .2),
    'art/stickers/rabbia': ([(.4, .53, .09, .045), (.6, .53, .09, .045)], NOCE, 0),
    'art/stickers/scopa': ([(.466, .432, .057, .031), (.635, .409, .073, .036)], NOCE, -.2),
    'art/end/win': ([(.385, .392, .037, .017), (.467, .383, .029, .017)], NOCE, .5),
    'art/end/lose': ([(.53, .367, .044, .025), (.44, .375, .05, .03)], NOCE, 0),
    'avatars/a1': ([(.508, .43, .066, .028), (.659, .438, .056, .025)], NOCE, .1),
    'avatars/a3': ([(.514, .43, .053, .028), (.658, .441, .053, .025)], VERDE, .1),
    'avatars/a4': ([(.417, .422, .066, .025), (.584, .422, .062, .025)], NOCE, 0),
    'avatars/a5': ([(.494, .383, .056, .034), (.647, .384, .037, .031)], AMBRA, .1),
    'avatars/a6': ([(.503, .38, .056, .022)], GRIGIO, 0),
    'avatars/a7': ([(.506, .378, .044, .025), (.366, .398, .037, .022)], VERDE, 0),
    'avatars/a8': ([(.514, .434, .059, .016), (.658, .447, .047, .016)], NERO, 0),
    'avatars/a9': ([(.511, .394, .053, .025), (.637, .405, .037, .022)], GRIGIO, .1),
    'avatars/a2': ([(.58, .409, .053, .031), (.425, .409, .045, .031)], AMBRA, 0),
    'avatars/a10': ([(.556, .358, .044, .034), (.431, .372, .037, .031)], NOCE, 0),
    'avatars/a11': ([(.506, .43, .056, .028), (.659, .439, .05, .022)], NOCE, .1),
    'avatars/bot-facile': ([(.442, .452, .034, .016), (.558, .452, .034, .016)], NOCE, 0),
    'avatars/bot-medio': ([(.542, .422, .034, .025), (.42, .43, .034, .022)], NOCE, 0),
    'avatars/bot-difficile': ([(.439, .384, .041, .019), (.561, .384, .041, .019)], GRIGIO, 0),
    'avatars/bot-bugiardo': ([(.408, .38, .041, .022)], NOCE, 0),
    'avatars/bot-prudente': ([(.544, .372, .044, .025), (.409, .378, .037, .025)], NOCE, 0),
    'avatars/bot-spericolato': ([(.545, .37, .041, .022), (.409, .38, .037, .022)], NOCE, 0),
}


def iridi(prima, dopo, nome, stretto=False):
    """`prima` è l'originale (dice dov'è l'occhio aperto), `dopo` il disegno già ricolorato;
    `stretto` quando accanto all'occhio c'è altra luce azzurra (il bordo del viso, le cuffie)"""
    if nome not in OCCHI:
        return dopo
    occhi, colore, dove = OCCHI[nome]
    W, K = dopo.width, 6
    p = np.asarray(prima.convert('RGB'), np.float32) / 255
    # l'occhio aperto è azzurro o quasi bianco: la pelle ha sempre più rosso che blu
    chiaro = (p[..., 2] > .5) & (p[..., 2] > p[..., 0] - .06)
    if stretto:
        chiaro &= p[..., 2] > .72
    kx, ky = (.52, .62) if stretto else (.75, 1.05)
    for cx, cy, w, h in occhi:
        x0, x1, y0, y1 = (int(round(v * W)) for v in (cx - w * kx, cx + w * kx, cy - h * ky, cy + h * ky))
        m = np.zeros(chiaro.shape, bool); m[y0:y1, x0:x1] = chiaro[y0:y1, x0:x1]
        l, n = ndimage.label(ndimage.binary_closing(m, iterations=max(1, W // 300)) | m)
        if not n:
            continue
        # la macchia più grossa, ma vicina al punto: il filo di luce sul bordo del viso è azzurro anche lui
        qy, qx = np.array(ndimage.center_of_mass(np.ones(l.shape), l, range(1, n + 1))).T
        lontano = np.hypot(qx - cx * W, qy - cy * W) / (w * W * .3)
        g = 1 + np.argmax(ndimage.sum(m, l, range(1, n + 1)) / (1 + lontano ** 2))
        m = ndimage.binary_fill_holes(l == g)
        ys, xs = np.nonzero(m)
        ax, bx, ay, by = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        b = 3
        box = (ax - b, ay - b, bx + b, by + b)
        t = ((box[2] - box[0]) * K, (box[3] - box[1]) * K)
        ap = Image.fromarray((m[box[1]:box[3], box[0]:box[2]] * 255).astype(np.uint8)).resize(t, Image.BICUBIC).filter(ImageFilter.GaussianBlur(K * .45))
        o = Image.new('RGB', t, (238, 228, 212)); d = ImageDraw.Draw(o)
        alto = (by - ay) * K
        d.rectangle([0, 0, t[0], b * K + alto * .26], fill=(196, 176, 158))  # l'ombra della palpebra
        r = max(alto * .56, (bx - ax) * K * .19); x = t[0] / 2 + dove * (bx - ax) * K * .2; y = b * K + alto * .47
        d.ellipse([x - r, y - r, x + r, y + r], fill=tuple(int(c * .45) for c in colore))
        d.ellipse([x - r * .84, y - r * .84, x + r * .84, y + r * .84], fill=colore)
        d.ellipse([x - r * .46, y - r * .46, x + r * .46, y + r * .46], fill=(18, 11, 8))
        q = r * .24; d.ellipse([x + r * .3 - q, y - r * .36 - q, x + r * .3 + q, y - r * .36 + q], fill=(255, 248, 236))
        dopo.paste(o.resize((t[0] // K, t[1] // K), Image.LANCZOS), box[:2], ap.resize((t[0] // K, t[1] // K), Image.LANCZOS))
    return dopo
