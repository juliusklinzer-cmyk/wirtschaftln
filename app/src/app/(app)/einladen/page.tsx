import Link from 'next/link';
import QRCode from 'qrcode';
import { getCurrentMember, erzwingeProfil } from '@/lib/session';
import { currentTenant } from '@/lib/db';
import { appUrl } from '@/lib/tenant-config';
import { Card, SectionHeader } from '@/components/ds';
import { einladungsText } from '@/lib/einladung';
import { EinladenKarte } from '@/components/domain/EinladenKarte';
import { TokenKarte } from '@/components/domain/TokenKarte';
import { HoamTitel } from '@/components/domain/HoamTitel';
import { tokenBereichFuer } from '@/app/(app)/profil/token-bereich';

export const metadata = { title: 'Spezln einladen' };

/**
 * Spezln einladen: Beitritts-Link mit Gründungscode, WhatsApp/Teilen, QR.
 * Jederzeit über das Profil-Menü erreichbar (nach der Gründung kommt zuerst
 * der Geschafft-Screen unter /gruenden/fertig). Ohne Gründungscode (Aufnahme zu) gibt's
 * den Hinweis auf die Verwaltung. Darunter die Gründungs-Tokens (WIR-061): wer
 * einen ganz neuen Stammtisch in die Welt setzen will, findet sie hier statt in
 * den persönlichen Einstellungen.
 */
export default async function EinladenPage() {
  const me = (await getCurrentMember())!;
  erzwingeProfil(me);
  const code = currentTenant().gruppe.gruendungscode;
  const link = code ? `${appUrl('/beitreten')}?code=${encodeURIComponent(code)}` : null;
  const text = link && code ? einladungsText(link) : '';
  const token = tokenBereichFuer(me);
  const qrSvg = link ? await QRCode.toDataURL(link, { type: 'image/png', margin: 1, width: 360, color: { dark: '#0C2B5A', light: '#FFFFFF' } }) : '';

  return (
    <div className="wn-eintritt" style={{ padding: '16px 16px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <SectionHeader eyebrow="Einladen" title="Spezl einladen" fraktur />
      <Card pad={16}>
        {link && code ? (
          <EinladenKarte link={link} code={code} text={text} qrSvg={qrSvg} />
        ) : (
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-700)', lineHeight: 1.5 }}>
            Die Aufnahme ist gerade zu, es gibt keinen Gründungscode.{' '}
            {me.role === 'admin' ? (
              <>
                Leg unter <Link href="/stammtisch" style={{ color: 'var(--muc-blau)', fontWeight: 800 }}>Unser Stammtisch</Link> einen Code fest, dann gibt es hier den Link.
              </>
            ) : (
              'Frag den Admin, der kann einen Code festlegen.'
            )}
          </div>
        )}
      </Card>

      {token && (
        <section id="token" style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8, scrollMarginTop: 12 }}>
          <HoamTitel>Gründungs-Token</HoamTitel>
          <TokenKarte {...token} />
        </section>
      )}
    </div>
  );
}
