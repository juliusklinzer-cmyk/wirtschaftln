'use client';

import { useSenden } from '@/lib/senden';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBlatt, BlattGriff } from '@/lib/blatt';
import { Icon } from '@/components/ds';
import { goldKnopfStil, feldStil, feldLabelStil } from '@/components/domain/hero-stil';
import { StrafeBuchen, type StrafWahl, type StrafAntwort } from '@/components/domain/StrafeBuchen';

export type KasseSpezl = { id: string; name: string; photoUrl: string | null; verein: string | null };
type Aktion = 'strafe' | 'spenden' | 'auslage' | 'einzahlung' | 'ausgabe' | 'ziel';
type Action = (formData: FormData) => Promise<void>;

const euro = (cents: number) => `${(cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

function Feld({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={feldLabelStil}>{label}</span>
      {children}
    </label>
  );
}

/**
 * Aktionen der Kasse als ruhige Zeilen: Strafe buchen, Spenden, Auslage (alle),
 * Einzahlung, Ausgabe (Kassenwart) und das Kassenziel (Kassenwart, Präsident). Jede öffnet ein Sheet
 * von unten, nach dem Speichern kurz die Erfolgsmeldung, dann schließt’s sich.
 */
export function KasseAktionen({
  mitglieder,
  meId,
  regeln,
  darfKasse,
  darfKatalog = false,
  darfZiel = false,
  ziel = null,
  actions,
}: {
  mitglieder: KasseSpezl[];
  meId: string;
  /** Eigene Strafen aus dem Katalog */
  regeln: StrafWahl[];
  darfKasse: boolean;
  /** Präsident oder Admin → „Neue Strafe erstellen“ im Buchen-Sheet */
  darfKatalog?: boolean;
  /** Kassenwart, Präsident oder Admin: Kassenziel setzen */
  darfZiel?: boolean;
  /** Das aktuelle Kassenziel (Betrag in ganzen Euro) */
  ziel?: { name: string; euro: number } | null;
  actions: { strafeBuchen: (fd: FormData) => Promise<StrafAntwort>; spenden: Action; auslage: Action; einzahlung: Action; ausgabe: Action; ziel: Action };
}) {
  const [offen, setOffen] = useState<Aktion | null>(null);
  const [erfolg, setErfolg] = useState<{ titel: string; text: string } | null>(null);
  const [pending, startTransition] = useSenden();
  // Spenden
  const [spende, setSpende] = useState('');
  const [anlass, setAnlass] = useState('');
  // Einzahlung
  const [vonWem, setVonWem] = useState(meId);


  useEffect(() => {
    if (!erfolg) return;
    const t = setTimeout(() => { setErfolg(null); setOffen(null); }, 1500);
    return () => clearTimeout(t);
  }, [erfolg]);

  const zu = () => { setOffen(null); setErfolg(null); };
  const blatt = useBlatt(zu);
  const oeffnen = (a: Aktion) => { setErfolg(null); setSpende(''); setAnlass(''); setVonWem(meId); setOffen(a); };

  const abschicken = (fd: FormData, aktion: Action, meldung: { titel: string; text: string }) =>
    startTransition(async () => {
      await aktion(fd);
      setErfolg(meldung);
    });

  // Ruhige Zeile statt Kachel (Runde 3): Titel, eine kurze Unterzeile, Pfeil
  const zeile = (a: Aktion, titel: string, sub: string) => (
    <div key={a} className="wn-todo-punkt">
    <button
      type="button"
      className="wn-press"
      onClick={() => oeffnen(a)}
      style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, minHeight: 58, padding: '10px 16px', border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-ui)', WebkitTapHighlightColor: 'transparent' }}
    >
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.25, color: 'var(--ink-900)' }}>{titel}</span>
        <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35, color: 'var(--ink-500)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
      </span>
      <Icon name="chevron" size={16} color="var(--ink-300)" style={{ flex: 'none' }} />
    </button>
    </div>
  );

  const outlineKnopf: React.CSSProperties = { height: 48, borderRadius: 14, border: '1.5px solid var(--ink-200)', background: 'var(--weiss)', color: 'var(--navy)', fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 };
  const sheetKopf = (titel: string, sub: string) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, padding: '0 4px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontFamily: 'var(--font-titel)', fontSize: 30, lineHeight: 1, color: 'var(--navy)' }}>{titel}</span>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-500)' }}>{sub}</span>
      </div>
      <button type="button" onClick={blatt.schliessen} aria-label="Schließen" className="wn-press" style={{ width: 36, height: 36, flex: 'none', borderRadius: '50%', border: 'none', background: 'var(--ink-100)', color: 'var(--ink-500)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
        <Icon name="x" size={17} />
      </button>
    </div>
  );

  let inhalt: React.ReactNode = null;
  if (erfolg) {
    inhalt = (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '28px 0 18px', textAlign: 'center' }}>
        <span className="wn-pop" style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--erfolg-bg)', color: 'var(--erfolg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check-circle" size={34} stroke={2.4} />
        </span>
        <span style={{ fontFamily: 'var(--font-titel)', fontSize: 26, lineHeight: 1, color: 'var(--navy)' }}>{erfolg.titel}</span>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-500)' }}>{erfolg.text}</span>
      </div>
    );
  } else if (offen === 'strafe') {
    inhalt = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {sheetKopf('Strafe buchen', 'aus eurem Strafenkatalog')}
        <StrafeBuchen mitglieder={mitglieder} regeln={regeln} neuErstellen={darfKatalog} buchen={actions.strafeBuchen} onGebucht={(meldung) => setErfolg({ titel: 'Gebucht!', text: meldung })} />
      </div>
    );
  } else if (offen === 'spenden') {
    const cents = Math.round((Number(spende.replace(',', '.')) || 0) * 100);
    inhalt = (
      <form action={(fd) => { if (cents <= 0) return; abschicken(fd, actions.spenden, { titel: 'Vergelt’s Gott!', text: `${euro(cents)} für die Kasse.` }); }} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {sheetKopf('Spenden', 'für die Kasse, jeder Euro hilft')}
        <Feld label="Betrag (€)">
          <input name="betrag" type="number" step="0.50" min="0.50" required inputMode="decimal" value={spende} onChange={(e) => setSpende(e.target.value)} placeholder="0,00" style={feldStil} />
        </Feld>
        <Feld label="Anlass (optional)">
          <input name="grund" value={anlass} onChange={(e) => setAnlass(e.target.value)} maxLength={200} placeholder="Geburtstag, gute Laune …" style={feldStil} />
        </Feld>
        <button type="submit" disabled={pending || cents <= 0} className="wn-press" style={{ ...goldKnopfStil, minHeight: 52, opacity: pending || cents <= 0 ? 0.6 : 1 }}>
          <Icon name="heart" size={20} />
          {pending ? 'Wird gespendet …' : cents > 0 ? `${euro(cents)} spenden` : 'Spenden'}
        </button>
      </form>
    );
  } else if (offen === 'auslage') {
    inhalt = (
      <form action={(fd) => abschicken(fd, actions.auslage, { titel: 'Eingetragen!', text: 'Steht mit deinem Namen als Minus im Kassenbuch.' })} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {sheetKopf('Auslage eintragen', 'du bekommst es aus der Kasse zurück')}
        <Feld label="Wofür"><input name="grund" required maxLength={200} placeholder="Hosting, Domain …" style={feldStil} /></Feld>
        <Feld label="Betrag (€)"><input name="betrag" type="number" step="0.01" min="0.01" required placeholder="0,00" style={feldStil} /></Feld>
        <button type="submit" disabled={pending} className="wn-press" style={{ ...outlineKnopf, opacity: pending ? 0.7 : 1 }}>{pending ? 'Wird eingetragen …' : 'Eintragen'}</button>
      </form>
    );
  } else if (offen === 'einzahlung') {
    inhalt = (
      <form action={(fd) => abschicken(fd, actions.einzahlung, { titel: 'Eingetragen!', text: 'Die Einzahlung steht im Kassenbuch.' })} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {sheetKopf('Einzahlung', 'nur Kassenwart')}
        <Feld label="Von wem">
          <select name="memberId" value={vonWem} onChange={(e) => setVonWem(e.target.value)} style={{ ...feldStil, appearance: 'auto' }}>
            {mitglieder.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Feld>
        <Feld label="Grund"><input name="grund" maxLength={200} placeholder="Hüttn-Sparbeitrag …" style={feldStil} /></Feld>
        <Feld label="Betrag (€)"><input name="betrag" type="number" step="0.50" min="0.50" required placeholder="0,00" style={feldStil} /></Feld>
        <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.5, color: 'var(--ink-500)', padding: '0 4px' }}>Bar gezahlte Strafe? Nicht hier buchen, im Kassenbuch auf „Beglichen“ setzen.</span>
        <button type="submit" disabled={pending} className="wn-press" style={{ ...goldKnopfStil, minHeight: 52, opacity: pending ? 0.7 : 1 }}>{pending ? 'Wird eingetragen …' : 'Eintragen'}</button>
      </form>
    );
  } else if (offen === 'ausgabe') {
    inhalt = (
      <form action={(fd) => abschicken(fd, actions.ausgabe, { titel: 'Gebucht!', text: 'Die Ausgabe steht im Kassenbuch.' })} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {sheetKopf('Ausgabe buchen', 'aus der Kasse bezahlt')}
        <Feld label="Wofür"><input name="grund" required maxLength={200} placeholder="Jahresfeier-Anzahlung …" style={feldStil} /></Feld>
        <Feld label="Betrag (€)"><input name="betrag" type="number" step="0.50" min="0.50" required placeholder="0,00" style={feldStil} /></Feld>
        <button type="submit" disabled={pending} className="wn-press" style={{ ...outlineKnopf, opacity: pending ? 0.7 : 1 }}>{pending ? 'Wird gebucht …' : 'Buchen'}</button>
      </form>
    );
  }

  else if (offen === 'ziel') {
    inhalt = (
      <form action={(fd) => abschicken(fd, actions.ziel, fd.get('entfernen') === '1' ? { titel: 'Entfernt', text: 'Die Kasse hat kein Ziel mehr.' } : { titel: 'Gespeichert!', text: 'Das Kassenziel steht oben am Kassenstand.' })} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {sheetKopf('Kassenziel', 'wofür ihr spart')}
        <Feld label="Wofür"><input name="zielName" required maxLength={60} defaultValue={ziel?.name ?? ''} placeholder="Reise nach Schottland" style={feldStil} /></Feld>
        <Feld label="Wie viel (€)"><input name="zielBetrag" type="number" step="1" min="1" max="1000000" required inputMode="numeric" defaultValue={ziel?.euro ?? ''} placeholder="2000" style={feldStil} /></Feld>
        <button type="submit" disabled={pending} className="wn-press" style={{ ...goldKnopfStil, minHeight: 52, opacity: pending ? 0.7 : 1 }}>{pending ? 'Wird gespeichert …' : 'Speichern'}</button>
        {ziel && <button type="submit" name="entfernen" value="1" formNoValidate disabled={pending} className="wn-press" style={{ ...outlineKnopf, opacity: pending ? 0.7 : 1 }}>Ziel entfernen</button>}
      </form>
    );
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {(
        <div className="wn-bereiche">
          {zeile('strafe', 'Strafe buchen', 'Aus eurem Strafenkatalog')}
          {zeile('spenden', 'Spenden', 'Geld für die Kasse')}
          {zeile('auslage', 'Auslage eintragen', 'Privat für den Verein bezahlt')}
          {darfKasse && zeile('einzahlung', 'Einzahlung', 'Bares in die Kasse buchen')}
          {darfKasse && zeile('ausgabe', 'Ausgabe', 'Aus der Kasse bezahlt')}
          {darfZiel && zeile('ziel', 'Kassenziel', ziel ? `${ziel.name}, ${ziel.euro.toLocaleString('de-DE')} €` : 'Wofür ihr spart')}
        </div>
      )}

      {offen && createPortal(
        <>
          <div {...blatt.grund} style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(7,25,58,0.5)' }} />
          <div
            role="dialog"
            {...blatt.blatt}
            className="wn-sheet-auf wn-scroll-still"
            style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 81, maxWidth: 'var(--container-app)', margin: '0 auto', maxHeight: '88dvh', overflowY: 'auto', background: 'var(--ink-50)', borderRadius: '28px 28px 0 0', padding: '10px 16px calc(24px + var(--wn-unten))', display: 'flex', flexDirection: 'column', gap: 16, boxShadow: '0 -14px 36px rgba(7,25,58,0.3)' }}
          >
            <BlattGriff {...blatt.griff} />
            {inhalt}
          </div>
        </>,
        document.body,
      )}
    </section>
  );
}
