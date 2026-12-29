'use client';

import { useSenden, netzSicher } from '@/lib/senden';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Zeile, ZeilenKarte } from '@/components/ds';
import { HoamTitel } from '@/components/domain/HoamTitel';
import { WirtshausSuche } from '@/components/domain/WirtshausSuche';
import { AbschlussForm, type AbschlussWerte, type AbschlussMitglied } from '@/app/(app)/termin/abschluss-form';
import { goldKnopfStil, feldStil, feldLabelStil } from '@/components/domain/hero-stil';
import type { BekanntesWirtshaus } from '@/lib/wirtshaus-abgleich';

/**
 * Bereich „Organisation“ auf der Termin-Seite (Redesign 1a): nur für
 * Berechtigte (Organisator, Präsident, Admin). Drei Zeilen, jede öffnet
 * ihren Baustein direkt drunter: Anmeldung schließen (am Stammtisch-Tag),
 * Termin verschieben, Reservierung ändern (2i), Termin absagen (nur Präsident
 * und Admin), letzten Abend für alle nachtragen.
 */
export function OrganisationKarte({
  anmeldungSchliessen = null,
  reservierung = null,
  verschieben = null,
  absagen = null,
  nachtrag = null,
}: {
  anmeldungSchliessen?: (() => Promise<void>) | null;
  reservierung?: {
    /** Stammhaus ohne Organisieren: die Zeile heißt „Ausflug“ statt „Reservierung ändern“ */
    ausflug?: boolean;
    action: (formData: FormData) => Promise<void>;
    bekannte: BekanntesWirtshaus[];
    aktuell: { name: string; bezirk: string | null };
    /** Vorschläge der Spezln und entdeckte, noch nicht besuchte Wirtshäuser: ein Tipp wählt (WIR-035) */
    offene?: { id: string; name: string; bezirk: string | null; finder: string | null }[];
  } | null;
  /** Neues Datum setzen, alle Stimmen werden zurückgesetzt */
  verschieben?: { action: (formData: FormData) => Promise<{ ok: true } | { ok: false; meldung: string }>; datum: string; zeit: string; heute: string } | null;
  /** Termin streichen: Stimmen, WP und Absage-Strafen fallen weg */
  absagen?: ((formData: FormData) => Promise<{ ok: true } | { ok: false; meldung: string }>) | null;
  nachtrag?: { restTage: number; schnapsAn: boolean; mitglieder: AbschlussMitglied[]; initial: AbschlussWerte; action: (formData: FormData) => Promise<void> } | null;
}) {
  const [offen, setOffen] = useState<null | 'reservierung' | 'verschieben' | 'absagen' | 'nachtrag'>(null);
  const [sicher, setSicher] = useState(false);
  const router = useRouter();
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [pending, startTransition] = useSenden();

  const zeilen = [anmeldungSchliessen, reservierung, verschieben, absagen, nachtrag].filter(Boolean).length;
  if (zeilen === 0) return null;

  const umschalten = (was: 'reservierung' | 'verschieben' | 'absagen' | 'nachtrag') => {
    setMeldung(null);
    setFehler(null);
    setSicher(false);
    setOffen((o) => (o === was ? null : was));
  };

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <HoamTitel>Organisation</HoamTitel>
      <ZeilenKarte>
        {anmeldungSchliessen && (
          <Zeile
            titel={pending ? 'Wird geschlossen …' : 'Anmeldung schließen'}
            untertitel="am Stammtisch-Tag, danach zählt der Deckel"
            onClick={() => startTransition(async () => { await anmeldungSchliessen(); })}
            letzte={!reservierung && !verschieben && !absagen && !nachtrag}
          />
        )}
        {reservierung && (
          <Zeile
            titel={reservierung.ausflug ? 'Ausflug: mal woanders' : 'Reservierung ändern'}
            untertitel="alle werden informiert"
            onClick={() => umschalten('reservierung')}
            letzte={!verschieben && !absagen && !nachtrag}
          />
        )}
        {verschieben && (
          <Zeile
            titel="Termin verschieben"
            untertitel="alle stimmen neu ab"
            onClick={() => umschalten('verschieben')}
            letzte={!absagen && !nachtrag}
          />
        )}
        {absagen && (
          <Zeile
            titel="Termin absagen"
            untertitel="fällt aus, ohne Strafen"
            onClick={() => umschalten('absagen')}
            letzte={!nachtrag}
          />
        )}
        {nachtrag && (
          <Zeile
            titel="Letzten Abend nachtragen"
            untertitel={`für alle, noch ${nachtrag.restTage} ${nachtrag.restTage === 1 ? 'Tag' : 'Tage'}`}
            onClick={() => umschalten('nachtrag')}
            letzte
          />
        )}
      </ZeilenKarte>

      {meldung && (
        <div role="status" className="wn-toast-in" style={{ padding: '0 4px', fontSize: 14, fontWeight: 800, color: 'var(--navy)' }}>
          {meldung}
        </div>
      )}

      {offen === 'reservierung' && reservierung && (
        <>
          <HoamTitel>{reservierung.ausflug ? 'Ausflug' : 'Reservierung ändern'}</HoamTitel>
          <div style={{ background: 'var(--weiss)', borderRadius: 'var(--r-lg)', border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Zeile
              titel={reservierung.aktuell.name}
              untertitel={reservierung.aktuell.bezirk ?? 'aktuell'}
              chip={<span style={{ flex: 'none', fontSize: 12, fontWeight: 700, color: 'var(--ink-500)' }}>reserviert</span>}
              pfeil={false}
              letzte
            />
            {/* Vorschläge und offene Wirtshäuser wia beim ersten Reservieren: ein Tipp wählt (WIR-035) */}
            {reservierung.offene && reservierung.offene.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={feldLabelStil}>Vorschläge und offene Wirtshäuser</span>
                <div style={{ border: '1px solid var(--ink-100)', borderRadius: 'var(--r-md)', padding: '0 12px' }}>
                  {reservierung.offene.map((w, i) => (
                    <form
                      key={w.id}
                      action={netzSicher(async (fd: FormData) => {
                        await reservierung.action(fd);
                        setOffen(null);
                        setMeldung('Wirtshaus geändert, alle Spezln wissen Bescheid.');
                      })}
                    >
                      <input type="hidden" name="vorhandenesWirtshausId" value={w.id} />
                      <Zeile
                        submit
                        titel={w.name}
                        untertitel={w.finder ? `vorgeschlagen von ${w.finder}` : (w.bezirk ?? 'auf der Karte')}
                        chip={<span style={{ flex: 'none', fontSize: 14, fontWeight: 800, color: 'var(--muc-blau)' }}>Wählen</span>}
                        pfeil={false}
                        letzte={i === reservierung.offene!.length - 1}
                      />
                    </form>
                  ))}
                </div>
              </div>
            )}
            <form
              action={netzSicher(async (fd: FormData) => {
                await reservierung.action(fd);
                setOffen(null);
                setMeldung('Wirtshaus geändert, alle Spezln wissen Bescheid.');
              })}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <WirtshausSuche bekannte={reservierung.bekannte} label={reservierung.offene && reservierung.offene.length > 0 ? 'Oder neu suchen' : 'Neues Wirtshaus'} />
              <button type="submit" className="wn-press" style={{ ...goldKnopfStil, minHeight: 52 }}>Ändern & alle informieren</button>
            </form>
          </div>
        </>
      )}

      {offen === 'verschieben' && verschieben && (
        <>
          <HoamTitel>Termin verschieben</HoamTitel>
          <form
            action={(fd) =>
              startTransition(async () => {
                const r = await verschieben.action(fd);
                if (!r.ok) return setFehler(r.meldung);
                setOffen(null);
                setMeldung('Verschoben, alle bekommen Bescheid und stimmen neu ab.');
              })
            }
            style={{ background: 'var(--weiss)', borderRadius: 'var(--r-lg)', border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={feldLabelStil}>Neues Datum</span>
                <input type="date" name="datum" required min={verschieben.heute} defaultValue={verschieben.datum} style={feldStil} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={feldLabelStil}>Uhrzeit</span>
                <input type="time" name="zeit" defaultValue={verschieben.zeit} style={feldStil} />
              </label>
            </div>
            <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.5, color: 'var(--ink-500)' }}>Alle Zu- und Absagen werden zurückgesetzt, jeder bekommt Push und Mail und sagt neu zu oder ab. Die Reservierung im Wirtshaus bitte selbst umbuchen.</span>
            {fehler && <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--strafe)' }}>{fehler}</span>}
            <button type="submit" disabled={pending} className="wn-press" style={{ ...goldKnopfStil, minHeight: 52, opacity: pending ? 0.7 : 1 }}>{pending ? 'Wird verschoben …' : 'Verschieben & alle informieren'}</button>
          </form>
        </>
      )}

      {offen === 'absagen' && absagen && (
        <>
          <HoamTitel>Termin absagen</HoamTitel>
          <form
            action={(fd) =>
              startTransition(async () => {
                const r = await absagen(fd);
                if (!r.ok) return setFehler(r.meldung);
                setOffen(null);
                router.replace('/termin?abgesagt=1');
              })
            }
            style={{ background: 'var(--weiss)', borderRadius: 'var(--r-lg)', border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={feldLabelStil}>Grund (freiwillig)</span>
              <input type="text" name="grund" maxLength={200} placeholder="z. B. Wirtshaus hat zu" style={feldStil} />
            </label>
            <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.5, color: 'var(--ink-500)' }}>Der Termin fällt komplett weg. Zu- und Absagen zählen nicht, es gibt keine WP und keine Strafen. Alle bekommen Push und Mail, danach könnt ihr gleich einen neuen Termin ausmachen. Die Reservierung im Wirtshaus bitte selbst stornieren.</span>
            {fehler && <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--strafe)' }}>{fehler}</span>}
            {sicher ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 'var(--r-md)', background: 'var(--strafe-bg)' }}>
                <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--strafe)', textAlign: 'center' }}>Wirklich absagen? Das lässt sich nicht rückgängig machen.</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => setSicher(false)} className="wn-press" style={{ flex: 1, minHeight: 48, borderRadius: 'var(--r-md)', border: '1.5px solid var(--ink-200)', background: 'var(--weiss)', color: 'var(--navy)', fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>Doch nicht</button>
                  <button type="submit" disabled={pending} className="wn-press" style={{ flex: 1, minHeight: 48, borderRadius: 'var(--r-md)', border: 'none', background: 'var(--strafe)', color: '#fff', fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: 800, cursor: 'pointer', opacity: pending ? 0.7 : 1 }}>{pending ? 'Wird abgesagt …' : 'Ja, absagen'}</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setSicher(true)} className="wn-press" style={{ minHeight: 52, borderRadius: 'var(--r-md)', border: '1.5px solid var(--strafe)', background: 'var(--weiss)', color: 'var(--strafe)', fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Absagen & alle informieren</button>
            )}
          </form>
        </>
      )}

      {offen === 'nachtrag' && nachtrag && (
        <>
          <HoamTitel>Nachtragen</HoamTitel>
          <div style={{ background: 'var(--weiss)', borderRadius: 'var(--r-lg)', border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)', padding: 16 }}>
            <AbschlussForm
              schnapsAn={nachtrag.schnapsAn}
              mitglieder={nachtrag.mitglieder}
              initial={nachtrag.initial}
              submitLabel="Änderungen speichern"
              action={netzSicher(async (fd: FormData) => {
                await nachtrag.action(fd);
                setOffen(null);
                setMeldung('Gespeichert, vergelt’s Gott!');
              })}
            />
          </div>
        </>
      )}
    </section>
  );
}
