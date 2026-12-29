'use client';

import { useActionState, useEffect, useState } from 'react';
import { Button, Input } from '@/components/ds';
import { LogoWahl } from '@/components/domain/LogoWahl';
import { BierWahl } from '@/components/domain/BierWahl';
import { HELLE_WAHL } from '@/lib/biersorten';
import { Switch } from '@/components/ds';
import { BadgeBild } from '@/components/domain/BadgeBild';
import type { AuszeichnungWahl } from '@/lib/badges';
import { PraesidentModusWahl, type PraesidentModus, type PraesidentWahlZeit } from '@/components/domain/PraesidentModusWahl';
import { stammtischSpeichern, type StammtischState } from './actions';

export type StammtischWerte = {
  name: string;
  motto: string;
  stadt: string;
  gruendungsjahr: string;
  gruendungscode: string;
  /** Aktuelles Logo als Data-URL (null = Wirtschaftln-Wappen) */
  logo: string | null;
  bierName: string;
  schnaps: boolean;
  /** Derf einer mehrmals hintereinander organisieren? */
  doppelOrga: boolean;
  /** Nur Stammhaus-Stammtische: Termine ohne Organisieren, undefined = Schalter ned zeigen */
  ohneOrga?: boolean;
  /** Reihum: Tage Vorrang für alle, die noch nicht dran waren */
  orgaVorrangTage?: number;
  /** Eine Saison pro Jahr oder zwei Halbjahre, undefined = Feld ned zeigen */
  saisonLaenge?: 'jahr' | 'halbjahr';
  /** Ämter & Badges zum An- und Abschalten */
  auszeichnungen: AuszeichnungWahl[];
  /** Präsident nach WP oder gewählt, undefined = Feld ned zeigen (nur der Admin stellt’s um) */
  praesidentModus?: PraesidentModus;
  praesidentWahlZeit?: PraesidentWahlZeit;
  /** Beim ersten Umstellen auf „gewählt“: wer is grad Präsident (vorausgewählt der nach WP) */
  praesidentSpezln?: Array<{ id: string; name: string; photoUrl: string | null; verein: string | null }>;
  praesidentId?: string | null;
  /** Kodex, den Neue beim Beitritt bestätigen (eine Regel je Zeile), undefined = Feld ned zeigen */
  kodex?: string;
};

export function StammtischForm({ werte, speichern = stammtischSpeichern, onGespeichert }: { werte: StammtischWerte; /** Server Action, Standard = eigener Stammtisch; das Verzeichnis gibt die gebundene Variante rein */ speichern?: (prev: StammtischState, fd: FormData) => Promise<StammtischState>; /** Nach erfolgreichem Speichern (z. B. Formular zuklappen) */ onGespeichert?: () => void }) {
  const [state, action, pending] = useActionState<StammtischState, FormData>(speichern, {});
  useEffect(() => {
    if (state.ok) onGespeichert?.();
  }, [state, onGespeichert]);
  const [bier, setBier] = useState(werte.bierName);
  const [schnaps, setSchnaps] = useState(werte.schnaps);
  const [doppelOrga, setDoppelOrga] = useState(werte.doppelOrga);
  const [ohneOrga, setOhneOrga] = useState(!!werte.ohneOrga);
  const [vorrangTage, setVorrangTage] = useState(werte.orgaVorrangTage ?? 5);
  const [aus, setAus] = useState<string[]>(() => werte.auszeichnungen.filter((a) => !a.an).map((a) => a.key));
  return (
    <form action={action} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Input label="Name vom Stammtisch" name="name" defaultValue={werte.name} placeholder="z. B. Hirschen-Stammtisch" required maxLength={60} />
      <Input label="Motto" name="motto" defaultValue={werte.motto} placeholder="z. B. Mia san mia" maxLength={120} />
      <div>
        <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--ink-700)', marginBottom: 6 }}>Logo (oben in der App und als App-Icon)</label>
        <LogoWahl name="logoData" stammtischName={werte.name} aktuell={werte.logo} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 10 }}>
        <Input label="Stadt" name="stadt" defaultValue={werte.stadt} placeholder="z. B. Regensburg" maxLength={60} hint="Danach richten sich Karte und Wirtshaus-Suche." />
        <Input label="Gründungsjahr" name="gruendungsjahr" defaultValue={werte.gruendungsjahr} placeholder="z. B. 2015" inputMode="numeric" maxLength={4} />
      </div>
      <Input
        label="Gründungscode"
        name="gruendungscode"
        defaultValue={werte.gruendungscode}
        placeholder="leer = Aufnahme zu"
        hint="Mit dem Code kommen neue Spezln über /beitreten eini. Leer lassen, dann is d’Aufnahme zua."
        maxLength={40}
        autoComplete="off"
      />
      {werte.kodex !== undefined && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="feld-kodex" style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-700)' }}>Kodex</label>
          <textarea
            id="feld-kodex"
            name="kodex"
            defaultValue={werte.kodex}
            rows={5}
            maxLength={800}
            style={{ width: '100%', padding: '10px 12px', borderRadius: 'var(--r-md)', border: '1.5px solid var(--ink-200)', background: 'var(--weiss)', fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: 600, lineHeight: 1.45, color: 'var(--ink-900)', resize: 'vertical', boxSizing: 'border-box' }}
          />
          <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.45, color: 'var(--ink-500)' }}>Eine Regel pro Zeile. Wer neu dazukommt, bestätigt sie beim Beitritt. Leer heißt Standard-Kodex.</span>
        </div>
      )}
      <BierWahl label="Euer Bier" biere={HELLE_WAHL} value={bier} onChange={setBier} leerLabel="Koa bestimmtes" />
      <input type="hidden" name="bierName" value={bier} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'var(--pergament)', border: '1px solid var(--pergament-edge)', borderRadius: 'var(--r-md)' }}>
        <span style={{ fontSize: 26, flex: 'none', filter: schnaps ? 'none' : 'grayscale(1) opacity(0.5)' }}>🥃</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink-900)' }}>Schnapselt ihr?</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-500)', lineHeight: 1.4 }}>Schnaps am Bierdeckel, in der Statistik und der Schnapsler-Badge.</div>
        </div>
        <input type="hidden" name="schnaps" value={schnaps ? 'on' : 'off'} />
        <Switch checked={schnaps} onChange={setSchnaps} tone="gold" />
      </div>
      {werte.ohneOrga !== undefined && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'var(--pergament)', border: '1px solid var(--pergament-edge)', borderRadius: 'var(--r-md)' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink-900)' }}>Immer im Stammhaus, ohne Organisieren?</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-500)', lineHeight: 1.4 }}>Neue Termine stehen sofort fest. Für einen Ausflug trägt jemand ein anderes Wirtshaus ein.</div>
          </div>
          <input type="hidden" name="ohneOrga" value={ohneOrga ? 'on' : 'off'} />
          <Switch checked={ohneOrga} onChange={setOhneOrga} tone="gold" />
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'var(--pergament)', border: '1px solid var(--pergament-edge)', borderRadius: 'var(--r-md)' }}>
        <span style={{ fontSize: 26, flex: 'none', filter: doppelOrga ? 'none' : 'grayscale(1) opacity(0.5)' }}>🙋</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink-900)' }}>Darf jeder immer organisieren?</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-500)', lineHeight: 1.4 }}>Aus: Es geht reihum. Wer noch nicht dran war, hat zuerst Vorrang.</div>
        </div>
        <input type="hidden" name="doppelOrga" value={doppelOrga ? 'on' : 'off'} />
        <Switch checked={doppelOrga} onChange={setDoppelOrga} tone="gold" />
      </div>
      {!doppelOrga && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 4px' }}>
          <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: 'var(--ink-700)' }}>Vorrang, danach frei für alle</span>
          <select name="orgaVorrangTage" value={vorrangTage} onChange={(e) => setVorrangTage(Number(e.target.value))} style={{ minHeight: 44, padding: '0 12px', border: '1.5px solid var(--ink-200)', borderRadius: 'var(--r-md)', background: 'var(--weiss)', fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 700, color: 'var(--ink-900)' }}>
            {[0, 3, 4, 5, 7, 10, 14].map((n) => <option key={n} value={n}>{n === 0 ? 'kein Vorrang' : `${n} Tage`}</option>)}
          </select>
        </label>
      )}

      {werte.saisonLaenge && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 4px' }}>
          <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: 'var(--ink-700)' }}>Saison</span>
          <select name="saisonLaenge" defaultValue={werte.saisonLaenge} style={{ minHeight: 44, padding: '0 12px', border: '1.5px solid var(--ink-200)', borderRadius: 'var(--r-md)', background: 'var(--weiss)', fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 700, color: 'var(--ink-900)' }}>
            <option value="jahr">Ganzes Jahr</option>
            <option value="halbjahr">Frühjahr und Herbst</option>
          </select>
        </label>
      )}

      {werte.praesidentModus && <PraesidentModusWahl start={werte.praesidentModus} wahlZeit={werte.praesidentWahlZeit} spezln={werte.praesidentSpezln} praesidentId={werte.praesidentId} />}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-700)' }}>Ämter und Badges</span>
        <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.45, color: 'var(--ink-500)' }}>Was bei euch nicht passt, schaltest du ab, z. B. den Taxler, wenn nie einer mit dem Auto kommt. Der Präsident bleibt immer.</span>
      </div>
      <input type="hidden" name="auszeichnungen" value="1" />
      {aus.map((k) => <input key={k} type="hidden" name="aus" value={k} />)}
      <div style={{ display: 'flex', flexDirection: 'column', background: 'var(--weiss)', border: '1px solid var(--ink-100)', borderRadius: 'var(--r-md)', padding: '0 14px' }}>
        {werte.auszeichnungen.map((a, i) => {
          const an = !aus.includes(a.key);
          return (
            <div key={a.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: i ? '1px solid var(--ink-50)' : 'none' }}>
              <div style={{ filter: an ? 'none' : 'grayscale(1)', opacity: an ? 1 : 0.45, flex: 'none' }}>
                <BadgeBild slug={a.slug} icon={a.icon} name={a.name} size={40} />
              </div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <span style={{ fontSize: 14, fontWeight: 800, color: an ? 'var(--ink-900)' : 'var(--ink-300)' }}>{a.name}</span>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-500)' }}>{a.art} · {a.tag}</span>
              </div>
              <Switch checked={an} onChange={(v) => setAus((l) => (v ? l.filter((k) => k !== a.key) : [...l, a.key]))} tone="gold" />
            </div>
          );
        })}
      </div>

      {state.error && (
        <div style={{ padding: '10px 12px', background: 'var(--strafe-bg)', border: '1px solid var(--strafe)', borderRadius: 'var(--r-md)', fontSize: 13, fontWeight: 700, color: 'var(--strafe)' }}>
          {state.error}
        </div>
      )}
      {state.ok && !state.error && (
        <div style={{ padding: '10px 12px', background: 'var(--info-bg, var(--pergament))', border: '1px solid var(--muc-blau)', borderRadius: 'var(--r-md)', fontSize: 13, fontWeight: 700, color: 'var(--muc-blau)' }}>
          ✓ Gspeichert.
        </div>
      )}

      <Button type="submit" fullWidth size="lg" disabled={pending}>
        {pending ? 'Moment…' : 'Speichern'}
      </Button>
    </form>
  );
}
