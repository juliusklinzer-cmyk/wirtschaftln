'use client';

import { FehlerSeite } from '@/components/shell/FehlerSeite';

/** Fehler in einer App-Seite: Kopf und Tab-Leiste bleiben stehen. */
export default function AppFehler() {
  return <FehlerSeite voll={false} />;
}
