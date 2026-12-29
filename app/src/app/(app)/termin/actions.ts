'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { anzeigeName } from '@/lib/namen';
import { and, eq } from 'drizzle-orm';
import { db, termine, votes, besuche, wirtshaeuser, pushSubscriptions, checkins, currentTenant, wirtshausBewertungen, erinnerungen, kasse } from '@/lib/db';
import { getCurrentMember } from '@/lib/session';
import { getAktiveMitglieder, nachtragsfristOffen, getPraesidentId, getBekannteWirtshaeuser, getNaechsterTermin, orgaStand } from '@/lib/queries';
import { abendRundenAufbauen } from '@/lib/abend';
import { abendStrafenBuchen } from '@/lib/strafen';
import { findeBekanntes } from '@/lib/wirtshaus-abgleich';
import { berlinTag, bierdeckelOffen, abschlussOffen, checkinOffen, CHECKIN_VORLAUF_STUNDEN } from '@/lib/punkte';
import { HELLE, ALKOHOLFREIE_HELLE } from '@/lib/biersorten';
import { appHost, tenantConfig } from '@/lib/tenant-config';
import { imUmkreis, mitOrt } from '@/lib/tenant-config-public';
import { fotoAblegen, fotoAlsDataUrl } from '@/lib/foto';
import { mailAn } from '@/lib/mail';
import { mailTerminFest, mailTerminVerschoben, mailTerminAbgesagt } from '@/lib/mail-vorlagen';
import { mailAdressen, mailRahmen, rufname } from '@/lib/mail-rahmen';
import { navigationsUrl } from '@/lib/google-maps';
import { pushAnAlle } from '@/lib/push';
import { datumLang } from '@/lib/format';
import { newId, nowIso } from '@/lib/ids';

function revalidateAll() {
  revalidatePath('/');
  revalidatePath('/termin');
  revalidatePath('/karte');
  revalidatePath('/spezln');
}

/**
 * Neuen Termin anlegen (typisch: der Abschließer, direkt am Tisch), OHNE
 * Organisator: den Posten schnappt sich danach jeder selber („I regle das!"),
 * nur wer den letzten Stammtisch organisiert hat, muss aussetzen.
 */
export async function neuerTermin(formData: FormData) {
  const me = await getCurrentMember();
  if (!me) redirect('/login');
  const datum = String(formData.get('datum') ?? '');
  const zeit = String(formData.get('zeit') ?? '19:00');
  if (!datum) return;
  await terminAnlegen(datum, zeit, me.id);
  revalidateAll();
}

/**
 * Termin anlegen + Startschuss für d'Abstimmung (Push + Mail an alle außer dem
 * Anleger). Wird vom Formular UND vom Abschluss (nächster Termin) benutzt.
 */
async function terminAnlegen(datum: string, zeitRoh: string, vonMemberId: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return;
  const zeit = /^\d{2}:\d{2}$/.test(zeitRoh) ? zeitRoh : '19:00';
  // Doppelt abgeschickt (Doppelklick, zwei Geräte): denselben offenen Termin nicht zweimal anlegen (WIR-050)
  const doppelt = db.select().from(termine).where(and(eq(termine.datum, datum), eq(termine.zeit, zeit), eq(termine.phase, 'planung'))).get();
  if (doppelt) return;
  // Stammhaus-Typ: das Stammhaus steht scho drin, der Organisator bestätigt
  // nur no („reserviert“) oder tauscht's für an Ausflug aus
  const config = tenantConfig();
  const stammhausId =
    config.typ === 'stammhaus' && config.stammhausWirtshausId && db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, config.stammhausWirtshausId)).get()
      ? config.stammhausWirtshausId
      : null;
  // Ohne Organisieren (Wunsch Tag & Nacht): der Termin steht sofort im Stammhaus, es wird gleich abgestimmt
  if (stammhausId && config.features.ohneOrga) {
    const id = newId('t');
    db.insert(termine).values({ id, datum, zeit, phase: 'reserviert', planerId: null, wirtshausId: stammhausId, createdAt: nowIso() }).run();
    await terminFestMelden(id, vonMemberId);
    return;
  }
  db.insert(termine)
    .values({ id: newId('t'), datum, zeit, phase: 'planung', planerId: null, wirtshausId: stammhausId, createdAt: nowIso() })
    .run();

  // 📣 Startschuss für d'Abstimmung, alle Spezln kriegen an Push
  const wann = `${datumLang(datum)}, ${zeit} Uhr`;
  const titel = '📅 Neuer Stammtisch-Termin';
  const text = `Da nächste Stammtisch steht: ${wann}. D'Orga is no frei, wer reglt's? Sobald's Wirtshaus reserviert is, wird abgstimmt. 🍺`;
  // Nur Push: die Mail kommt erst, wenn's Wirtshaus feststeht (Julius, 30.10.2026)
  await pushAnAlle(titel, text, '/termin');
}

/** Best-effort-Geocoding über Nominatim (OSM), scheitert leise. */
async function geocode(query: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=de&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': `${appHost()} (Stammtisch-App)` },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (!data[0]) return null;
    return { lat: Number(data[0].lat), lng: Number(data[0].lon) };
  } catch {
    return null;
  }
}

/**
 * Nur Google-Hosts als Wirtshaus-Foto-URL, sonst könnte ein manipulierter
 * Request beliebige Fremd-URLs einschleusen, die dann bei allen Mitgliedern
 * als <img> laden (Tracking) oder die DB aufblähen.
 */
function erlaubteFotoUrl(url: string): string | null {
  if (!url || url.length > 2048) return null;
  try {
    const host = new URL(url).hostname;
    return /(^|\.)(googleusercontent\.com|gstatic\.com|googleapis\.com)$/.test(host) ? url : null;
  } catch {
    return null;
  }
}

/**
 * Wirtshaus aus den Hidden-Fields der Google-Autocomplete-Suche anlegen
 * (Fallback: Freitext-Name + Nominatim-Geocoding). Gibt die neue ID zurück.
 */
async function wirtshausAusSuche(formData: FormData, vorgeschlagenVon: string | null): Promise<string | null> {
  const name = String(formData.get('w_name') ?? '').trim() || String(formData.get('w_freitext') ?? '').trim();
  if (!name) return null;
  // Gleicher Name schon da (z. B. Altbestand-Klassiker wird wiederbesucht)? → kein Duplikat anlegen
  const alle = db.select().from(wirtshaeuser).all();
  const bekannt = alle.find((w) => w.name.trim().toLowerCase() === name.toLowerCase());
  if (bekannt) return bekannt.id;
  // Unscharf wie in der Suche („Max Emanuel Brauerei …“ = „Max Emanuel“): a scho
  // besuchtes Wirtshaus wieder aussuchen (WIR-004) legt koa Duplikat an
  const aehnlich = findeBekanntes(name, alle.map((w) => ({ name: w.name, art: 'besucht' as const, von: null })));
  const aehnlichId = aehnlich && alle.find((w) => w.name === aehnlich.name)?.id;
  if (aehnlichId) return aehnlichId;
  const adresse = String(formData.get('w_adresse') ?? '').trim() || null;
  const bezirk = String(formData.get('w_bezirk') ?? '').trim() || null;
  const telefon = String(formData.get('w_telefon') ?? '').trim() || null;
  // Google-Fotos nur beim Gründer (Feature wirtshausFotos) — sonst koa Foto in die DB
  const fotoRoh = tenantConfig().features.wirtshausFotos ? erlaubteFotoUrl(String(formData.get('w_photoUrl') ?? '').trim()) : null;
  // Foto sofort holen und in `fotos` ablegen, Google-URLs laufen ab/zicken.
  // Klappt der Download grad ned, bleibt die stabile URL als Fallback.
  const wid = newId('w');
  const fotoStabil = fotoRoh ? await stabileFotoUrl(fotoRoh) : null;
  const fotoData = fotoStabil ? await fotoAlsDataUrl(fotoStabil) : null;
  const photoUrl = fotoData ? fotoAblegen(wid, fotoData) : fotoStabil;
  let lat = Number(formData.get('w_lat')) || null;
  let lng = Number(formData.get('w_lng')) || null;
  if (lat == null || lng == null) {
    const coords = await geocode(adresse ? `${adresse}` : mitOrt(name, tenantConfig().geo));
    lat = coords?.lat ?? null;
    lng = coords?.lng ?? null;
  }
  // Optional: das Helle vom Finder, nur echte Einträge von der Karte zulassen
  const biersorteRoh = String(formData.get('w_biersorte') ?? '').trim();
  const biersorte = [...HELLE, ...ALKOHOLFREIE_HELLE].some((b) => b.name === biersorteRoh) ? biersorteRoh : undefined;
  db.insert(wirtshaeuser)
    .values({ id: wid, name, adresse, bezirk, telefon, photoUrl, lat, lng, vorgeschlagenVon, ...(biersorte ? { biersorte } : {}), createdAt: nowIso() })
    .run();
  return wid;
}

export type VorschlagErgebnis = { ok: true; neu: boolean; bewertet: boolean } | { ok: false; meldung: string };

/**
 * „Wirtshaus gfunden", darf jeder: landet als offener Pin auf der Karte
 * und steht dem nächsten Organisator zur Auswahl.
 *
 * Harte Regeln (serverseitig, unscharfer Namensabgleich wie in der Suche):
 * schon besuchte/Altbestand-Wirtshäuser, das eingeplante nächste und schon
 * vorgeschlagene dürfen NICHT nochmal vorgeschlagen werden, sonst gäb's
 * doppelte Pins und erschummelte Vorschlags-WP.
 */
export async function wirtshausVorschlagen(formData: FormData): Promise<VorschlagErgebnis> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  const name = String(formData.get('w_name') ?? '').trim() || String(formData.get('w_freitext') ?? '').trim();
  if (!name) return { ok: false, meldung: 'Koa Wirtshaus eingeben, such oans aus oder tipp an Namen.' };
  const bekannt = findeBekanntes(name, getBekannteWirtshaeuser());
  // „I war scho da“: eigene Wertung gleich mit (freiwillig, ohne WP, wie die Nachbewertung)
  const bewerten = formData.get('bewerten') === 'on';
  if (bekannt) {
    // Scho entdeckt, aber i hab a Wertung dazu → nur die Wertung speichern
    if (bekannt.art === 'vorgeschlagen' && bewerten) {
      const w = db.select().from(wirtshaeuser).all().find((x) => x.name.trim().toLowerCase() === bekannt.name.trim().toLowerCase());
      if (w && eigeneWertungSpeichern(w.id, me.id, formData)) {
        revalidateAll();
        return { ok: true, neu: false, bewertet: true };
      }
    }
    const meldung =
      bekannt.art === 'besucht'
        ? `Da wart’s scho${bekannt.am ? ` am ${datumLang(bekannt.am)}` : ''}, „${bekannt.name}“ steht in eurer Chronik. Als neuer Fund zählt’s ned, aussuchen kann’s der Organisator trotzdem.`
        : bekannt.art === 'eingeplant'
          ? `„${bekannt.name}“ steht scho als nächster Stammtisch fest.`
          : `„${bekannt.name}“ ${bekannt.von ? `hat ${bekannt.von} scho entdeckt` : 'is scho entdeckt'}, steht auf da Kartn.`;
    return { ok: false, meldung };
  }
  const wid = await wirtshausAusSuche(formData, me.id);
  const bewertet = !!wid && bewerten && eigeneWertungSpeichern(wid, me.id, formData);
  revalidateAll();
  return { ok: true, neu: true, bewertet };
}

/**
 * Freiwillige Wertung zu am Wirtshaus (Felder wie bei der Nachbewertung auf der
 * Karte: sterne, kommentar, kaiserSterne/-Notiz, brodnSterne/-Notiz). Eine je
 * Spezl & Wirtshaus, änderbar, bewusst OHNE WP. true = gspeichert.
 */
function eigeneWertungSpeichern(wirtshausId: string, memberId: string, formData: FormData): boolean {
  const wert = (feld: string) => {
    const v = Number(String(formData.get(feld) ?? '').replace(',', '.'));
    return Number.isFinite(v) && v >= 1 && v <= 5 ? Math.round(v * 10) / 10 : null;
  };
  const notiz = (feld: string) => String(formData.get(feld) ?? '').trim().slice(0, 500) || null;
  const sterne = wert('sterne');
  if (sterne == null) return false;
  const kaiserSterne = wert('kaiserSterne');
  const brodnSterne = wert('brodnSterne');
  const werte = {
    sterne,
    kaiserSterne,
    brodnSterne,
    kommentar: notiz('kommentar'),
    kaiserNotiz: kaiserSterne != null ? notiz('kaiserNotiz') : null,
    brodnNotiz: brodnSterne != null ? notiz('brodnNotiz') : null,
    updatedAt: nowIso(),
  };
  db.insert(wirtshausBewertungen)
    .values({ id: newId('wb'), wirtshausId, memberId, ...werte })
    .onConflictDoUpdate({ target: [wirtshausBewertungen.wirtshausId, wirtshausBewertungen.memberId], set: werte })
    .run();
  return true;
}

export async function wirtshausFestlegen(terminId: string, formData: FormData) {
  const me = await getCurrentMember();
  if (!me) redirect('/login');
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return;
  // Festlegen/Ändern darf der Organisator, der aktuelle Präsident oder der
  // Admin, und nur solange der Abend nicht läuft/abgeschlossen is (löst
  // Push + Mail an alle aus). Ohne Organisator wird zuerst gschnappt.
  // Ohne Organisieren: solange keiner organisiert, darf jeder einen Ausflug eintragen und ist damit Organisator
  const config = tenantConfig();
  const ausflugFrei = config.features.ohneOrga && config.typ === 'stammhaus' && !termin.planerId && termin.phase === 'reserviert';
  const darf = me.role === 'admin' || termin.planerId === me.id || me.id === getPraesidentId() || ausflugFrei;
  if (!darf) return;
  if (termin.phase === 'heute' || termin.phase === 'abgeschlossen') return;

  // Entweder ein offenes (gfundenes) Wirtshaus auswählen oder ein neues suchen
  let wid = String(formData.get('vorhandenesWirtshausId') ?? '').trim() || null;
  if (wid && !db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, wid)).get()) wid = null;
  if (!wid) wid = await wirtshausAusSuche(formData, null);
  if (!wid) return;

  const wirdAusflug = ausflugFrei && wid !== config.stammhausWirtshausId;
  db.update(termine).set({ wirtshausId: wid, phase: 'reserviert', ...(wirdAusflug ? { planerId: me.id } : {}) }).where(eq(termine.id, terminId)).run();
  await terminFestMelden(terminId, me.id);
  revalidateAll();
}

/** Wirtshaus steht: alle Spezln kriegen Push + Mail (außer dem, der's eingetragen hat) und können zu-/absagen. */
async function terminFestMelden(terminId: string, vonMemberId: string) {
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin?.wirtshausId) return;
  const wirtshaus = db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, termin.wirtshausId)).get();
  const wann = `${datumLang(termin.datum)}, ${termin.zeit} Uhr`;
  const titel = `📍 Steht fest: ${wirtshaus?.name ?? 'Wirtshaus'}`;
  const text = `Da gehts hin! ${wirtshaus?.name ?? '—'}${wirtshaus?.bezirk ? ` (${wirtshaus.bezirk})` : ''} am ${wann}. Jetzt abstimmen: sag zua oder ab, wer bis 3 Tag vorher abstimmt, kriagt an WP!`;
  // Mail mit Kalender-Anhang und Route, an alle mit „Termin steht fest“ im Profil
  const organisator = termin.planerId ? getAktiveMitglieder().find((m) => m.id === termin.planerId) : null;
  const mail = mailTerminFest(mailRahmen(), {
    terminId,
    uid: `${terminId}@${appHost()}`,
    datum: termin.datum,
    zeit: termin.zeit,
    datumText: datumLang(termin.datum),
    wirtshaus: wirtshaus?.name ?? 'Wirtshaus',
    adresse: wirtshaus?.adresse ?? null,
    bezirk: wirtshaus?.bezirk ?? null,
    routeUrl: navigationsUrl(wirtshaus ?? { name: 'Wirtshaus' }, tenantConfig().geo?.suchSuffix ?? null),
    organisator: organisator ? rufname(organisator) : null,
  });
  const empfaenger = mailAdressen(getAktiveMitglieder().filter((m) => m.id !== vonMemberId), 'termin');
  await Promise.allSettled([
    pushAnAlle(titel, text, '/termin'),
    mailAn(empfaenger, mail.betreff, mail.inhalt),
  ]);
}

// Nur echte Push-Dienste als Ziel, sonst könnte ein Abo den Server beliebige
// (auch interne) URLs anfragen lassen (SSRF).
function istPushDienst(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname;
    return (
      host === 'fcm.googleapis.com' ||
      host === 'updates.push.services.mozilla.com' ||
      host.endsWith('.push.services.mozilla.com') ||
      host.endsWith('.notify.windows.com') ||
      host.endsWith('.push.apple.com')
    );
  } catch {
    return false;
  }
}

/** Push-Abo eines Geräts speichern (kommt aus dem Service-Worker-Subscribe im Client). */
export async function pushAbonnieren(sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const me = await getCurrentMember();
  if (!me || !sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return;
  if (!istPushDienst(sub.endpoint)) return;
  db.insert(pushSubscriptions)
    .values({ id: newId('p'), memberId: me.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, createdAt: nowIso() })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { memberId: me.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    })
    .run();
}

/** Push für dieses Gerät abbestellen (Profil-Schalter): nur die eigene Subscription. */
export async function pushAbbestellen(endpoint: string) {
  const me = await getCurrentMember();
  if (!me || !endpoint) return;
  db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.memberId, me.id))).run();
}

export async function abstimmen(terminId: string, wert: 'zu' | 'ab') {
  // „Vielleicht" is abgschafft, alte Stimmen bleiben in der DB, neue gibt's nur no zu/ab
  if (wert !== 'zu' && wert !== 'ab') return;
  const me = await getCurrentMember();
  if (!me) redirect('/login');
  const vorhanden = db
    .select()
    .from(votes)
    .where(eq(votes.terminId, terminId))
    .all()
    .find((v) => v.memberId === me.id);
  if (vorhanden) {
    // erstmalsAm bleibt stehen, für den Abstimm-Bonus zählt die erste Stimme.
    // abgesagtAm: es zählt die LETZTE Absage (Absage-Frist im Strafenkatalog, „wer wackelt, zahlt“)
    const abgesagtAm = wert === 'ab' ? (vorhanden.wert === 'ab' ? vorhanden.abgesagtAm : nowIso()) : null;
    db.update(votes).set({ wert, updatedAt: nowIso(), abgesagtAm }).where(eq(votes.id, vorhanden.id)).run();
  } else {
    db.insert(votes)
      .values({ id: newId('v'), terminId, memberId: me.id, wert, updatedAt: nowIso(), erstmalsAm: nowIso(), abgesagtAm: wert === 'ab' ? nowIso() : null })
      .run();
  }
  revalidateAll();
}

export type OrgaErgebnis = { ok: true } | { ok: false; meldung: string };

/**
 * „I regle das!", sobald der Termin steht, schnappt sich den Organisator-
 * Posten, wer zuerst kommt. Reihum (Julius 29.12.2026): in den ersten Tagen
 * haben die Vorrang, die in der Runde noch nicht dran waren, danach ist die
 * Orga frei für alle (siehe orgaStand). Mit doppelOrga (WIR-046) darf jeder immer.
 */
export async function orgaSchnappen(terminId: string): Promise<OrgaErgebnis> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return { ok: false, meldung: 'Der Termin is nimmer da.' };
  if (termin.phase !== 'planung') return { ok: false, meldung: 'Der Termin is scho in der Reservierung, z’spät.' };
  if (termin.planerId) return { ok: false, meldung: 'Zu langsam, d’Orga hat sich scho wer gschnappt.' };
  const stand = orgaStand(me.id, termin);
  if (!stand.darf) {
    return { ok: false, meldung: `Du warst schon dran. Ab ${datumLang(stand.freiAb!)} ist die Orga für alle frei.` };
  }
  db.update(termine).set({ planerId: me.id }).where(eq(termine.id, terminId)).run();

  // 📣 Alle wissen lassen, dass d'Orga vergeben is, sonst rennen zwoa los
  const titel = '🙋 D’Orga is vergeben!';
  const text = `${anzeigeName(me)} reglt’s, organisiert den Stammtisch am ${datumLang(termin.datum)} und suacht a Wirtshaus aus.`;
  await pushAnAlle(titel, text, '/termin');
  revalidateAll();
  return { ok: true };
}

/**
 * Termin verschieben (Julius, 04.11.2026): Organisator, Präsident oder Admin
 * setzen ein neues Datum. Alle Zu-/Absagen werden zurückgesetzt (die WP fürs
 * rechtzeitige Abstimmen bleiben, erstmalsAm bleibt stehen), Erinnerungen
 * laufen für das neue Datum neu, alle kriegen Push und Mail.
 */
export async function terminVerschieben(terminId: string, formData: FormData): Promise<OrgaErgebnis> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin || termin.phase === 'abgeschlossen' || termin.erfasstVon) return { ok: false, meldung: 'Der Abend läuft schon, verschieben geht nimmer.' };
  if (me.role !== 'admin' && me.id !== getPraesidentId() && me.id !== termin.planerId) return { ok: false, meldung: 'Verschieben dürfen Organisator, Präsident und Admin.' };
  const datum = String(formData.get('datum') ?? '').trim();
  const zeitRoh = String(formData.get('zeit') ?? '').trim();
  const zeit = /^\d{2}:\d{2}$/.test(zeitRoh) ? zeitRoh : termin.zeit;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return { ok: false, meldung: 'Bitte ein Datum wählen.' };
  if (datum < berlinTag(nowIso())) return { ok: false, meldung: 'In die Vergangenheit verschieben geht ned.' };
  if (datum === termin.datum && zeit === termin.zeit) return { ok: false, meldung: 'Das ist ja der gleiche Termin.' };
  const altText = `${datumLang(termin.datum)}, ${termin.zeit} Uhr`;

  db.update(termine).set({ datum, zeit, phase: termin.phase === 'heute' ? 'reserviert' : termin.phase }).where(eq(termine.id, terminId)).run();
  // Stimmen zurück auf „keine Antwort“ (vielleicht), Absage-Zeitpunkt weg
  db.update(votes).set({ wert: 'vielleicht', abgesagtAm: null, updatedAt: nowIso() }).where(eq(votes.terminId, terminId)).run();
  db.delete(erinnerungen).where(eq(erinnerungen.terminId, terminId)).run();

  const wirtshaus = termin.wirtshausId ? db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, termin.wirtshausId)).get() : null;
  const datumText = datumLang(datum);
  const mail = mailTerminVerschoben(mailRahmen(), { altText, datumText, zeit, wirtshaus: wirtshaus?.name ?? null, von: anzeigeName(me) });
  await Promise.allSettled([
    pushAnAlle('📅 Stammtisch verschoben', `Neuer Termin: ${datumText}, ${zeit} Uhr. Bitte nochmal zu- oder absagen.`, '/termin'),
    mailAn(mailAdressen(getAktiveMitglieder(), 'termin'), mail.betreff, mail.inhalt),
  ]);
  revalidateAll();
  return { ok: true };
}

/**
 * Termin absagen (WIR-007, 09.11.2026): Präsident oder Admin, solange der
 * Abend noch nicht erfasst is. Der Termin fliegt mitsamt Stimmen,
 * Erinnerungen und Check-ins raus, drum gibt's dafür weder WP noch
 * Absage-Strafen; danach kann sofort a neuer Termin angesetzt werden.
 * Alle kriegen Push und Mail.
 */
export async function terminAbsagen(terminId: string, formData: FormData): Promise<OrgaErgebnis> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin || termin.phase === 'abgeschlossen' || termin.erfasstVon) return { ok: false, meldung: 'Der Abend läuft schon, absagen geht nimmer.' };
  if (me.role !== 'admin' && me.id !== getPraesidentId()) return { ok: false, meldung: 'Absagen dürfen nur Präsident und Admin.' };
  const grund = String(formData.get('grund') ?? '').trim().slice(0, 200) || null;
  const wirtshaus = termin.wirtshausId ? db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, termin.wirtshausId)).get() : null;
  const wannText = `${datumLang(termin.datum)}, ${termin.zeit} Uhr`;

  // Kasse hängt ohne Cascade am Termin: Einträge bleiben, nur der Bezug geht
  db.update(kasse).set({ terminId: null }).where(eq(kasse.terminId, terminId)).run();
  db.delete(termine).where(eq(termine.id, terminId)).run();

  const mail = mailTerminAbgesagt(mailRahmen(), { wannText, wirtshaus: wirtshaus?.name ?? null, von: anzeigeName(me), grund });
  await Promise.allSettled([
    pushAnAlle('Stammtisch abgesagt', `Der Stammtisch am ${wannText} fällt aus.${grund ? ` ${grund}` : ''}`, '/termin'),
    mailAn(mailAdressen(getAktiveMitglieder().filter((m) => m.id !== me.id), 'termin'), mail.betreff, mail.inhalt),
  ]);
  revalidateAll();
  return { ok: true };
}

export async function phaseSetzen(terminId: string, phase: 'planung' | 'reserviert' | 'heute') {
  const me = await getCurrentMember();
  if (!me) redirect('/login');
  if (!['planung', 'reserviert', 'heute'].includes(phase)) return;
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return;
  if (me.role !== 'admin' && termin.planerId !== me.id) return;
  // „Anmeldung schließen" geht erst am Stammtisch-Tag selbst (Berlin-Zeit)
  if (phase === 'heute' && termin.datum !== berlinTag(nowIso())) return;
  db.update(termine).set({ phase }).where(eq(termine.id, terminId)).run();
  revalidateAll();
}

export type BierdeckelErgebnis = { ok: true; hoiben: number } | { ok: false; meldung: string };

/**
 * Bierdeckel: eigene Hoiben LIVE am Stammtisch-Abend stricheln (ab der
 * Termin-Uhrzeit bis zum Abschluss). Schreibt den absoluten Stand in den
 * eigenen Besuchs-Eintrag, der Abschluss-Zettel übernimmt die Striche
 * dann als Vorbelegung. Jeder derf NUR für sich selber stricheln.
 */
/** Deckel bedienbar: am Abend selbst, und zum Selber-Nachtragen bis 7 Tag nach'm Abschluss. */
function deckelBedienbar(termin: { datum: string; zeit: string; phase: string; abgeschlossenAm: string | null }): boolean {
  return bierdeckelOffen(termin, nowIso()) || (termin.phase === 'abgeschlossen' && nachtragsfristOffen(termin.abgeschlossenAm));
}

/** Nie mehr ausgegebene Striche als Striche (der volle Nachtrag-Zettel setzt Hoibe direkt). */
function ausgegebenKappen(terminId: string) {
  currentTenant().sqlite
    .prepare('UPDATE besuche SET hoiben_ausgegeben = MIN(hoiben_ausgegeben, hoiben), schnaps_ausgegeben = MIN(schnaps_ausgegeben, schnaps) WHERE termin_id = ?')
    .run(terminId);
}

export async function hoibenStricheln(terminId: string, hoiben: number, weissbier?: number): Promise<BierdeckelErgebnis> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return { ok: false, meldung: 'Der Termin is nimmer da.' };
  if (!deckelBedienbar(termin)) {
    return { ok: false, meldung: `Da Bierdeckel is zua, gstrichelt wird am Stammtisch-Abend ab ${termin.zeit || '19:00'} Uhr und bis a Woch’ nach’m Abschluss.` };
  }
  // Die goldenen (ausgegebenen) Striche nimmt nur der Spender zurück, wegstreichen geht bis dorthin
  const alt = db.select().from(besuche).where(and(eq(besuche.terminId, terminId), eq(besuche.memberId, me.id))).get();
  const wert = Math.max(alt?.hoibenAusgegeben ?? 0, Math.min(30, Math.round(Number(hoiben) || 0)));
  // Weißbier-Anteil (in hoiben enthalten), nie mehr als Hoibe insgesamt
  const weisse = weissbier == null ? null : Math.max(0, Math.min(wert, Math.round(Number(weissbier) || 0)));
  const werte = { anwesend: true, hoiben: wert, ...(weisse == null ? {} : { weissbier: weisse }) };
  db.insert(besuche)
    .values({ id: newId('b'), terminId, memberId: me.id, ...werte })
    .onConflictDoUpdate({ target: [besuche.terminId, besuche.memberId], set: werte })
    .run();
  revalidatePath('/termin');
  revalidatePath('/');
  return { ok: true, hoiben: wert };
}

/** 🥃 Schnaps stricheln (nur Stammtische mit Feature schnaps), gleiche Regeln wie die Hoibe. */
export async function schnapsStricheln(terminId: string, schnaps: number): Promise<{ ok: true; schnaps: number } | { ok: false; meldung: string }> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  if (!tenantConfig().features.schnaps) return { ok: false, meldung: 'Bei euch wird ned gschnapselt.' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return { ok: false, meldung: 'Der Termin is nimmer da.' };
  if (!deckelBedienbar(termin)) {
    return { ok: false, meldung: `Da Bierdeckel is zua, gstrichelt wird am Stammtisch-Abend ab ${termin.zeit || '19:00'} Uhr und bis a Woch’ nach’m Abschluss.` };
  }
  const alt = db.select().from(besuche).where(and(eq(besuche.terminId, terminId), eq(besuche.memberId, me.id))).get();
  const wert = Math.max(alt?.schnapsAusgegeben ?? 0, Math.min(30, Math.round(Number(schnaps) || 0)));
  const werte = { anwesend: true, schnaps: wert };
  db.insert(besuche)
    .values({ id: newId('b'), terminId, memberId: me.id, ...werte })
    .onConflictDoUpdate({ target: [besuche.terminId, besuche.memberId], set: werte })
    .run();
  revalidatePath('/termin');
  revalidatePath('/');
  return { ok: true, schnaps: wert };
}

/** Abend-Chips am Bierdeckel (Taxler, Brodn, Schmarrn) für den eigenen Besuchs-Eintrag. */
export async function abendFlagsSetzen(terminId: string, flags: { taxi: boolean; brodn: boolean; kaisi: boolean }): Promise<{ ok: true } | { ok: false; meldung: string }> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return { ok: false, meldung: 'Der Termin is nimmer da.' };
  if (!bierdeckelOffen(termin, nowIso())) return { ok: false, meldung: 'Da Bierdeckel is zua.' };
  const werte = { anwesend: true, taxi: !!flags?.taxi, schweinsbraten: flags?.brodn ? 1 : 0, kaiserschmarrn: flags?.kaisi ? 1 : 0 };
  db.insert(besuche)
    .values({ id: newId('b'), terminId, memberId: me.id, ...werte })
    .onConflictDoUpdate({ target: [besuche.terminId, besuche.memberId], set: werte })
    .run();
  revalidatePath('/termin');
  return { ok: true };
}

/**
 * ⭐ Runde gschmissen (live am Tisch): a Bier- oder Schnaps-Runde für alle,
 * die grad anwesend san — jeder kriegt oans am Deckel dazu, beim Spender
 * zählt die Runde (runden_bier/runden_schnaps → Abschluss-Zettel, Kasse).
 */
export async function rundeSchmeissen(terminId: string, art: 'bier' | 'schnaps'): Promise<{ ok: true } | { ok: false; meldung: string }> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  if (art !== 'bier' && art !== 'schnaps') return { ok: false, meldung: 'Bier oder Schnaps?' };
  if (art === 'schnaps' && !tenantConfig().features.schnaps) return { ok: false, meldung: 'Bei euch wird ned gschnapselt.' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return { ok: false, meldung: 'Der Termin is nimmer da.' };
  if (!bierdeckelOffen(termin, nowIso())) return { ok: false, meldung: 'Da Bierdeckel is zua.' };
  // Spender is auf jeden Fall dabei
  db.insert(besuche)
    .values({ id: newId('b'), terminId, memberId: me.id, anwesend: true })
    .onConflictDoUpdate({ target: [besuche.terminId, besuche.memberId], set: { anwesend: true } })
    .run();
  const sqlite = currentTenant().sqlite;
  const tx = sqlite.transaction(() => {
    const spalte = art === 'bier' ? 'hoiben' : 'schnaps';
    // Der Strich is ausgegeben (golden am Deckel), aa beim Spender: der zahlt die ganze Runde.
    // Wer scho bei 30 is, kriegt nix mehr dazu und steht ned als Empfänger drin.
    const aspalte = art === 'bier' ? 'hoiben_ausgegeben' : 'schnaps_ausgegeben';
    const empfaenger = sqlite.prepare(`SELECT member_id FROM besuche WHERE termin_id = ? AND anwesend = 1 AND ${spalte} < 30`).all(terminId) as Array<{ member_id: string }>;
    const rundeId = newId('r');
    sqlite.prepare('INSERT INTO runden (id, termin_id, spender_id, art, created_at) VALUES (?, ?, ?, ?, ?)').run(rundeId, terminId, me.id, art, nowIso());
    const dazu = sqlite.prepare(`UPDATE besuche SET ${spalte} = ${spalte} + 1, ${aspalte} = ${aspalte} + 1 WHERE termin_id = ? AND member_id = ?`);
    const merken = sqlite.prepare('INSERT INTO runden_empfaenger (runde_id, member_id) VALUES (?, ?)');
    for (const { member_id } of empfaenger) {
      dazu.run(terminId, member_id);
      merken.run(rundeId, member_id);
    }
    const rspalte = art === 'bier' ? 'runden_bier' : 'runden_schnaps';
    sqlite.prepare(`UPDATE besuche SET ${rspalte} = ${rspalte} + 1 WHERE termin_id = ? AND member_id = ?`).run(terminId, me.id);
  });
  tx();
  revalidatePath('/termin');
  revalidatePath('/');
  return { ok: true };
}

/**
 * Eigene Runde zurücknehmen (vertippt): nur der Spender, nur solang der Deckel
 * offen is. Nimmt die letzte eigene Runde der Art bei allen Empfängern wieder runter.
 */
export async function rundeZuruecknehmen(terminId: string, art: 'bier' | 'schnaps'): Promise<{ ok: true } | { ok: false; meldung: string }> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  if (art !== 'bier' && art !== 'schnaps') return { ok: false, meldung: 'Bier oder Schnaps?' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return { ok: false, meldung: 'Der Termin is nimmer da.' };
  if (!bierdeckelOffen(termin, nowIso())) return { ok: false, meldung: 'Da Bierdeckel is zua.' };
  const sqlite = currentTenant().sqlite;
  const runde = sqlite.prepare('SELECT id FROM runden WHERE termin_id = ? AND spender_id = ? AND art = ? ORDER BY created_at DESC LIMIT 1').get(terminId, me.id, art) as { id: string } | undefined;
  if (!runde) return { ok: false, meldung: 'Da is koa Runde vo dir zum Zurücknehmen.' };
  const spalte = art === 'bier' ? 'hoiben' : 'schnaps';
  const aspalte = art === 'bier' ? 'hoiben_ausgegeben' : 'schnaps_ausgegeben';
  const rspalte = art === 'bier' ? 'runden_bier' : 'runden_schnaps';
  sqlite.transaction(() => {
    const empfaenger = sqlite.prepare('SELECT member_id FROM runden_empfaenger WHERE runde_id = ?').all(runde.id) as Array<{ member_id: string }>;
    const weg = sqlite.prepare(`UPDATE besuche SET ${spalte} = MAX(0, ${spalte} - 1), ${aspalte} = MAX(0, ${aspalte} - 1) WHERE termin_id = ? AND member_id = ?`);
    for (const { member_id } of empfaenger) weg.run(terminId, member_id);
    sqlite.prepare(`UPDATE besuche SET ${rspalte} = MAX(0, ${rspalte} - 1) WHERE termin_id = ? AND member_id = ?`).run(terminId, me.id);
    sqlite.prepare('DELETE FROM runden WHERE id = ?').run(runde.id);
  })();
  revalidatePath('/termin');
  revalidatePath('/');
  return { ok: true };
}

/**
 * „Wer war da“ abhaken + nächsten Termin ausmachen (Julius, 16.10.2026), NUR
 * die Logistik des Abends: wer da war, z’spät, wer zugesagt hat und ned kemma
 * is (→ offene Strafe), Bier + Weißbier am Wirtshaus. Hoibe und Marken trägt
 * jeder selber am Deckel ein. Das darf jeder ab 2 Std. nach Beginn
 * (abschlussOffen), der Erste kriegt PTS.terminAusmachen WP. Der Abend bleibt
 * dabei offen, geschlossen wird um 3 Uhr früh von allein (lib/abend.ts).
 * Nach dem Schließen läuft hier der Nachtrag (7 Tage, Orga-Team).
 */
export async function besuchAbschliessen(terminId: string, formData: FormData) {
  const me = await getCurrentMember();
  if (!me) redirect('/login');
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return;
  // Abschließen geht aus jeder offenen Phase, sobald der Abend rum is — a
  // ned gschlossene Anmeldung („reserviert") derf den Abschluss ned blockieren,
  // die Seite zeigt den Zettel dann nämlich scho an.
  if (termin.phase === 'abgeschlossen') {
    if (!nachtragsfristOffen(termin.abgeschlossenAm)) return;
  } else if (!abschlussOffen(termin, nowIso())) return;

  const gelistet = formData.getAll('memberId').map(String);
  // Zwoa Zettel: der schlanke Abschluss-Zettel (modus=zettel: nur da / z’spät / ned da,
  // alles andere kommt vom Deckel) und der volle Nachtrag-Zettel für Admin/Präsident.
  const zettel = formData.get('modus') === 'zettel';
  const statusVon = (id: string) => String(formData.get(`status_${id}`) ?? 'weg');
  const kaisiBestellt = !zettel && formData.get('kaisiBestellt') === 'on';
  const dabeiIds = zettel
    ? gelistet.filter((id) => statusVon(id) === 'da' || statusVon(id) === 'spaet')
    : gelistet.filter((id) => formData.get(`anwesend_${id}`) === 'on');
  const vorhandene = new Map(db.select().from(besuche).where(eq(besuche.terminId, terminId)).all().map((b) => [b.memberId, b]));

  // Für ALLE aktiven Mitglieder einen Besuchs-Eintrag schreiben (wichtig für die Serien):
  // gelistet-anwesend mit Werten, alle anderen als gefehlt. Die Bewertungs-Spalten
  // (sterne/kommentar/…) bleiben unangetastet, die gehören jedem selber.
  for (const m of getAktiveMitglieder()) {
    const anwesend = dabeiIds.includes(m.id);
    const alt = vorhandene.get(m.id);
    const altRunden = (alt?.rundenBier ?? 0) + (alt?.rundenSchnaps ?? 0);
    let werte;
    if (zettel) {
      // Schlanker Zettel: Hoibe, Schnaps, Marken und Runden bleiben, wia sie am Deckel stehen
      werte = {
        anwesend,
        zuSpaet: anwesend && statusVon(m.id) === 'spaet',
        hoiben: anwesend ? (alt?.hoiben ?? 0) : 0,
        weissbier: anwesend ? (alt?.weissbier ?? 0) : 0,
        schnaps: anwesend ? (alt?.schnaps ?? 0) : 0,
        kaiserschmarrn: anwesend ? (alt?.kaiserschmarrn ?? 0) : 0,
        schweinsbraten: anwesend ? (alt?.schweinsbraten ?? 0) : 0,
        taxi: anwesend && !!alt?.taxi,
        rundenBier: anwesend ? (alt?.rundenBier ?? 0) : 0,
        rundenSchnaps: anwesend ? (alt?.rundenSchnaps ?? 0) : 0,
      };
    } else {
      const hoiben = anwesend ? Math.max(0, Number(formData.get(`hoiben_${m.id}`) ?? 0) || 0) : 0;
      const schnaps = anwesend && tenantConfig().features.schnaps ? Math.max(0, Number(formData.get(`schnaps_${m.id}`) ?? 0) || 0) : 0;
      const brodn = anwesend && formData.get(`brodn_${m.id}`) === 'on';
      const runde = anwesend && formData.get(`runde_${m.id}`) === 'on';
      werte = {
        anwesend,
        zuSpaet: anwesend && formData.get(`spaet_${m.id}`) === 'on',
        hoiben,
        weissbier: Math.min(hoiben, alt?.weissbier ?? 0),
        schnaps,
        kaiserschmarrn: anwesend && kaisiBestellt ? 1 : 0, // geteilt, jeder hat mitgegessen
        schweinsbraten: brodn ? 1 : 0,
        taxi: anwesend && formData.get(`taxi_${m.id}`) === 'on',
        // Stern an: Deckel-Zähler bleiben (mind. 1 Runde), Stern aus: koa Runde
        rundenBier: runde ? Math.max(altRunden > 0 ? (alt?.rundenBier ?? 0) : 1, altRunden > 0 ? 0 : 1) : 0,
        rundenSchnaps: runde && altRunden > 0 ? (alt?.rundenSchnaps ?? 0) : 0,
      };
    }
    db.insert(besuche)
      .values({ id: newId('b'), terminId, memberId: m.id, ...werte })
      .onConflictDoUpdate({ target: [besuche.terminId, besuche.memberId], set: werte })
      .run();
  }
  ausgegebenKappen(terminId);

  // Wer abschließt, bewertet im selben Zug mit (Julius, 14.09.2026): koa extra
  // „Mei Bewertung" mehr für den Abschließer, anpassen geht danach wia bei allen.
  // Nur wenn er selber dabei war und Sterne mitgschickt hat.
  if ((formData.get('sterne') != null || formData.get('abend') === 'on') && dabeiIds.includes(me.id)) {
    const zehntel = (name: string) => {
      const v = Number(String(formData.get(name) ?? '').replace(',', '.'));
      return Number.isFinite(v) && v > 0 ? Math.min(5, Math.round(v * 10) / 10) : null;
    };
    const text = (name: string) => String(formData.get(name) ?? '').trim().slice(0, 500) || null;
    const sterne = zehntel('sterne');
    if (sterne != null || formData.get('abend') === 'on') {
      const kaisi = formData.get('kaisiProbiert') === 'on';
      const brodn = formData.get('brodnGessen') === 'on';
      db.update(besuche)
        .set({
          ...(sterne != null ? { sterne } : {}),
          kommentar: text('kommentar'),
          kaiserschmarrn: kaisi || kaisiBestellt ? 1 : 0,
          kaiserSterne: kaisi ? zehntel('kaiserSterne') : null,
          kaiserNotiz: kaisi ? text('kaiserNotiz') : null,
          schweinsbraten: brodn ? 1 : 0,
          brodnSterne: brodn ? zehntel('brodnSterne') : null,
          brodnNotiz: brodn ? text('brodnNotiz') : null,
        })
        .where(and(eq(besuche.terminId, terminId), eq(besuche.memberId, me.id)))
        .run();
    }
  }

  // Bier & Weißbier am Wirtshaus festhalten
  if (termin.wirtshausId) {
    const biersorte = String(formData.get('biersorte') ?? '').trim();
    const weissbier = String(formData.get('weissbier') ?? '').trim() || null;
    if (biersorte) {
      db.update(wirtshaeuser).set({ biersorte, weissbier }).where(eq(wirtshaeuser.id, termin.wirtshausId)).run();
    }
  }

  // Runden in die Kasse, Strafen aus dem Katalog (beim Schließen um 3 Uhr no amal frisch)
  abendRundenAufbauen(terminId, termin.wirtshausId);
  await abendStrafenBuchen(terminId);

  // Nachtrag nach'm Schließen: nur die Werte, sonst nix
  if (termin.phase === 'abgeschlossen') {
    revalidateAll();
    return;
  }

  // Wer zuerst abhakt, kriegt die WP und macht den nächsten Stammtisch aus
  // (nur wenn no koa neuer Termin steht). Der Abend selber bleibt offen bis 3 Uhr.
  const erstErfasst = !termin.erfasstVon;
  if (erstErfasst) {
    db.update(termine).set({ erfasstVon: me.id, erfasstAm: nowIso() }).where(eq(termine.id, terminId)).run();
  }
  const naechstesDatum = String(formData.get('naechstesDatum') ?? '').trim();
  if (erstErfasst && naechstesDatum > termin.datum && !getNaechsterTermin(termin)) {
    await terminAnlegen(naechstesDatum, String(formData.get('naechsteZeit') ?? '19:00').trim(), me.id);
  }
  revalidateAll();
}

/**
 * Wirtshaus-Foto aus der Google-Places-Suche (läuft im Client über die Maps-JS-Library,
 * weil der API-Key referrer-beschränkt ist) in der DB hinterlegen. Nur einmal, wird
 * nicht überschrieben, wenn schon ein Foto da ist.
 */
/**
 * Die PhotoService-URLs aus der Maps-JS-Library sind session-gebunden und
 * laufen nach kurzer Zeit ab (403). Der Server folgt der URL deshalb einmal
 * bis zur stabilen lh3.googleusercontent.com-Adresse und speichert DIE.
 */
async function stabileFotoUrl(photoUrl: string): Promise<string | null> {
  try {
    const host = new URL(photoUrl).hostname;
    if (!/(^|\.)googleapis\.com$/.test(host)) return photoUrl; // schon stabil
    const res = await fetch(photoUrl, { redirect: 'follow', signal: AbortSignal.timeout(6000) });
    if (res.ok && erlaubteFotoUrl(res.url)) return res.url;
  } catch {
    /* Netz/Timeout, dann lieber gar koa Foto als a bald kaputtes */
  }
  return null;
}

export async function wirtshausFotoSetzen(wirtshausId: string, photoUrl: string) {
  const me = await getCurrentMember();
  if (!me) redirect('/login');
  if (!tenantConfig().features.wirtshausFotos) return;
  if (!erlaubteFotoUrl(photoUrl)) return;
  const w = db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, wirtshausId)).get();
  if (!w || w.photoUrl) return;
  const stabil = await stabileFotoUrl(photoUrl);
  if (!stabil) return;
  // In `fotos` ablegen (lädt für immer zuverlässig); Fallback: stabile URL
  const fotoData = await fotoAlsDataUrl(stabil);
  db.update(wirtshaeuser).set({ photoUrl: fotoData ? fotoAblegen(wirtshausId, fotoData) : stabil }).where(eq(wirtshaeuser.id, wirtshausId)).run();
  revalidatePath('/karte');
}

/**
 * Orts-Backfill aus der Places-Textsuche im Client (wie das Foto): füllt NUR
 * fehlende Koordinaten/Adresse, v. a. für die Altbestand-Wirtshäuser, die
 * das Seed-Script ohne Ortsdaten anlegt.
 */
export async function wirtshausOrtSetzen(wirtshausId: string, daten: { lat: number; lng: number; adresse?: string | null }) {
  const me = await getCurrentMember();
  if (!me) redirect('/login');
  const lat = Number(daten?.lat);
  const lng = Number(daten?.lng);
  // Stadt & Umland (config.geo), alles andere ist ein Fehlgriff der Suche; ohne Geo-Config koa Grenze
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !imUmkreis(tenantConfig().geo, lat, lng)) return;
  const w = db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, wirtshausId)).get();
  if (!w || w.lat != null) return;
  const adresse = String(daten.adresse ?? '').trim().slice(0, 200) || null;
  db.update(wirtshaeuser)
    .set({ lat, lng, ...(w.adresse ? {} : { adresse }) })
    .where(eq(wirtshaeuser.id, wirtshausId))
    .run();
  revalidatePath('/karte');
}

export type BewertungErgebnis =
  | { ok: true; neuBewertet: boolean; neuerText: boolean }
  | { ok: false; meldung: string };

/**
 * „Mei Bewertung", jeder Spezl bewertet den Abend für sich: Sterne + Freitext
 * zum Wirtshaus, dazu Kaisi/Brodn NUR wenn er selber probiert hat. Der Abend-
 * Schnitt (und die Orga-WP) entsteht aus allen Einzel-Bewertungen; die Frei-
 * texte landen alle im Archiv. Offen ab dem Stammtisch-Abend (wie der Bier-
 * deckel) bis 7 Tage nach dem Abschluss, jederzeit änderbar, die WP
 * (+PTS.bewertung, +PTS.bewertungsText mit Text) gibt's natürlich nur einmal.
 */
export async function meineBewertung(terminId: string, formData: FormData): Promise<BewertungErgebnis> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return { ok: false, meldung: 'Der Termin is nimmer da.' };
  const offen =
    bierdeckelOffen(termin, nowIso()) ||
    (termin.phase === 'abgeschlossen' && nachtragsfristOffen(termin.abgeschlossenAm));
  if (!offen) {
    return { ok: false, meldung: 'D’Bewertung is zua, bewertet wird ab dem Stammtisch-Abend bis 7 Tag nach’m Abschluss.' };
  }
  const eigener = db
    .select()
    .from(besuche)
    .where(and(eq(besuche.terminId, terminId), eq(besuche.memberId, me.id)))
    .get();
  // Nach dem Abschluss steht fest, wer dabei war, bewerten derfen nur die.
  if (termin.phase === 'abgeschlossen' && !eigener?.anwesend) {
    return { ok: false, meldung: 'Du warst ned dabei, bewerten derfen nur d’Spezln vom Abend.' };
  }

  const zehntel = (name: string) => {
    const v = Number(String(formData.get(name) ?? '').replace(',', '.'));
    return Number.isFinite(v) && v > 0 ? Math.min(5, Math.round(v * 10) / 10) : null;
  };
  const text = (name: string) => String(formData.get(name) ?? '').trim().slice(0, 500) || null;
  const sterne = zehntel('sterne');
  // Stammhaus-Abend („Mei Abend“): koa Wirtshaus-Wertung, nur Brodn/Schmarrn + Wort
  const nurAbend = sterne == null && formData.get('abend') === 'on';
  if (sterne == null && !nurAbend) return { ok: false, meldung: 'Ohne Sterne koa Bewertung, dreh am Stepper.' };
  const kaisi = formData.get('kaisiProbiert') === 'on';
  const brodn = formData.get('brodnGessen') === 'on';
  const werte = {
    anwesend: true,
    ...(nurAbend ? {} : { sterne }),
    kommentar: text('kommentar'),
    // Kaisi/Brodn probiert → zählt auch als gegessen (belegt den Abschluss-Zettel vor)
    kaiserschmarrn: kaisi ? 1 : 0,
    kaiserSterne: kaisi ? zehntel('kaiserSterne') : null,
    kaiserNotiz: kaisi ? text('kaiserNotiz') : null,
    schweinsbraten: brodn ? 1 : 0,
    brodnSterne: brodn ? zehntel('brodnSterne') : null,
    brodnNotiz: brodn ? text('brodnNotiz') : null,
  };
  db.insert(besuche)
    .values({ id: newId('b'), terminId, memberId: me.id, ...werte })
    .onConflictDoUpdate({ target: [besuche.terminId, besuche.memberId], set: werte })
    .run();
  revalidateAll();
  return {
    ok: true,
    neuBewertet: eigener?.sterne == null,
    neuerText: !eigener?.kommentar?.trim() && !!werte.kommentar,
  };
}

export type CheckinErgebnis = { ok: true; erster: boolean } | { ok: false; meldung: string };

/**
 * Einchecken: wer scho im Wirtshaus sitzt, meldet sich, der Erste kriegt
 * PTS.checkin WP, sagt im Freitext wo ihr hockts („hinten rechts, bei der
 * Band") und alle Spezln kriegen an Push. Geht am Stammtisch-Tag ab
 * CHECKIN_VORLAUF_STUNDEN vor Beginn; markiert nebenbei die Anwesenheit
 * (belegt Bierdeckel & Abschluss-Zettel vor).
 */
export async function einchecken(terminId: string, formData: FormData): Promise<CheckinErgebnis> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, meldung: 'Ned angmeldt, bitte neu einloggen.' };
  const termin = db.select().from(termine).where(eq(termine.id, terminId)).get();
  if (!termin) return { ok: false, meldung: 'Der Termin is nimmer da.' };
  if (!checkinOffen(termin, nowIso())) {
    return { ok: false, meldung: `Eingecheckt wird am Stammtisch-Tag ab ${CHECKIN_VORLAUF_STUNDEN} Stund’ vor Beginn.` };
  }
  const platz = String(formData.get('platz') ?? '').trim().slice(0, 120) || null;
  const vorhandene = db.select().from(checkins).where(eq(checkins.terminId, terminId)).all();
  const meiner = vorhandene.find((c) => c.memberId === me.id);
  // Der ERSTE muss sagen, wo ihr hockts, Pflichtfeld (von Julius, 29.08.2026);
  // wer nachkommt, checkt mit oam Tipper ein.
  if (!meiner && vorhandene.length === 0 && !platz) {
    return { ok: false, meldung: 'Sag no dazua, wo ihr hockts, „hinten rechts", „bei der Band"… dann finden di d’Spezln.' };
  }
  if (meiner) {
    if (platz) db.update(checkins).set({ platz }).where(eq(checkins.id, meiner.id)).run();
  } else {
    db.insert(checkins)
      .values({ id: newId('c'), terminId, memberId: me.id, platz, createdAt: nowIso() })
      .run();
  }
  // Wer eingecheckt is, is da, Besuchs-Eintrag anlegen/markieren
  db.insert(besuche)
    .values({ id: newId('b'), terminId, memberId: me.id, anwesend: true })
    .onConflictDoUpdate({ target: [besuche.terminId, besuche.memberId], set: { anwesend: true } })
    .run();

  const erster = !meiner && vorhandene.length === 0;
  if (erster) {
    const wirtshaus = termin.wirtshausId
      ? db.select().from(wirtshaeuser).where(eq(wirtshaeuser.id, termin.wirtshausId)).get()
      : null;
    const titel = `🍺 ${anzeigeName(me)} is scho da!`;
    const text = `${anzeigeName(me)} sitzt scho im ${wirtshaus?.name ?? 'Wirtshaus'}${platz ? `, „${platz}“` : ''}. Nachkemma!`;
    await pushAnAlle(titel, text, '/');
  }
  revalidateAll();
  return { ok: true, erster };
}

/** Abschluss-Screen (/termin/abschluss): abschließen und zurück zur Termin-Seite. */
export async function abschliessenUndZurueck(terminId: string, formData: FormData) {
  await besuchAbschliessen(terminId, formData);
  redirect('/termin');
}
