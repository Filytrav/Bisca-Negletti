"""Chiede a Gemini i 3 fogli dei personaggi, uno dietro l'altro nella stessa chat.

  python3 strumenti/genera.py <cartella-pagina> <cartella-uscita> <id-avatar>...

<cartella-pagina> e' quella con dati.js e img/ (disegni e guide). La chiave sta fuori dal progetto: il proxy la mette
nell'intestazione x-goog-api-key, oppure si legge da GEMINI_API_KEY. Si paga a immagine: i fogli gia' presenti si saltano.
"""
import base64
import json
import os
import subprocess
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

MODELLO = os.environ.get('MODELLO', 'gemini-3-pro-image')
FOGLI = 'fronte', 'tre-quarti', 'gesti'


def testi(pagina):
    js = open(f'{pagina}/dati.js').read() + ';console.log(JSON.stringify(PG.map(p=>[p.id,[0,1,2].map(k=>prompt(p,k))])))'
    return dict(json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout))


def immagine(f):
    return {'inlineData': {'mimeType': 'image/jpeg', 'data': base64.b64encode(open(f, 'rb').read()).decode()}}


def chiedi(chat):
    corpo = {'contents': chat, 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': '16:9', 'imageSize': '2K'}}}
    r = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{MODELLO}:generateContent', json.dumps(corpo).encode(), {'content-type': 'application/json', 'x-goog-api-key': os.environ.get('GEMINI_API_KEY', 'dal-proxy')})
    with urllib.request.urlopen(r, timeout=280) as risposta:
        return json.load(risposta)['candidates'][0]['content']


def personaggio(pagina, uscita, ident, prompt):
    chat = []
    for k, nome in enumerate(FOGLI):
        parti = ([immagine(f'{pagina}/img/{ident}.jpg')] if k == 0 else []) + [immagine(f'{pagina}/img/guida-{nome}.jpg'), {'text': prompt[k]}]
        chat.append({'role': 'user', 'parts': parti})
        f = f'{uscita}/{ident}-{nome}.jpg'
        if os.path.exists(f):
            chat.append({'role': 'user', 'parts': [{'text': 'Questo foglio e\' gia\' fatto:'}, immagine(f)]})
            continue
        c = chiedi(chat)
        dati = [p['inlineData'] for p in c['parts'] if 'inlineData' in p and not p.get('thought')]
        if not dati:
            return f'{ident}: niente immagine per {nome}'
        tmp = f'{f}.tmp'
        open(tmp, 'wb').write(base64.b64decode(dati[-1]['data']))
        subprocess.run(['convert', tmp, '-quality', '95', f], check=True)
        os.remove(tmp)
        chat.append(c)
    return f'{ident}: fatto'


if __name__ == '__main__':
    pagina, uscita, *chi = sys.argv[1:]
    t = testi(pagina)
    with ThreadPoolExecutor(4) as p:
        for esito in p.map(lambda i: personaggio(pagina, uscita, i, t[i]), chi):
            print(esito, flush=True)
