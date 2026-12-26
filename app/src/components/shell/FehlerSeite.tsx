'use client';

import { useEffect, useState } from 'react';

/**
 * Fehlerbildschirm der App (WIR-048): statt der englischen Standardseite von
 * Next. Ohne Netz sagt er das auch so, sonst ist meistens die Seite über ein
 * Update hinweg offen geblieben, dann hilft neu laden.
 */
export function FehlerSeite({ voll = true }: { voll?: boolean }) {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const lesen = () => setOffline(!navigator.onLine);
    lesen();
    window.addEventListener('online', lesen);
    window.addEventListener('offline', lesen);
    return () => {
      window.removeEventListener('online', lesen);
      window.removeEventListener('offline', lesen);
    };
  }, []);
  return (
    <div style={{ minHeight: voll ? '100dvh' : '60dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: voll ? 'var(--grad-navy, #07193A)' : 'transparent' }}>
      <div style={{ maxWidth: 420, width: '100%', background: 'var(--weiss, #fff)', borderRadius: 24, padding: '24px 22px', boxShadow: '0 10px 40px rgba(7,25,58,0.25)', textAlign: 'center', fontFamily: 'var(--font-ui, system-ui, sans-serif)' }}>
        <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--ink-900, #14213D)', marginBottom: 6 }}>
          {offline ? 'Keine Verbindung' : 'Da ist was schiefgelaufen'}
        </div>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink-500, #5B6478)', lineHeight: 1.5, marginBottom: 18 }}>
          {offline
            ? 'Du hast gerade kein Netz. Sobald du wieder Empfang hast, lädst du die Seite neu.'
            : 'Meistens war die Seite nur zu lang offen und es gab inzwischen ein Update. Einmal neu laden, dann geht es wieder.'}
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ width: '100%', minHeight: 52, borderRadius: 14, border: 'none', cursor: 'pointer', background: 'var(--grad-gold, #D9B35A)', boxShadow: 'var(--sh-gold, none)', fontFamily: 'inherit', fontSize: 16, fontWeight: 800, color: 'var(--navy-900, #07193A)' }}
        >
          Seite neu laden
        </button>
      </div>
    </div>
  );
}
