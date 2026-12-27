'use client';

import { useEffect, useState } from 'react';
import { ErledigenPunkt } from '@/components/domain/ZuErledigen';

/**
 * Ein zusammengefasster Bereich auf „Unser Stammtisch“ (Kodex, Ämter, Strafen,
 * Rekorde): eine ruhige Zeile mit Kernzahl, der Inhalt klappt weich auf. Kommt
 * die Seite mit einem passenden Sprungziel (#pflichten, #neue-strafe), ist der
 * Bereich gleich offen.
 */
export function BereichZeile({ titel, unter, zahl, anker, sprung = [], children }: { titel: string; unter?: string; zahl?: string | number; anker: string; sprung?: string[]; children: React.ReactNode }) {
  const [offen, setOffen] = useState(false);
  useEffect(() => {
    const ziel = window.location.hash.slice(1);
    if (!ziel || (ziel !== anker && !sprung.includes(ziel))) return;
    setOffen(true);
    requestAnimationFrame(() => document.getElementById(anker)?.scrollIntoView({ block: 'start' }));
    // nur beim ersten Anzeigen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <ErledigenPunkt titel={titel} unter={unter} zahl={zahl} offen={offen} onOffen={setOffen} ankerId={anker}>
      {children}
    </ErledigenPunkt>
  );
}
