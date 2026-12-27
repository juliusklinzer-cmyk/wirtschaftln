'use client';

import { Children, useId, useState } from 'react';
import { Klappe } from '@/components/domain/ZuErledigen';

/**
 * Lange Liste kurz halten (Aufräumen Runde 3): zeigt die ersten Einträge, der
 * Rest klappt weich auf. Die Kinder sind die Zeilen selbst.
 */
export function AlleAnzeigen({ children, zuerst = 5, wort = 'Alle anzeigen', innen, knopfStil }: { children: React.ReactNode; zuerst?: number; wort?: string; innen?: React.CSSProperties; knopfStil?: React.CSSProperties }) {
  const [offen, setOffen] = useState(false);
  const id = useId();
  const alle = Children.toArray(children);
  if (alle.length <= zuerst) return <>{alle}</>;
  return (
    <>
      {alle.slice(0, zuerst)}
      <Klappe id={id} offen={offen} innen={innen}>{alle.slice(zuerst)}</Klappe>
      <button
        type="button"
        className="wn-press wn-alle-knopf"
        aria-expanded={offen}
        aria-controls={id}
        onClick={() => setOffen((o) => !o)}
        style={knopfStil}
      >
        {offen ? 'Weniger anzeigen' : `${wort} (${alle.length})`}
      </button>
    </>
  );
}
