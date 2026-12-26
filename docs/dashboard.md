# Due disegni della dashboard, uno accanto all'altro

La dashboard esiste in due versioni che leggono e scrivono **gli stessi dati**.
Cambia solo come sono presentati, così si possono confrontare sugli stessi
messaggi reali senza migrare niente e senza rischiare niente.

## Come si passa dall'una all'altra

**Il modo semplice.** Dalla nuova: Impostazioni → Il tuo account → *Apri la
dashboard precedente*. Dalla precedente: il commutatore in basso a destra. La
scelta resta memorizzata nel browser.

**Il modo a prova di guasto.** Aggiungi `?ui=classic` all'indirizzo:

    https://agora.theproject.world/dashboard?ui=classic

Funziona anche se il disegno nuovo si rompe del tutto, perché la scelta viene
letta *prima* di disegnare qualunque cosa. `?ui=next` riporta al nuovo.

Se il disegno nuovo va in errore, compare comunque una schermata con il
pulsante «Apri la dashboard precedente»: non serve ricordarsi il parametro.

## I file

| File | Cosa contiene |
|---|---|
| `src/dashboard/Scelta.tsx` | solo il selettore: sceglie quale dei due mostrare |
| `src/classica/` | **il disegno precedente, congelato**, coi pannelli che usa solo lui. `DashboardClassic.tsx` è la copia fedele del file al commit `b7e4a87`: cambiano solo il nome della funzione e le righe `import`. Non va modificato |
| `src/dashboard/` | il disegno nuovo: una cartella per pagina, sopra `src/componenti/` (i mattoni), `src/messaggi/` (le regole) e `src/dati/` (cosa si legge e si scrive) |

Le due pagine sono caricate separatamente: si scarica solo quella che guardi.

## Com'è fatto il disegno nuovo

- **Il design system** sta in `src/componenti/`: i valori in `valori.css`, i componenti
  accanto. Ogni componente, in ogni stato, si vede in
  `scripts/banco/catalogo.html`; `scripts/banco/prove/sistema.ts` boccia misure
  e colori scritti altrove.
- **Cosa diventa un componente:** ciò che compare in tre o più punti con la
  stessa forma, ciò che fa qualcosa di suo, e i pezzi così lunghi che si
  capiscono meglio con un nome. Un titolo o un paragrafo restano HTML. I pezzi
  comuni sono in `src/componenti/Righe.tsx`, e `sistema.ts` boccia chi li ricopia.
- **Ogni lavoro ha un posto solo.** Home per orientarsi, Messaggi per decidere,
  Post per seguirli e finirli, Persone per sapere chi scrive.
- **Le prove** sono in `scripts/banco/prove/`: come si lanciano è scritto in
  cima a `banco.ts`.

## Come tornare indietro del tutto

`DashboardClassic.tsx` è autosufficiente. Per abbandonare il disegno nuovo
basta cambiare `DEFAULT_SKIN` in `src/dashboard/Scelta.tsx`, oppure eliminare
`src/dashboard/` e far puntare il selettore solo al precedente.
