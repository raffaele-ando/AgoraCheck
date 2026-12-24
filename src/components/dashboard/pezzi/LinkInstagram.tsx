/*
 * Il link da mettere nella storia. Stava accanto ai messaggi, dove non serve:
 * si copia quando si pubblica, e quindi abita nello Studio.
 */
import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { IcLink } from "../../ui/AcIcons";
import { LinkWidgetCard } from "../LinkWidgetCard";
import Finestra from "./Finestra";
import { BORDATO } from "./stili";

export default function LinkInstagram({ zona }: { zona?: any }) {
  const [aperto, setAperto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAperto(true)} className={BORDATO}>
        <IcLink className="w-4 h-4" />
        Link Instagram
      </button>
      <AnimatePresence>
        {aperto && (
          <Finestra
            nome="Link Instagram"
            onChiudi={() => setAperto(false)}
            sfondo="fixed inset-0 z-[999] bg-gray-900/60 flex items-end sm:items-center justify-center sm:p-4"
            className="w-full sm:max-w-md bg-white dark:bg-gray-800 rounded-t-2xl sm:rounded-2xl border border-gray-200 dark:border-gray-700 shadow-xl p-6"
          >
            <h2 className="text-[19px] font-bold text-gray-900 dark:text-gray-100">Link Instagram</h2>
            <p className="mt-1 mb-4 text-[13px] text-gray-600 dark:text-gray-400">
              Porta alla bacheca già sulla zona scelta. Tocca per copiare il link e la sua etichetta.
            </p>
            <LinkWidgetCard latestMessage={zona} />
            <button type="button" onClick={() => setAperto(false)} className={`${BORDATO} w-full mt-4`}>
              Chiudi
            </button>
          </Finestra>
        )}
      </AnimatePresence>
    </>
  );
}
