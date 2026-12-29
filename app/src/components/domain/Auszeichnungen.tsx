'use client';

import { Flame } from '@phosphor-icons/react/dist/ssr/Flame';
import { Snowflake } from '@phosphor-icons/react/dist/ssr/Snowflake';
import { HoamTitel } from '@/components/domain/HoamTitel';
import { BadgeBild } from '@/components/domain/BadgeBild';
import { amtKey } from '@/components/domain/BadgeInfo';
import { SERIEN_ABZEICHEN } from '@/lib/serien';

/** Ein Amt, das wer grad trägt, mit Patron-Grafik (slug null = eigenes Amt ohne Grafik). */
export type AmtKurz = { titel: string; icon: string; slug: string | null; patron: string | null };
export type AuszeichnungBadge = { key: string; slug: string | null; icon: string; name: string; tag: string };

const karteStil: React.CSSProperties = { background: 'var(--weiss)', borderRadius: 20, border: '1px solid var(--ink-100)', boxShadow: 'var(--sh-sm)' };

function Kachel({ name, unter, onClick, children }: { name: string; unter: string; onClick?: () => void; children: React.ReactNode }) {
  const inhalt = (
    <>
      {children}
      <span style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.2, color: 'var(--navy)', overflowWrap: 'anywhere' }}>{name}</span>
      <span style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.3, color: 'var(--ink-500)' }}>{unter}</span>
    </>
  );
  const stil: React.CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center', minWidth: 0, padding: 0, border: 'none', background: 'none', fontFamily: 'inherit' };
  return onClick
    ? <button type="button" onClick={onClick} className="wn-press" style={{ ...stil, cursor: 'pointer' }}>{inhalt}</button>
    : <div style={stil}>{inhalt}</div>;
}

/**
 * Auszeichnungen und Serie (eigenes Profil und Spezl-Detail im Rang):
 * Ämter und Saison-Badges in einem ruhigen Raster (29.12.2026), dann die Serie mit
 * allen Abzeichen (grau = no ned gschafft), aktueller Serie und Rekord.
 */
export function Auszeichnungen({ aemter, badges, streak, bestStreak, du, onInfo }: { aemter: AmtKurz[]; badges: AuszeichnungBadge[]; streak: number; bestStreak: number; /** eigenes Profil: „Du“-Texte */ du: boolean; onInfo?: (key: string) => void }) {
  const naechstes = SERIEN_ABZEICHEN.find((a) => bestStreak < a.ab) ?? null;
  const geschafft = SERIEN_ABZEICHEN.filter((a) => bestStreak >= a.ab).length;
  const fehlen = naechstes ? naechstes.ab - Math.max(streak, 0) : 0;
  return (
    <>
      {(aemter.length > 0 || badges.length > 0) && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <HoamTitel>Auszeichnungen</HoamTitel>
          {/* Ein Raster, eine Schrift: Ämter zuerst, dann die Saison-Badges. Details stehen im Info-Blatt beim Antippen. */}
          <div style={{ ...karteStil, padding: '16px 10px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '18px 6px' }}>
            {aemter.map((a) => {
              const key = amtKey(a.titel);
              const klickbar = !!(onInfo && key);
              return (
                <Kachel key={a.titel} name={a.titel} unter="Amt" onClick={klickbar ? () => onInfo!(key!) : undefined}>
                  {a.slug ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/brand/badges/${a.slug}.png`} alt="" style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', flex: 'none' }} />
                  ) : (
                    <span style={{ width: 72, height: 72, flex: 'none', borderRadius: '50%', background: 'var(--ink-50)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 34 }}>{a.icon}</span>
                  )}
                </Kachel>
              );
            })}
            {badges.map((b) => (
              <Kachel key={b.key} name={b.name} unter={b.tag} onClick={onInfo ? () => onInfo(b.key) : undefined}>
                <BadgeBild slug={b.slug} icon={b.icon} name={b.name} size={72} />
              </Kachel>
            ))}
          </div>
        </section>
      )}

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <HoamTitel>Serie</HoamTitel>
        <div style={{ ...karteStil, padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'stretch' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <span className="wn-tnum wn-zahl" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 32, fontWeight: 800, lineHeight: 1, color: 'var(--navy)' }}>
                {streak > 0 ? <Flame size={26} weight="fill" color="#E8833A" /> : streak < 0 ? <Snowflake size={26} weight="fill" color="#8EC5E8" /> : null}
                {Math.abs(streak)}
              </span>
              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>{streak < 0 ? 'in Folge gefehlt' : 'in Folge dabei'}</span>
            </div>
            <span style={{ width: 1, background: 'var(--ink-100)' }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <span className="wn-tnum wn-zahl" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 32, fontWeight: 800, lineHeight: 1, color: 'var(--navy)' }}>
                {bestStreak > 0 && <Flame size={26} weight="fill" color="#E8833A" />}
                {bestStreak}
              </span>
              <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>Rekord</span>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${SERIEN_ABZEICHEN.length}, minmax(0, 1fr))`, gap: 4, paddingTop: 14, borderTop: '1px solid var(--ink-50)' }}>
            {SERIEN_ABZEICHEN.map((a) => {
              const hab = bestStreak >= a.ab;
              return (
                <div key={a.ab} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, textAlign: 'center' }}>
                  <div style={{ filter: hab ? 'none' : 'grayscale(1)', opacity: hab ? 1 : 0.4 }}>
                    <BadgeBild slug={`serie-${a.ab}`} icon={a.icon} name={a.name} size={48} />
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 800, lineHeight: 1.2, overflowWrap: 'anywhere', color: hab ? 'var(--navy)' : 'var(--ink-300)' }}>{a.name}</span>
                  <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--ink-300)' }}>{a.ab} in Folge</span>
                </div>
              );
            })}
          </div>
          <span className="wn-tnum" style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.45, color: 'var(--ink-500)', textAlign: 'center' }}>
            {geschafft} von {SERIEN_ABZEICHEN.length} Abzeichen
            {naechstes ? ` · noch ${fehlen} ${fehlen === 1 ? 'Abend' : 'Abende'} in Folge bis ${naechstes.name}` : du ? ' · du hast alle!' : ' · alle gschafft!'}
          </span>
        </div>
      </section>
    </>
  );
}
