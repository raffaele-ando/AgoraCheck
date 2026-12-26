# Agorà

La bacheca di quartiere: spotted, sondaggi e messaggi della propria zona, per
le università italiane. Il sito pubblico è una pagina sola; dietro `/dashboard`
c'è l'area riservata per moderare i messaggi e configurare l'app.

Applicazione React + TypeScript, compilata con Vite, dati su Firestore.

## Avvio

Serve Node.js.

```bash
npm install
npm run dev        # server di sviluppo
npm run lint       # controllo dei tipi
npm test           # le prove delle regole
npm run formato    # manda a capo e allinea il codice
npm run controlli  # tutto cio' che GitHub controlla a ogni modifica
npm run build      # compilazione per la produzione
```

Le chiavi di Firebase hanno un valore predefinito pubblico in `src/firebase.ts`
— la configurazione web di Firebase non è un segreto, la protezione sono le
regole di sicurezza di Firestore — quindi il sito funziona senza impostare
nulla. Si possono comunque sovrascrivere con le variabili `VITE_FIREBASE_*`.

## Struttura

Una cartella per ogni parte del sito.

```
src/
  main.tsx, App.tsx    ingresso e rotte
  firebase.ts          Firebase (database CON NOME, non "(default)")
  index.css            palette, tema chiaro e scuro, animazioni condivise

  bacheca/             la pagina che vedono tutti: Schermata.tsx, e Bacheca.tsx che invia
  dashboard/           l'area riservata, una cartella per pagina
                       Accesso.tsx fa entrare, Scelta.tsx apre la nuova o la Classica
  classica/            la dashboard precedente, congelata
  sfondi/              i due strumenti coi tuoi sfondi, usati da tutte e due
  componenti/          i mattoni della dashboard: pulsanti, campi, righe, fogli
  studio/              le slide per Instagram: modelli, disegno, scaricamento

  messaggi/            le regole, senza schermate ne' database: stati, persone, post, statistiche
  dati/                tutto cio' che legge e scrive: messaggi, profili, impostazioni, atenei
  dispositivi/         il riconoscimento dei dispositivi

  marchio/             il logo e l'apertura animata
  orbite/              la pagina di /orbite/, che diventa HTML in compilazione
  video/               le due pagine video

public/                file serviti cosi' come sono: non cambiano nome
scripts/               strumenti da lanciare a mano: banco/ e' il banco di prova, immagini/ prepara
                       icone e loghi, migrate-field-names.ts serve ai backup
cloudflare/            il Worker che conserva l'identificativo e le immagini
docs/                  dashboard, testi e loghi, backup
legal/                 bozze di informativa e condizioni d'uso
design-archive/        i progetti originali di Orbite
```

### Le regole

**I dati non dipendono da chi li mostra.** `messaggi/` e `dati/` non importano
niente dalle schermate. Cosi' la bacheca, che legge solo i link di WhatsApp,
non si porta dietro la dashboard.

**Il nome dice cosa c'è dentro.** Cartelle in italiano, componenti con la
maiuscola, funzioni con la minuscola, la prova accanto al file che prova. Mai
due nomi uguali con maiuscole diverse nella stessa cartella: su Mac e Windows si
confondono.

**Niente che non serva.** `scripts/banco/prove/ordine.ts` segnala file, funzioni
e pacchetti che non usa nessuno, e cartelle che dipendono da quelle sbagliate.

**I file si spostano, i nomi dei dati no.** Vedi [docs/backup.md](docs/backup.md).

## Controlli

A ogni modifica GitHub lancia `npm run controlli`: formato, tipi, prove delle
regole, ordine, contratto dei dati e stile. Se qualcosa non va compare una croce
rossa sulla modifica. **Avvisa e basta**: Cloudflare pubblica per conto suo. Le
prove col browser si lanciano a mano: [docs/dashboard.md](docs/dashboard.md).

## Pubblicazione

Il sito `agora.theproject.world` lo pubblica **Cloudflare** a ogni modifica di
`main` (`wrangler.jsonc`). Sugli altri rami compila e basta. Da `main` parte
anche la copia su GitHub Pages (`.github/workflows/deploy-pages.yml`).
