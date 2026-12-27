"""glb + exr/png -> v2/public/v2/sala/<gruppo>.json e .webp (2048 e 1024)"""
import os; QUI=os.path.dirname(os.path.abspath(__file__))
import base64, json, struct, sys, os
import numpy as np
from PIL import Image
D = sys.argv[1]; os.makedirs(D, exist_ok=True)
for g in sys.argv[2:]:
    b = open(f'{QUI}/uscita/{g}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(B, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    P, U, I = [], [], []; k = 0
    for pr in j['meshes'][0]['primitives']:
        A = pr['attributes']; p = acc(A['POSITION']); P.append(p); U.append(acc(A['TEXCOORD_0'])); I.append(acc(pr['indices'])[:, 0].astype(np.uint32) + k); k += len(p)
    p, u, i = np.concatenate(P), np.concatenate(U), np.concatenate(I)
    lo, sz = p.min(0), np.ptp(p, 0)
    q = np.round((p - lo) / sz * 65535).astype('<u2'); u = np.stack([u[:, 0], 1 - u[:, 1]], 1); w = np.round(np.clip(u, 0, 1) * 65535).astype('<u2')
    # vertici uguali una volta sola
    t, inv = np.unique(np.concatenate([q, w], 1), axis=0, return_inverse=True); i = inv.reshape(-1)[i]
    tr = i.reshape(-1, 3); tr = tr[(tr[:, 0] != tr[:, 1]) & (tr[:, 1] != tr[:, 2]) & (tr[:, 0] != tr[:, 2])]
    # vertici nell'ordine in cui servono: si comprime meglio
    _, primo = np.unique(tr.reshape(-1), return_index=True); ordine = np.argsort(primo); nuovo = np.empty(len(ordine), np.int64); nuovo[ordine] = np.arange(len(ordine)); t = t[ordine]; tr = nuovo[tr]
    q, w = t[:, :3].astype('<u2'), t[:, 3:].astype('<u2'); largo = len(t) > 65535; idx = tr.reshape(-1).astype('<u4' if largo else '<u2')
    dati = struct.pack('<2I6f', len(t), len(idx), *lo, *sz) + b''.join(x.tobytes() for x in ((w, idx, q) if largo else (w, q, idx)))
    with open(f'{D}/{g}.json', 'w') as f: json.dump({'b': base64.b64encode(dati).decode()}, f)
    im = Image.open(f'{QUI}/uscita/{g}.png').convert('RGB')
    im.save(f'{D}/{g}.webp', quality=84, method=6); im.resize((im.width // 2,) * 2, Image.LANCZOS).save(f'{D}/{g}-basso.webp', quality=82, method=6)
    print(g, len(t), 'vertici', len(tr), 'triangoli', os.path.getsize(f'{D}/{g}.json') // 1024, 'KB', os.path.getsize(f'{D}/{g}.webp') // 1024, 'KB')
