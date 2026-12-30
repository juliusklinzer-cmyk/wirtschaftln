'use client';

import { useState } from 'react';
import { Icon } from '@/components/ds';
import { useTenantConfig } from '@/components/shell/TenantProvider';
import { PTS, WACKELT_AB_UNENTSCHULDIGT, ABSCHLUSS_SPERRE_STUNDEN, SERIENBONUS_MAX, ORGA_FEST, ORGA_STERNE_MAX, anwesenheitsBonus, entschuldigtMalus, unentschuldigtMalus } from '@/lib/punkte';

const eu = (cents: number) => `${(cents / 100).toLocaleString('de-DE', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })} €`;
/** Staffelwert beim n-ten Mal (letzter gilt ab da). */
const stufe = (staffel: number[], n: number) => (staffel.length ? staffel[Math.min(n, staffel.length) - 1] ?? 0 : 0);

/**
 * „Punktesystem" (überarbeitet 29.12.2026): ruhige Karten, Zahlen in Rubik, kein Gold
 * und keine Icons. Das Wichtigste oben, Nebensachen hinter „Mehr dazu".
 * Werte und Staffeln kommen aus lib/punkte.ts, damit die Erklärung nie von
 * den echten Regeln abweicht.
 */
export function PunkteInfo({ knopf }: { knopf?: (oeffnen: () => void) => React.ReactNode } = {}) {
  const [offen, setOffen] = useState(false);
  const { strafen, features, orgaVorrangTage } = useTenantConfig();
  // Ohne Katalog-Daten (außerhalb vom App-Layout) die Standardwerte zeigen
  const u = strafen?.unentschuldigt ?? { aktiv: true, staffel: [1, 2, 3].map(unentschuldigtMalus), cents: 0, frist: 'bis zum Beginn', nichtEingetragenZusage: true };
  const e = strafen?.entschuldigt ?? { aktiv: true, staffel: [1, 2, 3, 4].map(entschuldigtMalus), cents: 0 };
  const serie = strafen?.serie ?? { aktiv: true, wp: 0, cents: 0 };
  const serieFolge = [serie.cents > 0 ? eu(serie.cents) : null, serie.wp < 0 ? `${-serie.wp} WP` : null].filter(Boolean).join(' und ');

  return (
    <>
      {knopf ? (
        /* Eigener Auslöser (z. B. Zeile im Profil-Menü) */
        knopf(() => setOffen(true))
      ) : (
        <button
          type="button"
          onClick={() => setOffen(true)}
          style={{
            alignSelf: 'center', display: 'inline-flex', alignItems: 'center', gap: 6,
            border: 'none', background: 'none', padding: '2px 4px', cursor: 'pointer',
            fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 800, color: 'var(--muc-blau)',
          }}
        >
          Punktesystem
        </button>
      )}

      {offen && (
        <div role="dialog" aria-modal="true" aria-label="Punktesystem" className="wn-scroll-still wn-fenster" style={{ position: 'fixed', inset: 0, zIndex: 70, maxWidth: 'var(--container-app)', margin: '0 auto', overflowY: 'auto', overscrollBehavior: 'contain', background: 'var(--ink-50)', animation: 'wnPunkteRein var(--dur-base, 240ms) var(--ease-out, ease-out) both' }}>
          <style>{`
            @keyframes wnPunkteRein { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
            @media (prefers-reduced-motion: reduce) { @keyframes wnPunkteRein { from { opacity: 0; } to { opacity: 1; } } }
          `}</style>
          <div style={{ padding: 'calc(14px + var(--wn-oben)) 16px calc(32px + var(--wn-unten))', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '0 4px' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2 style={{ margin: 0, fontFamily: 'var(--font-titel)', fontWeight: 400, fontSize: 32, lineHeight: 1.05, color: 'var(--navy)' }}>Punktesystem</h2>
                <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.45, color: 'var(--ink-500)', marginTop: 6 }}>Einmal verdient bleibt verdient.</div>
              </div>
              <button type="button" onClick={() => setOffen(false)} aria-label="Schließen" className="wn-press" style={{ flex: 'none', width: 44, height: 44, borderRadius: '50%', border: '1px solid var(--ink-100)', background: 'var(--weiss)', color: 'var(--navy)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                <Icon name="x" size={18} />
              </button>
            </div>

            <Karte titel="Am Abend">
              <Zeile text="Dabei sein" wp={`+${PTS.teilnahme}`} />
              <Zeile text="Jede Hoibe" wp={`+${PTS.hoibe}`} />
              <Zeile text="Eine Runde schmeißen" wp={`+${PTS.runde}`} />
              <Zeile text="Fahren und Spezln mitnehmen" wp={`+${PTS.taxi}`} />
              <Zeile text="Als Erster einchecken" wp={`+${PTS.checkin}`} letzte />
            </Karte>

            <Karte titel="Drumherum">
              <Zeile text="Organisieren" unter={`+${ORGA_FEST} fest, bis +${ORGA_STERNE_MAX} nach Sternen`} wp={`bis +${ORGA_FEST + ORGA_STERNE_MAX}`} />
              <Zeile text="Nächsten Termin ausmachen" unter="und abhaken, wer da war. Zweimal in Folge zählt nur einmal" wp={`+${PTS.terminAusmachen}`} />
              <Zeile text="Rechtzeitig zu- oder absagen" unter="bis 3 Tage vorher" wp={`+${PTS.abstimmen}`} />
              <Zeile text="Den Abend bewerten" wp={`+${PTS.bewertung}`} />
              <Zeile text="Wirtshaus vorschlagen" unter={`noch mal +${PTS.vorschlagBesucht}, wenn ihr hingeht`} wp={`+${PTS.vorschlag}`} letzte />
            </Karte>

            <Karte titel="Serie" unter={`Ab dem zweiten Abend in Folge gibt es jedes Mal einen Bonus, höchstens +${SERIENBONUS_MAX}.`}>
              <Stufen stufen={[2, 3, 4, 5, 6].map((n) => ({ oben: n === 6 ? 'ab 6.' : `${n}.`, wert: `+${anwesenheitsBonus(n)}` }))} />
            </Karte>

            <Karte titel="Fehlen">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '4px 0 6px' }}>
                <div style={gruppe}>
                  <span style={gruppenTitel}>Abgesagt</span>
                  <span style={klein}>Wer {u.frist} absagt, ist entschuldigt{e.aktiv && e.cents > 0 ? `, zahlt aber ${eu(e.cents)}` : ''}. {e.aktiv ? 'In Folge kostet es:' : 'Das kostet keine WP.'}</span>
                  {e.aktiv && (
                    <Stufen stufen={e.staffel.map((_, i) => { const w = stufe(e.staffel, i + 1); return { oben: i === e.staffel.length - 1 && i > 0 ? `ab ${i + 1}.` : `${i + 1}.`, wert: w === 0 ? '0' : String(w).replace('-', '−') }; })} />
                  )}
                </div>
                <div style={{ ...gruppe, paddingTop: 14, borderTop: '1px solid var(--ink-50)' }}>
                  <span style={gruppenTitel}>Unentschuldigt</span>
                  <span style={klein}>
                    {u.nichtEingetragenZusage ? 'Nicht abgestimmt und nicht da, zugesagt und nicht gekommen' : 'Zugesagt und nicht gekommen'} oder zu spät abgesagt{u.cents > 0 ? `. Kostet jedes Mal ${eu(u.cents)}` : ''}.{!u.aktiv ? ' Bei euch abgeschaltet.' : ''}
                  </span>
                  {u.aktiv && (
                    <Stufen stufen={u.staffel.map((_, i) => ({ oben: i === u.staffel.length - 1 && i > 0 ? `ab ${i + 1}.` : `${i + 1}.`, wert: String(stufe(u.staffel, i + 1)).replace('-', '−') }))} />
                  )}
                  <span style={klein}>Beim {WACKELT_AB_UNENTSCHULDIGT}. Mal in Folge wackelst du{serie.aktiv && serieFolge ? ` und zahlst ${serieFolge}` : ''}. Wieder dabei sein setzt alles zurück.</span>
                </div>
              </div>
            </Karte>

            {(strafen?.eigene.length ?? 0) > 0 && (
              <Karte titel="Eure Strafen">
                {strafen!.eigene.map((st, i, arr) => (
                  <Zeile key={st.name} text={st.name} wp={String(st.wp).replace('-', '−')} letzte={i === arr.length - 1} />
                ))}
              </Karte>
            )}

            <details className="wn-weich" style={{ background: 'var(--weiss)', border: '1px solid var(--ink-100)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--sh-xs)' }}>
              <summary className="wn-press" style={{ listStyle: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, minHeight: 52, padding: '0 16px', fontSize: 15, fontWeight: 800, color: 'var(--ink-900)' }}>
                <span style={{ flex: 1 }}>Mehr dazu</span>
                <Icon name="chevron" size={16} color="var(--ink-300)" />
              </summary>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 16px 16px' }}>
                <span style={klein}>
                  {features.doppelOrga || orgaVorrangTage <= 0
                    ? 'Organisieren darf, wer mag, auch öfter hintereinander.'
                    : `Organisieren geht reihum: Wer noch nicht dran war, hat ${orgaVorrangTage} Tage Vorrang. Danach darf jeder.`}
                </span>
                <span style={klein}>Jeder bewertet für sich, bis 7 Tage nach dem Abend. Aus allen Wertungen wird der Schnitt. Schmarrn und Braten bewertet nur, wer probiert hat.</span>
                <span style={klein}>Einchecken geht ab 2 Stunden vor Beginn. Wer da war, wird frühestens {ABSCHLUSS_SPERRE_STUNDEN} Stunden nach Beginn abgehakt.</span>
                <span style={klein}>Der Serien-Deckel und die Orga-Punkte gelten für Abende ab 2027.</span>
                <span style={klein}>Die Serie läuft über die ganze Chronik, nicht nur über die Saison. Fehl-Serien fangen mit jeder neuen Saison bei null an. Die Ranglisten für Hoibe und Wirtshäuser sind eigene Wertungen ohne Punkte.</span>
              </div>
            </details>
          </div>
        </div>
      )}
    </>
  );
}

function Karte({ titel, unter, children }: { titel: string; unter?: string; children: React.ReactNode }) {
  return (
    <section style={{ background: 'var(--weiss)', border: '1px solid var(--ink-100)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--sh-xs)', padding: '14px 16px 8px' }}>
      <h3 style={{ margin: 0, fontSize: 12, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>{titel}</h3>
      {unter && <div style={{ ...klein, marginTop: 8 }}>{unter}</div>}
      <div style={{ marginTop: 6 }}>{children}</div>
    </section>
  );
}

function Zeile({ text, unter, wp, letzte = false }: { text: string; unter?: string; wp: string; letzte?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 48, padding: '8px 0', borderBottom: letzte ? 'none' : '1px solid var(--ink-50)' }}>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3, color: 'var(--ink-900)' }}>{text}</span>
        {unter && <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35, color: 'var(--ink-500)' }}>{unter}</span>}
      </span>
      <span className="wn-tnum wn-zahl" style={{ flex: 'none', fontSize: 18, fontWeight: 800, color: 'var(--navy)', whiteSpace: 'nowrap' }}>{wp}</span>
    </div>
  );
}

/** Staffel als ruhige Reihe: oben das wievielte Mal, darunter die Punkte. */
function Stufen({ stufen }: { stufen: { oben: string; wert: string }[] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${stufen.length}, minmax(0, 1fr))`, gap: 6, padding: '6px 0' }}>
      {stufen.map((s) => (
        <div key={s.oben} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '8px 2px', borderRadius: 'var(--r-md)', background: 'var(--ink-50)' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-500)' }}>{s.oben}</span>
          <span className="wn-tnum wn-zahl" style={{ fontSize: 18, fontWeight: 800, color: 'var(--navy)' }}>{s.wert}</span>
        </div>
      ))}
    </div>
  );
}

const klein: React.CSSProperties = { fontSize: 14, fontWeight: 600, lineHeight: 1.5, color: 'var(--ink-700)' };
const gruppe: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
const gruppenTitel: React.CSSProperties = { fontSize: 15, fontWeight: 800, color: 'var(--ink-900)' };
