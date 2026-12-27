'use client';

import { useLayoutEffect, useRef } from 'react';

/** Seit dem Laden der App schon einmal gezeigt? (gilt bis zum nächsten vollen Laden) */
let gesehen = false;

/**
 * Gestaffeltes Einblenden nur beim ersten Erscheinen (WIR-062): die Seite trägt die
 * Klasse von Haus aus, damit sie schon im ersten Bild vom Server gilt. Kommt man
 * später per Tab wieder, nimmt dieser Baustein sie vor dem ersten Bild weg, dann
 * bleibt das kurze Überblenden.
 */
export function ErstesMal({ klasse }: { klasse: string }) {
  const erstes = useRef<boolean | null>(null);
  useLayoutEffect(() => {
    if (erstes.current === null) {
      erstes.current = !gesehen;
      gesehen = true;
    }
    if (!erstes.current) document.querySelectorAll('.' + klasse).forEach((el) => el.classList.remove(klasse));
  }, [klasse]);
  return null;
}
