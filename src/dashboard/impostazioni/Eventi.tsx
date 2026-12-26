import { CalendarDays, Plus, Trash2 } from "lucide-react";
import { Bottone, Campo, Interruttore, Riquadro, Tendina, Vuoto } from "../../componenti";
import {
  DEFAULT_EVENT_WIDGET_CONFIG,
  loadEventWidgetConfigFromDB,
  saveEventWidgetConfigToDB,
  type EventItemConfig,
  type EventWidgetConfig,
} from "../../dati/impostazioni";
import { nomeZona, ZONE } from "../comune/parole";
import { Salva, useSalvataggio } from "./Salva";

const leggi = async (): Promise<EventWidgetConfig> => {
  const c = await loadEventWidgetConfigFromDB();
  return c?.events ? c : { events: [] };
};
export default function Eventi() {
  const s = useSalvataggio<EventWidgetConfig>("eventi", DEFAULT_EVENT_WIDGET_CONFIG, leggi, saveEventWidgetConfigToDB);
  const { events } = s.valore;
  const metti = (e: EventItemConfig[]) => s.setValore({ ...s.valore, events: e });
  const cambia = (id: string, x: Partial<EventItemConfig>) =>
    metti(events.map((e) => (e.id === id ? { ...e, ...x } : e)));
  const dove = (z: string) => (z === "all" ? "Tutte le zone" : nomeZona(z));
  const aggiungi = (
    <Bottone
      icona={Plus}
      onClick={() =>
        metti([
          ...events,
          {
            id: Math.random().toString(36).substring(7),
            enabled: true,
            targetLocation: "all",
            title: "Nuovo evento",
            subtitle: "",
            date: "",
            url: "",
            icon: "🪩",
            backgroundImage: "",
          },
        ])
      }
    >
      Aggiungi un evento
    </Bottone>
  );
  return (
    <>
      {s.letto && events.length === 0 && (
        <Vuoto icona={CalendarDays} titolo="Nessun evento" azioni={aggiungi}>
          Gli eventi che aggiungi compaiono in cima alla bacheca.
        </Vuoto>
      )}
      {events.map((e) => (
        <Riquadro key={e.id} className="evento" data-evento={e.id}>
          <Interruttore
            nome={e.title || "Evento"}
            spiega={e.enabled ? "Visibile in bacheca." : "Nascosto."}
            acceso={e.enabled}
            onCambia={() => cambia(e.id, { enabled: !e.enabled })}
          />
          <Campo nome="Titolo" valore={e.title} onCambia={(title) => cambia(e.id, { title })} />
          <Campo nome="Sottotitolo" valore={e.subtitle} onCambia={(subtitle) => cambia(e.id, { subtitle })} />
          <div className="coppia">
            <Campo nome="Data" valore={e.date} onCambia={(date) => cambia(e.id, { date })} placeholder="17 marzo" />
            <Campo nome="Emoji" valore={e.icon} onCambia={(icon) => cambia(e.id, { icon })} />
          </div>
          <div className="campo">
            <span>Dove si vede</span>
            <Tendina
              piena
              nome="Dove si vede"
              valore={e.targetLocation}
              onCambia={(targetLocation) => cambia(e.id, { targetLocation })}
              detto={dove(e.targetLocation)}
            >
              <option value="all">Tutte le zone</option>
              {ZONE.map((z) => (
                <option key={z} value={z}>
                  {nomeZona(z)}
                </option>
              ))}
            </Tendina>
          </div>
          <Campo
            nome="Link"
            type="url"
            inputMode="url"
            valore={e.url}
            onCambia={(url) => cambia(e.id, { url })}
            placeholder="https://…"
          />
          <Campo
            nome="Indirizzo dell'immagine di sfondo"
            type="url"
            inputMode="url"
            valore={e.backgroundImage}
            onCambia={(backgroundImage) => cambia(e.id, { backgroundImage })}
            placeholder="https://…"
          />
          <Bottone icona={Trash2} onClick={() => metti(events.filter((x) => x.id !== e.id))}>
            Elimina l'evento
          </Bottone>
        </Riquadro>
      ))}
      {events.length > 0 && aggiungi}
      <Salva s={s} />
    </>
  );
}
