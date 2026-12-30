import { currentTenant } from '@/lib/db';
import type { Gruppe } from '@/lib/db/directory';
import {
  GENERISCHE_FEATURES,
  GRUENDER_FEATURES,
  MUENCHEN_GEO,
  type PublicTenantConfig,
  type TenantFeatures,
  type TenantGeo,
} from '@/lib/tenant-config-public';

import { logoUrlFuer } from '@/lib/logo';

export type { PublicTenantConfig, TenantFeatures, TenantGeo } from '@/lib/tenant-config-public';

/**
 * Tenant-Config des gebundenen Stammtischs (Server-Code only). Liegt als JSON
 * in `gruppen.config`; fehlende Keys werden mit Defaults gefüllt — beim
 * Gründer mit den Werten, die bisher hart im Code standen (Verhalten bleibt
 * bit-identisch), bei allen anderen mit neutralen Werten.
 */
export type TenantConfig = PublicTenantConfig & {
  /** Erstes Jahr der Saison-Zählung (Gründer: 2022, kalibriert auf „Saison 9 · Frühjahr 2026") */
  saisonEpocheJahr: number;
  /** Eine Saison pro Kalenderjahr oder zwei Halbjahre (Frühjahr, Herbst) */
  saisonLaenge: 'jahr' | 'halbjahr';
  /** Logo als PNG-Data-URL (512×512), bleibt serverseitig — der Client kriegt logoUrl */
  logo: string | null;
  /** Vom Admin abgeschaltete Ämter/Badges (Keys wie 'taxler', 'amt:kassenwart') */
  auszeichnungenAus: string[];
  /** Präsident: 'wp' = wer die meisten WP der Saison hat (Standard), 'wahl' = jedes Jahr gewählt (06.11.2026) */
  praesidentModus: PraesidentModus;
  /** Wann gewählt wird: Jahresanfang (Standard), Jahresende fürs neue Jahr oder alle zwei Jahre */
  praesidentWahlZeit: PraesidentWahlZeit;
  /** Weihnachts-Token: in diesem Jahr kriegt am 24.12. jeder Spezl an persönlichen Token (setzt ein Wirtschaftln-Admin im Verzeichnis) */
  weihnachtsTokenJahr: number | null;
  /** Pflichten je Badge/Amt (Key wie 'maximator', 'amt:praesident'), vom Stammtisch selbst festgelegt; leerer Text = bewusst koane */
  pflichten: Record<string, string>;
  /** Jahr, in dem die Pflichten zuletzt gespeichert wurden (Hinweis im Januar) */
  pflichtenJahr: number | null;
  /** Kodex, den Neue beim Beitritt bestätigen (null = Standard-Kodex) */
  kodex: string | null;
  /** Sparziel der Kasse („Reise nach Schottland“, 30.12.2026), null = keins */
  kassenZiel: { name: string; cents: number } | null;
};

export type PraesidentModus = 'wp' | 'wahl';
export type PraesidentWahlZeit = 'jahresanfang' | 'jahresende' | 'zweiJahre';
export const WAHL_ZEITEN: PraesidentWahlZeit[] = ['jahresanfang', 'jahresende', 'zweiJahre'];

type ConfigJson = Partial<{
  stammhausWirtshausId: string | null;
  bierName: string;
  /** Bis 04.11.2026: Hoibe-Preis und Fehl-Strafe, jetzt im Strafenkatalog (nur noch für die Übernahme gelesen) */
  hoibePreisCents: number;
  strafeFehlenCents: number | null;
  saisonEpocheJahr: number;
  saisonLaenge: 'jahr' | 'halbjahr';
  geo: TenantGeo | null;
  features: Partial<TenantFeatures>;
  orgaVorrangTage: number;
  logo: string | null;
  auszeichnungenAus: string[];
  praesidentModus: PraesidentModus;
  praesidentWahlZeit: PraesidentWahlZeit;
  weihnachtsTokenJahr: number | null;
  pflichten: Record<string, string>;
  pflichtenJahr: number | null;
  kodex: string | null;
  kassenZiel: { name: string; cents: number } | null;
}>;

function lesen(json: string): ConfigJson {
  try {
    const v = JSON.parse(json);
    return v && typeof v === 'object' ? (v as ConfigJson) : {};
  } catch {
    return {};
  }
}

export function parseTenantConfig(gruppe: Gruppe): TenantConfig {
  const c = lesen(gruppe.config);
  const gruender = gruppe.istGruender;
  const basisFeatures = gruender ? GRUENDER_FEATURES : GENERISCHE_FEATURES;
  const features: TenantFeatures = { ...basisFeatures, ...(c.features ?? {}) };
  if (gruppe.typ === 'stammhaus' && c.features?.nieZweimal === undefined) features.nieZweimal = false;
  const logo = typeof c.logo === 'string' && c.logo.startsWith('data:image/') ? c.logo : null;
  const epoche = Number(c.saisonEpocheJahr);
  return {
    id: gruppe.id,
    name: gruppe.name,
    motto: gruppe.motto,
    stadt: gruppe.stadt,
    gruendungsjahr: gruppe.gruendungsjahr,
    typ: gruppe.typ,
    stammhausWirtshausId: c.stammhausWirtshausId ?? null,
    bierName: c.bierName?.trim() || 'Augustiner Hell',
    saisonEpocheJahr: Number.isInteger(epoche) ? epoche : gruender ? 2022 : new Date(gruppe.createdAt).getFullYear(),
    saisonLaenge: c.saisonLaenge === 'jahr' || c.saisonLaenge === 'halbjahr' ? c.saisonLaenge : 'jahr',
    geo: c.geo === undefined ? (gruender ? MUENCHEN_GEO : null) : c.geo,
    features,
    orgaVorrangTage: Number.isInteger(c.orgaVorrangTage) && (c.orgaVorrangTage as number) >= 0 && (c.orgaVorrangTage as number) <= 14 ? (c.orgaVorrangTage as number) : 5,
    istGruender: gruender,
    logoUrl: logoUrlFuer(gruppe.id, logo),
    logo,
    auszeichnungenAus: Array.isArray(c.auszeichnungenAus) ? c.auszeichnungenAus.filter((k): k is string => typeof k === 'string') : [],
    praesidentModus: c.praesidentModus === 'wahl' ? 'wahl' : 'wp',
    weihnachtsTokenJahr: Number.isInteger(c.weihnachtsTokenJahr) ? (c.weihnachtsTokenJahr as number) : null,
    praesidentWahlZeit: WAHL_ZEITEN.includes(c.praesidentWahlZeit as PraesidentWahlZeit) ? (c.praesidentWahlZeit as PraesidentWahlZeit) : 'jahresanfang',
    pflichten: c.pflichten && typeof c.pflichten === 'object' ? Object.fromEntries(Object.entries(c.pflichten).filter((e): e is [string, string] => typeof e[1] === 'string')) : {},
    pflichtenJahr: Number.isInteger(c.pflichtenJahr) ? (c.pflichtenJahr as number) : null,
    kodex: typeof c.kodex === 'string' && c.kodex.trim() ? c.kodex.trim() : null,
    kassenZiel: c.kassenZiel && typeof c.kassenZiel.name === 'string' && c.kassenZiel.name.trim() && Number.isInteger(c.kassenZiel.cents) && c.kassenZiel.cents > 0 ? { name: c.kassenZiel.name.trim(), cents: c.kassenZiel.cents } : null,
  };
}

/** Is des Amt/Badge bei dem Stammtisch an? (Admin kann z. B. den Taxler abschalten, wenn koaner fährt) */
export function auszeichnungAn(key: string): boolean {
  return !tenantConfig().auszeichnungenAus.includes(key);
}

/** Config des Mandanten im laufenden Request (wirft ohne gebundenen Mandanten). */
/** Alte Einstellung „Strafe fürs Fehlen“ (bis 04.11.2026), nur noch für die einmalige Übernahme in den Strafenkatalog. */
export function alteFehlStrafeCents(): number | null {
  const n = Number(lesen(currentTenant().gruppe.config).strafeFehlenCents);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function tenantConfig(): TenantConfig {
  return parseTenantConfig(currentTenant().gruppe);
}

/** Der Teil, der als Props an Client-Komponenten darf (siehe TenantProvider). */
export function publicTenantConfig(): PublicTenantConfig {
  const { saisonEpocheJahr: _epoche, saisonLaenge: _laenge, logo: _logo, auszeichnungenAus: _aus, praesidentModus: _modus, praesidentWahlZeit: _zeit, weihnachtsTokenJahr: _weihnachten, pflichten: _pflichten, pflichtenJahr: _pflichtenJahr, kodex: _kodex, kassenZiel: _kassenZiel, ...rest } = tenantConfig();
  void _weihnachten;
  void _kassenZiel;
  void _laenge;
  void _pflichten;
  void _pflichtenJahr;
  void _kodex;
  void _modus;
  void _zeit;
  void _epoche;
  void _logo;
  void _aus;
  return rest;
}

/**
 * Öffentliche Basis-URL der App für Links in Mails/Push (APP_BASE_URL,
 * Default: die bisherige Domain). Pfad wird angehängt.
 */
export function appUrl(pfad = '/'): string {
  const basis = (process.env.APP_BASE_URL ?? 'https://wirtschaftln.de').replace(/\/+$/, '');
  return `${basis}${pfad.startsWith('/') ? pfad : `/${pfad}`}`;
}

/** Hostname für stabile Kennungen (ICS-UIDs) */
export function appHost(): string {
  try {
    return new URL(appUrl()).hostname;
  } catch {
    return 'wirtschaftln.de';
  }
}

/** Mail-Fußzeile: „Dei Wirtschaftln-App" bzw. mit dem Namen des Stammtischs */
export function mailSignatur(): string {
  return `Dei ${tenantConfig().name}-App`;
}
