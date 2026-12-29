'use client';

import { useState } from 'react';
import { Auszeichnungen } from '@/components/domain/Auszeichnungen';
import { Avatar, Icon, Segment, ZeilenKarte } from '@/components/ds';
import { ErledigenPunkt, Klappe } from '@/components/domain/ZuErledigen';
import { BadgeInfo, amtKey, type BadgeInfoDaten } from '@/components/domain/BadgeInfo';
import { PunkteInfo } from '@/components/domain/PunkteInfo';
import { BadgeBild } from '@/components/domain/BadgeBild';
import { SpezlAvatar, DeltaText, anzeigeName, RANG_FARBE, PodestSpalte, ListenZeile, PODEST_H, PODEST_HOEHE, PODEST_AVATAR } from './rang-bausteine';
import { useRangWechsel, PodestWechsel, ListeWechsel, RangToast, ENDE_EBENE } from './rang-wechsel';
import { HoamTitel } from '@/components/domain/HoamTitel';
import { steckbriefLeer } from '@/components/domain/Steckbrief';
import { SteckbriefClient as Steckbrief } from '@/components/domain/SteckbriefClient';
import { bereichHinweisStil } from '@/components/domain/hero-stil';
import { SERIEN_ABZEICHEN } from '@/lib/serien';
import { METRIKEN, type Metrik, type SpezlEintrag, type AmtEintrag, type GalerieBadge, type StatsBlock } from './rangliste';

/**
 * D’Rangliste (Rang-Redesign 13.10.2026, 1a): oben nur Wertung und
 * Saison/Allzeit, die Top 3 als Podest auf Navy, darunter die Liste. Dann
 * d’Ämter, die Saison-Badges mit den echten Grafiken und die Serien-Abzeichen.
 */
export function Rangliste({
  eintraege,
  aemter,
  galerie,
  badgeInfos,
  saisonLabel,
  letzterTerminId,
}: {
  eintraege: SpezlEintrag[];
  aemter: AmtEintrag[];
  galerie: GalerieBadge[];
  badgeInfos: Record<string, BadgeInfoDaten>;
  saisonLabel: string;
  /** Letzter abgeschlossener Abend, Schlüssel für die einmalige Rangwechsel-Animation */
  letzterTerminId: string | null;
}) {
  const [zeitraum, setZeitraum] = useState<'saison' | 'allzeit'>('saison');
  const [metrik, setMetrik] = useState<Metrik>('punkte');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [infoKey, setInfoKey] = useState<string | null>(null);
  const [alleOffen, setAlleOffen] = useState(false);
  // Rangwechsel-Animation: nur in der Saison-WP-Ansicht, einmal pro Gerät und Abend
  const wechsel = useRangWechsel(eintraege, letzterTerminId, zeitraum === 'saison' && metrik === 'punkte' && !detailId);
  const ebene = wechsel.t !== null && wechsel.t < ENDE_EBENE && zeitraum === 'saison' && metrik === 'punkte';

  const einheit = METRIKEN.find((m) => m.value === metrik)!.einheit;
  const ranked = [...eintraege].sort((a, b) => b[zeitraum][metrik] - a[zeitraum][metrik]);
  const detail = detailId ? ranked.find((e) => e.id === detailId) : null;
  const podest = [ranked[1], ranked[0], ranked[2]].filter(Boolean) as SpezlEintrag[];
  const rest = ranked.slice(3);
  // Lange Liste gekürzt: bis zum eigenen Platz, mindestens fünf Zeilen, der Rest hinter „Alle anzeigen“
  const KURZ = 5;
  const zuerst = rest.length > KURZ + 2 ? Math.max(KURZ, rest.findIndex((e) => e.istIch) + 1) : rest.length;
  const listenZeile = (e: SpezlEintrag, i: number) => (
    <ListenZeile
      key={e.id}
      e={e}
      rang={i + 4}
      s={e[zeitraum]}
      metrik={metrik}
      einheit={einheit}
      letzte={i === rest.length - 1}
      onClick={() => setDetailId(e.id)}
      onBadge={setInfoKey}
    />
  );
  const kurzLabel = zeitraum === 'saison' ? saisonLabel.replace(/^Saison \d+ · /, 'Saison ') : 'Allzeit';

  const podestSpalte = (e: SpezlEintrag) => {
    const rang = ranked.indexOf(e) + 1;
    return (
      <PodestSpalte
        key={e.id}
        e={e}
        rang={rang}
        s={e[zeitraum]}
        metrik={metrik}
        einheit={einheit}
        groesse={PODEST_AVATAR[rang]}
        hoehe={PODEST_HOEHE[rang]}
        krone={rang === 1}
        stil={{ flex: 1 }}
        onClick={() => setDetailId(e.id)}
      />
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Oben nur Wertung + Saison/Allzeit, sticky (in der iPhone-App mit Glas-Leiste ned, siehe .wn-rang-kopf in globals.css) */}
      <div className="wn-rang-kopf" style={{ position: 'sticky', top: 0, zIndex: 15, margin: '0 -16px', padding: 'calc(12px + var(--wn-oben)) 16px 8px', background: 'var(--bg-app)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <Segment value={metrik} onChange={setMetrik} items={METRIKEN.map((m) => ({ value: m.value, label: m.label }))} />
        </div>
        <button
          type="button"
          onClick={() => setZeitraum((z) => (z === 'saison' ? 'allzeit' : 'saison'))}
          title="Zwischen Saison und Allzeit wechseln"
          className="wn-press"
          style={{ flex: 'none', height: 46, padding: '0 14px', borderRadius: 14, background: 'var(--weiss)', border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)', display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 800, color: 'var(--muc-blau)', cursor: 'pointer' }}
        >
          {zeitraum === 'saison' ? 'Saison' : 'Allzeit'}
          <Icon name="arrows-left-right" size={15} />
        </button>
      </div>

      {/* Podest: Top 3 auf Navy mit Rautenband */}
      {podest.length > 0 && (
        <div style={{ borderRadius: 22, background: 'radial-gradient(120% 90% at 50% 20%, #1B4C8A 0%, #0C2B5A 55%, #07193A 100%)', border: '1.5px solid var(--gold)', overflow: 'hidden', boxShadow: 'var(--sh-lg)' }}>
          <div className="wn-raute wn-raute--sm" style={{ height: 8 }} />
          <div style={{ padding: '14px 14px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--gold)' }}>{kurzLabel}</span>
            <PunkteInfo
              knopf={(oeffnen) => (
                <button type="button" onClick={oeffnen} style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'var(--font-ui)', fontSize: 12, fontWeight: 700, color: 'rgba(246,240,226,0.7)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Icon name="info" size={15} />
                  Punktesystem
                </button>
              )}
            />
          </div>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', gap: 8, margin: '10px 14px 0', height: PODEST_H, pointerEvents: ebene ? 'none' : 'auto' }}>
            {ebene ? <PodestWechsel zeilen={wechsel.zeilen} t={wechsel.t!} einheit={einheit} /> : podest.map(podestSpalte)}
          </div>
        </div>
      )}

      {/* Ab Platz 4 die Liste, eigene Zeile außerhalb der Top 3 navy-gold */}
      {(rest.length > 0 || ebene) && (
        <ZeilenKarte>
          {ebene ? (
            <ListeWechsel zeilen={wechsel.zeilen} t={wechsel.t!} einheit={einheit} />
          ) : (
            <>
              {rest.slice(0, zuerst).map((e, i) => listenZeile(e, i))}
              {rest.length > zuerst && (
                <>
                  <Klappe id="rang-rest" offen={alleOffen}>{rest.slice(zuerst).map((e, i) => listenZeile(e, i + zuerst))}</Klappe>
                  <button type="button" className="wn-press wn-alle-knopf" aria-expanded={alleOffen} aria-controls="rang-rest" onClick={() => setAlleOffen((o) => !o)}>
                    {alleOffen ? 'Weniger anzeigen' : `Alle anzeigen (${ranked.length})`}
                  </button>
                </>
              )}
            </>
          )}
        </ZeilenKarte>
      )}

      <AemterUndBadges eintraege={eintraege} aemter={aemter} galerie={galerie} badgeInfos={badgeInfos} onInfo={setInfoKey} />

      {wechsel.t !== null && wechsel.info && <RangToast info={wechsel.info} t={wechsel.t} onClose={wechsel.stopp} />}

      {detail && (
        <SpezlDetail
          e={detail}
          rank={ranked.indexOf(detail) + 1}
          s={detail[zeitraum]}
          zeitraumLabel={kurzLabel}
          onClose={() => setDetailId(null)}
          onInfo={setInfoKey}
        />
      )}
      {infoKey && badgeInfos[infoKey] && <BadgeInfo info={badgeInfos[infoKey]} onClose={() => setInfoKey(null)} />}
    </div>
  );
}

/**
 * Ämter, Saison-Badges und Serien-Abzeichen: auf der Rang-Seite unter der
 * Liste, am Tablet und Desktop im Fenster „Ämter & Badges“ (Responsive 5a).
 */
export function AemterUndBadges({
  eintraege,
  aemter,
  galerie,
  badgeInfos,
  onInfo,
  breit = false,
}: {
  eintraege: SpezlEintrag[];
  aemter: AmtEintrag[];
  galerie: GalerieBadge[];
  badgeInfos: Record<string, BadgeInfoDaten>;
  onInfo: (key: string) => void;
  /** Im breiten Fenster: Badges in mehr Spalten */
  breit?: boolean;
}) {
  const ich = eintraege.find((e) => e.istIch) ?? null;
  // Letzter Jahrgang unterm Träger (Weihnachten & Silvester Redesign 2d): „2026 · Sepp“
  const jahrgang = (key: string, dunkel: boolean) => {
    const j = badgeInfos[key]?.jahressieger?.[0];
    if (!j) return null;
    return (
      <span style={{ alignSelf: dunkel ? 'center' : 'flex-start', marginTop: 2, fontSize: dunkel ? 10 : 11, fontWeight: dunkel ? 800 : 600, padding: dunkel ? '3px 8px' : 0, borderRadius: 99, whiteSpace: 'nowrap', background: dunkel ? 'rgba(230,198,132,0.16)' : 'none', color: dunkel ? 'var(--gold-bright)' : 'var(--ink-500)' }}>
        {j.jahr} · {j.name}
      </span>
    );
  };
  const aemterZeilen = (
        <>
          {aemter.map((a, i) => {
            const key = amtKey(a.titel);
            const halter = a.holder ? eintraege.find((e) => e.name === a.holder!.name) ?? null : null;
            const modus = a.titel === 'Präsident' ? (a.mode === 'Gewählt' ? 'gewählt · fürs ganze Jahr' : 'automatisch · WP-Rang 1') : a.titel === 'Schriftführer' ? 'automatisch · am öftesten Termin ausgemacht' : a.mode.toLowerCase();
            return (
              <div key={a.titel} onClick={() => key && onInfo(key)} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 0', borderBottom: i < aemter.length - 1 ? '1px solid var(--ink-50)' : 'none', cursor: key ? 'pointer' : 'default' }}>
                {a.slug ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/brand/badges/${a.slug}.png`} alt={a.patron ?? a.titel} style={{ width: 58, height: 58, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--gold-bright)', boxShadow: 'var(--sh-gold)', flex: 'none' }} />
                ) : (
                  <span style={{ width: 58, height: 58, flex: 'none', borderRadius: '50%', background: 'var(--grad-gold)', border: '2px solid var(--gold-bright)', boxShadow: 'var(--sh-gold)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 26 }}>{a.icon}</span>
                )}
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span style={{ fontFamily: 'var(--font-fraktur)', fontSize: 22, lineHeight: 1, color: 'var(--navy)' }}>{a.titel}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, minWidth: 0 }}>
                    {a.holder ? (
                      <>
                        {halter ? <SpezlAvatar e={halter} size={22} /> : <Avatar src={a.holder.photoUrl} name={a.holder.name} size={22} />}
                        <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--ink-900)', whiteSpace: 'nowrap' }}>{a.holder.name}</span>
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-500)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>· {modus}</span>
                      </>
                    ) : (
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-500)' }}>Noch unbesetzt</span>
                    )}
                  </span>
                  {key && jahrgang(key, false)}
                </div>
                {key && <Icon name="chevron" size={16} color="var(--ink-200)" style={{ flex: 'none' }} />}
              </div>
            );
          })}
        </>
  );
  const badgesRaster = (
        <div style={{ display: 'grid', gridTemplateColumns: breit ? 'repeat(auto-fill, minmax(170px, 1fr))' : '1fr 1fr', gap: 10 }}>
          {galerie.map((b) => {
            const halter = b.holder ? eintraege.find((e) => e.name === b.holder!.name) ?? null : null;
            return (
              <div
                key={b.key}
                onClick={() => onInfo(b.key)}
                className="wn-press"
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '14px 10px 12px', borderRadius: 'var(--r-lg)', cursor: 'pointer', textAlign: 'center',
                  background: b.holder ? 'var(--grad-navy)' : 'var(--ink-50)',
                  border: b.holder ? '1.5px solid var(--gold)' : '1.5px dashed var(--ink-200)',
                  boxShadow: b.holder ? '0 6px 18px rgba(12,43,90,0.2)' : 'none',
                }}
              >
                <div style={{ filter: b.holder ? 'none' : 'grayscale(1)', opacity: b.holder ? 1 : 0.45 }}>
                  <BadgeBild slug={b.slug} icon={b.icon} name={b.name} size={104} />
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: b.holder ? 'rgba(246,240,226,0.7)' : 'var(--ink-300)' }}>{b.tag}</span>
                {b.holder ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, maxWidth: '100%' }}>
                    {halter ? <SpezlAvatar e={halter} size={22} /> : <Avatar src={b.holder.photoUrl} name={b.holder.name} size={22} />}
                    <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--pergament)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{halter ? anzeigeName(halter) : b.holder.name}</span>
                  </span>
                ) : (
                  <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--ink-300)' }}>noch nicht vergeben</span>
                )}
                {jahrgang(b.key, true)}
              </div>
            );
          })}
        </div>
  );
  // Serien-Abzeichen: bleiben für immer, grau = noch nicht geschafft
  const serienRaster = ich && (
          <div style={{ padding: breit ? '14px 10px' : '6px 0 0', display: 'grid', gridTemplateColumns: `repeat(${SERIEN_ABZEICHEN.length}, 1fr)`, gap: 4 }}>
            {SERIEN_ABZEICHEN.map((a) => {
              const hab = ich.allzeit.bestStreak >= a.ab;
              return (
                <div key={a.ab} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, textAlign: 'center' }}>
                  <div style={{ filter: hab ? 'none' : 'grayscale(1)', opacity: hab ? 1 : 0.4 }}>
                    <BadgeBild slug={`serie-${a.ab}`} icon={a.icon} name={a.name} size={54} />
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 800, lineHeight: 1.2, color: hab ? 'var(--navy)' : 'var(--ink-300)' }}>{a.name}</span>
                  <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--ink-300)' }}>{a.ab} in Folge</span>
                </div>
              );
            })}
          </div>
  );
  const vergeben = galerie.filter((b) => b.holder).length;
  const besetzt = aemter.filter((a) => a.holder);
  const karte: React.CSSProperties = { background: 'var(--weiss)', borderRadius: 'var(--r-lg)', border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)' };

  // Ab Tablet im Fenster „Ämter & Badges“: alles offen, ruhige Überschriften
  if (breit) {
    return (
      <>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <HoamTitel>Die Ämter</HoamTitel>
          <ZeilenKarte>{aemterZeilen}</ZeilenKarte>
        </section>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <HoamTitel>Saison-Badges</HoamTitel>
          {badgesRaster}
        </section>
        {ich && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <HoamTitel action={<span className="wn-tnum" style={bereichHinweisStil}>{ich.serien.length} von {SERIEN_ABZEICHEN.length}</span>}>Serien-Abzeichen</HoamTitel>
            <div style={karte}>{serienRaster}</div>
          </section>
        )}
      </>
    );
  }

  // Am Handy (Aufräumen Runde 3): drei zusammengefasste Bereiche, Details beim Antippen
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <HoamTitel>Ämter und Badges</HoamTitel>
      <div className="wn-bereiche">
        <ErledigenPunkt titel="Die Ämter" unter={besetzt.length > 0 ? besetzt.map((a) => `${a.titel} ${a.holder!.name}`).join(', ') : 'Noch keines besetzt'} zahl={`${besetzt.length}/${aemter.length}`}>
          <div style={{ padding: '0 4px' }}>{aemterZeilen}</div>
        </ErledigenPunkt>
        <ErledigenPunkt titel="Saison-Badges" unter={`${vergeben} von ${galerie.length} vergeben`} zahl={`${vergeben}/${galerie.length}`}>
          {badgesRaster}
        </ErledigenPunkt>
        {ich && (
          <ErledigenPunkt titel="Serien-Abzeichen" unter={`Dein Rekord: 🔥 ${ich.allzeit.bestStreak} ${ich.allzeit.bestStreak === 1 ? 'Abend' : 'Abende'} in Folge`} zahl={`${ich.serien.length}/${SERIEN_ABZEICHEN.length}`}>
            {serienRaster}
          </ErledigenPunkt>
        )}
      </div>
    </section>
  );
}

/* ── Spezl-Detail als Vollbild (1b): Navy-Kopf mit Rang, Name in Fraktur und Punkten,
      darunter Zahlen, Auszeichnungen und Steckbrief ── */
export function SpezlDetail({
  e,
  rank,
  s,
  zeitraumLabel,
  onClose,
  onInfo,
}: {
  e: SpezlEintrag;
  rank: number;
  s: StatsBlock;
  zeitraumLabel: string;
  onClose: () => void;
  onInfo: (key: string) => void;
}) {
  const rangFarbe = RANG_FARBE[rank] ?? { bg: 'var(--weiss)', fg: 'var(--navy)' };
  const stats: Array<[string, number, string]> = [
    ['beer', s.hoiben, 'Bier'],
    ...(s.schnaps > 0 ? ([['wine', s.schnaps, 'Schnaps']] as Array<[string, number, string]>) : []),
    ['taxi', s.taxi, 'Taxler'],
    ['pin', s.wirtshaeuser, 'Wirtshäuser'],
    ['clipboard', s.organisiert, 'Organisiert'],
    ['star', s.runden, 'Runden'],
  ];
  const wackelt = s.unentschuldigtStreak >= 3;
  return (
    <div className="wn-scroll-still wn-fenster" style={{ position: 'fixed', inset: 0, zIndex: 60, maxWidth: 'var(--container-app)', margin: '0 auto', background: 'var(--ink-50)', overflowY: 'auto', overscrollBehavior: 'contain', animation: 'wnSpezlRein 260ms cubic-bezier(0.32, 0.72, 0, 1) both' }}>
      <style>{`
        @keyframes wnSpezlRein { from { transform: translateY(24px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes wnFederPop { 0% { transform: scale(0.4); opacity: 0; } 62% { transform: scale(1.12); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
      `}</style>
      <div style={{ position: 'relative', background: 'radial-gradient(120% 90% at 50% 25%, #1B4C8A 0%, #0C2B5A 55%, #07193A 100%)', color: 'var(--pergament)', padding: 'calc(16px + var(--wn-oben)) 20px 22px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
        <button type="button" onClick={onClose} aria-label="Schließen" className="wn-press" style={{ position: 'absolute', right: 16, top: 'calc(14px + var(--wn-oben))', width: 40, height: 40, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.14)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
          <Icon name="x" size={18} />
        </button>
        <div style={{ position: 'relative', marginTop: 20, animation: 'wnFederPop 500ms cubic-bezier(0.34, 1.56, 0.64, 1) both' }}>
          <SpezlAvatar e={e} size={96} ring={rank === 1 ? 'gold' : e.istIch ? 'blau' : null} />
          <span className="wn-tnum wn-zahl" style={{ position: 'absolute', right: -4, top: -2, width: 32, height: 32, borderRadius: '50%', background: rangFarbe.bg, color: rangFarbe.fg, border: '2px solid var(--navy)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 800 }}>{rank}</span>
        </div>
        <span style={{ fontFamily: 'var(--font-fraktur)', fontSize: 36, lineHeight: 1, color: 'var(--gold-bright)', marginTop: 8 }}>{e.name}</span>
        {e.vollerName && e.vollerName !== e.name && <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(246,240,226,0.8)' }}>{e.vollerName}</span>}
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--gold)' }}>{e.amt ? `${e.amt.titel} · ` : ''}{zeitraumLabel}</span>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
          <span className="wn-tnum wn-zahl" style={{ fontSize: 48, fontWeight: 800, lineHeight: 1, color: 'var(--gold-bright)' }}>{s.punkte}</span>
          <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--gold)' }}>WP</span>
          <DeltaText s={s} mitPunkten size={13} dunkel />
        </div>
        {(s.streak !== 0 || s.bestStreak > 0) && (
          <span className="wn-tnum" style={{ marginTop: 4, fontSize: 11, fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.14)', color: 'var(--pergament)', whiteSpace: 'nowrap' }}>
            {s.streak > 0 ? `${s.streak}er-Serie` : s.streak < 0 ? `${-s.streak}× gfehlt` : 'Koa Serie'} · Rekord 🔥 {s.bestStreak}
          </span>
        )}
      </div>
      <div className="wn-raute wn-raute--sm" style={{ height: 8 }} />

      <div style={{ padding: '20px 16px calc(32px + var(--wn-unten))', display: 'flex', flexDirection: 'column', gap: 24 }}>
        {wackelt && (
          <span style={{ fontSize: 14, fontWeight: 700, color: e.istIch ? 'var(--strafe)' : 'var(--ink-700)', lineHeight: 1.4, padding: '0 4px' }}>{s.unentschuldigtStreak}× unentschuldigt gefehlt, {e.istIch ? 'du wackelst' : `${e.name} wackelt`}.</span>
        )}

        {/* Zahlen: 3 Spalten, Schweinsbraten über die volle Breite */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', background: 'var(--weiss)', borderRadius: 'var(--r-lg)', border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)', overflow: 'hidden' }}>
          {stats.map(([icon, wert, label], i) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '14px 4px', borderLeft: i % 3 ? '1px solid var(--ink-50)' : 'none', borderTop: i >= 3 ? '1px solid var(--ink-50)' : 'none' }}>
              <Icon name={icon} size={19} color="var(--ink-300)" />
              <span className="wn-tnum wn-zahl" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1, color: 'var(--navy)' }}>{wert}</span>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>{label}</span>
            </div>
          ))}
          <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--ink-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '12px 4px' }}>
            <Icon name="bowl" size={19} color="var(--ink-300)" />
            <span className="wn-tnum wn-zahl" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1, color: 'var(--navy)' }}>{s.schweinsbraten}</span>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>Schweinsbraten</span>
          </div>
        </div>

        {/* Auszeichnungen (Ämter groß) und Serie */}
        <Auszeichnungen aemter={e.aemter} badges={e.badges} streak={e.allzeit.streak} bestStreak={e.allzeit.bestStreak} du={e.istIch} onInfo={onInfo} />

        {/* Steckbrief */}
        {!steckbriefLeer(e.steckbrief) && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <HoamTitel>Steckbrief</HoamTitel>
            <div style={{ background: 'var(--weiss)', borderRadius: 'var(--r-lg)', border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)', padding: '4px 16px 14px' }}>
              <Steckbrief daten={e.steckbrief} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
