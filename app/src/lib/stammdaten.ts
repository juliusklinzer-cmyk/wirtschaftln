import { findGruppeByCode, gruppeAktualisieren, type Gruppe } from '@/lib/db/directory';
import { logoNormieren } from '@/lib/logo';
import { eq } from 'drizzle-orm';
import { db, runWithTenant, wirtshaeuser } from '@/lib/db';
import { geocode, geoFuerStadt } from '@/lib/geocode';
import { ABSCHALTBARE_KEYS } from '@/lib/badges';
import { WAHL_ZEITEN, type PraesidentWahlZeit } from '@/lib/tenant-config';

export type StammdatenErgebnis = { error?: string; ok?: boolean };

/**
 * Stammdaten eines Stammtischs speichern: Name, Motto, Stadt, Gründungsjahr,
 * Gründungscode (leer = Aufnahme zu), Bier,
 * Schnaps, Logo.
 * Gemeinsam für „Stammtisch verwalten“ (eigener Mandant) und das Verzeichnis
 * (Wirtschaftln-Admin bearbeitet an fremden Stammtisch).
 */
export async function stammdatenSpeichern(gruppe: Gruppe, formData: FormData): Promise<StammdatenErgebnis> {
  const feld = (name: string, max = 80) => String(formData.get(name) ?? '').trim().slice(0, max);
  const name = feld('name', 60);
  if (name.length < 2) return { error: 'Der Stammtisch braucht an Namen.' };
  const motto = feld('motto', 120) || null;
  const stadt = feld('stadt', 60) || null;
  const jahrRoh = feld('gruendungsjahr', 4);
  const gruendungsjahr = jahrRoh ? Number(jahrRoh) : null;
  if (gruendungsjahr !== null && (!Number.isInteger(gruendungsjahr) || gruendungsjahr < 1)) {
    return { error: 'Des Gründungsjahr is koa Jahreszahl.' };
  }
  if (gruendungsjahr !== null && gruendungsjahr > new Date().getFullYear()) {
    return { error: 'In der Zukunft gründen geht ned.' };
  }
  // Leerer Code = Aufnahme zu (fail-closed wie bisher)
  const gruendungscode = feld('gruendungscode', 40) || null;
  if (gruendungscode && !/^[A-Za-z0-9-]{3,40}$/.test(gruendungscode)) {
    return { error: 'Der Gründungscode: 3–40 Zeichen, nur Buchstaben, Ziffern, Bindestrich.' };
  }
  if (gruendungscode) {
    const andere = findGruppeByCode(gruendungscode);
    if (andere && andere.id !== gruppe.id) return { error: 'Den Code hat scho a anderer Stammtisch, nimm an eigenen.' };
  }

  // Config-JSON: bestehende Keys behalten, nur das Gesetzte ändern
  let config: Record<string, unknown> = {};
  try {
    const v = JSON.parse(gruppe.config);
    if (v && typeof v === 'object') config = v as Record<string, unknown>;
  } catch {
    /* kaputtes JSON → frisch anfangen */
  }
  const bierName = feld('bierName', 60);
  if (bierName) config.bierName = bierName;
  const features = (config.features && typeof config.features === 'object' ? config.features : {}) as Record<string, unknown>;
  features.schnaps = feld('schnaps', 3) === 'on';
  // Nur wenn das Feld mitkommt (a offenes altes Formular soll nix zurückstellen)
  if (formData.has('doppelOrga')) features.doppelOrga = feld('doppelOrga', 3) === 'on';
  if (formData.has('ohneOrga')) features.ohneOrga = feld('ohneOrga', 3) === 'on';
  const saisonLaenge = formData.get('saisonLaenge');
  if (saisonLaenge === 'jahr' || saisonLaenge === 'halbjahr') config.saisonLaenge = saisonLaenge;
  if (formData.has('orgaVorrangTage')) {
    const tage = Number(feld('orgaVorrangTage', 2));
    if (Number.isInteger(tage) && tage >= 0 && tage <= 14) config.orgaVorrangTage = tage;
  }
  // Ämter & Badges: angeschickt werden die abgschaltenen Keys (nur bekannte)
  if (formData.get('auszeichnungen') === '1') {
    config.auszeichnungenAus = formData.getAll('aus').map(String).filter((k) => ABSCHALTBARE_KEYS.includes(k));
  }
  config.features = features;
  // Präsident nach WP oder gewählt (nur wenn das Feld mitkommt, darf nur der Admin)
  // Kodex für die Aufnahme (WIR-013), nur wenn das Feld mitkommt; leer = Standard-Kodex
  const kodex = formData.get('kodex');
  if (typeof kodex === 'string') {
    const zeilen = kodex.split('\n').map((z) => z.trim()).filter(Boolean).slice(0, 12).map((z) => z.slice(0, 160));
    config.kodex = zeilen.length ? zeilen.join('\n') : null;
  }
  const modus = formData.get('praesidentModus');
  if (modus === 'wp' || modus === 'wahl') config.praesidentModus = modus;
  const wahlZeit = formData.get('praesidentWahlZeit');
  if (modus && WAHL_ZEITEN.includes(wahlZeit as PraesidentWahlZeit)) config.praesidentWahlZeit = wahlZeit;
  // Logo: nur ändern, wenn a neues gewählt wurde (leer = so lassen)
  const logoData = String(formData.get('logoData') ?? '');
  if (logoData && logoData !== config.logo) {
    const logo = await logoNormieren(logoData);
    if (!logo) return { error: 'Des Logo kann i ned lesen, probier a anders Bild.' };
    config.logo = logo;
  }

  // Standort: bei neuer Stadt oder wenn er bei der Gründung ned gfunden wurde (geo null)
  // neu suchen. Der Gründer ohne geo-Key fährt mit dem München-Default und bleibt unberührt.
  const stadtNeu = (stadt ?? '') !== (gruppe.stadt ?? '');
  const geoFehlt = config.geo === null || (config.geo === undefined && !gruppe.istGruender);
  if (stadt && (stadtNeu || geoFehlt)) {
    const center = await geocode(stadt);
    if (center) config.geo = geoFuerStadt(center, stadt);
    else if (stadtNeu) return { error: `Die Stadt „${stadt}“ hab i auf der Karte ned gfunden. Schreib’s bitte so, wia’s auf der Landkarte steht.` };
  }

  gruppeAktualisieren(gruppe.id, { name, motto, stadt, gruendungsjahr, gruendungscode, config: JSON.stringify(config) });
  if (typeof config.stammhausWirtshausId === 'string') await stammhausVerorten(gruppe.id, config.stammhausWirtshausId, stadt);
  return { ok: true };
}

/** Stammhaus ohne Koordinaten (Geocoding bei der Gründung gscheitert) nachträglich verorten. */
async function stammhausVerorten(gruppeId: string, wirtshausId: string, stadt: string | null): Promise<void> {
  try {
    const w = runWithTenant(gruppeId, () => db.select({ name: wirtshaeuser.name, adresse: wirtshaeuser.adresse, lat: wirtshaeuser.lat }).from(wirtshaeuser).where(eq(wirtshaeuser.id, wirtshausId)).get(), { auchGesperrt: true });
    if (!w || w.lat != null) return;
    const c = (w.adresse ? await geocode(w.adresse) : null) ?? (await geocode([w.name, stadt].filter(Boolean).join(', ')));
    if (!c) return;
    runWithTenant(gruppeId, () => db.update(wirtshaeuser).set({ lat: c.lat, lng: c.lng }).where(eq(wirtshaeuser.id, wirtshausId)).run(), { auchGesperrt: true });
  } catch (err) {
    console.error('Stammhaus verorten fehlgeschlagen:', err);
  }
}
