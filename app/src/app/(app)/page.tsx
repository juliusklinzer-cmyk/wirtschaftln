import Link from 'next/link';
import { anzeigeName, urkundenName } from '@/lib/namen';
import { getCurrentMember, erzwingeProfil } from '@/lib/session';
import {
  getAktuellerTermin,
  getTerminMitWirtshaus,
  getVotesFuerTermin,
  getStats,
  getOffeneStrafen,
  getLetzterAbgeschlossenerTermin,
  orgaStand,
  getBesucheFuerTermin,
  getVergabeStand,
  getAktiveMitglieder,
  getUmfragen,
  getBekannteWirtshaeuser,
  getCheckinsFuerTermin,
  getWirtshausById,
  getNaechsterTermin,
  getPraesidentId,
  getSaldo,
} from '@/lib/queries';
import { offeneAntraege, darfEntscheiden } from '@/lib/aufnahme';
import { AufnahmeKarte, type AufnahmeZeile } from '@/components/domain/AufnahmeKarte';
import { aufnahmeEntscheiden } from './spezln/actions';
import { PTS, WACKELT_AB_UNENTSCHULDIGT, checkinOffen, bierdeckelOffen, abschlussOffen, berlinTag } from '@/lib/punkte';
import { nowIso } from '@/lib/ids';
import { aktuelleSaison } from '@/lib/saison';
import { vergabeWechsel, AEMTER_INFO, saisonBadges, feierTexte, praesidentInfo, pflichtVon } from '@/lib/badges';
import { praesidentGewaehlt } from '@/lib/praesident';
import { jahressiegerVon, letzteVergabe, siegerMeta, siegerSpruch, siegerUrkundeGrund } from '@/lib/jahressieger';
import { JahresFeier, type JahresFeierEintrag } from '@/components/domain/JahresFeier';
import { offenesGeschenk } from '@/lib/weihnachten';
import { WeihnachtsGeschenk } from '@/components/domain/WeihnachtsGeschenk';
import { offeneWahl, letzteWahl, wahlStand, wahlKandidaten, wahlErgebnis } from '@/lib/praesident-wahl';
import { WahlErgebnis, type ErgebnisZeile } from '@/components/domain/WahlErgebnis';
import { WahlKarte } from '@/components/domain/WahlKarte';
import { SERIEN_ABZEICHEN } from '@/lib/serien';
import { datumMittel, datumKurz, euro, euroRund } from '@/lib/format';
import { Avatar, Icon, KlappenKopf } from '@/components/ds';
import { ZusagenAuf } from '@/components/domain/ZusagenBlatt';
import { AbstimmungsStand } from '@/components/domain/AbstimmungsStand';
import { PushAktivieren } from '@/components/domain/PushAktivieren';
import { AppInstallieren } from '@/components/domain/AppInstallieren';
import { ErstesMal } from '@/components/shell/ErstesMal';
import { WirtshausGfunden } from '@/components/domain/WirtshausGfunden';
import { tenantConfig } from '@/lib/tenant-config';
import { strafenUebersicht, folgeWort, absageHinweis } from '@/lib/strafen-regeln';
import { RichtungsKnopf } from '@/components/domain/RichtungsKnopf';
import { BadgeFeier, type FeierBadge } from '@/components/domain/BadgeFeier';
import { CheckinKarte } from '@/components/domain/CheckinKarte';
import { orgaSchnappen, wirtshausFestlegen } from './termin/actions';
import { letzterAbendDaten, LetzterStammtisch, LetzterAbendBewertung } from '@/components/domain/LetzterStammtisch';
import { ZuErledigen, ErledigenPunkt } from '@/components/domain/ZuErledigen';
import { DahoamUebersicht } from '@/components/domain/DahoamUebersicht';
import { UmfrageKarte } from '@/components/domain/UmfrageKarte';
import { UmfragenBereich } from '@/components/domain/UmfrageNeu';
import { HoamTitel } from '@/components/domain/HoamTitel';
import { OrgaKnopf } from '@/components/domain/OrgaKnopf';
import { VorschlagenKnopf } from '@/components/domain/VorschlagenKnopf';
import { eyebrowStil, titelStil, wirtshausSchrift, zeileStil, hinweisStil, goldKnopfStil, rundKnopfStil } from '@/components/domain/hero-stil';
import { HeroBand } from '@/components/domain/HeroBand';
import { KassenKarte } from '@/components/domain/KassenKarte';
import { RangSpalte } from './spezln/rang-spalte';
import { ladeRanglisteDaten } from './spezln/daten';

// Der PayPal-Pool gehört dem Gründer-Stammtisch (Env, ned pro Mandant):
// andere Stammtische zahlen bar beim Kassenwart, sonst landet ihr Geld bei uns.
const GRUENDER_PAYPAL_URL = process.env.NEXT_PUBLIC_PAYPAL_POOL_URL;

export default async function HomePage() {
  const me = (await getCurrentMember())!;
  erzwingeProfil(me);
  const config = tenantConfig();
  // Aufnahme (WIR-013): Anträge, über die i entscheiden darf (als Bürge, Präsident oder Admin)
  const entscheider = me.role === 'admin' || me.id === getPraesidentId();
  const antraege: AufnahmeZeile[] = offeneAntraege()
    .filter((a) => darfEntscheiden(a, me))
    .map((a) => ({ id: a.id, name: a.name, seit: a.seit, buergeName: a.buergeName, ichBuerge: a.buergeId === me.id }));
  // Im Januar: Präsident und Admin an die Pflichten fürs neue Jahr erinnern (WIR-003), bis sie gespeichert sind
  const berlinJahrMonat = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' }).slice(0, 7);
  const pflichtenJahr = Number(berlinJahrMonat.slice(0, 4));
  const pflichtenHinweis = entscheider && berlinJahrMonat.endsWith('-01') && config.pflichtenJahr !== pflichtenJahr ? String(pflichtenJahr) : null;
  const PAYPAL_POOL_URL = config.istGruender ? GRUENDER_PAYPAL_URL : undefined;
  const jetzt = nowIso();
  const heute = berlinTag(jetzt);

  // Punkte & Ränge in der laufenden Saison (wia Header-Pill und Rangliste),
  // Serien übers Ganze (a Serie hört ned am Saisonwechsel auf)
  const saison = aktuelleSaison();
  const stats = getStats({ abDatum: saison.start });
  const allzeit = getStats();
  const meineStats = stats.find((s) => s.member.id === me.id);
  const meineAllzeit = allzeit.find((s) => s.member.id === me.id);
  const rangliste = [...stats].sort((a, b) => b.punkte - a.punkte);
  const meinRang = rangliste.findIndex((s) => s.member.id === me.id) + 1;
  const meineStrafen = getOffeneStrafen().filter((s) => s.eintrag.memberId === me.id);
  const strafSumme = meineStrafen.reduce((sum, s) => sum + Math.abs(s.eintrag.betragCents), 0);
  const unentschuldigt = meineAllzeit?.unentschuldigtStreak ?? 0;
  const wackelt = unentschuldigt >= WACKELT_AB_UNENTSCHULDIGT;
  const serieStrafe = strafenUebersicht().serie;
  const serieFolge = serieStrafe.aktiv && (serieStrafe.cents > 0 || serieStrafe.wp < 0) ? folgeWort(serieStrafe.cents, -serieStrafe.wp) : null;
  const termin = getAktuellerTermin();
  const letzter = getLetzterAbgeschlossenerTermin();
  // Stammtisch-Typ „Stammhaus“ (Hoam · Stammhaus 5a–5c): immer dasselbe Wirtshaus, Ausflüge als Ausnahme
  const stammhaus = config.typ === 'stammhaus' && config.stammhausWirtshausId ? getWirtshausById(config.stammhausWirtshausId) : null;

  // Umfragen: offene (no ned abgstimmt) stehen prominent unter der Termin-Karte,
  // scho beantwortete rutschen mit Ergebnis ans Seitenende.
  const alleUmfragen = getUmfragen();
  const offeneUmfragen = alleUmfragen.filter((u) => !u.stimmen.some((s) => s.memberId === me.id));
  const beantworteteUmfragen = alleUmfragen.filter((u) => u.stimmen.some((s) => s.memberId === me.id));

  // Neues Badge, Amt oder Serien-Abzeichen durch den letzten Stammtisch? → Vollbild-Feier beim
  // Öffnen (einmalig pro Gerät). Bei Ämtern: Patron-Grafik groß, Patron + Pflichten drunter, und wer
  // abgelöst wurde. Zu Badges und Ämtern gibt's eine Urkunde zum Teilen (Badge-Feier-Redesign 14.10.2026).
  const AMT_TITEL: Record<string, string> = { 'amt:praesident': 'Präsident', 'amt:schriftfuehrer': 'Schriftführer', 'amt:kassenwart': 'Kassenwart' };
  const mitglieder = getAktiveMitglieder();
  const nameVon = (id: string | null) => {
    const m = mitglieder.find((x) => x.id === id);
    return m ? anzeigeName(m) : null;
  };
  const feiern: FeierBadge[] = [];
  if (letzter) {
    const standVor = getVergabeStand(letzter.id);
    const standNach = getVergabeStand();
    const abendDatum = new Date(`${letzter.datum}T12:00:00`);
    const saisonAbend = aktuelleSaison(abendDatum);
    const urkundeBasis = {
      stammtisch: /stammtisch/i.test(config.name) ? config.name : `Stammtisch ${config.name}`,
      name: urkundenName(me) ?? anzeigeName(me),
      saison: saisonAbend.urkunde,
      praesident: nameVon(standNach.get('amt:praesident') ?? null),
      datum: abendDatum.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }),
      ort: config.stadt,
    };
    for (const w of vergabeWechsel(standVor, standNach)) {
      if (w.neuId !== me.id) continue;
      const amt = AMT_TITEL[w.key] ? (w.key === 'amt:praesident' ? praesidentInfo() : AEMTER_INFO[AMT_TITEL[w.key]]) : null;
      const badge = saisonBadges().find((b) => b.key === w.key);
      const slug = amt ? amt.slug : (badge?.slug ?? null);
      const texte = feierTexte(w.key, w.label, badge?.tag);
      const artikel = w.label.startsWith('Die ') ? `die neue ${w.label.slice(4)}` : `der neue ${w.label}`;
      const pflichten = amt ? amt.duties.split(' · ').map((t) => t.trim()).filter(Boolean) : [];
      // Was der Stammtisch selbst als Pflicht festgelegt hat (WIR-003)
      const eigenePflicht = amt ? pflichtVon(w.key) : (badge?.pflicht ?? null);
      const heiwong = w.key === 'heiwong';
      feiern.push({
        key: w.key,
        art: amt ? 'amt' : 'badge',
        slug,
        icon: w.icon,
        name: w.label,
        titel1: 'Du bist jetzt',
        titel2: `${artikel}!`,
        spruch: texte.spruch,
        infos: amt
          ? [{ icon: 'patron', text: `Patron: ${amt.patron}` }, ...pflichten.map((t, i) => ({ icon: i === 0 ? ('modus' as const) : ('pflicht' as const), text: t })), ...(eigenePflicht ? [{ icon: 'pflicht' as const, text: eigenePflicht }] : [])]
          : eigenePflicht ? [{ icon: 'pflicht', text: eigenePflicht }] : null,
        vorherName: nameVon(w.altId),
        urkunde: heiwong ? null : { ...urkundeBasis, badgeName: w.label, slug, icon: w.icon, grund: texte.urkundeGrund },
        knopf: heiwong ? 'Passt, i kimm wieder!' : undefined,
      });
    }
    // Serien-Abzeichen: Rekord-Serie vor und nach dem Abend vergleichen, neue Stufen feiern (kleiner, ruhiger)
    const rekordVor = getStats({ ohneTerminId: letzter.id }).find((s) => s.member.id === me.id)?.bestStreak ?? 0;
    const rekordNach = meineAllzeit?.bestStreak ?? 0;
    for (const a of SERIEN_ABZEICHEN) {
      if (rekordNach >= a.ab && rekordVor < a.ab) {
        feiern.push({
          key: `serie-${a.ab}`,
          art: 'serie',
          slug: `serie-${a.ab}`,
          icon: a.icon,
          name: a.name,
          eyebrow: 'Serien-Abzeichen',
          titel1: `${a.name}!`,
          titel2: `${a.ab} Abende in Folge`,
          spruch: 'Dieses Abzeichen bleibt für immer, auch wenn die Serie reißt.',
          knopf: 'Weiter geht’s',
        });
      }
    }
  }

  // Präsidentenwahl (Modus „gewählt“): offen → Wahl-Karte, frisch gewonnen → eigene Feier mit Urkunde
  const wahl = praesidentGewaehlt() ? offeneWahl() : null;
  const wahlInfo = wahl ? wahlStand(wahl.id, me.id) : null;
  const gewonnen = praesidentGewaehlt() ? letzteWahl() : null;
  // Ergebnis der letzten Wahl: zwei Wochen lang auf Hoam für alle
  const ergebnis = gewonnen && !wahl && Date.now() - Date.parse(gewonnen.ende) < 14 * 24 * 3600 * 1000 ? wahlErgebnis(gewonnen) : null;
  const ergebnisZeilen = (liste: Array<{ id: string; anzahl: number }>): ErgebnisZeile[] =>
    liste.flatMap((z) => {
      const m = mitglieder.find((x) => x.id === z.id);
      return m ? [{ id: m.id, name: anzeigeName(m), photoUrl: m.photoUrl, verein: m.verein, anzahl: z.anzahl }] : [];
    });
  const wahlFeier: FeierBadge | null =
    gewonnen && gewonnen.gewinnerId === me.id && Date.now() - Date.parse(gewonnen.ende) < 14 * 24 * 3600 * 1000
      ? (() => {
          const info = praesidentInfo();
          const texte = feierTexte('amt:praesident', 'Präsident');
          const datum = new Date(gewonnen.ende);
          return {
            key: 'amt:praesident',
            art: 'amt',
            slug: info.slug,
            icon: info.icon,
            name: 'Präsident',
            eyebrow: `Gewählt für ${gewonnen.jahr}`,
            titel1: 'Du bist jetzt',
            titel2: 'der neue Präsident!',
            spruch: texte.spruch,
            infos: [{ icon: 'patron', text: `Patron: ${info.patron}` }, ...info.duties.split(' · ').map((t, i) => ({ icon: i === 0 ? ('modus' as const) : ('pflicht' as const), text: t.trim() }))],
            urkunde: {
              stammtisch: /stammtisch/i.test(config.name) ? config.name : `Stammtisch ${config.name}`,
              name: urkundenName(me) ?? anzeigeName(me),
              badgeName: 'Präsident',
              slug: info.slug,
              icon: info.icon,
              saison: `Amtsjahr ${gewonnen.jahr}`,
              grund: texte.urkundeGrund,
              praesident: anzeigeName(me),
              datum: datum.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' }),
              ort: config.stadt,
            },
          };
        })()
      : null;

  // Weihnachtsgeschenk: ungewidmeter Geschenk-Token → Popup „Frohe Weihnachten“
  const geschenk = offenesGeschenk(me.id);

  // Jahressieger (an Silvester festgeschrieben): zwei Wochen lang die Silvester-Feier „Präsident des Jahres“
  const vergabe = letzteVergabe();
  const jahresFeiern: JahresFeierEintrag[] =
    vergabe && Date.now() - Date.parse(vergabe.am) < 14 * 24 * 3600 * 1000
      ? jahressiegerVon(vergabe.jahr)
          .filter((z) => z.memberId === me.id)
          .flatMap((z) => {
            const meta = siegerMeta(z.key);
            if (!meta) return [];
            const badge = saisonBadges().find((b) => b.key === z.key);
            const texte = feierTexte(z.key, meta.name, badge?.tag);
            return [{
              key: z.key,
              name: meta.name,
              slug: meta.slug,
              icon: meta.icon,
              jahr: vergabe.jahr,
              spruch: siegerSpruch(z.key, z.wert),
              urkunde: z.key === 'heiwong' ? null : {
                stammtisch: /stammtisch/i.test(config.name) ? config.name : `Stammtisch ${config.name}`,
                name: urkundenName(me) ?? anzeigeName(me),
                badgeName: meta.name,
                slug: meta.slug,
                icon: meta.icon,
                saison: `Jahr ${vergabe.jahr}`,
                grund: siegerUrkundeGrund(z.key, z.wert, vergabe.jahr, texte.urkundeGrund),
                praesident: nameVon(jahressiegerVon(vergabe.jahr).find((x) => x.key === 'amt:praesident')?.memberId ?? null),
                datum: `31. Dezember ${vergabe.jahr}`,
                ort: config.stadt,
              },
            }];
          })
      : [];

  /* ---------- Termin-Karte: a Karte, alle Phasen (Zustände 2a–2h) ---------- */
  let heroInhalt: React.ReactNode;
  // Foto fürs Hero-Band ab Tablet: das Wirtshaus vom nächsten Termin
  let heroBild: string | null = null;
  // „Wer kommt“: am Handy unten in der Karte, ab Desktop rechts neben dem Titel (Responsive 1a)
  let heroRechts: React.ReactNode = null;
  // Am Handy gibt es keine Kopfzeile mehr (Runde 2): Logo und Name vom Stammtisch stehen oben in der Karte
  const logoSrc = config.istGruender ? '/brand/wappen-256.png' : config.logoUrl ? `${config.logoUrl}?s=128` : '/brand/rauten-256.png';
  const heroKopfMit = (aktionen: React.ReactNode = null) => (
    <div className="wn-nur-handy" style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 12, borderBottom: '1px solid rgba(246,240,226,0.16)' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoSrc} alt="" width={30} height={30} style={{ height: 30, width: logoSrc.startsWith('/brand/') ? 'auto' : 30, borderRadius: logoSrc.startsWith('/brand/') ? 0 : 8, objectFit: 'cover', flex: 'none' }} />
      <span style={{ minWidth: 0, fontFamily: 'var(--font-fraktur)', fontSize: 24, lineHeight: 1, color: 'var(--pergament)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{config.name}</span>
      {aktionen && <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flex: 'none', position: 'relative', zIndex: 2 }}>{aktionen}</div>}
    </div>
  );
  const heroKopf = heroKopfMit();
  const uhr = (zeit: string) => (zeit.endsWith(':00') ? `${Number(zeit.slice(0, 2))} Uhr` : `${zeit} Uhr`);
  if (!termin) {
    heroInhalt = (
      <>
        {heroKopf}
        <span className="wn-nur-breit" style={{ ...eyebrowStil, color: 'rgba(246,240,226,0.7)' }}>Nächster Stammtisch</span>
        <h2 style={{ ...titelStil, fontSize: 36 }}>Noch offen</h2>
        <Link href="/termin" className="wn-press" style={goldKnopfStil}>Termin anlegen</Link>
      </>
    );
  } else {
    const { wirtshaus, planer } = getTerminMitWirtshaus(termin);
    heroBild = wirtshaus?.photoUrl ?? null;
    const alleVotes = getVotesFuerTermin(termin.id);
    const meinVote = alleVotes.find((v) => v.vote.memberId === me.id)?.vote.wert ?? null;
    const fristHinweis = absageHinweis(termin, alleVotes.find((v) => v.vote.memberId === me.id)?.vote, unentschuldigt, jetzt);
    const zugesagte = alleVotes
      .filter((v) => v.vote.wert === 'zu')
      .map((v) => ({ name: anzeigeName(v.member), photoUrl: v.member.photoUrl, verein: v.member.verein }));
    const ab = alleVotes.filter((v) => v.vote.wert === 'ab').length;
    const offen = Math.max(0, mitglieder.length - zugesagte.length - ab);
    // Ganze Liste fürs Wer-kommt-Blatt (Tipp auf die Zeile), wia auf der Termin-Seite
    const voteVon = (id: string) => alleVotes.find((v) => v.vote.memberId === id)?.vote.wert;
    const alsSpezl = (m: (typeof mitglieder)[number]) => ({ name: anzeigeName(m), photoUrl: m.photoUrl, verein: m.verein });
    const zusagenListen = {
      dabei: mitglieder.filter((m) => voteVon(m.id) === 'zu').map(alsSpezl),
      abgesagt: mitglieder.filter((m) => voteVon(m.id) === 'ab').map(alsSpezl),
      offen: mitglieder.filter((m) => { const v = voteVon(m.id); return v !== 'zu' && v !== 'ab'; }).map(alsSpezl),
    };
    const heuteTag = termin.datum === heute;
    const vorbei = termin.datum < heute;

    const checkin = checkinOffen(termin, jetzt);
    const abend = bierdeckelOffen(termin, jetzt);
    const abschluss = abschlussOffen(termin, jetzt);
    const stammtischTag = checkin || abend || abschluss;
    const planung = termin.phase === 'planung';
    const ichPlane = planer?.id === me.id;
    // Zusagen/Absagen gehen ab dem Moment, wo der Termin steht, auch ohne Wirtshaus:
    // der Organisator muss wissen, für wie viele er reserviert. Am Stammtisch-Tag is die Abstimmung durch.
    const abstimmbar = !stammtischTag && !vorbei;
    const gestimmt = meinVote === 'zu' || meinVote === 'ab';

    /* Die Karte in allen Phasen nach einem Muster (Runde 2): der Stand als Überschrift,
       darunter Datum und Uhrzeit in einer Statuszeile, ein Hauptknopf.
       Alles Weitere (Kalender, Route, Ausflug, Vorschlagen) gibt es mit einem Tipp auf die Karte im Termin-Tab. */
    // Überschrift sagt den Stand (Julius 27.12.): Wirtshaus, sonst wer organisiert, sonst die Frage danach.
    // Datum und Uhrzeit stehen darunter in normaler Schrift.
    const stammhausOffen = !wirtshaus && !!stammhaus && planung;
    const ueberschrift = wirtshaus?.name
      ?? (stammhausOffen ? stammhaus!.name
        : planer ? (ichPlane ? 'Du organisierst' : `${anzeigeName(planer)} organisiert’s`)
          : 'Wer organisiert’s?');
    const zusatz = wirtshaus
      ? (planer ? `(${ichPlane ? 'du' : anzeigeName(planer)})` : null)
      : stammhausOffen ? 'noch nicht bestätigt'
        : planer ? 'Wirtshaus offen' : null;
    const statusZeile = (
      <span style={{ ...zeileStil, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 8px' }}>
        <span style={{ fontWeight: 800, color: 'var(--pergament)' }}>{heuteTag ? 'Heute' : datumMittel(termin.datum)} · {uhr(termin.zeit)}</span>
        {zusatz && (
          <>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              {zusatz}
            </span>
          </>
        )}
      </span>
    );

    // Der eine Hauptknopf: erst die eigene Zu- oder Absage, danach der Schritt, der zur Phase passt
    let knopf: React.ReactNode = null;
    if (abstimmbar && !gestimmt) knopf = null;
    else if (planung && !termin.planerId) {
      // 2a: Orga frei. Wer in der Runde schon dran war, sieht in den Vorrang-Tagen statt dem Knopf, ab wann er darf
      const orga = orgaStand(me.id, termin);
      knopf = orga.darf
        ? <OrgaKnopf action={orgaSchnappen.bind(null, termin.id)} gesperrt={false} />
        : <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: 'rgba(246,240,226,0.72)' }}>Du warst schon dran. Ab {datumMittel(orga.freiAb!)} ist die Orga für alle frei.</span>;
    } else if (planung && ichPlane) {
      knopf = stammhaus ? (
        /* 5b: Stammhaus steht schon drin, ein Tipp bestätigt den Tisch */
        <form action={wirtshausFestlegen.bind(null, termin.id)} style={{ display: 'flex', flexDirection: 'column' }}>
          <input type="hidden" name="vorhandenesWirtshausId" value={stammhaus.id} />
          <button type="submit" className="wn-press" style={goldKnopfStil}>
            <Icon name="check-circle" size={20} />Wie immer im {stammhaus.name}
          </button>
        </form>
      ) : (
        <Link href="/termin" className="wn-press" style={goldKnopfStil}>Wirtshaus reservieren</Link>
      );
    } else if (!planung && abschluss && !termin.erfasstVon) {
      /* Nach dem Essen: wer „Wer war da“ abhakt, macht auch den nächsten Termin aus */
      knopf = <Link href="/termin/abschluss" className="wn-press" style={goldKnopfStil}>Nächsten Termin ausmachen</Link>;
    }

    const eingecheckte = checkin
      ? getCheckinsFuerTermin(termin.id).map(({ checkin: c, member: m }) => ({
          name: anzeigeName(m), photoUrl: m.photoUrl, verein: m.verein, platz: c.platz, istIch: m.id === me.id,
        }))
      : [];
    const meinBesuch = abend ? getBesucheFuerTermin(termin.id).find((b) => b.memberId === me.id) : undefined;
    const naechster = termin.erfasstVon ? getNaechsterTermin(termin) : null;

    // Kalender und Route: am Handy oben rechts in der Karte, sobald das Wirtshaus steht; ab Tablet immer im Band
    const kalenderRoute = (
      <>
        <a href={`/termin/${termin.id}/ics`} aria-label="Termin im Kalender speichern" title="Im Kalender speichern" style={rundKnopfStil}>
          <Icon name="calendar-plus" size={20} />
        </a>
        {wirtshaus && (
          <RichtungsKnopf
            ziel={{ name: wirtshaus.name, adresse: wirtshaus.adresse, lat: wirtshaus.lat, lng: wirtshaus.lng }}
            style={{ background: 'rgba(255,255,255,0.12)', boxShadow: 'none', border: '1px solid rgba(255,255,255,0.25)', color: 'var(--pergament)' }}
          />
        )}
      </>
    );

    heroInhalt = (
      <>
        {heroKopfMit(wirtshaus ? kalenderRoute : null)}
        <span className="wn-nur-breit" style={{ ...eyebrowStil, color: 'rgba(246,240,226,0.7)' }}>
          {heuteTag ? 'Heute ist Stammtisch' : vorbei ? 'Der Abend ist vorbei' : 'Nächster Stammtisch'}
        </span>
        <h2 style={{ ...titelStil, ...(wirtshaus || stammhausOffen ? wirtshausSchrift : null), fontSize: 34, lineHeight: 1.05, overflowWrap: 'anywhere' }}>{ueberschrift}</h2>
        {statusZeile}
        <div className="wn-nur-breit" style={{ display: 'flex', gap: 8, position: 'relative', zIndex: 2 }}>{kalenderRoute}</div>
        {knopf}
        {abstimmbar && <AbstimmungsStand knapp terminId={termin.id} terminDatum={termin.datum} meinVote={meinVote} fristHinweis={fristHinweis} />}

        {/* Stammtisch-Tag ab 2 Stund’ vor Beginn: Wer is scho da? */}
        {!planung && checkin && <CheckinKarte terminId={termin.id} eingecheckte={eingecheckte} />}

        {/* Ab der Termin-Uhrzeit: Dein Deckel als Kurzinfo, gstrichelt wird im Termin-Tab */}
        {!planung && abend && (
          <Link
            href="/termin"
            className="wn-press wn-hero-block"
            aria-label="Deinen Deckel öffnen"
            style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 'var(--r-md)', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.18)', color: 'inherit', textDecoration: 'none' }}
          >
            <Icon name="beer" size={22} stroke={2.2} style={{ flex: 'none', color: 'var(--pergament)' }} />
            <span className="wn-tnum" style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 800, color: 'var(--pergament)' }}>
              Dein Deckel: {meinBesuch?.hoiben ?? 0} Hoibe{config.features.schnaps ? ` · ${meinBesuch?.schnaps ?? 0} Schnaps` : ''}
            </span>
            <Icon name="chevron" size={18} style={{ color: 'rgba(246,240,226,0.6)', flex: 'none' }} />
          </Link>
        )}
        {abend && termin.erfasstVon && naechster && (
          <span style={hinweisStil}>Nächster Stammtisch: {datumMittel(naechster.datum)}, {uhr(naechster.zeit)}</span>
        )}
      </>
    );
    /* Wer kommt: Avatare der Zugesagten + Zählerstand, Tipp zeigt alle Zu- und Absagen */
    heroRechts = (
        <ZusagenAuf listen={zusagenListen} style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 12, borderTop: '1px solid rgba(246,240,226,0.16)' }}>
          {zugesagte.length > 0 && (
            <span style={{ display: 'inline-flex', flex: 'none' }}>
              {zugesagte.slice(0, 6).map((s, i) => (
                <span key={s.name} style={{ marginLeft: i === 0 ? 0 : -8, display: 'inline-flex', borderRadius: '50%', border: '2px solid var(--navy)', zIndex: 6 - i }}>
                  <Avatar src={s.photoUrl} name={s.name} size={26} verein={s.verein} />
                </span>
              ))}
              {zugesagte.length > 6 && (
                <span className="wn-tnum" style={{ marginLeft: -8, width: 30, height: 30, borderRadius: '50%', border: '2px solid var(--navy)', background: 'rgba(255,255,255,0.18)', color: 'var(--pergament)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800 }}>
                  +{zugesagte.length - 6}
                </span>
              )}
            </span>
          )}
          <span className="wn-tnum" style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'rgba(246,240,226,0.85)' }}>
            {zugesagte.length} dabei · {ab} abgesagt{!stammtischTag ? ` · ${offen} offen` : ''}
          </span>
          <Icon name="chevron" size={16} color="rgba(246,240,226,0.6)" style={{ flex: 'none' }} />
        </ZusagenAuf>
    );
  }

  const hero = <HeroBand bild={heroBild} rechts={heroRechts} href="/termin">{heroInhalt}</HeroBand>;

  // Ab Tablet steht der Rang links auf Dahoam (Responsive Redesign 1a/1b)
  const rang = ladeRanglisteDaten(me.id);
  // Letzter Stammtisch: die Kachel zeigt die Summe, die Karte darunter alles
  const abend = letzter ? letzterAbendDaten({ letzter, meId: me.id, stats, saisonStart: saison.start }) : null;
  const wahlBis = wahl ? `bis ${new Date(wahl.ende).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' })}` : '';

  return (
    <div className="wn-eintritt wn-staffel wn-dahoam wn-breit" style={{ padding: '20px 16px 28px', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <ErstesMal klasse="wn-staffel" />
      {letzter && feiern.length > 0 && <BadgeFeier terminId={letzter.id} feiern={feiern} />}
      {(() => {
        const jahresFeier = jahresFeiern.length > 0 && vergabe ? <JahresFeier jahr={vergabe.jahr} vorname={me.vorname || me.spitzname || me.name.split(' ')[0]} feiern={jahresFeiern} /> : null;
        return geschenk
          ? <WeihnachtsGeschenk vorname={me.vorname || me.spitzname || me.name.split(' ')[0]} token={geschenk.token} link={geschenk.link} jahr={geschenk.jahr} gewidmet={geschenk.gewidmet} weihnachtszeit={geschenk.weihnachtszeit} danach={jahresFeier} />
          : jahresFeier;
      })()}
      {wahlFeier && gewonnen && <BadgeFeier terminId={`wahl-${gewonnen.id}`} feiern={[wahlFeier]} />}

      {hero}

      {/* Alles, was auf mich wartet, als eine Liste. Ohne Zeile fällt der Block weg (auch die Zeilen, die erst im Browser entscheiden). */}
      <div className="wn-hinweise wn-dahoam-oben">
      {/* Offene Umfragen, bei denen meine Stimme fehlt: direkt unter der Termin-Karte, sofort abstimmbar */}
      {offeneUmfragen.length > 0 && (
        <section className="wn-dahoam-umfragen" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {offeneUmfragen.map((u) => (
            <UmfrageKarte key={u.umfrage.id} daten={u} meId={me.id} meRole={me.role} />
          ))}
        </section>
      )}
      <ZuErledigen>
        <ErledigenPunkt
          aktiv={antraege.length > 0}
          erledigt="Alles entschieden"
          titel={antraege.length > 1 ? 'Aufnahmeanträge' : 'Aufnahmeantrag'}
          unter={antraege.length === 1 ? `${antraege[0].name} will in die Runde` : `${antraege.length} wollen in die Runde`}
          zahl={antraege.length}
        >
          <AufnahmeKarte antraege={antraege} entscheider={entscheider} entscheiden={aufnahmeEntscheiden} />
        </ErledigenPunkt>
        {pflichtenHinweis && (
          <ErledigenPunkt
            href="/stammtisch#pflichten"
            titel="Pflichten fürs neue Jahr"
            unter={`Festlegen, wer ${pflichtenHinweis} was tun muss`}
          />
        )}
        {wahl && wahlInfo && (
          <ErledigenPunkt
            titel={wahl.stichwahl ? 'Stichwahl' : 'Präsidentenwahl'}
            unter={`${wahlInfo.meineStimme ? 'Du hast gewählt' : 'Deine Stimme fehlt'}, offen bis ${new Date(wahl.ende).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' })}`}
          >
            <WahlKarte
              wahlId={wahl.id}
              jahr={wahl.jahr}
              bisText={wahlBis}
              kandidaten={mitglieder.filter((m) => wahlKandidaten(wahl)?.includes(m.id) ?? true).map((m) => ({ id: m.id, name: anzeigeName(m), photoUrl: m.photoUrl, verein: m.verein }))}
              stichwahl={wahl.stichwahl}
              meineStimme={wahlInfo.meineStimme}
              abgestimmt={wahlInfo.abgestimmt}
              gesamt={mitglieder.length}
            />
          </ErledigenPunkt>
        )}
        {/* 3c: ab 3× unentschuldigt in Folge (Strafe laut Katalog) */}
        {wackelt && (
          <ErledigenPunkt
            rot
            titel="Du wackelst"
            unter={`${unentschuldigt}× unentschuldigt gefehlt`}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 4px' }}>
              <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.5, color: 'var(--ink-700)' }}>
                {unentschuldigt}× unentschuldigt gefehlt{serieFolge ? `, dafür sind ${serieFolge} fällig` : ''}. Beim nächsten Stammtisch wieder dabei sein!
              </span>
              {PAYPAL_POOL_URL && (
                <a href={PAYPAL_POOL_URL} target="_blank" rel="noopener noreferrer" className="wn-press" style={{ ...goldKnopfStil, minHeight: 44, fontSize: 14, borderRadius: 12, background: 'var(--paypal)', color: '#fff', boxShadow: 'none' }}>
                  Runde per PayPal zahlen{strafSumme > 0 ? ` · ${euro(strafSumme)}` : ''}
                </a>
              )}
              {PAYPAL_POOL_URL && <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-500)' }}>Oder bar beim Kassenwart.</span>}
            </div>
          </ErledigenPunkt>
        )}
        {/* 3d: offene Strafen. Mit PayPal-Pool klappt die Wahl auf, sonst geht's direkt zur Kasse */}
        {strafSumme > 0 && (
          <ErledigenPunkt
            href={PAYPAL_POOL_URL ? undefined : '/kasse'}
            rot
            titel={`${meineStrafen.length} offene ${meineStrafen.length === 1 ? 'Strafe' : 'Strafen'}`}
            unter="Bis zum nächsten Mal begleichen"
            zahl={euroRund(strafSumme)}
          >
            {PAYPAL_POOL_URL ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.5, color: 'var(--ink-700)' }}>Per PayPal oder bar beim Kassenwart.</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <a href={PAYPAL_POOL_URL} target="_blank" rel="noopener noreferrer" className="wn-press" style={{ flex: 1, minHeight: 44, borderRadius: 12, background: 'var(--paypal)', color: '#fff', fontSize: 14, fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    Per PayPal zahlen
                  </a>
                  <Link href="/kasse" className="wn-press" style={{ flex: 1, minHeight: 44, borderRadius: 12, border: '1.5px solid var(--ink-200)', background: 'var(--weiss)', color: 'var(--navy)', fontSize: 14, fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    Zur Kasse
                  </Link>
                </div>
              </div>
            ) : null}
          </ErledigenPunkt>
        )}
        {/* 3h: Bewertung des letzten Abends, 7 Tage offen. Danach steht die Wertung in der Karte „Letzter Stammtisch“ */}
        {abend && abend.dabei && abend.bewertungsFenster && (
          <ErledigenPunkt
            aktiv={abend.bewertungOffen}
            erledigt="Bewertet, vergelt’s Gott"
            titel={abend.stammhausAbend ? 'Wie war der Abend?' : 'Abend bewerten'}
            unter={`${abend.wirtshaus?.name ?? 'Letzter Stammtisch'} · ${datumKurz(abend.letzter.datum)}`}
            zahl={abend.stammhausAbend ? undefined : `+${PTS.bewertung} WP`}
          >
            <LetzterAbendBewertung daten={abend} startOffen />
          </ErledigenPunkt>
        )}
        {/* Nur im Browser: App aufs Handy (am iPhone gehen Benachrichtigungen erst nach der Installation) */}
        <AppInstallieren variante="zeile" />
        <PushAktivieren />
      </ZuErledigen>
      </div>

      <aside className="wn-nur-breit wn-dahoam-rang">
        <RangSpalte eintraege={rang.eintraege} aemter={rang.aemterListe} galerie={rang.galerie} badgeInfos={rang.badgeInfos} saisonLabel={rang.saison.label} />
      </aside>

      <div className="wn-spalte wn-dahoam-mitte">
        {ergebnis && gewonnen && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <HoamTitel>Wahlergebnis</HoamTitel>
            <WahlErgebnis jahr={gewonnen.jahr} zeilen={ergebnisZeilen(ergebnis.stimmen)} abgegeben={ergebnis.abgegeben} einstimmig={ergebnis.einstimmig} vorrunde={ergebnis.vorrunde ? ergebnisZeilen(ergebnis.vorrunde) : null} />
          </section>
        )}

        {/* Am Handy vier Kacheln, die Details klappen darunter auf. Ab Tablet stehen Rang und Kasse als Spalten daneben. */}
        <DahoamUebersicht
          daten={{
            serie: { laeuft: Math.max(0, meineAllzeit?.streak ?? 0), rekord: meineAllzeit?.bestStreak ?? 0 },
            letzter: abend ? { wp: abend.delta, wirtshaus: abend.wirtshaus?.name ?? datumKurz(abend.letzter.datum) } : null,
            kasse: { stand: euroRund(getSaldo()), offen: strafSumme > 0 ? euroRund(strafSumme) : null },
            umfragen: { laufend: alleUmfragen.length },
          }}
          letzter={abend ? <LetzterStammtisch daten={abend} /> : null}
          umfragen={
            <UmfragenBereich anzahl={beantworteteUmfragen.length}>
              {beantworteteUmfragen.map((u) => (
                <UmfrageKarte key={u.umfrage.id} daten={u} meId={me.id} meRole={me.role} />
              ))}
            </UmfragenBereich>
          }
        />

        {/* Wirtshaus entdeckt, darf jeder: landet als Pin auf der Karte, wer schon dort war, bewertet gleich mit. */}
        <details
          id="wirtshaus-gfunden"
          className="wn-weich"
          style={{ background: 'var(--weiss)', border: '1px solid var(--ink-100)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--sh-xs)', overflow: 'hidden', scrollMarginTop: 12 }}
        >
          <KlappenKopf
            pad="16px"
            chip={
              <span className="wn-tnum" style={{ flex: 'none', fontSize: 13, fontWeight: 700, color: 'var(--ink-500)' }}>
                +{PTS.vorschlag} WP
              </span>
            }
          >
            {config.typ === 'stammhaus' ? 'Wirtshaus fürs Lexikon?' : 'Wirtshaus gefunden?'}
          </KlappenKopf>
          <div style={{ padding: '0 16px 16px' }}>
            <WirtshausGfunden bekannte={getBekannteWirtshaeuser()} />
          </div>
        </details>
      </div>

      <aside className="wn-nur-breit wn-dahoam-kasse">
        <KassenKarte meId={me.id} />
      </aside>
    </div>
  );
}
