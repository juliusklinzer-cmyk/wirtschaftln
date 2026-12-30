'use client';

/**
 * Wirtschaftln, Segment (Redesign 13.10.2026)
 * Ruhiges Segment (Julius 30.12.2026: Navy mit Gold war zu dominant): helle Spur,
 * aktiver Eintrag weiß. Ansichts-Wahl auf Archiv und Rang. `aufKarte` = leicht durchscheinend über der Google-Karte.
 */
export function Segment<T extends string>({
  value,
  onChange,
  items,
  aufKarte = false,
}: {
  value: T;
  onChange: (v: T) => void;
  items: Array<{ value: T; label: string }>;
  aufKarte?: boolean;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${items.length}, minmax(min-content, 1fr))`, padding: 4, borderRadius: 14, background: aufKarte ? 'rgba(255,255,255,0.92)' : 'var(--ink-100)', boxShadow: aufKarte ? '0 4px 14px rgba(7,25,58,0.18)' : 'none', backdropFilter: aufKarte ? 'blur(4px)' : undefined }}>
      {items.map((it) => {
        const an = value === it.value;
        return (
          <button
            key={it.value}
            type="button"
            onClick={() => onChange(it.value)}
            aria-pressed={an}
            style={{ height: 38, borderRadius: 11, border: 'none', cursor: 'pointer', fontFamily: 'var(--font-ui)', minWidth: 0, padding: '0 4px', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: 'clamp(11px, 3.4vw, 13px)', fontWeight: an ? 800 : 700, background: an ? (aufKarte ? 'var(--navy)' : 'var(--weiss)') : 'transparent', color: an ? (aufKarte ? 'var(--weiss)' : 'var(--navy)') : 'var(--ink-500)', boxShadow: an && !aufKarte ? 'var(--sh-xs)' : 'none', transition: 'background 160ms var(--ease-standard), color 160ms var(--ease-standard)', whiteSpace: 'nowrap' }}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}
