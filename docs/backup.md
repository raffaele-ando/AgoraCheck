# Backup e ripristino

Le copie contengono dati personali: **mai su GitHub**. La cartella
`_migration_backups/` è già esclusa.

## I nomi che non si possono cambiare

Raccolte, campi, memoria del browser e indirizzi stanno anche fuori dal codice:
nel database, nelle copie, nei telefoni, nei link condivisi. L'elenco è in
`scripts/banco/prove/contratto.json`, e `contratto.ts` avvisa se uno cambia. I
file invece si possono spostare.

## Ripristini una copia di prima della rinomina dei campi

- **Dashboard nuova:** funziona subito. Legge anche i nomi vecchi, con le regole
  in `src/dati/nomiVecchi.ts`, e leggendo non scrive niente.
- **Dashboard Classica:** serve la migrazione, o non vede i dati tecnici, le
  unioni fatte a mano e le visite.

```bash
npm i --no-save firebase-admin
export GOOGLE_APPLICATION_CREDENTIALS=/percorso/chiave.json

npx tsx scripts/migrate-field-names.ts                          # anteprima, non scrive
npx tsx scripts/migrate-field-names.ts --apply --backup=copia.jsonl
npx tsx scripts/migrate-field-names.ts --restore=copia.jsonl    # torna indietro
```

Si può rilanciare: ciò che è già a posto viene saltato. La chiave si crea nella
console di Firebase e si revoca appena finito.

## Ripristini una copia automatica di Google

Google non sovrascrive il database: ne crea uno **nuovo**, con un altro nome.

1. Metti nel nuovo database le regole di `firestore.rules`: dalla console di
   Firebase, Firestore, scegli il database, Regole. Senza, il sito non legge o
   legge chiunque.
2. Di' al sito quale usare: `VITE_FIREBASE_DATABASE_ID` fra le variabili della
   compilazione, oppure `databaseId` in `src/firebase.ts`.
3. Rilancia la compilazione, entra nella dashboard e guarda un messaggio e una
   persona.

Gli account non sono nel database: chi entra con Google continua a entrare.
L'elenco di chi ha accesso invece sì (`admins`), e torna com'era nella copia.

## Torni a una versione vecchia del sito

I dati restano gli stessi. Una versione vecchia ignora i campi che non conosce,
senza cancellarli: per esempio `publishedAt` e `slideTesti`.
