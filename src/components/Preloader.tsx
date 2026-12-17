'use client';

import { useEffect, useRef, useState } from 'react';
import { LOGO_ROOFLINE_POINTS, LOGO_UNDERBODY_POINTS, LOGO_WHEELS } from '@/lib/logoPoints';
import { setState, useAppState } from '@/lib/store';
import './Preloader.css';

export function Preloader() {
  const { preloaderDone, reducedMotion } = useAppState();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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

    const canvas = canvasRef.current;
    let rafId = 0;

    if (canvas && 'transferControlToOffscreen' in canvas && typeof Worker !== 'undefined') {
      try {
        const offscreen = canvas.transferControlToOffscreen();
        const worker = new Worker('/preloader-worker.js');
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
        // Fallback handled below if transfer fails
      }
    }

    let current = 0;
    const start = performance.now();

    const finishPreloader = () => {
      const headerLogo = document.getElementById('bayline-header-logo');
      const canvasEl = canvasRef.current;
      if (headerLogo && canvasEl) {
        const hr = headerLogo.getBoundingClientRect();
        const cr = canvasEl.getBoundingClientRect();
        setParkOffset({
          x: hr.left + hr.width * 0.5 - (cr.left + cr.width * 0.5),
          y: hr.top + hr.height * 0.5 - (cr.top + cr.height * 0.5),
          scale: Math.max(0.35, hr.width / 230),
        });
      }
      setParking(true);
      setTimeout(() => {
        setState({ loadProgress: 1, preloaderDone: true });
      }, 650);
    };

    const tick = (now: number) => {
      const dt = (now - start) / 1000;
      const target = skippedRef.current ? 1 : Math.min(1, dt / 1.55);
      current += (target - current) * 0.14 + 0.004;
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
      window.removeEventListener('keydown', onKeyDown);
      workerRef.current?.terminate();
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
        <canvas ref={canvasRef} width={300} height={110} className="preloader-canvas" />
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
