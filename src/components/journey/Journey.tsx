'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { JourneyEngine } from './engine';
import { JourneyMarkup, type JourneyVals } from './JourneyMarkup';
import './journey.css';

// Valores do primeiro render (servidor e hidratação); o motor recalcula no cliente a partir da tela real.
const INITIAL: JourneyVals = {
  trackH: '8280px',
  vhPx: '900px',
  im: {
    s0: '/journey/sb/hero_d.jpg',
    s1: '/journey/sb/ia_d.jpg',
    s2: '/journey/sb/sec_d.jpg',
    s3: '/journey/sb/site_d.jpg',
    s4: '/journey/sb/end_d.jpg',
  },
  cvO: '0',
  fbO: '1',
};

type EngineRef = (el: Element | null) => void;

export default function Journey() {
  const [vals, setVals] = useState<JourneyVals>(INITIAL);
  const els = useRef<Record<string, Element | null>>({});

  // one stable callback per element; the engine receives them all when it mounts
  const r = useMemo(() => {
    const cache: Record<string, (el: Element | null) => void> = {};
    return (key: string) =>
      cache[key] ||
      (cache[key] = (el: Element | null) => {
        els.current[key] = el;
      });
  }, []);

  useEffect(() => {
    const engine = new JourneyEngine((v) => setVals(v));
    for (const key of Object.keys(els.current)) {
      const attach = engine[key];
      if (typeof attach === 'function') (attach as EngineRef)(els.current[key]);
    }
    engine.mount();
    // (em desenvolvimento, o motor fica à mão no console: window.__journey; ex.: __journey.applyQ('low'))
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __journey?: unknown }).__journey = engine;
    return () => engine.unmount();
  }, []);

  return <JourneyMarkup r={r} v={vals} />;
}
