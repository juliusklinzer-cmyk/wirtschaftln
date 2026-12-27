/**
 * Eine Zeile in der Einstellungs-Karte: Titel, Untertitel, rechts ein Schalter
 * oder Pfeil. Ruhige Form ohne Icon-Kachel (Aufräumen Runde 3).
 */
export function EinstellungZeile({ titel, unter, rechts, onClick, letzte = false }: { titel: string; unter?: string; rechts?: React.ReactNode; onClick?: () => void; letzte?: boolean }) {
  return (
    <div onClick={onClick} role={onClick ? 'button' : undefined} className={onClick ? 'wn-press' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 58, padding: '10px 0', boxSizing: 'border-box', borderBottom: letzte ? 'none' : '1px solid var(--ink-50)', cursor: onClick ? 'pointer' : 'default' }}>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--ink-900)' }}>{titel}</span>
        {unter && <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35, color: 'var(--ink-500)' }}>{unter}</span>}
      </div>
      {rechts}
    </div>
  );
}
