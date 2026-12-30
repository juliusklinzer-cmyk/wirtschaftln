'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Avatar, Icon } from '@/components/ds';
import { Klappe } from '@/components/domain/ZuErledigen';
import { KLAPPE_AUF, meldeAuf, type KlappeAufEvent } from '@/lib/eine-offen';

export type KassenBeitrag = { id: string; name: string; photoUrl: string | null; verein: string | null; betrag: string; anteil: number };
export type KassenZielAnzeige = { name: string; betrag: string; anteil: number; erreicht: boolean };

/** Fortschritt zum Kassenziel als Ring, die Prozentzahl in der Mitte. */
function ZielRing({ anteil, groesse = 78 }: { anteil: number; groesse?: number }) {
  const dicke = 7;
  const r = (groesse - dicke) / 2;
  const umfang = 2 * Math.PI * r;
  const prozent = Math.round(anteil * 100);
  return (
    <span role="img" aria-label={`${prozent} Prozent vom Ziel`} style={{ position: 'relative', flex: 'none', width: groesse, height: groesse, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={groesse} height={groesse} viewBox={`0 0 ${groesse} ${groesse}`} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }} aria-hidden>
        <circle cx={groesse / 2} cy={groesse / 2} r={r} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={dicke} />
        <circle cx={groesse / 2} cy={groesse / 2} r={r} fill="none" stroke="var(--gold)" strokeWidth={dicke} strokeLinecap="round" strokeDasharray={umfang} strokeDashoffset={umfang * (1 - Math.max(0.001, anteil))} />
      </svg>
      <span className="wn-tnum wn-zahl" style={{ fontSize: groesse * 0.26, fontWeight: 800, color: 'var(--pergament)' }}>{prozent}<span style={{ fontSize: '0.6em', marginLeft: 1 }}>%</span></span>
    </span>
  );
}

/**
 * Kassenstand-Karte (30.12.2026): ruhige Zahl statt fettem Gold. Mit einem Kassenziel
 * („Reise nach Schottland“) steht der Fortschritt als Ring daneben, aufgeklappt
 * zeigt die Karte, wer wie viel beigetragen hat.
 */
export function KassenStand({ stand, unter, rechtsOben, ziel, beitraege, children }: {
  stand: string;
  unter?: React.ReactNode;
  rechtsOben?: React.ReactNode;
  ziel: KassenZielAnzeige | null;
  beitraege: KassenBeitrag[];
  children?: React.ReactNode;
}) {
  const [offen, setOffen] = useState(false);
  const wurzel = useRef<HTMLDivElement>(null);
  const id = useId();
  const klappbar = !!ziel && beitraege.length > 0;

  useEffect(() => {
    if (!offen) return;
    const zu = (e: Event) => {
      const el = (e as KlappeAufEvent).detail?.el;
      if (el && wurzel.current?.contains(el)) return;
      setOffen(false);
    };
    window.addEventListener(KLAPPE_AUF, zu);
    return () => window.removeEventListener(KLAPPE_AUF, zu);
  }, [offen]);

  const schalten = (knopf: Element) => {
    const neu = !offen;
    setOffen(neu);
    if (neu) meldeAuf(knopf);
  };

  const kopf = (
    <>
      <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(246,240,226,0.7)' }}>Kassenstand</span>
        {rechtsOben}
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="wn-tnum wn-zahl" style={{ fontSize: 'clamp(28px, 10vw, 38px)', fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.02em', overflowWrap: 'anywhere', color: 'var(--pergament)' }}>{stand}</span>
          {ziel && (
            <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.35, color: 'var(--pergament)' }}>
              {ziel.erreicht ? `Ziel erreicht: ${ziel.name}` : `von ${ziel.betrag} für ${ziel.name}`}
            </span>
          )}
          {unter && <span className="wn-tnum" style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: 'rgba(246,240,226,0.7)' }}>{unter}</span>}
        </span>
        {ziel && <ZielRing anteil={ziel.anteil} />}
      </span>
      {klappbar && (
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'rgba(246,240,226,0.85)' }}>
          Wer hat wie viel beigetragen
          <span className="wn-todo-pfeil" data-offen={offen ? 'true' : 'false'} style={{ display: 'inline-flex' }}><Icon name="chevron" size={14} /></span>
        </span>
      )}
    </>
  );
  const kopfStil: React.CSSProperties = { width: '100%', padding: 18, display: 'flex', flexDirection: 'column', gap: 10, border: 'none', background: 'none', color: 'inherit', textAlign: 'left', fontFamily: 'var(--font-ui)', WebkitTapHighlightColor: 'transparent' };

  return (
    <div ref={wurzel} style={{ borderRadius: 22, background: 'radial-gradient(120% 90% at 50% 20%, #1B4C8A 0%, #0C2B5A 55%, #07193A 100%)', color: 'var(--pergament)', overflow: 'hidden', boxShadow: 'var(--sh-lg)' }}>
      <div className="wn-raute wn-raute--sm" style={{ height: 8 }} />
      {klappbar ? (
        <button type="button" className="wn-press" aria-expanded={offen} aria-controls={id} onClick={(e) => schalten(e.currentTarget)} style={{ ...kopfStil, cursor: 'pointer' }}>{kopf}</button>
      ) : (
        <div style={kopfStil}>{kopf}</div>
      )}
      {klappbar && (
        <Klappe id={id} offen={offen} innen={{ padding: '0 18px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {beitraege.map((b) => (
            <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar src={b.photoUrl} name={b.name} size={28} verein={b.verein} />
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14, fontWeight: 700 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.name}</span>
                  <span className="wn-tnum wn-zahl" style={{ flex: 'none' }}>{b.betrag}</span>
                </div>
                <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.14)' }}>
                  <div style={{ width: `${Math.max(2, Math.round(b.anteil * 100))}%`, height: '100%', borderRadius: 2, background: 'var(--gold)' }} />
                </div>
              </div>
            </div>
          ))}
          <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.4, color: 'rgba(246,240,226,0.65)' }}>Strafen, Spenden und Einzahlungen zusammen.</span>
        </Klappe>
      )}
      {children && <div style={{ padding: '0 18px 18px' }}>{children}</div>}
    </div>
  );
}
