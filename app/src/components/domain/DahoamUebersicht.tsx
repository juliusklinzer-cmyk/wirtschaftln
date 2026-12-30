'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/ds';
import { HoamTitel } from '@/components/domain/HoamTitel';
import { Klappe } from '@/components/domain/ZuErledigen';
import { SerienFlamme } from './SerienFlamme';
import { KLAPPE_AUF, meldeAuf, type KlappeAufEvent } from '@/lib/eine-offen';

const kachelStil: React.CSSProperties = {
  minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: '13px 14px 14px', boxSizing: 'border-box',
  background: 'var(--weiss)', border: '1px solid var(--ink-100)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--sh-xs)',
  textAlign: 'left', textDecoration: 'none', color: 'inherit', fontFamily: 'var(--font-ui)', cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
};

function KachelInhalt({ eyebrow, zahl, icon, vor, nach, zahlFarbe = 'var(--navy)', zeile, zeileFarbe = 'var(--ink-500)', pfeil }: {
  eyebrow: string; zahl: string; /** Icon direkt vor der Zahl (Serien-Flamme) */ icon?: React.ReactNode; vor?: string; nach?: string; zahlFarbe?: string; zeile?: React.ReactNode; zeileFarbe?: string; pfeil: React.ReactNode;
}) {
  return (
    <>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span style={{ minWidth: 0, fontSize: 'clamp(9.5px, 2.9vw, 11px)', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--ink-500)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{eyebrow}</span>
        {pfeil}
      </span>
      <span className="wn-tnum wn-zahl wn-kachel-zahl wn-zahl-rein" style={{ fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em', color: zahlFarbe, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {vor && <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0, color: 'var(--ink-500)' }}>{vor} </span>}
        {icon && <span style={{ display: 'inline-block', position: 'relative', width: 22, height: 0, marginRight: 6 }}><span style={{ position: 'absolute', left: 0, bottom: -2, display: 'inline-flex' }}>{icon}</span></span>}
        {zahl}
        {nach && <span style={{ fontSize: 13, letterSpacing: 0, opacity: 0.6 }}> {nach}</span>}
      </span>
      {/* Die Unterzeile hält ihren Platz, damit alle Kacheln gleich hoch sind */}
      <span className="wn-tnum" style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.35, minHeight: '1.35em', color: zeileFarbe, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{zeile}</span>
    </>
  );
}

const pfeilRechts = <Icon name="chevron" size={14} color="var(--ink-300)" style={{ flex: 'none' }} />;

export type UebersichtDaten = {
  serie: { laeuft: number; rekord: number };
  letzter: { wp: number; wirtshaus: string } | null;
  kasse: { stand: string; offen: string | null };
  umfragen: { laufend: number };
};

/**
 * „Übersicht“ auf Dahoam (Aufräumen Dez. 2026): vier Kacheln mit je einer
 * Kernzahl. „Deine Serie“ und „Kasse“ führen in ihren Tab, „Letzter Abend“ und
 * „Umfragen“ klappen die volle Karte unter dem Raster auf. Ab Tablet gibt es
 * die Kacheln nicht (Rang und Kasse stehen dort als Spalten), die beiden
 * Karten sind dann immer offen.
 */
export function DahoamUebersicht({ daten, letzter, umfragen }: { daten: UebersichtDaten; letzter: React.ReactNode; umfragen: React.ReactNode }) {
  const [offen, setOffen] = useState<'letzter' | 'umfragen' | null>(null);
  const idLetzter = useId();
  const idUmfragen = useId();
  const huelle = useRef<HTMLDivElement>(null);

  const wurzel = useRef<HTMLElement>(null);
  const schalten = (was: 'letzter' | 'umfragen', knopf: Element) => {
    const auf = offen !== was;
    setOffen(auf ? was : null);
    if (auf) meldeAuf(knopf);
  };
  // Geht woanders auf der Seite eine Klappe auf, gehen die Karten hier zu
  useEffect(() => {
    if (!offen) return;
    const zu = (e: Event) => {
      const el = (e as KlappeAufEvent).detail?.el;
      if (el && wurzel.current?.contains(el)) return;
      setOffen(null);
    };
    window.addEventListener(KLAPPE_AUF, zu);
    return () => window.removeEventListener(KLAPPE_AUF, zu);
  }, [offen]);

  // Nach dem Aufklappen die Karte ins Bild holen, sie steht unter dem Raster
  useEffect(() => {
    if (!offen) return;
    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => {
      huelle.current?.querySelector('[data-offen="true"]')?.scrollIntoView({ block: 'nearest', behavior: ruhig ? 'auto' : 'smooth' });
    }, 560);
    return () => window.clearTimeout(t);
  }, [offen]);

  const { serie, kasse } = daten;
  const klappPfeil = (an: boolean) => (
    <span className="wn-kachel-pfeil" data-offen={an ? 'true' : 'false'} style={{ flex: 'none', display: 'inline-flex', color: an ? 'var(--navy)' : 'var(--ink-300)' }}>
      <Icon name="chevron" size={14} />
    </span>
  );
  const u = daten.umfragen;

  return (
    <section ref={wurzel} className="wn-uebersicht">
      <div className="wn-nur-handy" style={{ marginBottom: 12 }}><HoamTitel>Übersicht</HoamTitel></div>
      <div className="wn-nur-handy" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
        <Link href="/spezln" className="wn-press" style={kachelStil}>
          <KachelInhalt
            eyebrow="Deine Serie"
            zahl={String(serie.laeuft)}
            icon={serie.laeuft > 0 ? <SerienFlamme size={22} /> : undefined}
            zeile={serie.rekord > 0 ? `Rekord ${serie.rekord}` : undefined}
            pfeil={pfeilRechts}
          />
        </Link>
        {daten.letzter ? (
          <button type="button" className="wn-press" aria-expanded={offen === 'letzter'} aria-controls={idLetzter} onClick={(e) => schalten('letzter', e.currentTarget)} style={kachelStil}>
            <KachelInhalt
              eyebrow="Letzter Abend"
              zahl={`${daten.letzter.wp >= 0 ? '+' : '−'}${Math.abs(daten.letzter.wp)}`}
              nach="WP"
              zeile={daten.letzter.wirtshaus}
              pfeil={klappPfeil(offen === 'letzter')}
            />
          </button>
        ) : (
          <Link href="/termin" className="wn-press" style={kachelStil}>
            <KachelInhalt eyebrow="Letzter Abend" zahl="–" pfeil={pfeilRechts} />
          </Link>
        )}
        <Link href="/kasse" className="wn-press" style={kachelStil}>
          <KachelInhalt
            eyebrow="Kasse"
            zahl={kasse.stand}
            zeile={kasse.offen ? `Bei dir offen: ${kasse.offen}` : undefined}
            zeileFarbe={kasse.offen ? 'var(--strafe)' : 'var(--ink-500)'}
            pfeil={pfeilRechts}
          />
        </Link>
        <button type="button" className="wn-press" aria-expanded={offen === 'umfragen'} aria-controls={idUmfragen} onClick={(e) => schalten('umfragen', e.currentTarget)} style={kachelStil}>
          <KachelInhalt
            eyebrow="Umfragen"
            zahl={String(u.laufend)}
            zeile={u.laufend > 0 ? 'laufend' : 'Neue starten'}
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
