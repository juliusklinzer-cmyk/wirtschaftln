import { desc, eq, ne, and, asc } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { anzeigeName } from '@/lib/namen';
import { db, currentTenant, members, termine, votes, besuche, wirtshaeuser, kasse, aemter, umfragen, umfrageStimmen, wirtshausBewertungen, checkins, strafen } from '@/lib/db';
import {
  PTS,
  wirtschaftlnPunkte,
  anwesenheitsBonus,
  orgaPunkte,
  rechtzeitigAbgestimmt,
  bierdeckelOffen,
  berlinTag,
  REGELN_2027_AB,
} from '@/lib/punkte';
import { nowIso } from '@/lib/ids';
import { vergabeStand } from '@/lib/badges';
import { aktuelleSaison } from '@/lib/saison';
import { eingetragenerPraesident, praesidentGewaehlt, praesidentNachWp } from '@/lib/praesident';
import { auszeichnungAn, tenantConfig } from '@/lib/tenant-config';
import type { BekanntesWirtshaus } from '@/lib/wirtshaus-abgleich';
import { katalog, festeRegel, staffelWert, STRAFEN_KATALOG_AB } from '@/lib/strafen-regeln';

export type Termin = typeof termine.$inferSelect;
export type Member = typeof members.$inferSelect;
export type Wirtshaus = typeof wirtshaeuser.$inferSelect;
export type KasseEintrag = typeof kasse.$inferSelect;

/** Nachtragen/Ändern ist bis 7 Tage nach dem Abschluss erlaubt. */
export function nachtragsfristOffen(abgeschlossenAm: string | null): boolean {
  if (!abgeschlossenAm) return true;
  return Date.now() - new Date(abgeschlossenAm).getTime() < 7 * 24 * 60 * 60 * 1000;
}

/** Der jüngste abgeschlossene Termin, oder null. */
export function getLetzterAbgeschlossenerTermin() {
  return (
    db
      .select()
      .from(termine)
      .where(eq(termine.phase, 'abgeschlossen'))
      .orderBy(desc(termine.datum))
      .get() ?? null
  );
}

/**
 * Organisieren reihum (Julius 29.12.2026). Erlaubt der Stammtisch Doppel-Orga
 * (Feature doppelOrga, WIR-046), darf jeder immer. Sonst haben in den ersten
 * Tagen nach dem Anlegen des Termins (orgaVorrangTage) die Vorrang, die in der
 * laufenden Runde noch nicht dran waren; danach ist die Orga frei für alle.
 *
 * Die Runde ergibt sich aus der Chronik: Wer organisiert, ist „dran gewesen“.
 * Organisiert einer, der schon dran war, hat keiner mit Vorrang zugegriffen,
 * also fängt mit ihm eine neue Runde an. Waren alle Aktiven dran, auch.
 */
export function orgaStand(memberId: string, termin: { id: string; createdAt: string }): { darf: boolean; /** ISO-Tag, ab dem die Orga für alle frei ist (nur wenn gesperrt) */ freiAb: string | null } {
  const config = tenantConfig();
  const tage = config.orgaVorrangTage;
  if (config.features.doppelOrga || tage <= 0) return { darf: true, freiAb: null };
  const aktive = new Set(getAktiveMitglieder().map((m) => m.id));
  let dran = new Set<string>();
  const organisiert = db.select({ id: termine.id, planerId: termine.planerId }).from(termine).orderBy(asc(termine.datum)).all();
  for (const t of organisiert) {
    if (!t.planerId || t.id === termin.id) continue;
    if (dran.has(t.planerId)) dran = new Set([t.planerId]);
    else dran.add(t.planerId);
    if ([...aktive].every((id) => dran.has(id))) dran = new Set();
  }
  if (!dran.has(memberId)) return { darf: true, freiAb: null };
  const frei = new Date(`${berlinTag(termin.createdAt)}T12:00:00Z`);
  frei.setUTCDate(frei.getUTCDate() + tage);
  const freiAb = frei.toISOString().slice(0, 10);
  return berlinTag(nowIso()) >= freiAb ? { darf: true, freiAb: null } : { darf: false, freiAb };
}

/**
 * Der aktuelle Termin (nicht abgeschlossen), oder null. Läuft grad a Abend
 * (Deckel offen bis 3 Uhr früh), is DER der aktuelle, auch wenn der nächste
 * Termin scho ausgemacht is. Sonst der jüngste offene.
 */
export function getAktuellerTermin() {
  const offen = db.select().from(termine).where(ne(termine.phase, 'abgeschlossen')).orderBy(desc(termine.datum)).all();
  const jetzt = nowIso();
  return offen.find((t) => bierdeckelOffen(t, jetzt)) ?? offen[0] ?? null;
}

/** Der scho ausgemachte nächste Termin, solang der aktuelle Abend no läuft. */
export function getNaechsterTermin(aktuell: Termin | null) {
  if (!aktuell) return null;
  return (
    db
      .select()
      .from(termine)
      .where(ne(termine.phase, 'abgeschlossen'))
      .orderBy(asc(termine.datum))
      .all()
      .find((t) => t.id !== aktuell.id && t.datum >= aktuell.datum) ?? null
  );
}

export function getTerminMitWirtshaus(termin: Termin) {
  const wirtshaus = termin.wirtshausId
    ? (db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, termin.wirtshausId)).get() ?? null)
    : null;
  const planer = termin.planerId
    ? (db.select().from(members).where(eq(members.id, termin.planerId)).get() ?? null)
    : null;
  return { termin, wirtshaus, planer };
}

/** „Gfundene" Wirtshäuser, die noch keinem Termin zugeordnet sind (offene Pins). */
export function getOffeneWirtshaeuser() {
  const belegt = new Set(
    db.select().from(termine).all().map((t) => t.wirtshausId).filter(Boolean) as string[],
  );
  return db
    .select({ wirtshaus: wirtshaeuser, finder: members })
    .from(wirtshaeuser)
    .leftJoin(members, eq(wirtshaeuser.vorgeschlagenVon, members.id))
    .all()
    // Altbestand is NICHT offen, der gilt als besucht (und wird eh nie zweimal besucht)
    .filter(({ wirtshaus }) => !belegt.has(wirtshaus.id) && !wirtshaus.altbestand);
}

export function getBesucheFuerTermin(terminId: string) {
  return db.select().from(besuche).where(eq(besuche.terminId, terminId)).all();
}

export function getKasseFuerTermin(terminId: string) {
  return db.select().from(kasse).where(eq(kasse.terminId, terminId)).all();
}

/** Check-ins eines Termins samt Spezl, in Ankunfts-Reihenfolge (der Erste vorn). */
export function getCheckinsFuerTermin(terminId: string) {
  return db
    .select({ checkin: checkins, member: members })
    .from(checkins)
    .innerJoin(members, eq(checkins.memberId, members.id))
    .where(eq(checkins.terminId, terminId))
    .orderBy(asc(checkins.createdAt))
    .all();
}

export function getVotesFuerTermin(terminId: string) {
  return db
    .select({ vote: votes, member: members })
    .from(votes)
    .innerJoin(members, eq(votes.memberId, members.id))
    .where(eq(votes.terminId, terminId))
    .all();
}

export function getAktiveMitglieder() {
  return db.select().from(members).where(eq(members.status, 'aktiv')).orderBy(asc(members.name)).all();
}

/**
 * ALLE bekannten Wirtshäuser mit Kategorie, für die Warnung in der Suche und
 * die harte Vorschlags-Regel: besucht (Chronik/Altbestand), eingeplant
 * (laufender Termin) oder vorgeschlagen (offener Pin, samt Finder-Name).
 */
export function getBekannteWirtshaeuser(): BekanntesWirtshaus[] {
  // Regel „koa Wirtshaus zweimal“: beim Stammhaus-Typ aus → Besuchte sind frei
  const nieZweimal = tenantConfig().features.nieZweimal;
  // Wirtshaus → letzter Besuch (für „Da wart's schon am …“)
  const besuchtAm = new Map<string, string>();
  for (const t of db.select().from(termine).where(eq(termine.phase, 'abgeschlossen')).all()) {
    if (t.wirtshausId && (besuchtAm.get(t.wirtshausId) ?? '') < t.datum) besuchtAm.set(t.wirtshausId, t.datum);
  }
  const eingeplantIds = new Set(
    db.select().from(termine).where(ne(termine.phase, 'abgeschlossen')).all().map((t) => t.wirtshausId).filter(Boolean),
  );
  const finder = new Map(db.select().from(members).all().map((m) => [m.id, anzeigeName(m)]));
  return db
    .select()
    .from(wirtshaeuser)
    .all()
    .map((w): BekanntesWirtshaus => ({
      name: w.name,
      am: besuchtAm.get(w.id) ?? null,
      art: w.altbestand || besuchtAm.has(w.id) ? 'besucht' : eingeplantIds.has(w.id) ? 'eingeplant' : 'vorgeschlagen',
      von: (w.vorgeschlagenVon && finder.get(w.vorgeschlagenVon)) || null,
    }))
    .filter((b) => nieZweimal || b.art !== 'besucht');
}

export function getWirtshausById(id: string) {
  return db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, id)).get() ?? null;
}

/** Aktueller Kassenwart (gewähltes Amt der laufenden Saison), darf Ausgaben buchen. */
export function getKassenwartId(): string | null {
  // Amt abgschalten → koa Kassenwart, d'Kasse macht der Admin
  if (!auszeichnungAn('amt:kassenwart')) return null;
  return (
    getAemter(String(aktuelleSaison().jahr)).find(({ amt }) => amt.titel.startsWith('Kassenwart'))?.amt.memberId ?? null
  );
}

/**
 * Aktueller Präsident, EINE Quelle für Rangliste, Ämter und Rechte (lib/praesident.ts):
 * nach WP = Saison-Rang 1, gewählt = der Eingetragene. Bei 0 Punkten (Saisonstart/Launch)
 * gibt's nach WP KOAN Präsidenten, sonst kriegt der alphabetisch Erste still die Rechte.
 */
export function getPraesidentId(): string | null {
  if (praesidentGewaehlt()) {
    const eingetragen = eingetragenerPraesident();
    if (eingetragen) return eingetragen.memberId;
  }
  return praesidentNachWp(getStats({ abDatum: aktuelleSaison().start }));
}

/** Alle Umfragen (neueste zuerst) samt Stimmen und Ersteller. */
export function getUmfragen() {
  const alle = db
    .select({ umfrage: umfragen, ersteller: members })
    .from(umfragen)
    .leftJoin(members, eq(umfragen.erstelltVon, members.id))
    .orderBy(desc(umfragen.createdAt))
    .all();
  const stimmen = db.select().from(umfrageStimmen).all();
  return alle.map(({ umfrage, ersteller }) => ({
    umfrage,
    ersteller,
    stimmen: stimmen.filter((s) => s.umfrageId === umfrage.id),
  }));
}

export type MitgliedStats = {
  member: Member;
  hoiben: number;
  /** 🥃 nur bei Stammtischen mit Feature schnaps (sonst 0) */
  schnaps: number;
  /** davon Weißbier (in hoiben enthalten) */
  weissbier: number;
  abende: number;
  wirtshaeuser: number;
  kaiserschmarrn: number;
  schweinsbraten: number;
  taxi: number;
  /** Wie oft z’spät kemma (Vermerk vom Abschließer) */
  zuSpaet: number;
  organisiert: number;
  abschluesse: number;
  abschlussPunkte: number;
  runden: number;
  /** >0 = Abende in Folge dabei, <0 = Abende in Folge gefehlt (jüngster Abend zuerst). */
  streak: number;
  bestStreak: number;
  /** Unentschuldigte Fehltermine in Folge (seit der letzten Anwesenheit), ab 3 „wackelt" er. */
  unentschuldigtStreak: number;
  /** Fest verbuchte Punkte-Bestandteile (fürs „Dei Ausbeute"-Aufschlüsseln auf Hoam). */
  orgaSumme: number;
  serienBonus: number;
  fehlMalus: number;
  /** WP aus gebuchten eigenen Strafen (Strafenkatalog), negativ = Abzug */
  strafWp: number;
  abstimmBonus: number;
  vorschlagPunkte: number;
  /** Eigene Bewertung zum Abend abgegeben (+1 je Abend). */
  bewertungsBonus: number;
  textBonus: number;
  /** Als Erster im Wirtshaus eingecheckt (+1 je Abend, zählt sofort). */
  checkinBonus: number;
  /** Wirtschaftln-Punkte (V2), siehe lib/punkte.ts */
  punkte: number;
};

/**
 * Statistiken nach Punktesystem V2: jeder Abend verbucht seine Punkte fest
 * (Serienbonus je Abend, Fehl-Staffeln aus den Zu-/Absagen, Orga nach
 * Bewertungsschnitt, Abstimm-/Vorschlags-/Text-Bonus).
 * Mit `abDatum` zählen nur Ereignisse ab diesem Datum (Saison-Ansicht) —
 * die Serien-Zähler laufen aber immer über die ganze Chronik.
 * Mit `ohneTerminId` wird ein Termin komplett ausgeblendet („Stand davor").
 * Mit `bisDatum` gibt's den historischen Stand zu diesem Datum (Hall of Fame).
 */
export function getStats(optionen?: { abDatum?: string; bisDatum?: string; ohneTerminId?: string }): MitgliedStats[] {
  return [...gemerkt(`stats|${optionen?.abDatum ?? ''}|${optionen?.bisDatum ?? ''}|${optionen?.ohneTerminId ?? ''}`, () => berechneStats(optionen))];
}

/**
 * Teure Auswertungen (getStats, getArchiv) merken, bis sich in der DB was
 * ändert (04.11.2026, iPhone wurde zäh): Schlüssel ist Mandant + SQLites
 * total_changes() der Verbindung, jeder Schreibzugriff macht's also frisch.
 * Pro Seitenaufruf wurde getStats vorher 5–10× komplett neu gerechnet.
 */
const merker = new Map<string, unknown>();
function gemerkt<T>(was: string, rechne: () => T): T {
  const t = currentTenant();
  const stand = (t.sqlite.prepare('SELECT total_changes() AS n').get() as { n: number }).n;
  const key = `${t.id}|${stand}|${was}`;
  if (merker.has(key)) return merker.get(key) as T;
  const wert = rechne();
  if (merker.size > 300) merker.clear();
  merker.set(key, wert);
  return wert;
}

/** Ein Posten im Punkte-Journal: wann, wofür, wie viel. */
export type JournalPosten = { datum: string; wp: number; was: string; terminId: string | null; wo: string | null };

/**
 * Punkte-Journal eines Spezls (WIR-014): dieselbe Rechnung wie getStats, nur
 * schreibt sie jeden Posten mit. Kein eigenes Buch, die Summe ist immer
 * genau die WP-Zahl aus der Rangliste. Neueste zuerst.
 */
export function getPunkteJournal(memberId: string, optionen?: { abDatum?: string }): JournalPosten[] {
  return gemerkt(`journal|${memberId}|${optionen?.abDatum ?? ''}`, () => {
    const posten: JournalPosten[] = [];
    berechneStats(optionen, { memberId, posten });
    return posten.filter((p) => p.wp !== 0).sort((a, b) => b.datum.localeCompare(a.datum));
  });
}

/**
 * Termine, bei denen „Nächsten Termin ausgemacht“ keine WP bringt: ab 2027, wenn
 * derselbe das auch beim Abend davor gemacht hat (Julius 29.12.2026, Wunsch von
 * Tag & Nacht: einer darf es immer machen, soll aber nicht jedes Mal Punkte holen).
 */
export function ausmachenOhnePunkte(): Set<string> {
  const ohne = new Set<string>();
  let davor: string | null = null;
  for (const t of db.select().from(termine).orderBy(asc(termine.datum)).all()) {
    if (!t.erfasstVon) continue;
    if (t.erfasstVon === davor && t.datum >= REGELN_2027_AB) ohne.add(t.id);
    davor = t.erfasstVon;
  }
  return ohne;
}

/** Wer hat beim Abend vor diesem Datum „Wer war da“ abgehakt und den Termin ausgemacht? */
export function erfasserDavor(datum: string): string | null {
  const davor = db.select().from(termine).orderBy(asc(termine.datum)).all().filter((t) => t.erfasstVon && t.datum < datum).pop();
  return davor?.erfasstVon ?? null;
}

function berechneStats(
  optionen?: { abDatum?: string; bisDatum?: string; ohneTerminId?: string },
  journal?: { memberId: string; posten: JournalPosten[] },
): MitgliedStats[] {
  const stichtag = optionen?.bisDatum ?? berlinTag(nowIso());
  const ohneMinus = stichtag >= REGELN_2027_AB;
  const saisonStarts = new Map<string, string>();
  const saisonStartVon = (datum: string) => {
    let s = saisonStarts.get(datum);
    if (!s) { s = aktuelleSaison(new Date(`${datum}T12:00:00`)).start; saisonStarts.set(datum, s); }
    return s;
  };
  const ohneAusmachPunkte = ausmachenOhnePunkte();
  const alleMitglieder = getAktiveMitglieder();
  // Chronologisch alt → neu, damit die Serien-Zähler sauber mitlaufen
  const chronologisch = db
    .select()
    .from(termine)
    .where(eq(termine.phase, 'abgeschlossen'))
    .orderBy(asc(termine.datum))
    .all()
    .filter((t) => t.id !== optionen?.ohneTerminId)
    .filter((t) => !optionen?.bisDatum || t.datum <= optionen.bisDatum);
  /** Zählt dieses Ereignis-Datum ins gewählte Fenster (Saison/Allzeit)? */
  const imFenster = (datum: string) => !optionen?.abDatum || datum >= optionen.abDatum;

  const alleBesuche = db.select().from(besuche).all();
  const byTermin = new Map<string, Map<string, (typeof alleBesuche)[number]>>();
  for (const b of alleBesuche) {
    if (!byTermin.has(b.terminId)) byTermin.set(b.terminId, new Map());
    byTermin.get(b.terminId)!.set(b.memberId, b);
  }
  const alleVotes = db.select().from(votes).all();
  const voteByTermin = new Map<string, Map<string, (typeof alleVotes)[number]>>();
  for (const v of alleVotes) {
    if (!voteByTermin.has(v.terminId)) voteByTermin.set(v.terminId, new Map());
    voteByTermin.get(v.terminId)!.set(v.memberId, v);
  }
  /** Bewertungsschnitt eines Abends → Orga-Punkte (0–5). Es zählen nur Bewertungen von Anwesenden. */
  const orgaVon = new Map<string, number>();
  for (const t of chronologisch) {
    const werte = [...(byTermin.get(t.id)?.values() ?? [])].filter((b) => b.anwesend && b.sterne != null).map((b) => b.sterne!);
    orgaVon.set(t.id, orgaPunkte(werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : 0, t.datum));
  }

  // Strafenkatalog: Staffeln der festen Regeln, eingefrorene Buchungen
  const regeln = katalog();
  const regelU = festeRegel('unentschuldigt', regeln);
  const regelE = festeRegel('entschuldigt', regeln);
  const regelS = festeRegel('serie', regeln);
  const alleStrafen = db.select().from(strafen).all();
  /** „termin:member“ → Buchung der festen Art */
  const festeBuchung = new Map<string, (typeof alleStrafen)[number]>();
  for (const st of alleStrafen) if (st.art !== 'eigene' && st.terminId) festeBuchung.set(`${st.art}:${st.terminId}:${st.memberId}`, st);

  // Runden: Saison-Zuordnung über das Termin-Datum (Nachträge ändern die Saison nicht)
  const terminDatum = new Map(db.select().from(termine).all().map((t) => [t.id, t.datum]));
  const rundenJeMitglied = new Map<string, number>();
  const rundenListe: { memberId: string; datum: string; terminId: string | null }[] = [];
  for (const e of db.select().from(kasse).where(eq(kasse.kind, 'runde')).all()) {
    if (e.status === 'aufgehoben' || !e.memberId) continue;
    if (optionen?.ohneTerminId && e.terminId === optionen.ohneTerminId) continue;
    const datum = (e.terminId ? terminDatum.get(e.terminId) : null) ?? e.createdAt.slice(0, 10);
    if (!imFenster(datum)) continue;
    if (optionen?.bisDatum && datum > optionen.bisDatum) continue;
    rundenJeMitglied.set(e.memberId, (rundenJeMitglied.get(e.memberId) ?? 0) + 1);
    rundenListe.push({ memberId: e.memberId, datum, terminId: e.terminId });
  }

  // Abstimm-Bonus zählt SOFORT beim rechtzeitigen Zu-/Absagen, auch für no ned
  // abgeschlossene (kommende) Termine. Darum über ALLE Termine im Fenster, ned nur
  // die abgeschlossenen (die anderen WP-Posten brauchen weiterhin den Abschluss).
  const alleTermine = db
    .select()
    .from(termine)
    .all()
    .filter((t) => t.id !== optionen?.ohneTerminId)
    .filter((t) => imFenster(t.datum))
    .filter((t) => !optionen?.bisDatum || t.datum <= optionen.bisDatum);

  // Erster Check-in je Termin (+1 WP, zählt wie der Abstimm-Bonus sofort)
  const ersterCheckin = new Map<string, string>(); // terminId → memberId des Ersten
  for (const c of db.select().from(checkins).orderBy(asc(checkins.createdAt)).all()) {
    if (!ersterCheckin.has(c.terminId)) ersterCheckin.set(c.terminId, c.memberId);
  }

  // Wirtshaus-Vorschläge: +1 beim Vorschlagen, +1 wenn's tatsächlich besucht wird
  const alleWirtshaeuser = db.select().from(wirtshaeuser).all();
  const besuchtErstmalsAm = new Map<string, string>(); // wirtshausId → Datum des (ersten) Besuchs
  const besuchtBeiTermin = new Map<string, string>(); // wirtshausId → Termin des (ersten) Besuchs (fürs Journal)
  for (const t of chronologisch) {
    if (t.wirtshausId && !besuchtErstmalsAm.has(t.wirtshausId)) {
      besuchtErstmalsAm.set(t.wirtshausId, t.datum);
      besuchtBeiTermin.set(t.wirtshausId, t.id);
    }
  }

  const wirtshausName = new Map(alleWirtshaeuser.map((w) => [w.id, w.name]));
  const terminWo = new Map(db.select().from(termine).all().map((t) => [t.id, t.wirtshausId ? wirtshausName.get(t.wirtshausId) ?? null : null]));

  return alleMitglieder.map((member) => {
    /** Schreibt einen Posten ins Journal, wenn's um diesen Spezl geht */
    const buch = (datum: string, wp: number, was: string, terminId: string | null = null) => {
      if (journal?.memberId !== member.id || !wp) return;
      journal.posten.push({ datum, wp, was, terminId, wo: terminId ? terminWo.get(terminId) ?? null : null });
    };
    let hoiben = 0;
    let schnaps = 0;
    let weissbier = 0;
    let abende = 0;
    let kaiserschmarrn = 0;
    let schweinsbraten = 0;
    let taxi = 0;
    let zuSpaet = 0;
    let organisiert = 0;
    let abschluesse = 0;
    let abschlussPunkte = 0;
    let orgaSumme = 0;
    let abstimmBonus = 0;
    let bewertungsBonus = 0;
    let textBonus = 0;
    let checkinBonus = 0;
    const besuchteWirtshaeuser = new Set<string>();

    // Serien-Zähler laufen über die ganze Chronik (ab Beitritt); in die Punkte
    // fließen nur Ereignisse im gewählten Fenster.
    const beitritt = member.createdAt.slice(0, 10);
    let besuchtInFolge = 0;
    let entschuldigtInFolge = 0;
    let unentschuldigtInFolge = 0;
    let serienBonus = 0;
    let fehlMalus = 0;
    let bestStreak = 0;
    // Neustart für die Nicht-Kommer (Julius 30.12.2026): die Minus-Serien (abgesagt, unentschuldigt)
    // fangen mit jeder neuen Saison bei 0 an, zum ersten Mal am 01.01.2027. Die Serie fürs Dabeisein läuft weiter.
    let serienSaison = '';
    const minusNeustart = (datum: string) => {
      const start = saisonStartVon(datum);
      if (start !== serienSaison && start >= REGELN_2027_AB) { entschuldigtInFolge = 0; unentschuldigtInFolge = 0; }
      serienSaison = start;
    };

    for (const t of chronologisch) {
      minusNeustart(t.datum);
      const b = byTermin.get(t.id)?.get(member.id);
      const vote = voteByTermin.get(t.id)?.get(member.id);
      const dabei = !!b?.anwesend;
      const zaehlt = imFenster(t.datum);

      if (dabei) {
        if (zaehlt) {
          hoiben += b!.hoiben;
          schnaps += b!.schnaps;
          weissbier += b!.weissbier;
          kaiserschmarrn += b!.kaiserschmarrn;
          schweinsbraten += b!.schweinsbraten;
          if (b!.taxi) taxi += 1;
          if (b!.zuSpaet) zuSpaet += 1;
          abende += 1;
          if (b!.sterne != null) bewertungsBonus += PTS.bewertung;
          if (b!.kommentar?.trim()) textBonus += PTS.bewertungsText;
          if (t.wirtshausId) besuchteWirtshaeuser.add(t.wirtshausId);
          buch(t.datum, PTS.teilnahme, 'Dabei', t.id);
          buch(t.datum, b!.hoiben * PTS.hoibe, `${b!.hoiben} Hoibe`, t.id);
          if (b!.taxi) buch(t.datum, PTS.taxi, 'Taxi', t.id);
          if (b!.sterne != null) buch(t.datum, PTS.bewertung, 'Abend bewertet', t.id);
          if (b!.kommentar?.trim()) buch(t.datum, PTS.bewertungsText, 'Bewertung mit Text', t.id);
        }
      }
      if (t.planerId === member.id) {
        if (zaehlt) {
          organisiert += 1;
          orgaSumme += orgaVon.get(t.id) ?? 0;
          buch(t.datum, orgaVon.get(t.id) ?? 0, 'Organisiert', t.id);
        }
      }
      // Alte Abende (vor dem 3-Uhr-Schluss): der erste Abschließer kriegt +3.
      // Neue zählen unten sofort über erfasstVon (+2), wie der Abstimm-Bonus.
      if (!t.erfasstVon && t.abgeschlossenVon === member.id && zaehlt) {
        abschluesse += 1;
        abschlussPunkte += PTS.abschluss;
        buch(t.datum, PTS.abschluss, 'Abend abgeschlossen', t.id);
      }

      // Serie & Fehl-Staffeln, Termine vor dem Beitritt zählen nicht als gefehlt
      const zaehltFuerSerie = t.datum >= beitritt || byTermin.get(t.id)?.has(member.id);
      if (!zaehltFuerSerie) continue;
      if (dabei) {
        besuchtInFolge += 1;
        entschuldigtInFolge = 0;
        unentschuldigtInFolge = 0;
        if (besuchtInFolge > bestStreak) bestStreak = besuchtInFolge;
        if (zaehlt) {
          serienBonus += anwesenheitsBonus(besuchtInFolge, t.datum);
          buch(t.datum, anwesenheitsBonus(besuchtInFolge, t.datum), `Serienbonus, ${besuchtInFolge}. Abend in Folge`, t.id);
        }
      } else {
        besuchtInFolge = 0;
        // Ab dem Strafenkatalog entscheidet die beim Abschluss eingefrorene Buchung
        // (erlassen = entschuldigt). Davor: abgsagt = entschuldigt, sonst unentschuldigt.
        let unentschuldigt: boolean;
        if (t.datum >= STRAFEN_KATALOG_AB) {
          const u = festeBuchung.get(`unentschuldigt:${t.id}:${member.id}`);
          unentschuldigt = !!u && u.status === 'offen';
        } else {
          unentschuldigt = vote?.wert !== 'ab';
        }
        if (!unentschuldigt) {
          entschuldigtInFolge += 1;
          if (zaehlt && regelE?.aktiv) {
            fehlMalus += staffelWert(regelE.wpStaffel, entschuldigtInFolge);
            buch(t.datum, staffelWert(regelE.wpStaffel, entschuldigtInFolge), `Abgesagt, ${entschuldigtInFolge}. Mal in Folge`, t.id);
          }
        } else {
          unentschuldigtInFolge += 1;
          if (zaehlt && regelU?.aktiv) {
            fehlMalus += staffelWert(regelU.wpStaffel, unentschuldigtInFolge);
            buch(t.datum, staffelWert(regelU.wpStaffel, unentschuldigtInFolge), `Unentschuldigt gefehlt, ${unentschuldigtInFolge}. Mal`, t.id);
          }
          // Serien-Strafe nur mit echter Buchung (ab dem Katalog), sonst würd's alte Abende rückwirkend treffen
          if (zaehlt && regelS?.aktiv && festeBuchung.get(`serie:${t.id}:${member.id}`)?.status === 'offen') {
            fehlMalus += staffelWert(regelS.wpStaffel, 1);
            buch(t.datum, staffelWert(regelS.wpStaffel, 1), 'Strafrunde für die Fehlserie', t.id);
          }
        }
      }
    }

    // Abstimm-Bonus: rechtzeitig zu-/abgesagt → +1, sofort (auch für kommende Termine).
    // Check-in-Bonus genauso: der Erste am Tisch kriegt seinen WP scho am Abend.
    for (const t of alleTermine) {
      const vote = voteByTermin.get(t.id)?.get(member.id);
      if (vote && rechtzeitigAbgestimmt(vote.erstmalsAm, t.datum)) {
        abstimmBonus += PTS.abstimmen;
        buch(berlinTag(vote.erstmalsAm!), PTS.abstimmen, vote.wert === 'ab' ? 'Rechtzeitig abgesagt' : 'Rechtzeitig zugesagt', t.id);
      }
      if (ersterCheckin.get(t.id) === member.id) {
        checkinBonus += PTS.checkin;
        buch(t.datum, PTS.checkin, 'Als Erster eingecheckt', t.id);
      }
      if (t.erfasstVon === member.id) {
        abschluesse += 1;
        if (!ohneAusmachPunkte.has(t.id)) {
          abschlussPunkte += PTS.terminAusmachen;
          buch(t.datum, PTS.terminAusmachen, 'Nächsten Termin ausgemacht', t.id);
        }
      }
    }

    // Stichtag schon in der neuen Saison, aber noch kein Abend: die Minus-Serie ist trotzdem schon weg
    minusNeustart(stichtag);
    // Anzeige-Serie: dabei = positiv, gefehlt (egal welche Art) = negativ
    const streak = besuchtInFolge > 0 ? besuchtInFolge : -(entschuldigtInFolge + unentschuldigtInFolge);

    // Wirtshaus-Vorschläge (Altbestand hat koan Vorschlager, zählt also nicht)
    let vorschlagPunkte = 0;
    for (const w of alleWirtshaeuser) {
      if (w.vorgeschlagenVon !== member.id) continue;
      const vorgeschlagenAm = w.createdAt.slice(0, 10);
      if (optionen?.bisDatum && vorgeschlagenAm > optionen.bisDatum) continue;
      if (imFenster(vorgeschlagenAm)) {
        vorschlagPunkte += PTS.vorschlag;
        buch(vorgeschlagenAm, PTS.vorschlag, `${w.name} vorgeschlagen`);
      }
      const besuchtAm = besuchtErstmalsAm.get(w.id);
      if (besuchtAm && imFenster(besuchtAm)) {
        vorschlagPunkte += PTS.vorschlagBesucht;
        buch(besuchtAm, PTS.vorschlagBesucht, 'Dein Vorschlag besucht', besuchtBeiTermin.get(w.id) ?? null);
      }
    }

    // Eigene Strafen mit WP (eingefroren beim Buchen), Saison über Termin-Datum bzw. Buchungstag
    let strafWp = 0;
    for (const st of alleStrafen) {
      if (st.memberId !== member.id || st.art !== 'eigene' || st.status !== 'offen' || !st.wp) continue;
      if (optionen?.ohneTerminId && st.terminId === optionen.ohneTerminId) continue;
      const datum = (st.terminId ? terminDatum.get(st.terminId) : null) ?? st.createdAt.slice(0, 10);
      if (!imFenster(datum) || (optionen?.bisDatum && datum > optionen.bisDatum)) continue;
      strafWp += st.wp;
      buch(datum, st.wp, `Strafe: ${st.name}`, st.terminId);
    }

    const runden = rundenJeMitglied.get(member.id) ?? 0;
    for (const r of rundenListe) if (r.memberId === member.id) buch(r.datum, PTS.runde, 'Runde ausgegeben', r.terminId);
    const komponenten = { hoiben, abende, taxi, runden, abschluesse, abschlussPunkte, orgaSumme, serienBonus, fehlMalus, strafWp, abstimmBonus, vorschlagPunkte, bewertungsBonus, textBonus, checkinBonus };
    return {
      member,
      ...komponenten,
      wirtshaeuser: besuchteWirtshaeuser.size,
      schnaps,
      weissbier,
      kaiserschmarrn,
      schweinsbraten,
      zuSpaet,
      organisiert,
      streak,
      bestStreak,
      unentschuldigtStreak: unentschuldigtInFolge,
      // Ab 2027 fällt die Wertung nie unter 0 (Julius 29.12.2026); alte Stände (bisDatum davor) bleiben, wie sie waren
      punkte: ohneMinus ? Math.max(0, wirtschaftlnPunkte(komponenten)) : wirtschaftlnPunkte(komponenten),
    };
  });
}

/** Kassensaldo in Cent: Einzahlungen/Runden + beglichene Strafen − Ausgaben. */
export function getSaldo(): number {
  const eintraege = db.select().from(kasse).all();
  let saldo = 0;
  for (const e of eintraege) {
    if (e.status === 'aufgehoben') continue;
    // Runden werden am Tisch zahlt, der Wert zählt für WP & Großbauer, ned für d'Kasse
    if (e.kind === 'runde') continue;
    if (e.kind === 'strafe') {
      // Offene Forderungen stehen scho in der Kasse, der Kassenwart treibt's nur no ein
      saldo += Math.abs(e.betragCents);
    } else {
      saldo += e.betragCents;
    }
  }
  return saldo;
}

export function getKasseEintraege() {
  // Melder als zweiter members-Join (Alias), dazu Termin + Wirtshaus fürs „wo".
  // Runden bleiben draußen: am Tisch zahlt, koa Geldbewegung, dokumentiert über WP + Moshammer.
  const melder = alias(members, 'melder');
  return db
    .select({ eintrag: kasse, member: members, melder, termin: termine, wirtshaus: wirtshaeuser })
    .from(kasse)
    .leftJoin(members, eq(kasse.memberId, members.id))
    .leftJoin(melder, eq(kasse.gemeldetVon, melder.id))
    .leftJoin(termine, eq(kasse.terminId, termine.id))
    .leftJoin(wirtshaeuser, eq(termine.wirtshausId, wirtshaeuser.id))
    .where(ne(kasse.kind, 'runde'))
    .orderBy(desc(kasse.createdAt))
    .all();
}

/** Gebuchte Strafen eines Abends (Strafenkatalog). */
export function getStrafenFuerTermin(terminId: string) {
  return db.select().from(strafen).where(eq(strafen.terminId, terminId)).all();
}

export function getOffeneStrafen() {
  return db
    .select({ eintrag: kasse, member: members })
    .from(kasse)
    .leftJoin(members, eq(kasse.memberId, members.id))
    .where(and(eq(kasse.kind, 'strafe'), eq(kasse.status, 'offen')))
    .all();
}

export type ArchivHinweis = { art: 'kaisi' | 'brodn' | 'allgemein'; text: string; von: string };
export type ArchivTeilnehmer = {
  name: string;
  photoUrl: string | null;
  verein: string | null;
  hoiben: number;
  kaiserschmarrn: number;
  schweinsbraten: number;
};

/** Besuchte Wirtshäuser inkl. Ø-Bewertungen (Sterne/Kaisi/Brodn), Teilnehmern und Hinweisen. */
export function getArchiv() {
  return [...gemerkt('archiv', berechneArchiv)];
}

function berechneArchiv() {
  const abgeschlossene = db
    .select()
    .from(termine)
    .where(eq(termine.phase, 'abgeschlossen'))
    .orderBy(desc(termine.datum))
    .all();
  const alleBesuche = db.select().from(besuche).all();
  const alleMitglieder = db.select().from(members).all();
  const memberById = new Map(alleMitglieder.map((m) => [m.id, m]));
  const schnitt = (werte: number[]) => (werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : 0);

  return abgeschlossene
    .filter((t) => t.wirtshausId)
    .map((t) => {
      const wirtshaus = db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, t.wirtshausId!)).get()!;
      const planer = t.planerId ? (memberById.get(t.planerId) ?? null) : null;
      const besucheHier = alleBesuche.filter((b) => b.terminId === t.id);

      // Es zählen nur Bewertungen von Anwesenden, und je Kategorie nur die,
      // die abgegeben wurden (2 Brodn-Esser → Schnitt aus genau denen zwei).
      const sterneWerte = besucheHier.filter((b) => b.anwesend && b.sterne != null).map((b) => b.sterne!);
      const kaiserWerte = besucheHier.filter((b) => b.anwesend && b.kaiserSterne != null).map((b) => b.kaiserSterne!);
      const brodnWerte = besucheHier.filter((b) => b.anwesend && b.brodnSterne != null).map((b) => b.brodnSterne!);
      const rating = schnitt(sterneWerte);
      const ratingAnzahl = sterneWerte.length;
      const kaiser = schnitt(kaiserWerte);
      const kaiserAnzahl = kaiserWerte.length;
      const brodn = schnitt(brodnWerte);
      const brodnAnzahl = brodnWerte.length;
      const hoiben = besucheHier.reduce((sum, b) => sum + b.hoiben, 0);

      const teilnehmer: ArchivTeilnehmer[] = besucheHier
        .filter((b) => b.anwesend)
        .map((b) => {
          const m = memberById.get(b.memberId);
          return {
            name: (m ? anzeigeName(m) : '—'),
            photoUrl: m?.photoUrl ?? null,
            verein: m?.verein ?? null,
            hoiben: b.hoiben,
            kaiserschmarrn: b.kaiserschmarrn,
            schweinsbraten: b.schweinsbraten,
          };
        })
        .sort((a, b) => b.hoiben - a.hoiben);

      const hinweise: ArchivHinweis[] = [];
      for (const b of besucheHier) {
        const von = (memberById.get(b.memberId) ? anzeigeName(memberById.get(b.memberId)!) : '—');
        if (b.kaiserNotiz) hinweise.push({ art: 'kaisi', text: b.kaiserNotiz, von });
        if (b.brodnNotiz) hinweise.push({ art: 'brodn', text: b.brodnNotiz, von });
        if (b.kommentar) hinweise.push({ art: 'allgemein', text: b.kommentar, von });
      }

      return { termin: t, wirtshaus, planer, rating, ratingAnzahl, kaiser, kaiserAnzahl, brodn, brodnAnzahl, hoiben, teilnehmer, hinweise };
    });
}

/** Freiwillige Nachbewertungen (ohne WP) samt Bewerter, für Karte & Sterne-Statistik. */
export function getNachbewertungen() {
  return db
    .select({ bewertung: wirtshausBewertungen, member: members })
    .from(wirtshausBewertungen)
    .innerJoin(members, eq(wirtshausBewertungen.memberId, members.id))
    .all();
}

/** Altbestand: vor der App-Zeit besuchte Wirtshäuser (Chronik seit 2019). */
export function getAltbestand() {
  return db.select().from(wirtshaeuser).where(eq(wirtshaeuser.altbestand, true)).all();
}

/**
 * Aktueller Badge-/Amt-Vergabe-Stand der Saison (Badge-Key → Halter).
 * Mit `ohneTerminId` = der Stand, wie er VOR diesem Termin war.
 */
export function getVergabeStand(ohneTerminId?: string, zeitraum?: { abDatum: string; bisDatum: string }): Map<string, string> {
  // Ohne Zeitraum: laufende Saison. Mit Zeitraum z. B. die Herbst-Saison bis Silvester (Jahressieger)
  const ab = zeitraum?.abDatum ?? aktuelleSaison().start;
  const bis = zeitraum?.bisDatum;
  const stats = getStats({ abDatum: ab, bisDatum: bis, ohneTerminId });
  const archivSaison = getArchiv().filter(
    (a) => a.termin.datum >= ab && (!bis || a.termin.datum <= bis) && a.termin.id !== ohneTerminId && a.rating > 0,
  );
  const bestes = [...archivSaison].sort((a, b) => b.rating - a.rating)[0];
  return vergabeStand(stats, bestes?.planer?.id ?? null);
}

export type HistorienSegment = { holderId: string; von: string; bis: string | null };

/**
 * Badge-/Amt-Historie für die Hall of Fame: Für jeden abgeschlossenen Termin
 * (chronologisch) wird der damalige Vergabe-Stand rekonstruiert; daraus
 * entstehen Halte-Zeiträume pro Badge/Amt. Offene Segmente (bis=null) = aktuell.
 */
export function getBadgeHistorie(): Map<string, HistorienSegment[]> {
  const chronik = db
    .select()
    .from(termine)
    .where(eq(termine.phase, 'abgeschlossen'))
    .orderBy(asc(termine.datum))
    .all();
  const archiv = getArchiv();
  const verlauf = new Map<string, HistorienSegment[]>();

  for (const t of chronik) {
    const saisonStart = aktuelleSaison(new Date(t.datum)).start;
    const stats = getStats({ abDatum: saisonStart, bisDatum: t.datum });
    const archivBis = archiv.filter((a) => a.termin.datum >= saisonStart && a.termin.datum <= t.datum && a.rating > 0);
    const bestes = [...archivBis].sort((a, b) => b.rating - a.rating)[0];
    const stand = vergabeStand(stats, bestes?.planer?.id ?? null);

    for (const [key, holderId] of stand) {
      const segmente = verlauf.get(key) ?? [];
      const letztes = segmente[segmente.length - 1];
      if (letztes && letztes.bis === null && letztes.holderId === holderId) continue; // hält weiter
      if (letztes && letztes.bis === null) letztes.bis = t.datum;
      segmente.push({ holderId, von: t.datum, bis: null });
      verlauf.set(key, segmente);
    }
    // Saisonwechsel o. Ä.: Keys ohne aktuellen Halter → offenes Segment schließen
    for (const [key, segmente] of verlauf) {
      const letztes = segmente[segmente.length - 1];
      if (letztes.bis === null && !stand.has(key)) letztes.bis = t.datum;
    }
  }
  return verlauf;
}

/** Alle Kassenwart-Einträge über die Saisons (gewähltes Amt, Historie aus der DB). */
export function getKassenwartHistorie() {
  return db
    .select({ amt: aemter, member: members })
    .from(aemter)
    .leftJoin(members, eq(aemter.memberId, members.id))
    .all()
    .filter(({ amt }) => amt.titel.startsWith('Kassenwart'))
    .sort((a, b) => b.amt.saison.localeCompare(a.amt.saison));
}

export function getAemter(saison: string) {
  return db
    .select({ amt: aemter, member: members })
    .from(aemter)
    .leftJoin(members, eq(aemter.memberId, members.id))
    .where(eq(aemter.saison, saison))
    .all();
}
