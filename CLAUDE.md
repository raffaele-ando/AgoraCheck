# Lavorare su Agorà

La struttura delle cartelle è in [README.md](README.md). Qui c'è quello che dal
codice non si capisce. Testi, commenti, commit e documenti si scrivono in italiano.

## Cosa non si tocca

- **`src/classica/` è congelata.** È il termine di paragone, e la via di ritorno se
  la dashboard nuova non funziona. Cambiano solo gli `import`, se un file si sposta.
- **`src/dispositivi/` e la parte tecnica di `src/bacheca/`.** Se cambia come si
  calcola l'impronta o come si legge il codice salvato, le persone già riconosciute
  sembrano nuove. Non si corregge al volo, nemmeno per ordine.
- **I nomi di dati, chiavi e indirizzi:** raccolte e campi di Firestore, memoria del
  browser, rotte, file in `public/`. Vivono anche nel database, nelle copie e nei
  telefoni: [docs/backup.md](docs/backup.md).
- **`firestore.rules`** non si pubblica da sola con il sito.

## Mai su GitHub

Copie del database (`_migration_backups/`), chiavi di servizio, `.env`: contengono
dati personali o danno accesso ai dati.

## Regole

- **I dati non dipendono dalle schermate.** `messaggi/`, `dati/`, `dispositivi/`,
  `componenti/`, `marchio/` e `studio/` non importano da `dashboard/`, `bacheca/`,
  `classica/` o `sfondi/`.
- **Prima di scrivere un componente**, guarda in `src/componenti/`. Misure e colori
  vengono da `valori.css`: [src/studio/SISTEMA.md](src/studio/SISTEMA.md).
- **Tutto in TypeScript**, senza `any`.
- **Nomi in italiano**, che dicono cosa c'è dentro. Mai due nomi uguali tranne che
  per una maiuscola.
- **Testi della dashboard:** frasi brevi, si dà del tu, niente gergo. Un messaggio
  finisce su Instagram come **post** o come **storia**. I testi della bacheca vanno
  bene così.
- **Grafica:** i post sono 1080×1440, «Spotted» è in Abril Fatface, le emoji sono solo
  quelle di Apple. Logo e arancione non cambiano.

## Prima di pubblicare

```bash
npm run formato      # mette a posto il formato
npm run controlli    # formato, tipi, prove, ordine, contratto, stile
```

Se hai toccato una schermata, lancia anche le prove col browser: usano la dashboard
vera con dati finti, e non toccano il database. Come si avviano è scritto in cima a
`scripts/banco/prove/banco.ts`. Guarda il risultato su telefono e su computer.

Una modifica su `main` va online da sola con Cloudflare, anche se i controlli
falliscono. Prova prima su un ramo. Sul progetto lavorano più sessioni: prima di
scrivere su `main`, guarda se è arrivato altro.
