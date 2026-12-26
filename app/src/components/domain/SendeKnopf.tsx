'use client';

import { useFormStatus } from 'react-dom';

/**
 * Absende-Knopf für Formulare mit Server-Aktion: sperrt sich, solang die Aktion
 * läuft, damit ein Doppelklick nicht zweimal anlegt (WIR-050).
 */
export function SendeKnopf({ children, wartend = 'Moment …', style, className = 'wn-press' }: { children: React.ReactNode; wartend?: string; style?: React.CSSProperties; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className} style={{ ...style, opacity: pending ? 0.7 : style?.opacity, cursor: pending ? 'default' : style?.cursor }}>
      {pending ? wartend : children}
    </button>
  );
}
