import { redirect } from 'next/navigation';
import { anzeigeName } from '@/lib/namen';
import { getCurrentMember } from '@/lib/session';
import { getStats, getVergabeStand, getPraesidentId } from '@/lib/queries';
import { aktuelleSaison } from '@/lib/saison';
import { logout } from '@/app/login/actions';
import { AppBar } from '@/components/shell/AppBar';
import { TabBar, TABS_STAMMHAUS, TABS_WANDERND } from '@/components/shell/TabBar';
import { DaniStreifen } from '@/components/domain/DaniModus';
import { TenantProvider } from '@/components/shell/TenantProvider';
import { neuigkeitenZeigen } from '@/lib/neuigkeiten';
import { Neuigkeiten } from '@/components/neuigkeiten/neuigkeiten';
import { strafenUebersicht } from '@/lib/strafen-regeln';
import { publicTenantConfig } from '@/lib/tenant-config';
import { offeneAnfragen } from '@/lib/db/directory';
import { hatTokenBereich } from '@/lib/gruendung';
import { ZiehenAktualisieren } from '@/components/shell/ZiehenAktualisieren';
import { WeicheKlappen } from '@/components/shell/WeicheKlappen';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getCurrentMember();
  if (!me) redirect('/login');
  // Neue sehen zuerst die Erklär-Slides, dann kommt das Profil (Onboarding Slides, 14.10.2026)
  if (me.erstanmeldung && !me.onboardingGesehen) redirect('/willkommen');
  // Tenant-Config einmal fürs Layout + als Props für Client-Komponenten
  const config = { ...publicTenantConfig(), strafen: strafenUebersicht() };
  // Eigene Saison-WP für Header-Pill und Profil-Menü
  const saison = aktuelleSaison();
  const rangliste = getStats({ abDatum: saison.start }).sort((a, b) => b.punkte - a.punkte);
  const meineWp = rangliste.find((s) => s.member.id === me.id)?.punkte ?? 0;
  // Serie über alle Saisons, wie im Profil
  const meineSerie = getStats().find((s) => s.member.id === me.id)?.streak ?? 0;
  // Badges & Ämter, die i grad trag (fürs Profil-Menü), Amt-Titel fürs Kopf-Untertitel
  const vergabe = getVergabeStand();
  const meineBadges = [...vergabe.values()].filter((id) => id === me.id).length;
  const AMT_TITEL: Record<string, string> = { 'amt:praesident': 'Präsident', 'amt:schriftfuehrer': 'Schriftführer', 'amt:kassenwart': 'Kassenwart' };
  const meinAmt = [...vergabe.entries()].find(([key, id]) => id === me.id && AMT_TITEL[key])?.[0];
  // Verzeichnis (nur Gründer-Admins): offene Token-Anfragen als Hinweis im Profil-Menü
  const verzeichnis = config.istGruender && me.role === 'admin' ? { anfragen: offeneAnfragen().length } : null;

  return (
    <TenantProvider config={config}>
    <div
      className="wn-app-rahmen"
      style={{
        // Fest verankerter App-Rahmen (statt 100dvh): füllt den sichtbaren
        // Bildschirm IMMER exakt — koa Spalt mehr unterm Menü, wenn iOS im
        // Vollbild-Modus (black-translucent) die Höhe anders rechnet.
        position: 'fixed',
        inset: 0,
        // Am Handy die schmale App-Spalte, ab Tablet die ganze Breite (globals.css)
        maxWidth: 'var(--container-rahmen)',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-app)',
        boxShadow: '0 0 60px rgba(7,25,58,0.45)',
      }}
    >
      {/* „Was ist neu“ nach einem Update, einmal pro Ausgabe (lib/neuigkeiten.ts) */}
      {neuigkeitenZeigen(me) && <Neuigkeiten stammtischName={config.name} schnapsnase={config.features.muenchenBadges && config.features.schnaps} />}
      {/* 🤳 Dani-Modus: der weiße Streifen liegt über der ganzen App (nur beim Gründer) */}
      {config.features.daniModus && <DaniStreifen />}
      {/* Header scrollt MIT dem Inhalt weg (bewusst ned sticky, Julius 29.08.),
          nur d'Tab-Leiste unten bleibt stehen */}
      {/* Der Scrollbereich selber is Navy: beim Runterziehen (iOS-Gummiband) blitzt
          oberhalb vom Header der Container-Hintergrund durch, und der soll wia
          Statusleiste und Kopf ausschauen (Julius, 14.10.2026). Der Inhalt liegt hell drauf. */}
      <main className="wn-scroll-still" style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', position: 'relative', overscrollBehavior: 'contain', background: 'var(--navy-900)' }}>
        {/* Runterziehen zum Aktualisieren */}
        <ZiehenAktualisieren />
        <WeicheKlappen />
        <div className="wn-flaeche" style={{ minHeight: '100%', background: 'var(--bg-app)', display: 'flex', flexDirection: 'column' }}>
        <AppBar
          appName={config.name}
          logoSrc={config.istGruender ? '/brand/wappen-256.png' : config.logoUrl ? `${config.logoUrl}?s=128` : '/brand/rauten-256.png'}
          name={anzeigeName(me)}
          photoUrl={me.photoUrl}
          isAdmin={me.role === 'admin'}
          saison={saison.label}
          wp={meineWp}
          serie={meineSerie}
          badges={meineBadges}
          amt={meinAmt ? AMT_TITEL[meinAmt] : null}
          verzeichnis={verzeichnis}
          token={hatTokenBereich(me)}
          stammhaus={config.typ === 'stammhaus'}
          darfVerwalten={me.role === 'admin' || me.id === getPraesidentId()}
          gaudi={config.features.daniModus}
          onLogout={logout}
        />
        {children}
        </div>
      </main>
      {/* Beim ersten Login (Profil-Redesign 1c) gibt's koa Tab-Leiste, bis das Profil steht */}
      {!me.erstanmeldung && <TabBar tabs={config.typ === 'stammhaus' ? TABS_STAMMHAUS : TABS_WANDERND} ich={{ name: anzeigeName(me), photoUrl: me.photoUrl }} />}
    </div>
    </TenantProvider>
  );
}
