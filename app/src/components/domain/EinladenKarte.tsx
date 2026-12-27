'use client';

import { useState } from 'react';
import { Button } from '@/components/ds';

/**
 * Spezln einladen: Beitritts-Link (mit Code) in d'WhatsApp-Gruppe schicken,
 * einzeln per WhatsApp/Teilen-Menü weitergeben, kopieren oder am Tisch
 * den QR-Code scannen lassen.
 */
export function EinladenKarte({
  link,
  code,
  text,
  qrSvg,
}: {
  link: string;
  code: string;
  /** Fertiger Einladungstext (mit Link + Code) */
  text: string;
  /** QR-Code als SVG-Data-URL */
  qrSvg: string;
}) {
  const [kopiert, setKopiert] = useState<'link' | 'text' | null>(null);
  const kopieren = async (was: 'link' | 'text') => {
    try {
      await navigator.clipboard.writeText(was === 'link' ? link : text);
      setKopiert(was);
      setTimeout(() => setKopiert(null), 1800);
    } catch {
      /* koa Clipboard → steht ja lesbar da */
    }
  };
  const teilen = async () => {
    const nav = navigator as Navigator & { share?: (d: { title: string; text: string }) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ title: 'Einladung zum Stammtisch', text });
        return;
      } catch {
        /* abgebrochen */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };
  const whatsapp = () => window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="button" onClick={whatsapp} style={{ flex: 1 }}>
          Per WhatsApp
        </Button>
        <Button type="button" variant="secondary" onClick={teilen} style={{ flex: 1 }}>
          Teilen
        </Button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 14, borderTop: '1px solid var(--ink-50)' }}>
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>Beitritts-Link</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-900)', wordBreak: 'break-all' }}>{link}</span>
        <div style={{ display: 'flex', gap: 20 }}>
          <button type="button" className="wn-press" onClick={() => kopieren('link')} style={textKnopf}>{kopiert === 'link' ? 'Kopiert' : 'Link kopieren'}</button>
          <button type="button" className="wn-press" onClick={() => kopieren('text')} style={textKnopf}>{kopiert === 'text' ? 'Kopiert' : 'Text kopieren'}</button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingTop: 14, borderTop: '1px solid var(--ink-50)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrSvg} alt="QR-Code zum Beitreten" width={120} height={120} style={{ width: 120, height: 120, borderRadius: 10, border: '1px solid var(--ink-100)', background: '#fff', flex: 'none' }} />
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-500)', lineHeight: 1.5 }}>
          Am Tisch: QR-Code scannen lassen. Der Code <b className="wn-tnum" style={{ color: 'var(--ink-900)' }}>{code}</b> ist schon drin.
        </span>
      </div>
    </div>
  );
}

const textKnopf: React.CSSProperties = { minHeight: 44, padding: 0, border: 'none', background: 'none', color: 'var(--muc-blau)', fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: 800, cursor: 'pointer' };
