'use client';

import { useState } from 'react';
import { Zeile, ZeilenKarte } from '@/components/ds';

/**
 * „Wer kommt?“ am Stammtisch-Abend (Redesign 1b): eine Zeile, solang die
 * Anmeldung no offen is. Antippen klappt die Abstimmung (und fürs Orga-Team
 * „Anmeldung schließen“) drunter auf.
 */
export function WerKommtKarte({ anzahl, children }: { anzahl: number; children: React.ReactNode }) {
  const [offen, setOffen] = useState(false);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <ZeilenKarte>
        <Zeile
          titel="Wer kommt?"
          untertitel="Anmeldung noch offen"
          chip={<span className="wn-tnum" style={{ flex: 'none', fontSize: 14, fontWeight: 700, color: 'var(--ink-500)' }}>{anzahl} dabei</span>}
          onClick={() => setOffen((o) => !o)}
          letzte
        />
      </ZeilenKarte>
      {offen && children}
    </div>
  );
}
