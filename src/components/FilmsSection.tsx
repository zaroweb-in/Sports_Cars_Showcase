'use client';

import { useEffect, useRef, useState } from 'react';
import { FILMS, type FilmSpec } from '@/data/films';
import { baylineAudio } from '@/lib/audio';
import { useAppState } from '@/lib/store';
import './FilmsSection.css';

function drawProceduralFilmFrame(
  ctx: CanvasRenderingContext2D,
  film: FilmSpec,
  t: number,
  w: number,
  h: number
) {
  const [c0, c1, c2] = film.palette;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, c0);
  g.addColorStop(0.6, c1);
  g.addColorStop(1, c0);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const loop = (t % 10) / 10;

  if (film.mode === 'tunnel') {
    // Tunnel ceiling lamps rushing toward camera + bright daylight mouth ahead
    const cx = w * 0.5;
    const cy = h * 0.56;
    const archR = Math.min(w, h) * 0.34;

    ctx.fillStyle = '#06090e';
    ctx.beginPath();
    ctx.arc(cx, cy, archR, Math.PI, 0);
    ctx.lineTo(cx + archR, h);
    ctx.lineTo(cx - archR, h);
    ctx.closePath();
    ctx.fill();

    // Daylight exit circle growing gently
    const exitR = archR * (0.28 + loop * 0.14);
    const exitGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, exitR);
    exitGrad.addColorStop(0, '#eef5ff');
    exitGrad.addColorStop(0.65, c2);
    exitGrad.addColorStop(1, 'rgba(6,9,14,0)');
    ctx.fillStyle = exitGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, exitR, 0, Math.PI * 2);
    ctx.fill();

    // Tunnel side lights streaking past
    for (let i = 0; i < 8; i++) {
      const z = ((i / 8 + loop * 3) % 1);
      const r = archR * (0.35 + z * 0.95);
      const a = -0.35 - (i % 2) * 0.25;
      ctx.fillStyle = 'rgba(232,242,255,0.7)';
      ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4, 4);
      ctx.fillRect(cx - Math.cos(a) * r, cy + Math.sin(a) * r, 4, 4);
    }
  } else if (film.mode === 'wheel') {
    // Close spinning forged wheel spokes & tarmac blur
    ctx.fillStyle = '#14171e';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    const cx = w * 0.5;
    const cy = h * 0.55;
    const r = Math.min(w, h) * 0.28;
    ctx.strokeStyle = c2;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t * 7.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
  } else if (film.mode === 'nightway') {
    // Twin red tail lamp trails sweeping across a curve
    ctx.strokeStyle = c2;
    ctx.lineWidth = 5;
    for (const offset of [-14, 14]) {
      ctx.beginPath();
      ctx.moveTo(0, h * 0.78 + offset);
      ctx.quadraticCurveTo(
        w * 0.48,
        h * (0.48 + Math.sin(t * 1.4) * 0.08) + offset,
        w,
        h * 0.62 + offset
      );
      ctx.stroke();
    }
  } else if (film.mode === 'dyno') {
    // Redline shift bars pulsing with RPM
    const bars = 16;
    const barW = w / bars;
    const level = 0.65 + 0.35 * Math.sin(t * 6);
    for (let i = 0; i < bars; i++) {
      const active = i / bars <= level;
      ctx.fillStyle = active ? (i > 12 ? '#ef3030' : '#f3f5f7') : 'rgba(255,255,255,0.12)';
      ctx.fillRect(i * barW + 4, h * 0.45, barW - 8, 16);
    }
  } else {
    // Dynamic road horizon lines & sweeping reflections
    for (let i = 0; i < 12; i++) {
      const p = ((i / 12 + loop * 2.2) % 1);
      const y = h * 0.48 + p * p * h * 0.52;
      ctx.strokeStyle = i % 3 === 0 ? c2 : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1 + p * 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }
}

export function FilmsSection() {
  const { muted, reducedMotion } = useAppState();
  const secRef = useRef<HTMLElement | null>(null);
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(2); // Tunnel at 3,000 r/min initially
  const [needleIndex, setNeedleIndex] = useState(2);
  const [paused, setPaused] = useState(false);
  const [watchLarge, setWatchLarge] = useState(false);
  const [inView, setInView] = useState(false);

  const springRef = useRef({ val: 2, vel: 0, target: 2 });
  const sweptOnceRef = useRef(false);
  const touchXRef = useRef<number | null>(null);

  // Intersection + arrival needle sweep + scroll-driven needle target (pseudocode #15)
  useEffect(() => {
    const sec = secRef.current;
    if (!sec) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        setInView(visible);
        if (visible && !sweptOnceRef.current && !reducedMotion) {
          sweptOnceRef.current = true;
          springRef.current.val = 0;
          springRef.current.vel = 22;
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(sec);

    const onScroll = () => {
      const r = sec.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      if (r.top <= window.innerHeight && r.bottom >= 0) {
        const prog = Math.min(1, Math.max(0, -r.top / span));
        const idx = Math.min(FILMS.length - 1, Math.max(0, Math.round(prog * (FILMS.length - 1))));
        setActiveIndex(idx);
        springRef.current.target = idx;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      obs.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Synchronized sheet + active canvas animation loop & spring needle
  useEffect(() => {
    let raf = 0;
    let simTime = 0;
    let prev = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      if (!paused) simTime += dt;

      // Stiff spring on needle
      const sp = springRef.current;
      if (reducedMotion) {
        sp.val = sp.target;
      } else {
        const force = (sp.target - sp.val) * 65 - sp.vel * 9.5;
        sp.vel += force * dt;
        sp.val += sp.vel * dt;
      }
      setNeedleIndex(sp.val);

      if (inView) {
        FILMS.forEach((film, i) => {
          const canvas = canvasRefs.current[i];
          if (!canvas) return;
          const ctx = canvas.getContext('2d');
          if (ctx) drawProceduralFilmFrame(ctx, film, simTime, canvas.width, canvas.height);
        });

        if (watchLarge && modalCanvasRef.current) {
          const mctx = modalCanvasRef.current.getContext('2d');
          if (mctx) {
            drawProceduralFilmFrame(
              mctx,
              FILMS[activeIndex],
              simTime,
              modalCanvasRef.current.width,
              modalCanvasRef.current.height
            );
          }
        }
      }

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [paused, inView, watchLarge, activeIndex, reducedMotion]);

  // Straight-six Web Audio engine tone linked to rev counter
  useEffect(() => {
    const rpm = (needleIndex + 1) * 1000;
    baylineAudio.setEngineRpm(rpm, inView && !paused && !muted);
    return () => {
      if (!inView) baylineAudio.stopEngine();
    };
  }, [needleIndex, inView, paused, muted]);

  const activeFilm = FILMS[activeIndex] ?? FILMS[0];
  const displayRpm = Math.round((needleIndex + 1) * 1000);

  // Fan geometry: open slice takes ~42deg, 6 closed slices share the remaining ~138deg
  const wedgeBounds = (() => {
    const totalDeg = 180;
    const openDeg = 46;
    const closedDeg = (totalDeg - openDeg) / (FILMS.length - 1);
    let cursor = -90;
    return FILMS.map((_, i) => {
      const span = i === activeIndex ? openDeg : closedDeg;
      const start = cursor;
      const end = cursor + span;
      cursor = end;
      return { start, end, mid: (start + end) * 0.5 };
    });
  })();

  const activeBound = wedgeBounds[activeIndex];
  const needleDeg = -90 + (needleIndex / (FILMS.length - 1)) * 180;

  return (
    <section
      id="films"
      data-section="films"
      data-theme="dark"
      ref={secRef}
      className="films-section"
    >
      <div className="films-sticky">
        <div className="films-top">
          <div>
            <h2 className="films-title wide-display">{activeFilm.title}</h2>
            <p className="films-caption">{activeFilm.caption}</p>
          </div>
          <div className="films-credit">{activeFilm.sourceCredit}</div>
        </div>

        <div
          className="rev-dial-wrap"
          onTouchStart={(e) => {
            touchXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchXRef.current === null) return;
            const dx = (e.changedTouches[0]?.clientX ?? touchXRef.current) - touchXRef.current;
            touchXRef.current = null;
            if (Math.abs(dx) > 42) {
              const next = Math.max(0, Math.min(FILMS.length - 1, activeIndex + (dx < 0 ? 1 : -1)));
              baylineAudio.playClick(500);
              setActiveIndex(next);
              springRef.current.target = next;
            }
          }}
        >
          <div className="rev-wedges">
            {FILMS.map((film, i) => {
              const b = wedgeBounds[i];
              const isOpen = i === activeIndex;
              // Clip-path polygon forming a radial fan wedge from bottom center (50%, 100%)
              const a1 = ((b.start - 90) * Math.PI) / 180;
              const a2 = ((b.end - 90) * Math.PI) / 180;
              const r = 115;
              const x1 = 50 + Math.cos(a1) * r;
              const y1 = 100 + Math.sin(a1) * r;
              const x2 = 50 + Math.cos(a2) * r;
              const y2 = 100 + Math.sin(a2) * r;
              const am = (((b.start + b.end) * 0.5 - 90) * Math.PI) / 180;
              const labelX = 50 + Math.cos(am) * 41;
              const labelY = 100 + Math.sin(am) * 76;

              return (
                <button
                  key={film.id}
                  type="button"
                  aria-label={`Film ${film.id}: ${film.title} at ${film.rpm} r/min`}
                  className={`rev-wedge-btn ${isOpen ? 'is-open' : ''}`}
                  style={{
                    clipPath: `polygon(50% 100%, ${x1}% ${y1}%, ${x2}% ${y2}%)`,
                  }}
                  onClick={() => {
                    baylineAudio.playClick(500);
                    setActiveIndex(i);
                    springRef.current.target = i;
                  }}
                >
                  <canvas
                    ref={(el) => {
                      canvasRefs.current[i] = el;
                    }}
                    width={isOpen ? 640 : 280}
                    height={isOpen ? 360 : 180}
                    className="wedge-canvas"
                  />
                  <span
                    className={`wedge-num wide-display ${film.id === 7 ? 'is-redline' : ''}`}
                    style={{ left: `${labelX}%`, top: `${labelY}%` }}
                  >
                    {film.id}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Outer dial ring & needle */}
          <div className="rev-ring" aria-hidden="true">
            <div
              className="rev-needle"
              style={{ transform: `rotate(${needleDeg}deg)` }}
            />
          </div>

          <div className="rev-center-hub">
            <div
              className="rev-hub-needle"
              style={{ transform: `rotate(${activeBound ? needleDeg : 0}deg)` }}
              aria-hidden="true"
            />
            <div className="rev-rpm wide-display tabular">
              {displayRpm.toLocaleString()}
            </div>
            <div className="rev-unit">r/min</div>
            <div className="rev-actions">
              <button
                type="button"
                className="btn-paper"
                onClick={() => {
                  baylineAudio.playClick(540);
                  setWatchLarge(true);
                }}
              >
                Watch it large
              </button>
              <button
                type="button"
                className="btn-hub-ghost"
                onClick={() => {
                  baylineAudio.playClick(420);
                  setPaused((p) => !p);
                }}
              >
                {paused ? 'Play' : 'Pause'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {watchLarge && (
        <div
          className="film-modal"
          role="dialog"
          aria-modal="true"
          aria-label={activeFilm.title}
          onClick={() => setWatchLarge(false)}
        >
          <div className="film-modal-inner" onClick={(e) => e.stopPropagation()}>
            <canvas ref={modalCanvasRef} width={960} height={540} className="film-modal-canvas" />
            <div className="film-modal-bar">
              <div>
                <strong className="wide-display">{activeFilm.title}</strong>
                <span> — {activeFilm.caption}</span>
              </div>
              <button type="button" className="btn-accent" onClick={() => setWatchLarge(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

