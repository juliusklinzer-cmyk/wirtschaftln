'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, members, bindTenant, runWithTenant } from '@/lib/db';
import { findGruppeByCode, kontoAnlegen } from '@/lib/db/directory';
import { hashPassword } from '@/lib/password';
import { createSession } from '@/lib/session';
import { newId, nowIso } from '@/lib/ids';
import { moeglicheBuergen, kodexSaetze, buergenBenachrichtigen } from '@/lib/aufnahme';

/** `feld` sagt, wo der Fehler hingehört (Login-Redesign 2c/2e), sonst als Box über dem Knopf. */
export type BeitrittState = { error?: string; feld?: 'code' | 'email' | 'buerge' | 'kodex' };

/** Was der Neue nach dem Code sieht: Stammtisch, wer bürgen kann und der Kodex (WIR-013). */
export type CodeTreffer = { name: string; stadt: string | null; buergen: Array<{ id: string; name: string }>; kodex: string[] };

/**
 * Live-Check beim Tippen: zu welchem Stammtisch gehört der Code? (null = unbekannt)
 * Läuft über dieselbe Bremse wie der Beitritt selbst — sonst wär das a
 * kostenloses Orakel zum Code-Raten.
 */
export async function codePruefen(code: string): Promise<CodeTreffer | null> {
  const c = String(code ?? '').trim();
  if (c.length < 3) return null;
  const wer = await absender();
  if (gesperrt(wer)) return null;
  const g = findGruppeByCode(c);
  if (!g || g.status !== 'aktiv') {
    fehlversuchZaehlen(wer);
    return null;
  }
  // Mit dem richtigen Code darf er sehen, wer in der Runde is: er braucht an Bürgen draus
  const { buergen, kodex } = runWithTenant(g.id, () => ({ buergen: moeglicheBuergen(), kodex: kodexSaetze() }));
  return { name: g.name, stadt: g.stadt, buergen, kodex };
}

// Bremse gegen Code-Raten: 10 Fehlversuche → 15 Minuten Pause, gezählt pro
// Absender (X-Forwarded-For von Caddy). Bewusst NICHT global: sonst könnt
// ein einzelner Rater die Aufnahme für ALLE Stammtische dichtmachen.
const MAX_FEHLVERSUCHE = 10;
const SPERRE_MS = 15 * 60_000;
const fehlversuche = new Map<string, { count: number; bis: number }>();

function gesperrt(wer: string): boolean {
  const sperre = fehlversuche.get(wer);
  if (!sperre || sperre.count < MAX_FEHLVERSUCHE) return false;
  if (Date.now() < sperre.bis) return true;
  fehlversuche.delete(wer);
  return false;
}

function fehlversuchZaehlen(wer: string): void {
  if (fehlversuche.size > 500) {
    for (const [k, v] of fehlversuche) if (Date.now() >= v.bis) fehlversuche.delete(k);
  }
  const f = fehlversuche.get(wer) ?? { count: 0, bis: 0 };
  fehlversuche.set(wer, { count: f.count + 1, bis: Date.now() + SPERRE_MS });
}

async function absender(): Promise<string> {
  const h = await headers();
  const xff = h.get('x-forwarded-for')?.split(',')[0]?.trim();
  return xff || h.get('x-real-ip') || 'unbekannt';
}

/**
 * Gründungsmitglied werden: Code aus der WhatsApp-Gruppe + Name + E-Mail.
 * Der Code bestimmt den Stammtisch (Verzeichnis-Lookup, ein Code pro Gruppe).
 * Der Account startet als Erstanmeldung, Passwort setzen + Profil ausfüllen
 * passiert direkt danach auf /profil, dann geht’s eini in d’App.
 */
export async function beitreten(_prev: BeitrittState, formData: FormData): Promise<BeitrittState> {
  const code = String(formData.get('code') ?? '').trim();
  const nachname = String(formData.get('nachname') ?? '').trim().slice(0, 60);
  const vorname = String(formData.get('vorname') ?? '').trim().slice(0, 60);
  const email = String(formData.get('email') ?? '').trim().toLowerCase();

  const wer = await absender();
  if (gesperrt(wer)) return { error: 'Z’viele Fehlversuche, probier’s in a Viertelstund nomoi.' };

  const gruppe = code ? findGruppeByCode(code) : null;
  if (!gruppe || gruppe.status !== 'aktiv') {
    fehlversuchZaehlen(wer);
    return { error: 'Diesen Code kennen wir nicht. Frag in der Gruppe nach.', feld: 'code' };
  }
  fehlversuche.delete(wer);

  if (!vorname || !nachname) return { error: 'Bitte Vor- und Nachname eintragen.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Des schaut ned nach einer E-Mail aus.' };

  if (!bindTenant(gruppe.id)) return { error: 'Die Aufnahme ist gerade zu. Frag in deiner Runde nach.' };
  // Bürge und Kodex (WIR-013): nur wenn's in der Runde scho wen gibt, der bürgen kann
  const buergen = moeglicheBuergen();
  const buergeId = String(formData.get('buerge') ?? '');
  if (buergen.length > 0 && !buergen.some((b) => b.id === buergeId)) return { error: 'Wer aus der Runde bürgt für dich?', feld: 'buerge' };
  if (formData.get('kodex') !== 'on') return { error: 'Ohne Kodex geht’s nicht. Bitte bestätigen.', feld: 'kodex' };
  const mitBuerge = buergen.length > 0;

  const vorhanden = db.select().from(members).where(eq(members.email, email)).get();
  if (vorhanden) {
    // Schon beworben (anderes Gerät, Cookie weg …): mit gleichem Namen zurück auf die Warteseite
    if (vorhanden.status === 'antrag' && (vorhanden.vorname ?? '').trim().toLowerCase() === vorname.toLowerCase() && (vorhanden.nachname ?? '').trim().toLowerCase() === nachname.toLowerCase()) {
      await createSession(vorhanden.id);
      redirect('/beitreten/warten');
    }
    // Beim ersten Mal abbrochen, bevor's Passwort gsetzt war (App zua, Akku leer …):
    // dann hat er no koa Passwort, des er vergessen könnt. Mit Code + gleicher
    // E-Mail + gleichem Namen geht's drum nomoi zum Passwort-Setzen.
    const gleich = (a: string | null, b: string) => (a ?? '').trim().toLowerCase() === b.toLowerCase();
    const unfertig = vorhanden.erstanmeldung && vorhanden.status === 'aktiv';
    if (unfertig && gleich(vorhanden.vorname, vorname) && gleich(vorhanden.nachname, nachname)) {
      await createSession(vorhanden.id);
      redirect('/profil');
    }
    // Verabschiedet oder ausgeschieden: zurück geht es nur über den Admin (WIR-056)
    if (vorhanden.status === 'inaktiv') return { error: 'Mit dieser E-Mail warst du schon mal dabei. Sag dem Admin Bescheid, der nimmt dich wieder auf.', feld: 'email' };
    return { error: 'Mit dieser E-Mail bist du schon dabei.', feld: 'email' };
  }

  const id = newId('m');
  db.insert(members)
    .values({
      id,
      name: `${vorname} ${nachname}`,
      vorname,
      nachname,
      email,
      // Zufalls-Hash als Platzhalter, das echte Passwort setzt der Spezl
      // gleich selbst (Erstanmeldung erzwingt es auf /profil)
      passwordHash: hashPassword(randomBytes(24).toString('hex')),
      role: 'mitglied',
      status: mitBuerge ? 'antrag' : 'aktiv',
      buergeId: mitBuerge ? buergeId : null,
      kodexAm: nowIso(),
      erstanmeldung: true,
      createdAt: nowIso(),
    })
    .run();
  kontoAnlegen(email, gruppe.id, id);

  await createSession(id);
  if (mitBuerge) {
    await buergenBenachrichtigen(id);
    redirect('/beitreten/warten');
  }
  redirect('/profil');
}
