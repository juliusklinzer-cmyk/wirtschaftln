'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { KLAPPE_AUF, meldeAuf, type KlappeAufEvent } from '@/lib/eine-offen';
import { Icon } from '@/components/ds';
import { HoamTitel } from '@/components/domain/HoamTitel';

/**
 * Weiche Klappe (Aufräumen Dez. 2026): Höhe und Deckkraft laufen über CSS
 * (.wn-klapp in globals.css), der Inhalt bleibt eingehängt, damit Eingaben und
 * Erfolgsmeldungen beim Zuklappen nicht verloren gehen. Zugeklappt ist er
 * unsichtbar und nicht per Tastatur erreichbar.
 */
export function Klappe({ offen, id, className = '', innen, children }: { offen: boolean; id?: string; className?: string; innen?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <div id={id} className={`wn-klapp ${className}`} data-offen={offen ? 'true' : 'false'}>
      <div className="wn-klapp-innen">
        <div className="wn-klapp-inhalt" style={innen}>{children}</div>
      </div>
    </div>
  );
}

const zeileStil: React.CSSProperties = {
  flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, minHeight: 58, padding: '10px 16px',
  border: 'none', background: 'none', textAlign: 'left', textDecoration: 'none', color: 'inherit',
  fontFamily: 'var(--font-ui)', cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
};

/**
 * Eine Zeile unter „Zu erledigen“ auf Dahoam (ruhige Form, Runde 2): Titel fett,
 * höchstens eine kurze Unterzeile, rechts ein einziges stilles Element (Zahl,
 * Betrag oder ein Wort) und der Pfeil. Bewusst ohne Icon und ohne Farbflächen.
 * Mit `href` führt sie in den passenden Bereich, mit `children` klappt der
 * Inhalt direkt darunter auf, mit `onClick` löst sie die Sache gleich aus.
 *
 * `aktiv={false}` blendet die Zeile aus. War sie in dieser Ansicht schon da,
 * bleibt sie als „erledigt“ stehen, damit die Erfolgsmeldung im Inhalt nicht
 * mit verschwindet.
 */
export function ErledigenPunkt({
  titel, unter, zahl, rot = false, aktion, href, onClick, nachher = null, children, aktiv = true, erledigt = 'Erledigt', startOffen = false, gesperrt = false, offen: offenVonAussen, onOffen, ankerId,
}: {
  titel: string;
  unter?: React.ReactNode;
  /** Zahl oder Betrag rechts („2“, „4,00 €“), schlichter Text */
  zahl?: string | number;
  /** Betrag in Rot (Strafen) */
  rot?: boolean;
  /** Wort rechts statt Pfeil („Einschalten“) */
  aktion?: string;
  href?: string;
  onClick?: () => void;
  /** Steht rechts statt des Pfeils, außerhalb der Tippfläche (z. B. „Ausblenden“) */
  nachher?: React.ReactNode;
  children?: React.ReactNode;
  aktiv?: boolean;
  erledigt?: string;
  startOffen?: boolean;
  gesperrt?: boolean;
  /** Von außen gesteuert (Formulare, die sich nach dem Speichern selbst schließen) */
  offen?: boolean;
  onOffen?: (offen: boolean) => void;
  /** Sprungziel (#wackler) */
  ankerId?: string;
}) {
  const [offenSelbst, setOffenSelbst] = useState(startOffen);
  const offen = offenVonAussen ?? offenSelbst;
  const wurzel = useRef<HTMLDivElement>(null);
  const setOffen = (f: (o: boolean) => boolean) => { const neu = f(offen); setOffenSelbst(neu); onOffen?.(neu); if (neu) meldeAuf(wurzel.current); };
  const [war, setWar] = useState(aktiv);
  const id = useId();
  // Geht woanders eine Klappe auf, geht diese zu (außer die andere liegt in ihr drin)
  useEffect(() => {
    if (!offen) return;
    const zu = (e: Event) => {
      const el = (e as KlappeAufEvent).detail?.el;
      if (el && wurzel.current?.contains(el)) return;
      setOffenSelbst(false);
      onOffen?.(false);
    };
    window.addEventListener(KLAPPE_AUF, zu);
    return () => window.removeEventListener(KLAPPE_AUF, zu);
  }, [offen, onOffen]);
  if (aktiv && !war) setWar(true);
  if (!aktiv && !war) return null;
  const fertig = !aktiv;
  const klappbar = children != null && children !== false;

  const inhalt = (
    <>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.25, color: 'var(--ink-900)' }}>{titel}</span>
        {(fertig || unter) && (
          <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35, color: 'var(--ink-500)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{fertig ? erledigt : unter}</span>
        )}
      </span>
      {!fertig && zahl != null && (
        <span className="wn-tnum wn-zahl" style={{ flex: 'none', fontSize: 14, fontWeight: 700, color: rot ? 'var(--strafe)' : 'var(--ink-500)', whiteSpace: 'nowrap' }}>{zahl}</span>
      )}
      {aktion ? (
        <span style={{ flex: 'none', fontSize: 14, fontWeight: 800, color: 'var(--navy)', whiteSpace: 'nowrap', opacity: gesperrt ? 0.6 : 1 }}>{aktion}</span>
      ) : nachher ? null : (
        <span className="wn-todo-pfeil" data-offen={klappbar && offen ? 'true' : 'false'} style={{ flex: 'none', display: 'inline-flex', color: 'var(--ink-300)' }}>
          <Icon name="chevron" size={16} />
        </span>
      )}
    </>
  );

  return (
    <div ref={wurzel} className="wn-todo-punkt" id={ankerId} style={ankerId ? { scrollMarginTop: 12 } : undefined}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        {href && !klappbar ? (
          <Link href={href} className="wn-press" style={zeileStil}>{inhalt}</Link>
        ) : (
          <button
            type="button"
            className="wn-press"
            disabled={gesperrt}
            aria-expanded={klappbar ? offen : undefined}
            aria-controls={klappbar ? id : undefined}
            onClick={klappbar ? () => setOffen((o) => !o) : onClick}
            style={zeileStil}
          >
            {inhalt}
          </button>
        )}
        {nachher}
      </div>
      {klappbar && <Klappe id={id} offen={offen} innen={{ padding: '2px 12px 14px' }}>{children}</Klappe>}
    </div>
  );
}

/**
 * „Zu erledigen“ auf Dahoam: alles, was auf dich wartet, als eine Karte mit
 * Zeilen. Steht keine Zeile drin, blendet sich der ganze Block aus
 * (.wn-todo in globals.css), auch wenn eine Zeile erst im Browser entscheidet,
 * ob sie erscheint (App aufs Handy, Benachrichtigungen).
 */
export function ZuErledigen({ children }: { children: React.ReactNode }) {
  return (
    <section className="wn-todo" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <HoamTitel>Zu erledigen</HoamTitel>
      <div className="wn-todo-karte">{children}</div>
    </section>
  );
}
