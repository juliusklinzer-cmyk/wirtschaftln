'use client';

import { netzSicher } from '@/lib/senden';
import { useState } from 'react';
import { Button } from '@/components/ds';
import { ErledigenPunkt } from '@/components/domain/ZuErledigen';

/**
 * Kassenwart-Wahlergebnis eintragen (nur Admin & Präsident): kein Amts-Dropdown
 * mehr, es gibt nur das eine wählbare Amt. Schließt sich nach dem Speichern
 * und meldet Erfolg; alle Spezln kriegen Push + Mail.
 */
export function AmtZuweisen({
  mitglieder,
  action,
}: {
  mitglieder: Array<{ id: string; name: string }>;
  action: (formData: FormData) => Promise<void>;
}) {
  const [offen, setOffen] = useState(false);
  const [erfolg, setErfolg] = useState(false);

  const speichern = netzSicher(async (formData: FormData) => {
    await action(formData);
    setOffen(false);
    setErfolg(true);
  });

  return (
    <ErledigenPunkt
      titel="Kassenwart eintragen"
      unter={erfolg && !offen ? 'Eingetragen, alle Spezln wissen Bescheid.' : 'Ergebnis eurer Wahl'}
      offen={offen}
      onOffen={(o) => { setOffen(o); if (o) setErfolg(false); }}
    >
          <form action={speichern} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--ink-700)', marginBottom: 6 }}>
                Wen hat der Stammtisch gewählt?
              </label>
              <select
                name="memberId"
                style={{
                  width: '100%', padding: '12px 14px', border: '1.5px solid var(--ink-200)',
                  borderRadius: 'var(--r-md)', fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 500,
                  color: 'var(--ink-900)', background: 'var(--weiss)',
                }}
              >
                {mitglieder.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" fullWidth>
              Kassenwart eintragen
            </Button>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-500)' }}>
              Alle Spezln bekommen eine Push-Nachricht und eine Mail.
            </div>
          </form>
    </ErledigenPunkt>
  );
}
