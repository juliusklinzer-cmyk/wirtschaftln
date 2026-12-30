/**
 * Immer nur eine Klappe offen (Julius 30.12.2026): wer aufgeht, meldet sich, alle
 * anderen Klappen der Seite gehen zu. Damit man sich nicht neu orientieren muss,
 * bleibt die angetippte Zeile dabei an ihrer Stelle am Bildschirm stehen, auch
 * wenn darüber etwas zuklappt.
 */
export const KLAPPE_AUF = 'wn-klappe-auf';

export type KlappeAufEvent = CustomEvent<{ el: Element | null }>;

/** Die nächste scrollende Hülle (Seiten scrollen in .wn-fenster oder im App-Rahmen). */
function scroller(el: Element): Element | null {
  for (let e = el.parentElement; e; e = e.parentElement) {
    const o = getComputedStyle(e).overflowY;
    if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1) return e;
  }
  return null;
}

/** Hält el für die Dauer der Klapp-Bewegung an derselben Stelle am Bildschirm. */
export function haltePosition(el: Element | null, dauer = 520) {
  if (!el || typeof window === 'undefined') return;
  const start = el.getBoundingClientRect().top;
  const huelle = scroller(el);
  const ende = performance.now() + dauer;
  const schritt = () => {
    if (!el.isConnected) return;
    const d = el.getBoundingClientRect().top - start;
    if (Math.abs(d) > 0.5) {
      if (huelle) huelle.scrollTop += d;
      else window.scrollBy(0, d);
    }
    if (performance.now() < ende) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}

/** Beim Aufklappen rufen: schließt die anderen und hält die Zeile fest. */
export function meldeAuf(el: Element | null) {
  if (typeof window === 'undefined') return;
  haltePosition(el);
  window.dispatchEvent(new CustomEvent(KLAPPE_AUF, { detail: { el } }));
}
