import Link from 'next/link';

export const metadata = { title: 'Seite nicht gefunden · Wirtschaftln' };

/** Falsche Adresse (WIR-048): statt der englischen Standardseite. */
export default function NichtGefunden() {
  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'var(--grad-navy)' }}>
      <div style={{ maxWidth: 420, width: '100%', background: 'var(--weiss)', borderRadius: 24, padding: '24px 22px', boxShadow: '0 10px 40px rgba(7,25,58,0.35)', textAlign: 'center' }}>
        <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--ink-900)', marginBottom: 6 }}>Die Seite gibt es nicht</div>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink-500)', lineHeight: 1.5, marginBottom: 18 }}>
          Der Link ist falsch oder die Seite ist umgezogen.
        </div>
        <Link
          href="/"
          className="wn-press"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 52, borderRadius: 14, background: 'var(--grad-gold)', boxShadow: 'var(--sh-gold)', fontSize: 16, fontWeight: 800, color: 'var(--navy-900)', textDecoration: 'none' }}
        >
          Zur Startseite
        </Link>
      </div>
    </div>
  );
}
