# Cambiare testi, loghi ed eventi

## Senza toccare il codice

Dalla dashboard, in **Impostazioni**:

| Cosa | Dove |
|---|---|
| Il logo di ogni zona, il logo principale, l'icona del browser | Loghi |
| I riquadri degli eventi in bacheca | Eventi |
| Titolo, sottotitolo e link dei gruppi WhatsApp | Gruppi WhatsApp |
| Il testo del link nelle storie | Testo del link |

Le modifiche si vedono subito sul sito. Nel sottotitolo dei gruppi, `{zona}`
diventa «di PoliMi»: scrivi «Entra nel gruppo WhatsApp {zona}», senza «di».

## Nel codice

| Cosa | File |
|---|---|
| Titolo e descrizione del sito, anteprima quando si condivide il link | `index.html` e `public/manifest.webmanifest` |
| I testi della bacheca, con gli esempi nei campi | `src/bacheca/Schermata.tsx` |
| Gli errori quando si invia un messaggio | `src/bacheca/Bacheca.tsx` |
| Città e atenei | `src/dati/locations.ts` |
| I nomi usati ovunque nella dashboard | `src/dashboard/comune/parole.ts` |
| I modelli delle slide per Instagram | `src/studio/modelli/` |

Dopo aver cambiato un testo della dashboard, `scripts/banco/prove/parole.ts`
controlla che rispetti le regole di scrittura.

## Le icone sul telefono

`public/icon-192.png`, `icon-512.png` e `apple-touch-icon.png` nascono da
`public/icon-maskable.svg`. Cambia quello, poi lancia
`npx tsx scripts/generate-icons.ts`.

Non cambiare nome ai file in `public/`: chi ha aggiunto il sito alla schermata
del telefono li cerca lì.
