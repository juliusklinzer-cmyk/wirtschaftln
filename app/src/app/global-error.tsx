'use client';

import { FehlerSeite } from '@/components/shell/FehlerSeite';

/** Fehler im Wurzel-Layout: braucht eigenes html und body, die Farben kommen aus den Ersatzwerten. */
export default function GlobalerFehler() {
  return (
    <html lang="de">
      <body style={{ margin: 0 }}>
        <FehlerSeite />
      </body>
    </html>
  );
}
