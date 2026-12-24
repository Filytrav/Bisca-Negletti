# La Bisca dentro Discord: cosa serve per provarla

Il codice è pronto (`src/discord/attivita.ts`, `functions/api/token.js`) ma **non è mai stato provato dentro Discord vero**.
Dentro Discord il gioco prende il nome dell'utente, usa la condivisione di Discord per gli inviti e passa dai collegamenti di rete di Discord.

## 1. Mettere il gioco su un indirizzo

Serve un sito diverso da quello di adesso, con una piccola funzione che scambia il codice di accesso. Cloudflare Pages va bene ed è gratis.

- Cartella del progetto: `v2`
- Comando: `npm run build`, cartella pubblicata: `dist`
- Variabili usate durante la costruzione: `VITE_DISCORD_CLIENT_ID` e le `VITE_FIREBASE_*` (senza queste ultime l'online resta spento)
- Variabili segrete della funzione: `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`

Il Client Secret si scrive solo nelle impostazioni di Cloudflare, mai nel codice o in chat.

## 2. Creare l'app su Discord

1. Su Discord: Impostazioni, Avanzate, accendere **Modalità sviluppatore**.
2. Su https://discord.com/developers/applications: **New Application**, nome "La Bisca dei Negletti".
3. **Installation**: accendere *User Install* e *Guild Install*.
4. **OAuth2**: aggiungere come Redirect `https://127.0.0.1`; copiare *Client ID* e *Client Secret* (vanno al punto 1).
5. **Activities, Settings**: accendere **Enable Activities**.
6. **Activities, URL Mappings**:

| Prefisso | Indirizzo |
| --- | --- |
| `/` | il dominio del sito, per esempio `bisca.pages.dev` |
| `/fb-accesso` | `identitytoolkit.googleapis.com` |
| `/fb-token` | `securetoken.googleapis.com` |
| `/fb-profili` | `firestore.googleapis.com` |
| `/fb-stanze/{server}` | `{server}.europe-west1.firebasedatabase.app` |

## 3. Provarla

Entrare in un canale vocale di un server di prova, aprire il pulsante delle attività e scegliere la Bisca.
Finché l'app non è verificata da Discord la possono aprire solo il proprietario e le persone aggiunte alla squadra dell'app (**Teams** nel portale).

Fonti: https://docs.discord.com/developers/activities/building-an-activity e https://docs.discord.com/developers/activities/development-guides/networking
