'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/ds';
import { HoamTitel } from '@/components/domain/HoamTitel';
import { Klappe } from '@/components/domain/ZuErledigen';

const kachelStil: React.CSSProperties = {
  minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: '13px 14px 14px', boxSizing: 'border-box',
  background: 'var(--weiss)', border: '1px solid var(--ink-100)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--sh-xs)',
  textAlign: 'left', textDecoration: 'none', color: 'inherit', fontFamily: 'var(--font-ui)', cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
};

function KachelInhalt({ eyebrow, zahl, vor, nach, zahlFarbe = 'var(--navy)', zeile, zeileFarbe = 'var(--ink-500)', pfeil }: {
  eyebrow: string; zahl: string; vor?: string; nach?: string; zahlFarbe?: string; zeile: string; zeileFarbe?: string; pfeil: React.ReactNode;
}) {
  return (
    <>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span style={{ minWidth: 0, fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--ink-500)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{eyebrow}</span>
        {pfeil}
      </span>
      <span className="wn-tnum wn-kachel-zahl" style={{ fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em', color: zahlFarbe, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {vor && <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0, color: 'var(--ink-500)' }}>{vor} </span>}
        {zahl}
        {nach && <span style={{ fontSize: 13, letterSpacing: 0, color: 'var(--gold-700)' }}> {nach}</span>}
      </span>
      <span className="wn-tnum" style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.35, color: zeileFarbe, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{zeile}</span>
    </>
  );
}

const pfeilRechts = <Icon name="chevron" size={14} color="var(--ink-300)" style={{ flex: 'none' }} />;

export type UebersichtDaten = {
  stand: { platz: number; wp: number; serie: number };
  letzter: { wp: number; datum: string; wirtshaus: string } | null;
  kasse: { stand: string; offen: string | null };
  umfragen: { laufend: number; offen: number; beantwortet: number };
};

/**
 * „Übersicht“ auf Dahoam (Aufräumen Dez. 2026): vier Kacheln mit je einer
 * Kernzahl. „Dein Stand“ und „Kasse“ führen in ihren Tab, „Letzter Abend“ und
 * „Umfragen“ klappen die volle Karte unter dem Raster auf. Ab Tablet gibt es
 * die Kacheln nicht (Rang und Kasse stehen dort als Spalten), die beiden
 * Karten sind dann immer offen.
 */
export function DahoamUebersicht({ daten, letzter, umfragen }: { daten: UebersichtDaten; letzter: React.ReactNode; umfragen: React.ReactNode }) {
  const [offen, setOffen] = useState<'letzter' | 'umfragen' | null>(null);
  const idLetzter = useId();
  const idUmfragen = useId();
  const huelle = useRef<HTMLDivElement>(null);

  // Nach dem Aufklappen die Karte ins Bild holen, sie steht unter dem Raster
  useEffect(() => {
    if (!offen) return;
    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => {
      huelle.current?.querySelector('[data-offen="true"]')?.scrollIntoView({ block: 'nearest', behavior: ruhig ? 'auto' : 'smooth' });
    }, 300);
    return () => window.clearTimeout(t);
  }, [offen]);

  const { stand, kasse } = daten;
  const klappPfeil = (an: boolean) => (
    <span className="wn-kachel-pfeil" data-offen={an ? 'true' : 'false'} style={{ flex: 'none', display: 'inline-flex', color: an ? 'var(--muc-blau)' : 'var(--ink-300)' }}>
      <Icon name="chevron" size={14} />
    </span>
  );
  const u = daten.umfragen;

  return (
    <section className="wn-uebersicht">
      <div className="wn-nur-handy" style={{ marginBottom: 12 }}><HoamTitel>Übersicht</HoamTitel></div>
      <div className="wn-nur-handy" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
        <Link href="/spezln" className="wn-press" style={kachelStil}>
          <KachelInhalt
            eyebrow="Dein Stand"
            vor={stand.platz > 0 ? 'Platz' : undefined}
            zahl={stand.platz > 0 ? String(stand.platz) : '–'}
            zeile={stand.platz > 0 ? `${stand.wp} WP${stand.serie > 1 ? ` · ${stand.serie}er-Serie` : ''}` : 'Noch keine WP'}
            pfeil={pfeilRechts}
          />
        </Link>
        {daten.letzter ? (
          <button type="button" className="wn-press" aria-expanded={offen === 'letzter'} aria-controls={idLetzter} onClick={() => setOffen((o) => (o === 'letzter' ? null : 'letzter'))} style={kachelStil}>
            <KachelInhalt
              eyebrow="Letzter Abend"
              zahl={`${daten.letzter.wp >= 0 ? '+' : '−'}${Math.abs(daten.letzter.wp)}`}
              nach="WP"
              zahlFarbe={daten.letzter.wp >= 0 ? 'var(--muc-blau)' : 'var(--strafe)'}
              zeile={`${daten.letzter.datum} · ${daten.letzter.wirtshaus}`}
              pfeil={klappPfeil(offen === 'letzter')}
            />
          </button>
        ) : (
          <Link href="/termin" className="wn-press" style={kachelStil}>
            <KachelInhalt eyebrow="Letzter Abend" zahl="–" zeile="Noch kein Stammtisch" pfeil={pfeilRechts} />
          </Link>
        )}
        <Link href="/kasse" className="wn-press" style={kachelStil}>
          <KachelInhalt
            eyebrow="Kasse"
            zahl={kasse.stand}
            zeile={kasse.offen ? `Bei dir offen: ${kasse.offen}` : 'Bei dir ist nichts offen'}
            zeileFarbe={kasse.offen ? 'var(--strafe)' : 'var(--ink-500)'}
            pfeil={pfeilRechts}
          />
        </Link>
        <button type="button" className="wn-press" aria-expanded={offen === 'umfragen'} aria-controls={idUmfragen} onClick={() => setOffen((o) => (o === 'umfragen' ? null : 'umfragen'))} style={kachelStil}>
          <KachelInhalt
            eyebrow="Umfragen"
            zahl={String(u.laufend)}
            nach={u.laufend > 0 ? 'laufend' : undefined}
            zeile={u.offen > 0 ? (u.offen === 1 ? 'Deine Stimme fehlt' : `${u.offen} warten auf dich`) : u.laufend > 0 ? `${u.beantwortet} beantwortet` : 'Neue starten'}
            zeileFarbe={u.offen > 0 ? 'var(--gold-700)' : 'var(--ink-500)'}
            pfeil={klappPfeil(offen === 'umfragen')}
          />
        </button>
      </div>
      <div ref={huelle} className="wn-uebersicht-klappen">
        {letzter && <Klappe id={idLetzter} className="wn-klapp--breit-offen" offen={offen === 'letzter'}>{letzter}</Klappe>}
        <Klappe id={idUmfragen} className="wn-klapp--breit-offen" offen={offen === 'umfragen'}>{umfragen}</Klappe>
      </div>
    </section>
  );
}
