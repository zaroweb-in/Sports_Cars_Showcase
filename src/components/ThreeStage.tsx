'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { stageEngine } from '@/lib/stageEngine';
import { getState, setState, type SectionId } from '@/lib/store';

gsap.registerPlugin(ScrollTrigger);

export function ThreeStage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setState({ reducedMotion: reduced });

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ok = stageEngine.init(canvas);
    if (!ok) return;

    // Smooth mouse-wheel scroll driven by GSAP ticker so Lenis & WebGL share every frame
    let lenis: Lenis | null = null;
    if (!reduced) {
      lenis = new Lenis({
        smoothWheel: true,
        syncTouch: false,
        lerp: 0.095,
      });
      lenis.on('scroll', ScrollTrigger.update);
    }

    const onResize = () => {
      stageEngine.resize();
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', onResize);

    // Track active section, theme (dark vs light), and progress for Header gable indicator
    const updateSectionState = () => {
      const sections = document.querySelectorAll<HTMLElement>('[data-section]');
      const probeY = 48;
      let active: SectionId = 'showroom';
      let activeProg = 0;
      let dark = true;

      sections.forEach((sec) => {
        const r = sec.getBoundingClientRect();
        if (r.top <= probeY && r.bottom > probeY) {
          const id = sec.dataset.section as SectionId | undefined;
          if (id) active = id;
          dark = sec.dataset.theme !== 'light';
          const span = Math.max(1, r.height);
          activeProg = Math.min(1, Math.max(0, (probeY - r.top) / span));
        }
      });

      const curr = getState();
      if (
        curr.activeSection !== active ||
        curr.headerDark !== dark ||
        Math.abs(curr.sectionProgress - activeProg) > 0.008
      ) {
        setState({
          activeSection: active,
          headerDark: dark,
          sectionProgress: activeProg,
        });
      }
    };

    const tick = (timeSec: number) => {
      if (lenis) lenis.raf(timeSec * 1000);
      updateSectionState();
      stageEngine.step(performance.now());
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', onResize);
      lenis?.destroy();
      stageEngine.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 1,
      }}
    />
  );
}
