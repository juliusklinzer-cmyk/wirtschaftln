
import { BeerStein } from '@phosphor-icons/react/dist/ssr/BeerStein';
import { BeerBottle } from '@phosphor-icons/react/dist/ssr/BeerBottle';
import { BowlFood } from '@phosphor-icons/react/dist/ssr/BowlFood';
import { Tree } from '@phosphor-icons/react/dist/ssr/Tree';
import { HouseLine } from '@phosphor-icons/react/dist/ssr/HouseLine';
import { SoccerBall } from '@phosphor-icons/react/dist/ssr/SoccerBall';
import { MapPin } from '@phosphor-icons/react/dist/ssr/MapPin';
import { Cards } from '@phosphor-icons/react/dist/ssr/Cards';
import { bierLogo } from '@/lib/biersorten';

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
      <path d="M5.5 18.5c-1.6-1.6-1.4-4 .3-5.7l7-7c1.7-1.7 4.1-1.9 5.7-.3s1.4 4-.3 5.7l-7 7c-1.7 1.7-4.1 1.9-5.7.3z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4.6 19.4l-1.6 1.6M19.4 4.6L21 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9 14.5l5.5-5.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity=".5" />
    </svg>
  );
}

/**
 * Der Steckbrief eines Spezls (29.12.2026, zweite Fassung): oben der Spruch groß,
 * darunter Kacheln im Raster. Jede Kachel hat ein Bild (Brauerei-, Vereins-Logo
 * oder ein ruhiges Icon in Navy), den Begriff klein und den Wert fett. Eine
 * Schrift, eine Farbe, die Logos bringen das Leben. Zeigt nur, was ausgefüllt ist.
 */
export function Steckbrief({ daten, logos = true, mitHerkunft = true }: { daten: SteckbriefDaten; /** Brauerei-Logos (nur Gründer) */ logos?: boolean; /** Viertel als Kachel (im Profil steht's scho im Kopf) */ mitHerkunft?: boolean }) {
  if (steckbriefLeer(daten)) return null;
  const ikon = { size: 26, color: 'var(--navy)' };
  const felder: Array<{ icon: React.ReactNode; logo?: string | null; label: string; wert: string }> = [];
  if (mitHerkunft && daten.herkunft) felder.push({ icon: <MapPin {...ikon} />, label: 'Viertel', wert: daten.herkunft });
  if (daten.lieblingsbier) felder.push({ icon: <BeerStein {...ikon} />, logo: logos ? bierLogo(daten.lieblingsbier) : null, label: 'Helles', wert: daten.lieblingsbier });
  if (daten.lieblingsweissbier) felder.push({ icon: <BeerBottle {...ikon} />, logo: logos ? bierLogo(daten.lieblingsweissbier) : null, label: 'Weißbier', wert: daten.lieblingsweissbier });
  if (daten.verein === 'bayern' || daten.verein === 'sechzig') {
    felder.push({ icon: <SoccerBall {...ikon} />, logo: daten.verein === 'bayern' ? '/brand/vereine/fcb.png' : '/brand/vereine/1860.png', label: 'Verein', wert: daten.verein === 'bayern' ? 'FC Bayern' : 'TSV 1860' });
  } else if (daten.verein) {
    felder.push({ icon: <SoccerBall {...ikon} />, label: 'Verein', wert: daten.verein });
  }
  if (daten.leibspeise) felder.push({ icon: <BowlFood {...ikon} />, label: 'Leibspeise', wert: daten.leibspeise });
  if (daten.weisswuerste != null) felder.push({ icon: <span style={{ color: 'var(--navy)', display: 'inline-flex' }}><WeisswurstIcon size={26} /></span>, label: 'Weißwürste', wert: `${daten.weisswuerste} Stück` });
  if (daten.lieblingswirtshaus) felder.push({ icon: <HouseLine {...ikon} />, label: 'Wirtshaus', wert: daten.lieblingswirtshaus });
  if (daten.lieblingsbiergarten) felder.push({ icon: <Tree {...ikon} />, label: 'Biergarten', wert: daten.lieblingsbiergarten });
  if (daten.schafkopfer) felder.push({ icon: <Cards {...ikon} />, logo: '/brand/vereine/eichel.png', label: 'Schafkopf', wert: 'Spielt mit' });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '4px 0' }}>
      {daten.beschreibung && (
        <span style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.35, color: 'var(--navy)', overflowWrap: 'anywhere' }}>„{daten.beschreibung}“</span>
      )}
      {felder.length > 0 && (
        <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {felder.map((f, i) => (
            <div key={f.label} style={{ gridColumn: i === felder.length - 1 && felder.length % 2 ? '1 / -1' : undefined, display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, padding: '10px 12px', borderRadius: 'var(--r-md)', background: 'var(--ink-50)' }}>
              <span style={{ width: 34, height: 34, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                {f.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.logo} alt="" style={{ width: 34, height: 34, objectFit: 'contain' }} />
                ) : f.icon}
              </span>
              <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <dt style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-500)' }}>{f.label}</dt>
                <dd style={{ margin: 0, fontSize: 14, fontWeight: 800, lineHeight: 1.25, color: 'var(--ink-900)', overflowWrap: 'break-word', hyphens: 'auto' }} lang="de">{f.wert}</dd>
              </span>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
