'use client';

import { useEffect, useState } from 'react';
import { pushAbonnieren } from '@/app/(app)/termin/actions';
import { ErledigenPunkt } from '@/components/domain/ZuErledigen';

function base64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/**
 * Zeile unter „Zu erledigen“ auf Dahoam, solange das Gerät noch
 * keine Push-Benachrichtigungen abonniert hat. Verschwindet nach dem Einschalten.
 */
export function PushAktivieren() {
  const [zeigen, setZeigen] = useState(false);
  const [laeuft, setLaeuft] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission === 'denied') return;
    navigator.serviceWorker.ready.then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      if (!sub) setZeigen(true);
    });
  }, []);

  if (!zeigen) return null;

  const aktivieren = async () => {
    setLaeuft(true);
    try {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) return;
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64ToUint8Array(key).buffer as ArrayBuffer,
      });
      const json = sub.toJSON();
      await pushAbonnieren({ endpoint: sub.endpoint, keys: { p256dh: json.keys!.p256dh, auth: json.keys!.auth } });
      setZeigen(false);
    } catch {
      // Nutzer hat abgelehnt oder Browser mag nicht, Hinweis einfach stehen lassen
    } finally {
      setLaeuft(false);
    }
  };

  /* Dahoam, „Zu erledigen“: eine Zeile, Tipp schaltet ein */
  return (
    <ErledigenPunkt
      titel="Benachrichtigungen"
      unter="Sobald reserviert ist"
      aktion={laeuft ? 'Moment…' : 'Einschalten'}
      gesperrt={laeuft}
      onClick={aktivieren}
    />
  );
}
