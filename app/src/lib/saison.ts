import { tenantConfig } from '@/lib/tenant-config';

export type SaisonLaenge = 'jahr' | 'halbjahr';

/**
 * Saison-Zählung des Stammtischs. Je nach Einstellung (saisonLaenge) eine Saison
 * pro Kalenderjahr („Saison 2027“, Standard beim Gründer seit 29.12.2026) oder
 * zwei pro Jahr (Frühjahr ab 1.1., Herbst ab 1.7.). Die Epoche (erstes gezähltes
 * Jahr) kommt aus der Tenant-Config, beim Gründer 2022.
 */
export function aktuelleSaison(date = new Date(), epocheJahr = tenantConfig().saisonEpocheJahr, laenge: SaisonLaenge = tenantConfig().saisonLaenge): { nummer: number; label: string; /** fürs Urkunden-Deutsch: „Saison 2027“ bzw. „Herbst-Saison 2026“ */ urkunde: string; jahr: number; start: string } {
  // Kalendertag in München, ned in der Zeitzone vom Server (Container läuft
  // in UTC, sonst wechselt die Saison am 1.1./1.7. erst um 1 bzw. 2 Uhr)
  const [jahr, monat] = date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }).split('-').map(Number);
  if (laenge === 'jahr') {
    return { nummer: jahr - epocheJahr + 1, jahr, label: `Saison ${jahr}`, urkunde: `Saison ${jahr}`, start: `${jahr}-01-01` };
  }
  const herbst = monat >= 7; // ab Juli
  const nummer = (jahr - epocheJahr) * 2 + (herbst ? 2 : 1);
  return {
    nummer,
    jahr,
    label: `Saison ${nummer} · ${herbst ? 'Herbst' : 'Frühjahr'} ${jahr}`,
    urkunde: `${herbst ? 'Herbst' : 'Frühjahrs'}-Saison ${jahr}`,
    start: `${jahr}-${herbst ? '07' : '01'}-01`, // erster Tag der Saison (ISO)
  };
}

/** Erster Tag der Saison, die an Silvester dieses Jahres endet (Jahressieger). */
export function letzteSaisonStart(jahr: number, laenge: SaisonLaenge = tenantConfig().saisonLaenge): string {
  return laenge === 'jahr' ? `${jahr}-01-01` : `${jahr}-07-01`;
}
