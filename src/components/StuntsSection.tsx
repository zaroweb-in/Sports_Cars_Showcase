'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { STUNT_CARDS, type StuntCard } from '@/data/stunts';
import { assetUrl } from '@/lib/assets';
import { baylineAudio } from '@/lib/audio';
import { useAppState } from '@/lib/store';
import './StuntsSection.css';

function renderProceduralStuntPhoto(card: StuntCard, w = 520, h = 640): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Sky / backdrop gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  sky.addColorStop(0, card.skyTop);
  sky.addColorStop(1, card.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Horizon structures / lamps
  ctx.fillStyle = 'rgba(10, 12, 18, 0.45)';
  ctx.fillRect(0, h * 0.52, w, h * 0.48);

  // Wet reflective asphalt road
  const roadGrad = ctx.createLinearGradient(0, h * 0.54, 0, h);
  roadGrad.addColorStop(0, '#1e222b');
  roadGrad.addColorStop(1, '#090b10');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, h * 0.56, w, h * 0.44);

  // Tyre smoke plumes
  const smokeCount = Math.round(card.smokeDensity * 18);
  for (let i = 0; i < smokeCount; i++) {
    const sx = w * (0.14 + (i / smokeCount) * 0.55);
    const sy = h * (0.52 + Math.sin(i * 1.1) * 0.09);
    const r = 45 + (i % 5) * 26;
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
    sg.addColorStop(0, 'rgba(235, 240, 248, 0.42)');
    sg.addColorStop(1, 'rgba(235, 240, 248, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized drifting car silhouette
  ctx.save();
  ctx.translate(w * 0.54, h * 0.63);
  ctx.rotate((card.driftAngle * Math.PI) / 180 * 0.28);

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.beginPath();
  ctx.ellipse(0, 32, 145, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = card.carHex;
  ctx.beginPath();
  ctx.moveTo(-130, 12);
  ctx.quadraticCurveTo(-115, -34, -45, -42);
  ctx.quadraticCurveTo(5, -62, 62, -32);
  ctx.lineTo(132, -8);
  ctx.lineTo(138, 18);
  ctx.lineTo(-125, 20);
  ctx.closePath();
  ctx.fill();

  // Cabin glass
  ctx.fillStyle = '#0e131b';
  ctx.beginPath();
  ctx.moveTo(-58, -32);
  ctx.quadraticCurveTo(-2, -55, 50, -30);
  ctx.lineTo(40, -14);
  ctx.lineTo(-55, -14);
  ctx.closePath();
  ctx.fill();

  // Glowing tail/headlight accents
  ctx.fillStyle = '#ff2929';
  ctx.fillRect(-130, -10, 18, 7);
  ctx.fillStyle = '#f2f7ff';
  ctx.fillRect(114, -4, 20, 6);

  // Wheels
  for (const wx of [-84, 82]) {
    ctx.fillStyle = '#0f1116';
    ctx.beginPath();
    ctx.arc(wx, 20, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9aa3b0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(wx, 20, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle dark bottom vignette for readable card text
  const vig = ctx.createLinearGradient(0, h * 0.45, 0, h);
  vig.addColorStop(0, 'rgba(5, 7, 10, 0)');
  vig.addColorStop(1, 'rgba(5, 7, 10, 0.88)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, h * 0.45, w, h * 0.55);

  return canvas.toDataURL('image/jpeg', 0.88);
}

export function StuntsSection() {
  const { reducedMotion } = useAppState();
  const [offset, setOffset] = useState(0);
  const [centerIdx, setCenterIdx] = useState(1);
  const [lightboxCard, setLightboxCard] = useState<StuntCard | null>(null);
  const [tailAngles, setTailAngles] = useState<number[]>(() => STUNT_CARDS.map(() => 0));
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [thumbs, setThumbs] = useState<string[]>([]);

  const stateRef = useRef({
    pos: 1,
    vel: 0,
    dragging: false,
    lastX: 0,
    lastT: 0,
    angles: STUNT_CARDS.map(() => 0),
    angVels: STUNT_CARDS.map(() => 0),
  });

  useEffect(() => {
    setThumbs(
      STUNT_CARDS.map((c) =>
        c.photoPath ? assetUrl(c.photoPath) : renderProceduralStuntPhoto(c)
      )
    );
  }, []);

  // Spring throw + per-card tail swing physics loop (pseudocode #14)
  useEffect(() => {
    if (reducedMotion) return;
    let raf = 0;
    let prev = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - prev) / 1000);
      prev = now;
      const st = stateRef.current;

      if (!st.dragging) {
        st.pos += st.vel * dt;
        st.vel *= Math.exp(-3.4 * dt);
        // Gentle snap toward nearest card once throw slows
        if (Math.abs(st.vel) < 1.2) {
          const nearest = Math.round(st.pos);
          st.pos += (nearest - st.pos) * Math.min(1, dt * 6);
        }
      }

      // Each card's tail swings out on a slightly different spring stiffness
      let changed = false;
      for (let i = 0; i < STUNT_CARDS.length; i++) {
        const k = 32 + (i % 5) * 7;
        const targetAngle = Math.max(-16, Math.min(16, -st.vel * 2.4));
        const force = (targetAngle - st.angles[i]) * k - st.angVels[i] * 6.5;
        st.angVels[i] += force * dt;
        st.angles[i] += st.angVels[i] * dt;
        if (Math.abs(st.angVels[i]) > 0.01) changed = true;
      }

      const normIdx = ((Math.round(st.pos) % STUNT_CARDS.length) + STUNT_CARDS.length) % STUNT_CARDS.length;
      setOffset(st.pos);
      setCenterIdx(normIdx);
      if (changed || Math.abs(st.vel) > 0.02) {
        setTailAngles([...st.angles]);
      }
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion]);

  const stepCard = (dir: -1 | 1) => {
    baylineAudio.playTyreSlide(0.5);
    stateRef.current.vel = dir * 4.5;
    if (reducedMotion) {
      stateRef.current.pos += dir;
      const n = ((Math.round(stateRef.current.pos) % STUNT_CARDS.length) + STUNT_CARDS.length) % STUNT_CARDS.length;
      setOffset(stateRef.current.pos);
      setCenterIdx(n);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stateRef.current.dragging = true;
    stateRef.current.lastX = e.clientX;
    stateRef.current.lastT = performance.now();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setParallax({
      x: ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 16,
      y: ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 10,
    });
    if (!stateRef.current.dragging) return;
    const now = performance.now();
    const dx = e.clientX - stateRef.current.lastX;
    const dt = Math.max(0.008, (now - stateRef.current.lastT) / 1000);
    stateRef.current.pos -= dx / 310;
    stateRef.current.vel = -(dx / 310) / dt * 0.45;
    stateRef.current.lastX = e.clientX;
    stateRef.current.lastT = now;
  };

  const onPointerUp = () => {
    if (stateRef.current.dragging && Math.abs(stateRef.current.vel) > 1.8) {
      baylineAudio.playTyreSlide(Math.min(1, Math.abs(stateRef.current.vel) / 8));
    }
    stateRef.current.dragging = false;
  };

  const activeCard = STUNT_CARDS[centerIdx] ?? STUNT_CARDS[0];

  const visibleIndices = useMemo(() => {
    const total = STUNT_CARDS.length;
    const items: Array<{ card: StuntCard; rel: number; idx: number }> = [];
    for (let d = -3; d <= 3; d++) {
      const raw = Math.round(offset) + d;
      const idx = ((raw % total) + total) % total;
      items.push({ card: STUNT_CARDS[idx], rel: raw - offset, idx });
    }
    return items;
  }, [offset]);

  return (
    <section
      id="stunts"
      data-section="stunts"
      data-theme="dark"
      className="stunts-section"
      style={{ backgroundColor: activeCard.roomColor }}
    >
      <div className="stunts-top">
        <h2 className="stunts-heading wide-display">Sideways</h2>
        <div className="stunts-controls">
          <p className="stunts-copy">
            Fourteen photos on a bend that never ends.
            <br />
            Throw them and they slide like the cars on them.
          </p>
          <div className="stunts-nav-row">
            <span className="stunts-hint">Drag to drive</span>
            <div className="stunts-arrows">
              <button
                type="button"
                aria-label="Previous stunt card"
                className="arrow-btn"
                onClick={() => stepCard(-1)}
              >
                Prev
              </button>
              <button
                type="button"
                aria-label="Next stunt card"
                className="arrow-btn"
                onClick={() => stepCard(1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        className="stunts-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <div className="stunts-cards-track">
          {visibleIndices.map(({ card, rel, idx }) => {
            const xPct = rel * 320;
            const yArc = Math.abs(rel) * 18;
            const baseRot = rel * 3.5 + (tailAngles[idx] ?? 0);
            const scale = Math.max(0.78, 1 - Math.abs(rel) * 0.08);
            const src = thumbs[idx];

            return (
              <article
                key={`${card.id}-${Math.round(rel * 10)}`}
                className="stunt-card"
                style={{
                  transform: `translate3d(${xPct}px, ${yArc}px, 0) rotate(${baseRot}deg) scale(${scale})`,
                  zIndex: 10 - Math.round(Math.abs(rel)),
                }}
              >
                {src && (
                  <img
                    src={src}
                    alt={`${card.title} — ${card.car}`}
                    className="stunt-photo"
                    draggable={false}
                    style={{
                      transform: `translate3d(${parallax.x * 0.4}px, ${parallax.y * 0.4}px, 0) scale(1.06)`,
                    }}
                  />
                )}
                <div className="stunt-card-num tabular">{card.num}</div>
                <div className="stunt-card-body">
                  <h3 className="stunt-card-title wide-display">{card.title}</h3>
                  <p className="stunt-card-caption">{card.caption}</p>
                  <div className="stunt-card-meta">
                    <div>
                      <strong>{card.car}</strong>
                      <span>{card.credit}</span>
                    </div>
                    <button
                      type="button"
                      className="stunt-open-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        baylineAudio.playClick(540);
                        setLightboxCard(card);
                      }}
                    >
                      Open
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Curved kerb ribbon */}
        <svg viewBox="0 0 1440 120" className="stunts-road-svg" preserveAspectRatio="none" aria-hidden="true">
          <path
            d="M 0 92 Q 360 12 720 62 T 1440 44"
            fill="none"
            stroke="#161920"
            strokeWidth="44"
          />
          <path
            d="M 0 112 Q 360 32 720 82 T 1440 64"
            fill="none"
            stroke="#d92b2b"
            strokeWidth="6"
            strokeDasharray="24 24"
          />
          <text className="road-slogan" dy="-6">
            <textPath href="#roadTextPath" startOffset="6%">
              STAY ON THE THROTTLE &nbsp;&nbsp; TURN IN &nbsp;&nbsp; KICK THE TAIL OUT
            </textPath>
          </text>
          <path id="roadTextPath" d="M 0 102 Q 360 22 720 72 T 1440 54" fill="none" />
        </svg>
      </div>

      {lightboxCard && (
        <div
          className="stunt-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxCard.title}
          onClick={() => setLightboxCard(null)}
        >
          <div className="lightbox-card" onClick={(e) => e.stopPropagation()}>
            <img
              src={
                lightboxCard.photoPath
                  ? assetUrl(lightboxCard.photoPath)
                  : renderProceduralStuntPhoto(lightboxCard, 1100, 720)
              }
              alt={`${lightboxCard.title} — ${lightboxCard.car}`}
              className="lightbox-img"
            />
            <div className="lightbox-footer">
              <div>
                <h3 className="wide-display">{lightboxCard.title}</h3>
                <p>
                  {lightboxCard.caption} · {lightboxCard.car} ({lightboxCard.credit})
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="arrow-btn"
                  aria-label="Previous stunt photo"
                  onClick={() => {
                    const idx = STUNT_CARDS.findIndex((c) => c.id === lightboxCard.id);
                    const prev = STUNT_CARDS[(idx - 1 + STUNT_CARDS.length) % STUNT_CARDS.length];
                    setLightboxCard(prev);
                  }}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="arrow-btn"
                  aria-label="Next stunt photo"
                  onClick={() => {
                    const idx = STUNT_CARDS.findIndex((c) => c.id === lightboxCard.id);
                    const next = STUNT_CARDS[(idx + 1) % STUNT_CARDS.length];
                    setLightboxCard(next);
                  }}
                >
                  Next
                </button>
                <button
                  type="button"
                  className="btn-accent"
                  onClick={() => setLightboxCard(null)}
                >
                  Back to the road
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
