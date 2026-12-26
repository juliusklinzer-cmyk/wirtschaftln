'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { NETZ_FEHLER_EREIGNIS } from '@/lib/senden';

/**
 * Wacht übers Netz (WIR-048, WIR-053):
 * - Ohne Verbindung wird kein Formular abgeschickt. Sonst wirft die Server-Aktion
 *   einen Fehler und die Eingaben samt Foto sind weg. Stattdessen kommt ein Hinweis.
 * - Kommt man in die App zurück (anderer Tab, Handy entsperrt), holt sie den
 *   Stand frisch vom Server, höchstens einmal je halbe Minute. So sieht ein
 *   zweites Gerät den verschobenen Termin, und eine abgelaufene Sitzung landet
 *   gleich bei der Anmeldung.
 */
export function NetzWaechter() {
  const router = useRouter();
  const [hinweis, setHinweis] = useState<string | null>(null);
  const zuletzt = useRef(Date.now());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const zeigen = (text: string) => {
      setHinweis(text);
      clearTimeout(timer);
      timer = setTimeout(() => setHinweis(null), 5000);
    };
    // Eine Aktion hat den Server nicht erreicht (netzSicher in lib/senden.ts)
    const fehlgeschlagen = () =>
      zeigen(navigator.onLine ? 'Das hat grad nicht geklappt. Probier es gleich nochmal.' : 'Keine Verbindung. Probier es gleich nochmal.');
    const beimSenden = (e: Event) => {
      if (navigator.onLine) return;
      e.preventDefault();
      e.stopPropagation();
      zeigen('Keine Verbindung. Deine Eingaben sind noch da, probier es gleich nochmal.');
    };
    const online = () => setHinweis(null);
    const sichtbar = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      if (Date.now() - zuletzt.current < 30_000) return;
      // Wer gerade tippt, wird nicht gestört
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return;
      zuletzt.current = Date.now();
      router.refresh();
    };
    // capture am document: läuft vor Reacts eigenem Absenden
    document.addEventListener('submit', beimSenden, true);
    window.addEventListener('online', online);
    window.addEventListener(NETZ_FEHLER_EREIGNIS, fehlgeschlagen);
    document.addEventListener('visibilitychange', sichtbar);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('submit', beimSenden, true);
      window.removeEventListener('online', online);
      window.removeEventListener(NETZ_FEHLER_EREIGNIS, fehlgeschlagen);
      document.removeEventListener('visibilitychange', sichtbar);
    };
  }, [router]);

  if (!hinweis) return null;
  return (
    <div
      role="alert"
      style={{
        position: 'fixed', left: 16, right: 16, bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))', zIndex: 200,
        maxWidth: 420, margin: '0 auto', padding: '12px 16px', borderRadius: 14,
        background: 'var(--navy-900)', color: '#fff', boxShadow: '0 10px 30px rgba(7,25,58,0.4)',
        fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: 700, lineHeight: 1.4, textAlign: 'center',
      }}
    >
      {hinweis}
    </div>
  );
}
