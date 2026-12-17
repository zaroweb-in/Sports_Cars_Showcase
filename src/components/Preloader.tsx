'use client';

import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '@/lib/assets';
import { LOGO_ROOFLINE_POINTS, LOGO_UNDERBODY_POINTS, LOGO_WHEELS } from '@/lib/logoPoints';
import { setState, useAppState } from '@/lib/store';
import './Preloader.css';

export function Preloader() {
  const { preloaderDone, reducedMotion } = useAppState();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [pct, setPct] = useState(0);
  const [parking, setParking] = useState(false);
  const [parkOffset, setParkOffset] = useState({ x: 0, y: 0, scale: 1 });
  const skippedRef = useRef(false);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    if (reducedMotion) {
      const t = setTimeout(() => setState({ loadProgress: 1, preloaderDone: true }), 260);
      return () => clearTimeout(t);
    }

    const host = hostRef.current;
    if (!host) return;

    // Create canvas dynamically so React StrictMode double-mount never transfers the same canvas twice
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 110;
    canvas.className = 'preloader-canvas';
    host.innerHTML = '';
    host.appendChild(canvas);

    let rafId = 0;
    let finishTimeoutId = 0;

    if ('transferControlToOffscreen' in canvas && typeof Worker !== 'undefined') {
      try {
        const offscreen = canvas.transferControlToOffscreen();
        const worker = new Worker(assetUrl('/preloader-worker.js'));
        workerRef.current = worker;
        worker.postMessage(
          {
            type: 'init',
            canvas: offscreen,
            width: 300,
            height: 110,
            dpr: Math.min(2, window.devicePixelRatio || 1),
            roofPts: LOGO_ROOFLINE_POINTS,
            underPts: LOGO_UNDERBODY_POINTS,
            wheels: LOGO_WHEELS,
          },
          [offscreen]
        );
      } catch {
        // Fallback: no worker available
      }
    }

    let current = 0;
    const start = performance.now();

    const finishPreloader = () => {
      const headerLogo = document.getElementById('bayline-header-logo');
      if (headerLogo) {
        const hr = headerLogo.getBoundingClientRect();
        const cr = canvas.getBoundingClientRect();
        setParkOffset({
          x: hr.left + hr.width * 0.5 - (cr.left + cr.width * 0.5),
          y: hr.top + hr.height * 0.5 - (cr.top + cr.height * 0.5),
          scale: Math.max(0.35, hr.width / 230),
        });
      }
      setParking(true);
      finishTimeoutId = window.setTimeout(() => {
        setState({ loadProgress: 1, preloaderDone: true });
      }, 620);
    };

    const tick = (now: number) => {
      const dt = (now - start) / 1000;
      const target = skippedRef.current ? 1 : Math.min(1, dt / 1.45);
      current += (target - current) * 0.14 + 0.005;
      const clamped = Math.min(1, current);
      setPct(Math.round(clamped * 100));
      workerRef.current?.postMessage({ type: 'progress', value: clamped });

      if (clamped >= 0.995) {
        finishPreloader();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        skippedRef.current = true;
        workerRef.current?.postMessage({ type: 'skip' });
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(finishTimeoutId);
      window.removeEventListener('keydown', onKeyDown);
      workerRef.current?.terminate();
      workerRef.current = null;
      host.innerHTML = '';
    };
  }, [reducedMotion]);

  if (preloaderDone) return null;

  const handleSkip = () => {
    skippedRef.current = true;
    workerRef.current?.postMessage({ type: 'skip' });
  };

  return (
    <div
      className={`preloader-sheet ${parking ? 'is-parking' : ''}`}
      role="status"
      aria-label="Loading Bayline showroom"
    >
      <div
        className="preloader-stage"
        style={
          parking
            ? {
                transform: `translate3d(${parkOffset.x}px, ${parkOffset.y}px, 0) scale(${parkOffset.scale})`,
              }
            : undefined
        }
      >
        <div ref={hostRef} className="preloader-canvas-host" />
        {!parking && (
          <div className="preloader-meta tabular">
            <span>Preparing showroom</span>
            <span>{pct}%</span>
          </div>
        )}
      </div>
      {!parking && (
        <button type="button" className="preloader-skip" onClick={handleSkip}>
          Skip (Esc)
        </button>
      )}
    </div>
  );
}
