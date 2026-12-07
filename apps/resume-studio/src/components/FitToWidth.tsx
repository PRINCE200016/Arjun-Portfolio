'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Shrinks a fixed-width A4 page (794px) to fit narrow screens. Uses transform: scale, which does not
 * change the page's own layout, so the one-page fit check and the PDF export are unaffected.
 */
export default function FitToWidth({ children, width = 794 }: { children: React.ReactNode; width?: number }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const update = () => {
      const s = Math.min(1, o.clientWidth / width);
      setScale(s);
      setHeight(i.scrollHeight * s);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, [width]);

  return (
    <div ref={outer} style={{ width: '100%', height, overflow: 'hidden' }}>
      <div ref={inner} style={{ width, transform: `scale(${scale})`, transformOrigin: 'top left', margin: scale < 1 ? 0 : '0 auto' }}>
        {children}
      </div>
    </div>
  );
}
