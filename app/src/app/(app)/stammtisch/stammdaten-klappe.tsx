'use client';

import { useState } from 'react';
import { PencilSimple } from '@phosphor-icons/react/dist/ssr/PencilSimple';
import { CheckCircle } from '@phosphor-icons/react/dist/ssr/CheckCircle';
import { StammtischForm, type StammtischWerte } from './stammtisch-form';

/**
 * „Stammdaten bearbeiten“ auf „Unser Stammtisch“ (Präsident und Admin):
 * erst das Profil, mit dem Knopf klappt die Maske auf, nach dem Speichern
 * wieder zu, mit kurzer Erfolgsmeldung.
 */
export function StammdatenKlappe({ werte }: { werte: StammtischWerte }) {
  const [offen, setOffen] = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  if (offen) {
    return (
      <div style={{ background: 'var(--weiss)', borderRadius: 20, border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <StammtischForm werte={werte} onGespeichert={() => { setOffen(false); setGespeichert(true); }} />
        <button type="button" onClick={() => setOffen(false)} style={{ height: 44, border: 'none', background: 'none', color: 'var(--ink-500)', fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>Abbrechen</button>
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {gespeichert && (
        <span role="status" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 4px', fontSize: 13, fontWeight: 700, color: 'var(--ink-700)' }}>
          <CheckCircle size={16} weight="fill" />Gespeichert.
        </span>
      )}
      <button
        type="button"
        className="wn-press"
        onClick={() => { setGespeichert(false); setOffen(true); }}
        style={{ minHeight: 52, borderRadius: 14, border: '1.5px solid var(--ink-200)', background: 'var(--weiss)', color: 'var(--navy)', fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
      >
        <PencilSimple size={18} />
        Stammdaten bearbeiten
      </button>
    </div>
  );
}
