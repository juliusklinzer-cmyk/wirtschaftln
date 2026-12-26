import { startTransition, useCallback, useTransition, type FormEvent } from 'react';

/** Meldung, wenn eine Aktion den Server nicht erreicht (Flugmodus, Funkloch, Abbruch). */
export const KEIN_NETZ = 'Keine Verbindung. Deine Eingaben sind noch da, probier es gleich nochmal.';

/** Weiterleitungen und „nicht gefunden“ wirft Next als Fehler mit digest, die müssen durch. */
function nextSteuerung(e: unknown): boolean {
  const d = (e as { digest?: unknown } | null)?.digest;
  return typeof d === 'string' && d.startsWith('NEXT_');
}

/**
 * Server-Aktion für useActionState absichern (WIR-048): erreicht der Aufruf den
 * Server nicht, kommt statt des Fehlerbildschirms ein Zustand mit Meldung zurück.
 */
export function mitNetzFehler<S>(aktion: (prev: S, daten: FormData) => Promise<S>, beiFehler: (prev: S) => S) {
  return async (prev: S, daten: FormData): Promise<S> => {
    try {
      return await aktion(prev, daten);
    } catch (e) {
      if (nextSteuerung(e)) throw e;
      return beiFehler(prev);
    }
  };
}

/**
 * onSubmit statt <form action>: React leert ein Formular nach jeder Formular-Aktion,
 * auch wenn der Server einen Fehler meldet (WIR-052). So bleiben die Eingaben stehen.
 */
export function absenden(aktion: (daten: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const daten = new FormData(e.currentTarget);
    startTransition(() => aktion(daten));
  };
}

/** Zeigt den Hinweis unten am Bildschirm (NetzWaechter hört auf das Ereignis). */
export const NETZ_FEHLER_EREIGNIS = 'wn:netz-fehler';
export function meldeNetzFehler() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(NETZ_FEHLER_EREIGNIS));
}

/** Direkter Aufruf einer Server-Aktion (Knopf): true, wenn sie den Server erreicht hat. */
export async function versuchen(aufruf: () => Promise<unknown>): Promise<boolean> {
  try {
    await aufruf();
    return true;
  } catch (e) {
    if (nextSteuerung(e)) throw e;
    return false;
  }
}

/**
 * Hüllt einen Ablauf mit Server-Aktion ein (WIR-058): erreicht er den Server nicht,
 * kommt der Hinweis unten am Bildschirm statt des Fehlerbildschirms, und was auf
 * der Seite offen ist, bleibt stehen.
 */
export function netzSicher<A extends unknown[]>(ablauf: (...a: A) => unknown) {
  return async (...a: A): Promise<void> => {
    try {
      await ablauf(...a);
    } catch (e) {
      if (nextSteuerung(e)) throw e;
      meldeNetzFehler();
    }
  };
}

/** Wie useTransition, nur dass jeder Ablauf über netzSicher läuft. */
export function useSenden(): [boolean, (ablauf: () => unknown) => void] {
  const [laeuft, start] = useTransition();
  const starte = useCallback((ablauf: () => unknown) => start(netzSicher(ablauf)), [start]);
  return [laeuft, starte];
}
