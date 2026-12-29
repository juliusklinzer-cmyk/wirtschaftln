
export type SteckbriefDaten = {
  herkunft: string | null;
  lieblingsbier: string | null;
  lieblingsweissbier: string | null;
  leibspeise: string | null;
  lieblingsbiergarten: string | null;
  lieblingswirtshaus: string | null;
  verein: string | null;
  schafkopfer: boolean;
  /** Weißwürste normal, null = no ned festgelegt */
  weisswuerste?: number | null;
  beschreibung: string | null;
};

export function steckbriefLeer(d: SteckbriefDaten): boolean {
  return (
    !d.herkunft && !d.lieblingsbier && !d.lieblingsweissbier && !d.leibspeise &&
    !d.lieblingsbiergarten && !d.lieblingswirtshaus && !d.verein && !d.schafkopfer && !d.beschreibung && d.weisswuerste == null
  );
}

/** Weißwurst (eigene Grafik aus dem Design, Phosphor hat koa) */
export function WeisswurstIcon({ size = 21 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flex: 'none' }} aria-hidden>
      <path d="M5.5 18.5c-1.6-1.6-1.4-4 .3-5.7l7-7c1.7-1.7 4.1-1.9 5.7-.3s1.4 4-.3 5.7l-7 7c-1.7 1.7-4.1 1.9-5.7.3z" fill="#F6F0E2" stroke="#A6843E" strokeWidth="1.8" />
      <path d="M4.6 19.4l-1.6 1.6M19.4 4.6L21 3" stroke="#A6843E" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9 14.5l5.5-5.5" stroke="#A6843E" strokeWidth="1.2" strokeLinecap="round" opacity=".5" />
    </svg>
  );
}

/**
 * Der Steckbrief eines Spezls (überarbeitet 29.12.2026): oben der Spruch, darunter
 * ein ruhiges Raster aus Begriff und Wert. Keine Icons, keine Logos, eine Schrift.
 * Zeigt nur, was ausgefüllt ist.
 */
export function Steckbrief({ daten, mitHerkunft = true }: { daten: SteckbriefDaten; /** früher Brauerei-Logos, wird nicht mehr gezeigt */ logos?: boolean; /** Viertel als Feld (im Profil steht's scho im Kopf) */ mitHerkunft?: boolean }) {
  if (steckbriefLeer(daten)) return null;
  const felder: Array<{ label: string; wert: string }> = [];
  if (mitHerkunft && daten.herkunft) felder.push({ label: 'Viertel', wert: daten.herkunft });
  if (daten.lieblingsbier) felder.push({ label: 'Helles', wert: daten.lieblingsbier });
  if (daten.lieblingsweissbier) felder.push({ label: 'Weißbier', wert: daten.lieblingsweissbier });
  if (daten.leibspeise) felder.push({ label: 'Leibspeise', wert: daten.leibspeise });
  if (daten.weisswuerste != null) felder.push({ label: 'Weißwürste', wert: `${daten.weisswuerste} Stück` });
  if (daten.lieblingsbiergarten) felder.push({ label: 'Biergarten', wert: daten.lieblingsbiergarten });
  if (daten.lieblingswirtshaus) felder.push({ label: 'Wirtshaus', wert: daten.lieblingswirtshaus });
  if (daten.verein) felder.push({ label: 'Verein', wert: daten.verein === 'bayern' ? 'FC Bayern' : daten.verein === 'sechzig' ? 'TSV 1860' : daten.verein });
  if (daten.schafkopfer) felder.push({ label: 'Schafkopf', wert: 'Ja' });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '6px 0' }}>
      {daten.beschreibung && (
        <span style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.5, color: 'var(--ink-900)', overflowWrap: 'anywhere', paddingBottom: felder.length ? 14 : 0, borderBottom: felder.length ? '1px solid var(--ink-50)' : 'none' }}>„{daten.beschreibung}“</span>
      )}
      {felder.length > 0 && (
        <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px 16px' }}>
          {felder.map((f) => (
            <div key={f.label} style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <dt style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-500)' }}>{f.label}</dt>
              <dd style={{ margin: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.3, color: 'var(--ink-900)', overflowWrap: 'anywhere' }}>{f.wert}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
