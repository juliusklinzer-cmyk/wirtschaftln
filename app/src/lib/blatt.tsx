'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Ausgang für Blätter und Fenster (WIR-062): sie gehen denselben Weg raus, den sie
 * reingekommen sind. `schliessen` setzt data-zu (die Bewegung steht in globals.css bei
 * .wn-sheet-auf, .wn-profil-auf und .wn-blatt-grund) und ruft danach erst `zu`, das
 * wirklich abbaut. Der Ausgang ist eine Transition, startet also dort, wo das Blatt
 * gerade steht, auch mitten im Reinkommen. Am Handy lässt sich ein Blatt am Griff
 * nach unten wegziehen: der Finger führt 1:1, beim Loslassen entscheiden Weg und Tempo.
 */
export function useBlatt(zu: () => void) {
  const [geht, setGeht] = useState(false);
  const zuRef = useRef(zu);
  useEffect(() => { zuRef.current = zu; });
  const blattRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<number | null>(null);
  const zug = useRef<{ y0: number; y: number; t: number; v: number } | null>(null);

  const schliessen = useCallback(() => {
    if (timer.current != null) return;
    // Mitten im Reinkommen geschlossen: den Stand festhalten, damit der Ausgang dort beginnt und nicht springt
    const el = blattRef.current;
    if (el && !el.hasAttribute('data-zu')) {
      const stand = getComputedStyle(el);
      const wo = stand.transform;
      const deckkraft = stand.opacity;
      el.style.animation = 'none';
      el.style.transform = wo === 'none' ? '' : wo;
      el.style.opacity = deckkraft;
      void el.offsetHeight;
      el.setAttribute('data-zu', '');
      el.style.transform = '';
      el.style.opacity = '';
    }
    setGeht(true);
    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setGeht(false);
      zuRef.current();
    }, ruhig ? 130 : 230);
  }, []);
  useEffect(() => () => { if (timer.current != null) window.clearTimeout(timer.current); }, []);

  const zuAttr = geht ? '' : undefined;
  return {
    geht,
    schliessen,
    /** Aufs Blatt selbst (das Element mit wn-sheet-auf oder wn-profil-auf) */
    blatt: { ref: blattRef, 'data-zu': zuAttr },
    /** Auf den abgedunkelten Grund dahinter */
    grund: { className: 'wn-blatt-grund', 'data-zu': zuAttr, onClick: schliessen },
    /** Auf <BlattGriff /> */
    griff: {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        const el = blattRef.current;
        if (!el || e.pointerType === 'mouse' || window.innerWidth >= 768 || timer.current != null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        zug.current = { y0: e.clientY, y: e.clientY, t: e.timeStamp, v: 0 };
        // Während des Ziehens folgt das Blatt dem Finger ohne Verzögerung
        el.style.animation = 'none';
        el.style.transition = 'none';
      },
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        const el = blattRef.current;
        const z = zug.current;
        if (!el || !z) return;
        const dt = e.timeStamp - z.t;
        if (dt > 0) z.v = 0.7 * ((e.clientY - z.y) / dt) + 0.3 * z.v;
        z.y = e.clientY;
        z.t = e.timeStamp;
        el.style.transform = `translateY(${Math.max(0, e.clientY - z.y0)}px)`;
      },
      onPointerUp: (e: React.PointerEvent<HTMLElement>) => loslassen(e, true),
      onPointerCancel: (e: React.PointerEvent<HTMLElement>) => loslassen(e, false),
    },
  };

  function loslassen(e: React.PointerEvent<HTMLElement>, darfZu: boolean) {
    const el = blattRef.current;
    const z = zug.current;
    zug.current = null;
    if (!el || !z) return;
    const weg = Math.max(0, e.clientY - z.y0);
    // Weit genug gezogen oder mit Schwung nach unten losgelassen: zu. Sonst federt es ruhig zurück.
    const weiter = darfZu && (weg > 110 || (weg > 24 && z.v > 0.5));
    if (weiter) el.setAttribute('data-zu', '');
    el.style.transition = '';
    el.style.transform = '';
    if (weiter) schliessen();
  }
}

/** Der Griff oben am Blatt, mit großer Greiffläche. Ab Tablet ausgeblendet (dort sind Blätter Fenster). */
export function BlattGriff(props: ReturnType<typeof useBlatt>['griff']) {
  return (
    <div className="wn-blatt-griff" aria-hidden {...props}>
      <span />
    </div>
  );
}
