import { eq } from 'drizzle-orm';
import { anzeigeName } from '@/lib/namen';
import { tokensFuerProfil, tokenLink, tokenAnspruch } from '@/lib/gruendung';
import { findGruppe } from '@/lib/db/directory';
import { currentTenant, db, members } from '@/lib/db';
import { datumKurz, datumMitJahr } from '@/lib/format';
import type { TokenBereich } from '@/components/domain/TokenKarte';
import { tokenErzeugen, tokenWidmen, tokenAnfragen } from './actions';

/**
 * Gründungs-Tokens für die Seite „Spezln einladen“ (WIR-061, vorher in den
 * persönlichen Einstellungen): beim Gründer die eigenen, sonst (nur Admins) die
 * des Stammtischs samt Fristen und Anfragen. null, wenn es nichts zu zeigen gibt.
 */
export function tokenBereichFuer(me: { id: string; role: string }): TokenBereich | null {
  const tokenProfil = tokensFuerProfil(me);
  const gruppe = currentTenant().gruppe;
  const nameVon = (id: string) => {
    if (id === me.id) return 'dir';
    const m = db.select().from(members).where(eq(members.id, id)).get();
    return m ? anzeigeName(m) : '—';
  };
  const bereich: TokenBereich = {
    tokens: tokenProfil.tokens.map((t) => {
      const g = t.eingeloestVonGruppeId ? findGruppe(t.eingeloestVonGruppeId) : null;
      return {
        token: t.token,
        link: tokenLink(t.token),
        widmung: t.widmung,
        gewidmetZeile: t.widmung ? `von ${nameVon(t.memberId)}${t.gewidmetAm ? ` · ${datumKurz(t.gewidmetAm.slice(0, 10))}` : ''}` : null,
        eingeloest: t.status === 'eingeloest' ? { gruppeName: g?.name ?? '—', stadt: g?.stadt ?? null, am: t.eingeloestAm ? datumKurz(t.eingeloestAm.slice(0, 10)) : '—' } : null,
      };
    }),
    // Fristen fürn Stammtisch sieht nur der Admin; normale Spezl haben nur ihr Weihnachtsgeschenk
    fristen: gruppe.istGruender || me.role !== 'admin'
      ? []
      : (() => {
          const { gesperrt } = tokenAnspruch(gruppe);
          return [2, 6].map((monate, i) => {
            const offen = gesperrt.find((f) => f.nr === i + 1);
            const ab = offen ? offen.ab : null;
            const d = ab ?? new Date(new Date(gruppe.createdAt).setMonth(new Date(gruppe.createdAt).getMonth() + monate)).toISOString();
            return { nr: i + 1, monate, abLang: datumMitJahr(d.slice(0, 10)), abKurz: datumKurz(d.slice(0, 10)), offen: !!offen };
          });
        })(),
    gruendung: datumKurz(gruppe.createdAt.slice(0, 10)),
    anfragen: tokenProfil.anfragen.map((a) => ({ id: a.id, status: a.status, am: datumKurz((a.entschiedenAm ?? a.createdAt).slice(0, 10)), grund: a.grund })),
    darfAnfragen: tokenProfil.darfAnfragen,
    eigene: me.role !== 'admin',
    widmen: tokenWidmen,
    anfrageSchicken: tokenProfil.darfAnfragen || tokenProfil.anfragen.length > 0 ? tokenAnfragen : undefined,
    neuerToken: tokenProfil.darfMuenzen ? tokenErzeugen : undefined,
  };
  const zeigen = bereich.tokens.length > 0 || bereich.fristen.length > 0 || bereich.anfragen.length > 0 || !!bereich.neuerToken || bereich.darfAnfragen;
  return zeigen ? bereich : null;
}
