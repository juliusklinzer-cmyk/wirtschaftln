import { anzeigeName } from '@/lib/namen';
import {
  getTerminMitWirtshaus,
  getStats,
  getBesucheFuerTermin,
  getKasseFuerTermin,
  getVergabeStand,
  getAktiveMitglieder,
  nachtragsfristOffen,
  getStrafenFuerTermin,
  type MitgliedStats,
  type getLetzterAbgeschlossenerTermin,
} from '@/lib/queries';
import { PTS } from '@/lib/punkte';
import { vergabeWechsel, wechselTexte } from '@/lib/badges';
import { datumKurz } from '@/lib/format';
import { Card, Icon } from '@/components/ds';
import { MeiBewertung } from '@/components/domain/MeiBewertung';
import { bewertungsDaten } from '@/lib/bewertungs-daten';
import { meineBewertung } from '@/app/(app)/termin/actions';
import { HoamTitel } from '@/components/domain/HoamTitel';
import { tenantConfig } from '@/lib/tenant-config';

type Letzter = NonNullable<ReturnType<typeof getLetzterAbgeschlossenerTermin>>;

/**
 * Zahlen zum letzten Stammtisch: woher die neuen WP kommen, wie sich der eigene
 * Rang verändert hat und wer wem ein Badge oder Amt abgeluchst hat. Die Kachel
 * auf Dahoam zeigt daraus nur die Summe, die volle Karte alles.
 */
export function letzterAbendDaten({
  letzter,
  meId,
  stats,
  saisonStart,
}: {
  letzter: Letzter;
  meId: string;
  stats: MitgliedStats[];
  saisonStart: string;
}) {
  const { wirtshaus } = getTerminMitWirtshaus(letzter);
  // Liegt der Abend in der laufenden Saison, zählt die Saison-Rangliste,
  // sonst (Saisonwechsel grad passiert) die Gesamt-Rangliste
  const inSaison = letzter.datum >= saisonStart;
  const statsNach = inSaison ? stats : getStats();
  const statsVorher = getStats({ ...(inSaison ? { abDatum: saisonStart } : {}), ohneTerminId: letzter.id });

  const vor = statsVorher.find((s) => s.member.id === meId);
  const nach = statsNach.find((s) => s.member.id === meId);
  if (!vor || !nach) return null;
  // Abstimm-Bonus zählt LIVE beim Voten (Punkteflug + Header-Pill) und gehört
  // deshalb nicht zur Abend-Ausbeute, hier rausgerechnet.
  const delta = nach.punkte - vor.punkte - (nach.abstimmBonus - vor.abstimmBonus);

  const rangVon = (liste: MitgliedStats[]) =>
    [...liste].sort((a, b) => b.punkte - a.punkte).findIndex((s) => s.member.id === meId) + 1;
  const rangVor = rangVon(statsVorher);
  const rangNach = rangVon(statsNach);

  // Punkte-Herkunft aus diesem Abend, Differenz der fest verbuchten Bestandteile
  const besuche = getBesucheFuerTermin(letzter.id);
  const meinBesuch = besuche.find((b) => b.memberId === meId);
  const dabei = !!meinBesuch?.anwesend;
  // Mei Bewertung direkt in der Karte: Knopf solange no ned bewertet,
  // danach die eigene Wertung samt Team-Schnitt (7-Tage-Fenster)
  const bewertung = bewertungsDaten(besuche, meId);
  const bewertungsFenster = nachtragsfristOffen(letzter.abgeschlossenAm);
  const meineRunden = getKasseFuerTermin(letzter.id).filter(
    (k) => k.kind === 'runde' && k.memberId === meId && k.status !== 'aufgehoben',
  ).length;
  const serienDelta = nach.serienBonus - vor.serienBonus;
  const fehlDelta = nach.fehlMalus - vor.fehlMalus;
  const bewertungDelta = nach.bewertungsBonus - vor.bewertungsBonus;
  const textDelta = nach.textBonus - vor.textBonus;
  const checkinDelta = nach.checkinBonus - vor.checkinBonus;
  const vorschlagDelta = nach.vorschlagPunkte - vor.vorschlagPunkte;
  const orgaDelta = nach.orgaSumme - vor.orgaSumme;
  const posten: Array<[string, number]> = [];
  if (dabei) posten.push(['Dabei', PTS.teilnahme]);
  if (checkinDelta !== 0) posten.push(['Als Erster eingecheckt', checkinDelta]);
  if (dabei && meinBesuch!.hoiben > 0) posten.push([`${meinBesuch!.hoiben} Hoibe`, meinBesuch!.hoiben * PTS.hoibe]);
  if (dabei && meinBesuch!.taxi) posten.push(['Gfahren', PTS.taxi]);
  if (letzter.planerId === meId) posten.push(['Organisiert', orgaDelta]);
  if (letzter.erfasstVon === meId) posten.push(['Nächsten Termin ausgemacht', PTS.terminAusmachen]);
  else if (!letzter.erfasstVon && letzter.abgeschlossenVon === meId) posten.push(['Abgschlossen', PTS.abschluss]);
  if (meineRunden > 0) posten.push([meineRunden === 1 ? 'Runde gschmissen' : `${meineRunden} Runden`, meineRunden * PTS.runde]);
  if (bewertungDelta !== 0) posten.push(['Abend bewertet', bewertungDelta]);
  if (textDelta !== 0) posten.push(['Bewertung gschrieben', textDelta]);
  if (vorschlagDelta !== 0) posten.push(['Dei Wirtshaus-Vorschlag', vorschlagDelta]);
  if (serienDelta !== 0) posten.push(['Serienbonus', serienDelta]);
  if (fehlDelta !== 0) posten.push(['Gfehlt', fehlDelta]);
  // Strafen aus dem Katalog, die WP kosten (Geld steht in der Kasse)
  for (const st of getStrafenFuerTermin(letzter.id)) if (st.memberId === meId && st.art === 'eigene' && st.status === 'offen' && st.wp) posten.push([st.name, st.wp]);

  // Badge-/Amt-Wechsel durch diesen Abend
  const mitglieder = getAktiveMitglieder();
  const nameVon = (id: string) => {
    const m = mitglieder.find((x) => x.id === id);
    return m ? anzeigeName(m) : '—';
  };
  const wechsel = vergabeWechsel(getVergabeStand(letzter.id), getVergabeStand());
  const config = tenantConfig();
  // Stammhaus-Abend: „Euer Stammhaus“ statt Bezirk, koa Sterne, nur Brodn & Schmarrn (Hoam · Stammhaus 5a)
  const stammhausAbend = config.typ === 'stammhaus' && !!wirtshaus && wirtshaus.id === config.stammhausWirtshausId;

  const schonBewertet = stammhausAbend
    ? bewertung.initial.kaisiProbiert || bewertung.initial.brodnGessen || !!bewertung.initial.kommentar
    : bewertung.initial.sterne != null;
  return {
    letzter, wirtshaus, delta, rangVor, rangNach, dabei, posten, bewertung, bewertungsFenster,
    stammhausAbend, schonBewertet,
    /** Bewertung steht noch aus: dann ist sie eine Zeile unter „Zu erledigen“ */
    bewertungOffen: dabei && bewertungsFenster && !schonBewertet,
    wechsel: wechsel.map((w) => ({ key: w.key, text: wechselTexte(w, nameVon(w.neuId)).anAlle, vorher: w.altId ? nameVon(w.altId) : null })),
  };
}

export type LetzterAbend = NonNullable<ReturnType<typeof letzterAbendDaten>>;

/** Die Bewertung des letzten Abends (7 Tage offen), für „Zu erledigen“ und die volle Karte. */
export function LetzterAbendBewertung({ daten, startOffen = false }: { daten: LetzterAbend; startOffen?: boolean }) {
  return (
    <MeiBewertung
      variante="eingebettet"
      wirtshausName={daten.wirtshaus?.name ?? null}
      initial={daten.bewertung.initial}
      team={daten.bewertung.team}
      action={meineBewertung.bind(null, daten.letzter.id)}
      ohneSterne={daten.stammhausAbend}
      startOffen={startOffen}
    />
  );
}

/**
 * Letzter Stammtisch, die volle Karte: Punkte-Chips, Rang, eigene Wertung und
 * gewanderte Badges. Am Handy klappt sie unter der Kachel auf, ab Tablet steht sie offen.
 */
export function LetzterStammtisch({ daten }: { daten: LetzterAbend }) {
  const { letzter, wirtshaus, delta, rangVor, rangNach, dabei, posten, bewertung, bewertungsFenster, stammhausAbend, schonBewertet, wechsel } = daten;
  const kachelLabel: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' };

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Am Handy steht die Überschrift schon auf der Kachel */}
      <div className="wn-nur-breit"><HoamTitel>Letzter Stammtisch</HoamTitel></div>
      <Card pad={0} style={{ overflow: 'hidden' }}>
        {/* Wirtshaus-Kopf mit Foto, gedeckelt, damit die Karte ned den halben Schirm frisst */}
        <div style={{ position: 'relative', background: 'var(--grad-navy)' }}>
          {wirtshaus?.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={wirtshaus.photoUrl} alt={wirtshaus.name} style={{ width: '100%', height: 160, objectFit: 'cover', display: 'block' }} />
          ) : (
            <div style={{ height: 96 }} />
          )}
          <div style={{ position: 'absolute', inset: 'auto 0 0 0', height: 90, background: 'linear-gradient(180deg, rgba(7,25,58,0) 0%, rgba(7,25,58,0.85) 100%)' }} />
          <div style={{ position: 'absolute', left: 16, right: 16, bottom: 12, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontFamily: 'var(--font-fraktur)', fontSize: 28, lineHeight: 1, color: 'var(--gold-bright)', textShadow: '0 1px 4px rgba(0,0,0,0.4)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {wirtshaus?.name ?? 'Stammtisch'}
              </span>
              {(stammhausAbend || wirtshaus?.bezirk) && (
                <span style={{ fontSize: 12, fontWeight: 600, color: 'rgba(246,240,226,0.85)', marginTop: 2 }}>{stammhausAbend ? 'Euer Stammhaus' : wirtshaus?.bezirk}</span>
              )}
            </div>
            <span className="wn-tnum" style={{ flex: 'none', fontSize: 11, fontWeight: 800, color: 'var(--pergament)', background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 999, padding: '3px 10px', whiteSpace: 'nowrap' }}>
              {datumKurz(letzter.datum)}
            </span>
          </div>
        </div>

        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Ausbeute & Rang als Kacheln */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div style={{ background: 'var(--navy)', color: 'var(--pergament)', borderRadius: 'var(--r-md)', padding: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="wn-tnum" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.02em', color: delta >= 0 ? 'var(--gold-bright)' : '#F0A49A' }}>
                {delta >= 0 ? '+' : ''}{delta} <span style={{ fontSize: 16 }}>WP</span>
              </span>
              <span style={{ ...kachelLabel, color: 'rgba(246,240,226,0.7)' }}>{dabei ? 'Eingesackt' : 'Nicht dabei'}</span>
            </div>
            <div style={{ background: 'var(--pergament)', borderRadius: 'var(--r-md)', padding: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="wn-tnum" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.02em', color: 'var(--navy)', display: 'flex', alignItems: 'center', gap: 6 }}>
                {rangVor}
                <Icon name="arrow-right" size={18} stroke={3} />
                {rangNach}
                <span style={{ fontSize: 18, marginLeft: 2, color: rangNach < rangVor ? 'var(--erfolg)' : rangNach > rangVor ? 'var(--strafe)' : 'var(--ink-300)' }}>
                  {rangNach < rangVor ? '▲' : rangNach > rangVor ? '▼' : '='}
                </span>
              </span>
              <span style={{ ...kachelLabel, color: 'var(--ink-500)' }}>Dein Rang</span>
            </div>
          </div>

          {posten.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {posten.map(([label, wp]) => (
                <span key={label} className="wn-tnum" style={{ fontSize: 12, fontWeight: 700, padding: '6px 11px', borderRadius: 999, background: 'var(--info-bg)', color: 'var(--navy)', whiteSpace: 'nowrap' }}>
                  {label} <strong style={{ color: wp >= 0 ? 'var(--muc-blau)' : 'var(--strafe)' }}>{wp >= 0 ? '+' : ''}{wp}</strong>
                </span>
              ))}
            </div>
          )}

          {/* 3h: Bewertung in drei Stufen (Knopf → Formular → Wertung), 7 Tage offen.
              Danach bleibt die abgegebene Wertung als stille Zeile stehen. */}
          {/* Noch nicht bewertet: die Zeile steht oben unter „Zu erledigen“. Danach hier zum Ändern. */}
          {dabei && bewertungsFenster && schonBewertet && <LetzterAbendBewertung daten={daten} />}
          {dabei && !bewertungsFenster && stammhausAbend && (bewertung.initial.brodnGessen || bewertung.initial.kaisiProbiert || bewertung.initial.kommentar) && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 12, background: 'var(--ink-50)', fontSize: 13 }}>
              <span style={{ fontWeight: 700, color: 'var(--ink-700)' }}>Brodn & Schmarrn</span>
              <span style={{ fontWeight: 800, color: 'var(--navy)', whiteSpace: 'nowrap', display: 'flex', gap: 10 }}>
                <span style={{ color: bewertung.initial.brodnGessen ? 'var(--erfolg)' : 'var(--ink-300)' }}>Brodn {bewertung.initial.brodnGessen ? '✓' : '–'}</span>
                <span style={{ color: bewertung.initial.kaisiProbiert ? 'var(--erfolg)' : 'var(--ink-300)' }}>Schmarrn {bewertung.initial.kaisiProbiert ? '✓' : '–'}</span>
              </span>
            </div>
          )}
          {dabei && !bewertungsFenster && !stammhausAbend && bewertung.initial.sterne != null && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 12, background: 'var(--ink-50)', fontSize: 13 }}>
              <span style={{ fontWeight: 700, color: 'var(--ink-700)' }}>Deine Wertung</span>
              <span className="wn-tnum" style={{ fontWeight: 800, color: 'var(--navy)', whiteSpace: 'nowrap' }}>
                {bewertung.initial.sterne.toFixed(1).replace('.', ',')} <span style={{ color: 'var(--gold)' }}>★</span>
                {bewertung.team.anzahl > 1 && (
                  <span style={{ fontWeight: 700, color: 'var(--ink-300)' }}> · Team Ø {bewertung.team.schnitt.toFixed(1).replace('.', ',')}</span>
                )}
              </span>
            </div>
          )}

          {wechsel.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 12, borderTop: '1px solid var(--ink-100)' }}>
              <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--navy)' }}>
                {wechsel.length} {wechsel.length === 1 ? 'Badge gewandert' : 'Badges gewandert'}
              </span>
              {wechsel.map((w) => (
                <span key={w.key} style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-700)', lineHeight: 1.45 }}>
                  {w.text}
                  {w.vorher && <span style={{ color: 'var(--ink-300)' }}> (vorher {w.vorher})</span>}
                </span>
              ))}
            </div>
          )}
        </div>
      </Card>
    </section>
  );
}
