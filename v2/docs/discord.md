# La Bisca e Discord

Tutto il codice è pronto e provato con un Discord finto (`strumenti/discord`), **mai ancora con Discord vero**. Senza le chiavi qui sotto il gioco va come prima e non mostra niente di Discord.

| Cosa | Dove sta |
| --- | --- |
| Il gioco dentro una chiamata, con "Il tavolo della chiamata": chi lo apre si siede nella stessa stanza | `src/discord/attivita.ts`, `src/online/tavoloChiamata.ts` |
| Entra con Discord, dal sito e dalla chiamata | `src/discord/accesso.ts`, `src/online/conDiscord.ts`, `functions/api/token.js` |
| Risultati delle partite online nel canale (si spengono dalla stanza) | `src/discord/canale.ts`, `functions/api/risultato.js` |
| Foto di una giocata nel canale | `src/discord/canale.ts`, `functions/api/momento.js` |
| "Sta giocando a Briscola" sotto al nome, dalla chiamata e dall'app per Windows (si spegne dalle Impostazioni) | `src/discord/stato.ts`, `desktop/discord.cjs` |

Nel canale scrive solo chi è entrato con Discord ed è nel server della crew.
Dall'app per Windows non si entra con Discord: lì si usano nick e password.
Chi cambia la password dopo averla persa deve ricollegare Discord dal Profilo.

## 1. Il sito su Cloudflare Pages (gratis)

Cartella del progetto `v2`, comando `npm run build`, cartella pubblicata `dist`.

Variabili della costruzione:

| Nome | Valore |
| --- | --- |
| `VITE_DISCORD_CLIENT_ID` | il Client ID dell'app |
| `VITE_DISCORD_SERVER` | l'indirizzo di Cloudflare, per esempio `https://bisca.pages.dev` |
| `VITE_FIREBASE_*` | quelle del gioco, se no l'online resta spento |

Le stesse due `VITE_DISCORD_*` vanno anche nella costruzione del sito su GitHub e dell'app per Windows.

Variabili delle funzioni, da mettere come **segrete**:

| Nome | Valore |
| --- | --- |
| `DISCORD_CLIENT_ID` | il Client ID |
| `DISCORD_CLIENT_SECRET` | il Client Secret |
| `BISCA_CHIAVE` | una parola segreta lunga almeno 24 caratteri, inventata a caso. **Non va più cambiata**: se cambia tutti devono ricollegare Discord |
| `DISCORD_GUILD_ID` | il server della crew: tasto destro sul server, Copia ID server |
| `DISCORD_WEBHOOK` | l'indirizzo del webhook del canale (punto 3) |
| `SITO` | l'indirizzo dell'altro sito, senza cartella: `https://filytrav.github.io` |

Client Secret, `BISCA_CHIAVE` e webhook si scrivono solo nelle impostazioni di Cloudflare, mai nel codice o in chat.

## 2. L'app su Discord

1. Discord: Impostazioni, Avanzate, accendere **Modalità sviluppatore**.
2. https://discord.com/developers/applications: **New Application**, nome "La Bisca dei Negletti", icona `public/brand/negletti-512.png`.
3. **Installation**: accendere *User Install* e *Guild Install*.
4. **OAuth2**, Redirects: `https://127.0.0.1` (serve alla chiamata), l'indirizzo di Cloudflare con la barra finale e quello del sito, `https://filytrav.github.io/Bisca-Negletti/`. Devono essere identici a quelli che si aprono nel browser.
5. **Activities, Settings**: accendere **Enable Activities**, con telefoni compresi (iOS e Android).
6. **Activities, URL Mappings**:

| Prefisso | Indirizzo |
| --- | --- |
| `/` | il dominio di Cloudflare, per esempio `bisca.pages.dev` |
| `/fb-accesso` | `identitytoolkit.googleapis.com` |
| `/fb-token` | `securetoken.googleapis.com` |
| `/fb-profili` | `firestore.googleapis.com` |
| `/fb-stanze/{server}` | `{server}.europe-west1.firebasedatabase.app` |

7. **Teams**: creare una squadra, spostarci l'app e invitare chi della crew deve aprirla. Finché Discord non verifica l'app, l'attività la aprono solo il proprietario e la squadra.

## 3. Il canale dei risultati

Nel server della crew: ingranaggio del canale, Integrazioni, Webhook, Nuovo webhook, **Copia URL webhook**. Va in `DISCORD_WEBHOOK`.

## 4. Da provare dal vivo

- Entrare in un canale vocale, aprire le attività e scegliere la Bisca. In due: "Siediti" deve portare nella stessa stanza.
- Da telefono e da computer.
- Finire una partita e guardare il canale.
- Entrare con Discord dal sito, uscire e rientrare.
- Stato dall'app per Windows: con un'app non ancora verificata Discord potrebbe mostrarlo solo alla squadra.

## Prove sul proprio computer

I comandi sono in testa a `strumenti/discord/prova.mjs`.

Fonti: https://docs.discord.com/developers/activities/building-an-activity e https://docs.discord.com/developers/activities/development-guides/networking
