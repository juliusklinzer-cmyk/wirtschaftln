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
  orgaMussAussetzen,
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
import { Scroll } from '@phosphor-icons/react/dist/ssr/Scroll';
import { Handshake } from '@phosphor-icons/react/dist/ssr/Handshake';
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
import { datumMittel, datumKurz, euro } from '@/lib/format';
import { Avatar, Icon, KlappenKopf } from '@/components/ds';
import { ZusagenAuf } from '@/components/domain/ZusagenBlatt';
import { AbstimmungsStand } from '@/components/domain/AbstimmungsStand';
import { PushAktivieren } from '@/components/domain/PushAktivieren';
import { AppInstallieren } from '@/components/domain/AppInstallieren';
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
import { eyebrowStil, titelStil, zeileStil, hinweisStil, goldKnopfStil, rundKnopfStil, blockStil } from '@/components/domain/hero-stil';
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
      saison: `${saisonAbend.label.includes('Herbst') ? 'Herbst' : 'Frühjahrs'}-Saison ${saisonAbend.jahr}`,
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
  if (!termin) {
    heroInhalt = (
      <>
        <span style={eyebrowStil}>Nächster Stammtisch</span>
        <h2 style={{ ...titelStil, fontSize: 38 }}>Noch nix ausgemacht</h2>
        <span style={zeileStil}>Leg einen Termin an, dann kann sich einer den Organisator-Posten schnappen.</span>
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

    const kalenderKnopf = (
      <a href={`/termin/${termin.id}/ics`} aria-label="Termin im Kalender speichern" title="Im Kalender speichern" style={rundKnopfStil}>
        <Icon name="calendar-plus" size={20} />
      </a>
    );

    const checkin = checkinOffen(termin, jetzt);
    const abend = bierdeckelOffen(termin, jetzt);
    const abschluss = abschlussOffen(termin, jetzt);
    const stammtischTag = checkin || abend || abschluss;
    // Zusagen/Absagen gehen ab dem Moment, wo der Termin steht, auch ohne Wirtshaus:
    // der Organisator muss wissen, für wie viele er reserviert. Am Stammtisch-Tag is die Abstimmung durch.
    const abstimmung = !stammtischTag && !vorbei
      ? <AbstimmungsStand terminId={termin.id} terminDatum={termin.datum} meinVote={meinVote} fristHinweis={fristHinweis} />
      : null;

    if (termin.phase === 'planung' && !termin.planerId) {
      /* 2a: Termin steht, Orga frei */
      const orgaGesperrt = orgaMussAussetzen(me.id);
      heroInhalt = (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span style={eyebrowStil}>Nächster Stammtisch</span>
            {kalenderKnopf}
          </div>
          {/* Das Datum steht schon, nur der Organisator fehlt */}
          <h2 style={{ ...titelStil, fontSize: 38 }}>Wer organisiert’s?</h2>
          <span style={zeileStil}>
            {datumMittel(termin.datum)} · {termin.zeit} · {orgaGesperrt ? 'Der Posten ist noch frei.' : `Der Posten ist frei und bringt bis zu +${PTS.orgaMax} WP.`}
          </span>
          <OrgaKnopf action={orgaSchnappen.bind(null, termin.id)} gesperrt={orgaGesperrt} />
          {abstimmung}
        </>
      );
    } else if (termin.phase === 'planung') {
      /* 2b: Planung, Wirtshaus wird gesucht */
      const ichPlane = planer?.id === me.id;
      const planerName = planer ? anzeigeName(planer) : 'der Organisator';
      heroInhalt = stammhaus ? (
        /* 5b: Stammhaus steht scho drin, ein Tipp bestätigt den Tisch, oder man trägt einen Ausflug ein */
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span style={eyebrowStil}>{datumMittel(termin.datum)} · {termin.zeit}</span>
            {kalenderKnopf}
          </div>
          <h2 style={{ ...titelStil, fontSize: 36 }}>{ichPlane ? 'Wo geht’s hin?' : `${planerName} reglt’s`}</h2>
          <span style={zeileStil}>{ichPlane ? 'Du organisierst diesmal.' : 'Der Tisch wird noch bestätigt.'}</span>
          {ichPlane && (
            <>
              <form action={wirtshausFestlegen.bind(null, termin.id)} style={{ display: 'flex', flexDirection: 'column' }}>
                <input type="hidden" name="vorhandenesWirtshausId" value={stammhaus.id} />
                <button type="submit" className="wn-press" style={{ ...goldKnopfStil, minHeight: 52 }}>
                  <Icon name="check-circle" size={20} />Wie immer im {stammhaus.name}
                </button>
              </form>
              <Link href="/termin" className="wn-press" style={{ ...goldKnopfStil, minHeight: 48, background: 'transparent', boxShadow: 'none', border: '1.5px solid rgba(246,240,226,0.3)', color: 'var(--pergament)', fontSize: 15, fontWeight: 700 }}>
                <Icon name="pin-plus" size={18} />Ausflug: heute mal woanders
              </Link>
            </>
          )}
          {abstimmung}
        </>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span style={eyebrowStil}>Nächster Stammtisch · Planung</span>
            {kalenderKnopf}
          </div>
          <h2 style={{ ...titelStil, fontSize: 38 }}>{ichPlane ? 'Du suchst noch' : `${planerName} sucht noch`}</h2>
          <span style={zeileStil}>{datumMittel(termin.datum)} · {termin.zeit} · Wirtshaus wird gesucht</span>
          {ichPlane ? (
            <Link href="/termin" className="wn-press" style={goldKnopfStil}>Wirtshaus reservieren</Link>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 'var(--r-md)', background: 'rgba(255,255,255,0.08)', border: '1px dashed rgba(208,173,102,0.5)' }}>
              <Icon name="pin-plus" size={22} color="var(--gold-bright)" />
              <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, color: 'var(--pergament)' }}>
                Du kennst ein gutes? Schlag’s {planerName} vor.
              </span>
              <VorschlagenKnopf />
            </div>
          )}
          {abstimmung}
        </>
      );
    } else {
      /* 2c–2h: reserviert, Stammtisch-Tag, Abend vorbei */
      const eingecheckte = checkin
        ? getCheckinsFuerTermin(termin.id).map(({ checkin: c, member: m }) => ({
            name: anzeigeName(m), photoUrl: m.photoUrl, verein: m.verein, platz: c.platz, istIch: m.id === me.id,
          }))
        : [];
      const meinBesuch = abend ? getBesucheFuerTermin(termin.id).find((b) => b.memberId === me.id) : undefined;
      const naechster = termin.erfasstVon ? getNaechsterTermin(termin) : null;
      const name = wirtshaus?.name ?? (planer ? `${anzeigeName(planer)} reglt’s` : 'Stammtisch');
      // Stammhaus-Abend („wie immer“) oder Ausflug woanders hin (5a/5c)
      const stammhausAbend = !!stammhaus && wirtshaus?.id === stammhaus.id;
      const ausflug = !!stammhaus && !!wirtshaus && !stammhausAbend;
      heroInhalt = (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
              <span style={eyebrowStil}>
                {heuteTag ? 'Heute ist Stammtisch' : vorbei ? 'Der Abend ist vorbei' : stammhausAbend ? 'Nächster Stammtisch · Stammhaus' : 'Nächster Stammtisch'}
                {/* Ab Tablet steht das Datum scho im Eyebrow (Responsive 1a) */}
                <span className="wn-nur-breit"> · {heuteTag ? 'Heute' : datumMittel(termin.datum)} · {termin.zeit}</span>
              </span>
              <h2 style={{ ...titelStil, fontSize: name.length > 16 ? 30 : 40, overflowWrap: 'anywhere' }}>{name}</h2>
              <span style={zeileStil}>
                <span className="wn-nur-handy">
                  {heuteTag ? 'Heute' : datumMittel(termin.datum)} · {termin.zeit}
                  {stammhausAbend ? ' · wie immer' : wirtshaus?.bezirk ? ` · ${wirtshaus.bezirk}` : ''}
                </span>
                {/* Ab Tablet: Adresse mit Pin und Status-Chip (1a) */}
                <span className="wn-nur-breit wn-hero-ort">
                  <Icon name="pin" size={16} style={{ flex: 'none' }} />
                  <span>{wirtshaus?.adresse ?? wirtshaus?.bezirk ?? (stammhausAbend ? 'wie immer' : config.stadt)} ·</span>
                  <span style={{ fontSize: 12, fontWeight: 800, padding: '4px 10px', borderRadius: 999, whiteSpace: 'nowrap', background: heuteTag ? 'rgba(230,198,132,0.25)' : vorbei ? 'rgba(246,240,226,0.14)' : 'rgba(46,139,87,0.35)', color: heuteTag ? 'var(--gold-bright)' : vorbei ? 'rgba(246,240,226,0.85)' : '#9FE2B8' }}>
                    {heuteTag ? 'Heute' : vorbei ? 'Vorbei' : stammhausAbend ? 'Wie immer' : 'Reserviert'}
                  </span>
                </span>
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, flex: 'none' }}>
              {ausflug && (
                <span style={{ fontSize: 11, fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: 'var(--grad-gold)', color: 'var(--navy-900)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Icon name="compass" size={13} />Ausflug
                </span>
              )}
            <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
              {!stammtischTag && kalenderKnopf}
              {wirtshaus && (
                <RichtungsKnopf
                  ziel={{ name: wirtshaus.name, adresse: wirtshaus.adresse, lat: wirtshaus.lat, lng: wirtshaus.lng }}
                  style={{ background: 'rgba(255,255,255,0.12)', boxShadow: 'none', border: '1px solid rgba(255,255,255,0.25)', color: 'var(--pergament)' }}
                />
              )}
            </div>
            </div>
          </div>

          {/* Vorher: Zusagen/Absagen. Am Stammtisch-Tag is die Abstimmung durch. */}
          {abstimmung}
          {!stammtischTag && stammhausAbend && planer && (
            <span style={hinweisStil}>Tisch bestätigt von {anzeigeName(planer)}</span>
          )}

          {/* Stammtisch-Tag ab 2 Stund’ vor Beginn: Wer is scho da? */}
          {checkin && <CheckinKarte terminId={termin.id} eingecheckte={eingecheckte} />}

          {/* Ab der Termin-Uhrzeit: Dein Deckel als Kurzinfo, gstrichelt wird im Termin-Tab */}
          {abend && (
            <Link
              href="/termin"
              className="wn-press wn-hero-block"
              aria-label="Deinen Deckel öffnen"
              style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 'var(--r-md)', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.18)', color: 'inherit', textDecoration: 'none' }}
            >
              <span style={{ width: 52, height: 52, flex: 'none', borderRadius: '50%', background: 'var(--pergament)', border: '3px double var(--gold)', color: 'var(--navy)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="beer" size={24} stroke={2.2} />
              </span>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="wn-tnum" style={{ fontSize: 15, fontWeight: 800, color: 'var(--pergament)' }}>
                  {meinBesuch?.hoiben ?? 0} Hoibe{config.features.schnaps ? ` · ${meinBesuch?.schnaps ?? 0} Schnaps` : ''}
                </span>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'rgba(246,240,226,0.7)' }}>Dein Deckel heute</span>
              </div>
              <Icon name="chevron" size={20} style={{ color: 'var(--gold-bright)', flex: 'none' }} />
            </Link>
          )}

          {/* Nach’m Essen: wer „Wer war da“ abhakt und den nächsten Termin ausmacht, kriegt die WP.
              Der Deckel bleibt offen bis 3 Uhr früh, dann schließt sich der Abend von allein. */}
          {abschluss && !termin.erfasstVon && (
            <div style={blockStil}>
              <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--gold-bright)' }}>Wer macht den nächsten Termin aus?</span>
              <span style={{ ...hinweisStil, color: 'rgba(246,240,226,0.75)' }}>
                Wer zuerst abhakt, wer da war, bekommt +{PTS.terminAusmachen} WP.
              </span>
              <Link href="/termin/abschluss" className="wn-press" style={goldKnopfStil}>Nächsten Termin ausmachen</Link>
            </div>
          )}
          {abend && termin.erfasstVon && naechster && (
            <span style={{ ...hinweisStil, color: 'rgba(246,240,226,0.75)' }}>
              Nächster Stammtisch steht: {datumMittel(naechster.datum)} · {naechster.zeit} Uhr
            </span>
          )}

        </>
      );
    }
    /* Wer kommt: Avatare der Zugesagten + Zählerstand, Tipp zeigt alle Zu- und Absagen */
    heroRechts = (
        <ZusagenAuf listen={zusagenListen} style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 12, borderTop: '1px solid rgba(208,173,102,0.3)' }}>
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

  const hero = <HeroBand bild={heroBild} rechts={heroRechts}>{heroInhalt}</HeroBand>;

  // Ab Tablet steht der Rang links auf Dahoam (Responsive Redesign 1a/1b)
  const rang = ladeRanglisteDaten(me.id);
  // Letzter Stammtisch: die Kachel zeigt die Summe, die Karte darunter alles
  const abend = letzter ? letzterAbendDaten({ letzter, meId: me.id, stats, saisonStart: saison.start }) : null;
  const wahlBis = wahl ? `bis ${new Date(wahl.ende).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' })}` : '';

  return (
    <div className="wn-eintritt wn-dahoam wn-breit" style={{ padding: '20px 16px 28px', display: 'flex', flexDirection: 'column', gap: 24 }}>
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
      <ZuErledigen>
        <ErledigenPunkt
          aktiv={antraege.length > 0}
          erledigt="Alles entschieden"
          ton="gold"
          icon={<Handshake size={20} weight="fill" />}
          titel={antraege.length > 1 ? 'Aufnahmeanträge' : 'Aufnahmeantrag'}
          unter={antraege.length === 1 ? `${antraege[0].name} will in die Runde` : `${antraege.length} wollen in die Runde`}
          zahl={antraege.length}
        >
          <AufnahmeKarte antraege={antraege} entscheider={entscheider} entscheiden={aufnahmeEntscheiden} />
        </ErledigenPunkt>
        {pflichtenHinweis && (
          <ErledigenPunkt
            href="/stammtisch#pflichten"
            ton="gold"
            icon={<Scroll size={20} weight="fill" />}
            titel="Pflichten fürs neue Jahr"
            unter={`Festlegen, wer ${pflichtenHinweis} was tun muss`}
          />
        )}
        {wahl && wahlInfo && (
          <ErledigenPunkt
            ton="gold"
            icon={<Icon name="crown" size={20} />}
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
            ton="rot"
            icon={<Icon name="warning" size={20} />}
            titel="Du wackelst"
            unter={`${unentschuldigt}× unentschuldigt gefehlt`}
          >
            <div style={{ padding: 14, borderRadius: 'var(--r-md)', background: 'var(--strafe-bg)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.5, color: 'var(--ink-700)' }}>
                {unentschuldigt}× unentschuldigt gefehlt{serieFolge ? `, dafür sind ${serieFolge} fällig` : ''}. Beim nächsten Stammtisch wieder dabei sein!
              </span>
              {PAYPAL_POOL_URL && (
                <a href={PAYPAL_POOL_URL} target="_blank" rel="noopener noreferrer" className="wn-press" style={{ ...goldKnopfStil, minHeight: 44, fontSize: 14, borderRadius: 12 }}>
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
            ton="rot"
            icon={<Icon name="coins" size={20} />}
            titel={`${meineStrafen.length} offene ${meineStrafen.length === 1 ? 'Strafe' : 'Strafen'}`}
            unter="Bis zum nächsten Mal begleichen"
            zahl={euro(strafSumme)}
          >
            {PAYPAL_POOL_URL ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.5, color: 'var(--ink-700)' }}>Per PayPal oder bar beim Kassenwart.</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <a href={PAYPAL_POOL_URL} target="_blank" rel="noopener noreferrer" className="wn-press" style={{ flex: 1, minHeight: 44, borderRadius: 12, background: 'var(--strafe)', color: '#fff', fontSize: 14, fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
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
        {/* Offene Umfragen: meine Stimme fehlt noch */}
        {offeneUmfragen.length > 0 && (
          <ErledigenPunkt
            icon={<Icon name="clipboard" size={20} />}
            titel={offeneUmfragen.length === 1 ? 'Umfrage' : 'Umfragen'}
            unter={offeneUmfragen.length === 1 ? offeneUmfragen[0].umfrage.frage : 'Deine Stimme fehlt'}
            zahl={offeneUmfragen.length}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {offeneUmfragen.map((u) => (
                <UmfrageKarte key={u.umfrage.id} daten={u} meId={me.id} meRole={me.role} />
              ))}
            </div>
          </ErledigenPunkt>
        )}
        {/* 3h: Bewertung des letzten Abends, 7 Tage offen. Danach steht die Wertung in der Karte „Letzter Stammtisch“ */}
        {abend && abend.dabei && abend.bewertungsFenster && (
          <ErledigenPunkt
            aktiv={abend.bewertungOffen}
            erledigt="Bewertet, vergelt’s Gott"
            ton="gold"
            icon={<Icon name="star" size={20} />}
            titel={abend.stammhausAbend ? 'Wie war der Abend?' : 'Abend bewerten'}
            unter={`${abend.wirtshaus?.name ?? 'Letzter Stammtisch'} · ${datumKurz(abend.letzter.datum)}`}
            zahl={abend.stammhausAbend ? undefined : `+${PTS.bewertung} WP`}
          >
            <LetzterAbendBewertung daten={abend} startOffen />
          </ErledigenPunkt>
        )}
        {/* Nur im Browser: App aufs Handy (am iPhone gehen Benachrichtigungen erst nach der Installation) */}
        <AppInstallieren variante="zeile" />
        <PushAktivieren variante="zeile" />
      </ZuErledigen>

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
            stand: { platz: meinRang, wp: meineStats?.punkte ?? 0, serie: meineAllzeit?.streak ?? 0 },
            letzter: abend ? { wp: abend.delta, datum: datumKurz(abend.letzter.datum), wirtshaus: abend.wirtshaus?.name ?? 'Stammtisch' } : null,
            kasse: { stand: euro(getSaldo()), offen: strafSumme > 0 ? euro(strafSumme) : null },
            umfragen: { laufend: alleUmfragen.length, offen: offeneUmfragen.length, beantwortet: beantworteteUmfragen.length },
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
            icon={<Icon name="pin-plus" size={22} />}
            chip={
              <span className="wn-tnum" style={{ flex: 'none', fontSize: 12, fontWeight: 800, padding: '3px 10px', borderRadius: 999, background: 'var(--pergament)', color: 'var(--gold-700)' }}>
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
