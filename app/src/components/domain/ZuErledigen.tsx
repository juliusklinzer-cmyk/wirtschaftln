'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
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

type Ton = 'gold' | 'blau' | 'rot' | 'gruen';
const TON: Record<Ton, { bg: string; fg: string }> = {
  gold: { bg: 'var(--pergament)', fg: 'var(--gold-700)' },
  blau: { bg: 'var(--info-bg)', fg: 'var(--muc-blau)' },
  rot: { bg: 'var(--strafe-bg)', fg: 'var(--strafe)' },
  gruen: { bg: 'var(--erfolg-bg)', fg: 'var(--erfolg)' },
};

const zeileStil: React.CSSProperties = {
  flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, minHeight: 62, padding: '11px 14px',
  border: 'none', background: 'none', textAlign: 'left', textDecoration: 'none', color: 'inherit',
  fontFamily: 'var(--font-ui)', cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
};

/**
 * Eine Zeile unter „Zu erledigen“ auf Dahoam: Icon-Kachel, Titel, kurze
 * Unterzeile, rechts Zahl, Knopf-Wort oder Pfeil. Mit `href` führt sie in den
 * passenden Bereich, mit `children` klappt der Inhalt direkt darunter auf, mit
 * `onClick` löst sie die Sache gleich aus.
 *
 * `aktiv={false}` blendet die Zeile aus. War sie in dieser Ansicht schon da,
 * bleibt sie als „erledigt“ stehen, damit die Erfolgsmeldung im Inhalt nicht
 * mit verschwindet.
 */
export function ErledigenPunkt({
  icon, ton = 'blau', titel, unter, zahl, aktion, href, onClick, nachher = null, children, aktiv = true, erledigt = 'Erledigt', startOffen = false, gesperrt = false,
}: {
  icon: React.ReactNode;
  ton?: Ton;
  titel: string;
  unter?: string;
  /** Zahl oder Betrag rechts („2“, „4,00 €“) */
  zahl?: string | number;
  /** Knopf-Wort rechts statt Pfeil („Einschalten“) */
  aktion?: string;
  href?: string;
  onClick?: () => void;
  /** Steht rechts neben der Zeile, außerhalb der Tippfläche (z. B. „Ausblenden“) */
  nachher?: React.ReactNode;
  children?: React.ReactNode;
  aktiv?: boolean;
  erledigt?: string;
  startOffen?: boolean;
  gesperrt?: boolean;
}) {
  const [offen, setOffen] = useState(startOffen);
  const [war, setWar] = useState(aktiv);
  const id = useId();
  if (aktiv && !war) setWar(true);
  if (!aktiv && !war) return null;
  const fertig = !aktiv;
  const farbe = TON[fertig ? 'gruen' : ton];
  const klappbar = children != null && children !== false;

  const inhalt = (
    <>
      <span style={{ width: 38, height: 38, flex: 'none', borderRadius: 12, background: farbe.bg, color: farbe.fg, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
        {fertig ? <Icon name="check" size={20} stroke={2.4} /> : icon}
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.25, color: 'var(--ink-900)' }}>{titel}</span>
        {(fertig || unter) && (
          <span className="wn-todo-unter" style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.35, color: fertig ? 'var(--erfolg)' : 'var(--ink-500)' }}>{fertig ? erledigt : unter}</span>
        )}
      </span>
      {!fertig && zahl != null && (
        <span className="wn-tnum" style={{ flex: 'none', minWidth: 24, height: 24, padding: '0 8px', boxSizing: 'border-box', borderRadius: 999, background: farbe.bg, color: farbe.fg, fontSize: 12, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap' }}>{zahl}</span>
      )}
      {aktion ? (
        <span style={{ flex: 'none', height: 32, padding: '0 12px', borderRadius: 10, background: 'var(--navy)', color: '#fff', fontSize: 13, fontWeight: 800, display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap', opacity: gesperrt ? 0.6 : 1 }}>{aktion}</span>
      ) : (
        <span className="wn-todo-pfeil" data-offen={klappbar && offen ? 'true' : 'false'} style={{ flex: 'none', display: 'inline-flex', color: 'var(--ink-300)' }}>
          <Icon name="chevron" size={16} />
        </span>
      )}
    </>
  );

  return (
    <div className="wn-todo-punkt">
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
    <section className="wn-hinweise wn-todo" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <HoamTitel>Zu erledigen</HoamTitel>
      <div className="wn-todo-karte">{children}</div>
    </section>
  );
}
