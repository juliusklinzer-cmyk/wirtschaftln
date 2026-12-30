'use client';

import { useEffect } from 'react';
import { KLAPPE_AUF, meldeAuf, type KlappeAufEvent } from '@/lib/eine-offen';

/**
 * Native Klappen (details.wn-weich) bewegen sich wie alle anderen (WIR-062): die Höhe
 * fährt weich auf und zu, mittendrin erneut tippen dreht einfach um. Einmal im
 * App-Rahmen eingehängt, hört auf alle Klappen der Seite. Bei reduzierter Bewegung
 * klappen sie wie vom Browser vorgesehen sofort.
 */
export function WeicheKlappen() {
  useEffect(() => {
    const laufend = new WeakMap<HTMLDetailsElement, Animation>();
    const klick = (e: MouseEvent) => {
      const kopf = (e.target as Element | null)?.closest?.('summary');
      const klappe = kopf?.parentElement;
      if (!kopf || !(klappe instanceof HTMLDetailsElement) || !klappe.classList.contains('wn-weich')) return;
      if (e.defaultPrevented || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !klappe.animate) return;
      e.preventDefault();
      const css = getComputedStyle(document.documentElement);
      // Der Token kann als „320ms“ oder gekürzt als „.32s“ ankommen
      const roh = css.getPropertyValue('--dur-slow').trim();
      const dauer = (parseFloat(roh) || 0.32) * (roh.endsWith('ms') ? 1 : 1000);
      const kurve = css.getPropertyValue('--ease-standard').trim() || 'ease';
      const jetzt = klappe.getBoundingClientRect().height;
      laufend.get(klappe)?.cancel();
      const schliesst = klappe.open && !klappe.hasAttribute('data-zu');
      let ziel: number;
      if (schliesst) {
        klappe.setAttribute('data-zu', '');
        const rand = klappe.getBoundingClientRect().height - klappe.clientHeight;
        ziel = kopf.getBoundingClientRect().height + rand;
      } else {
        klappe.removeAttribute('data-zu');
        klappe.open = true;
        ziel = klappe.getBoundingClientRect().height;
        meldeAuf(kopf);
      }
      const lauf = klappe.animate({ height: [`${jetzt}px`, `${ziel}px`] }, { duration: dauer, easing: kurve });
      laufend.set(klappe, lauf);
      lauf.onfinish = () => {
        if (schliesst) {
          klappe.open = false;
          klappe.removeAttribute('data-zu');
        }
        laufend.delete(klappe);
      };
    };
    // Geht woanders eine Klappe auf, gehen die offenen nativen Klappen zu (außer sie enthalten die neue)
    const andereZu = (e: Event) => {
      const el = (e as KlappeAufEvent).detail?.el;
      for (const d of document.querySelectorAll<HTMLDetailsElement>('details.wn-weich[open]:not([data-zu])')) {
        if (el && d.contains(el)) continue;
        d.querySelector<HTMLElement>(':scope > summary')?.click();
      }
    };
    document.addEventListener('click', klick);
    window.addEventListener(KLAPPE_AUF, andereZu);
    return () => { document.removeEventListener('click', klick); window.removeEventListener(KLAPPE_AUF, andereZu); };
  }, []);
  return null;
}
