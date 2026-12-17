'use client';

import { useEffect, useRef, useState } from 'react';
import { CARS, getCarById, getPaintForCar } from '@/data/cars';
import { assetUrl } from '@/lib/assets';
import { baylineAudio } from '@/lib/audio';
import { getCarSideSvgDataUrl } from '@/lib/carMesh';
import { showroomRoom } from '@/lib/rooms/ShowroomRoom';
import { stageEngine } from '@/lib/stageEngine';
import {
  setCarPaint,
  setState,
  type StudioView,
  useAppState,
  type WallMode,
} from '@/lib/store';
import './ShowroomSection.css';

const STUDIO_VIEWS: Array<{ id: StudioView; label: string }> = [
  { id: 'three-quarter', label: 'Three quarter' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'rear', label: 'Rear' },
  { id: 'top', label: 'Top' },
];

const WALL_MODES: Array<{ id: WallMode; label: string }> = [
  { id: 'match', label: 'To match' },
  { id: 'white', label: 'White' },
  { id: 'stripes', label: 'Stripes' },
];

function MileageCounter({ value }: { value: number }) {
  const digits = String(value).padStart(4, '0').split('');
  return (
    <div className="mileage-counter tabular" aria-label={`${value} PS`}>
      {digits.map((d, idx) => (
        <span key={idx} className={`mileage-drum ${idx === 2 ? 'is-accent' : ''}`}>
          <span
            className="mileage-strip"
            style={{ transform: `translateY(-${Number(d) * 10}%)` }}
          >
            {'0123456789'.split('').map((n) => (
              <span key={n} className="mileage-digit">
                {n}
              </span>
            ))}
          </span>
        </span>
      ))}
      <span className="mileage-unit">PS</span>
    </div>
  );
}

export function ShowroomSection() {
  const {
    phase,
    activeHallCarIndex,
    studioCarId,
    studioView,
    wallMode,
    headlightsOn,
    paints,
    webglSupported,
  } = useAppState();

  const trackRef = useRef<HTMLDivElement | null>(null);
  const paneRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number; moved: number }>({
    active: false,
    x: 0,
    y: 0,
    moved: 0,
  });

  const [carsCounted, setCarsCounted] = useState(0);

  useEffect(() => {
    if (carsCounted < 7) {
      const t = setTimeout(() => setCarsCounted((c) => c + 1), 160);
      return () => clearTimeout(t);
    }
  }, [carsCounted]);

  useEffect(() => {
    if (!paneRef.current || !trackRef.current) return;
    stageEngine.registerPane('showroom', paneRef.current, trackRef.current, showroomRoom);
    return () => stageEngine.unregisterPane('showroom');
  }, []);

  // Keyboard navigation between bays inside the hall (pseudocode #9)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'hall') return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        const next = Math.min(6, activeHallCarIndex + 1);
        jumpToBay(next);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        const prev = Math.max(0, activeHallCarIndex - 1);
        jumpToBay(prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, activeHallCarIndex]);

  const jumpToBay = (carIdx: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const trackTop = window.scrollY + rect.top;
    const span = Math.max(1, track.offsetHeight - window.innerHeight);
    const stopProgress = (carIdx + 1) / 8;
    window.scrollTo({ top: trackTop + span * stopProgress, behavior: 'smooth' });
    setState({ activeHallCarIndex: carIdx });
    baylineAudio.playClick(460);
  };

  const activeHallCar = CARS[activeHallCarIndex] ?? CARS[1];
  const studioCar = getCarById(studioCarId);
  const studioPaint = getPaintForCar(studioCar, paints[studioCar.id]);

  const cycleStudioCar = (dir: -1 | 1) => {
    const currIdx = CARS.findIndex((c) => c.id === studioCarId);
    const nextIdx = (currIdx + dir + CARS.length) % CARS.length;
    const nextCar = CARS[nextIdx];
    showroomRoom.enterStudio(nextCar.id);
    jumpToBay(nextIdx);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, moved: 0 };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.moved += Math.hypot(dx, dy);
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    showroomRoom.dragDelta(dx, dy);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasClick = dragRef.current.active && dragRef.current.moved < 8;
    dragRef.current.active = false;
    if (wasClick && phase === 'outside') {
      const r = e.currentTarget.getBoundingClientRect();
      const normX = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      showroomRoom.triggerOpen(normX);
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (phase === 'studio') {
      showroomRoom.zoomDelta(e.deltaY);
    }
  };

  const showOutside = phase === 'outside';
  const showHall = phase === 'hall';
  const showStudio = phase === 'studio';

  return (
    <section
      id="showroom"
      data-section="showroom"
      data-theme="dark"
      ref={trackRef}
      className="showroom-track"
      style={{ height: showHall ? '540vh' : '100vh' }}
    >
      <div
        ref={paneRef}
        className="showroom-sticky scene-pane"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onWheel={onWheel}
      >
        {!webglSupported && (
          <div className="no-webgl-fallback">
            <img
              src={assetUrl(
                showOutside
                  ? '/screenshots/01-hero.jpg'
                  : showStudio
                  ? '/screenshots/04-studio.jpg'
                  : '/screenshots/03-bay.jpg'
              )}
              alt={(showStudio ? studioCar : activeHallCar).fullName}
              style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0, opacity: 0.55 }}
            />
            <img
              src={getCarSideSvgDataUrl(
                showStudio ? studioCar : activeHallCar,
                getPaintForCar(
                  showStudio ? studioCar : activeHallCar,
                  paints[(showStudio ? studioCar : activeHallCar).id]
                )
              )}
              alt={(showStudio ? studioCar : activeHallCar).fullName}
              style={{ position: 'relative', zIndex: 1 }}
            />
          </div>
        )}

        {/* OUTSIDE HERO OVERLAY */}
        {showOutside && (
          <div className="outside-overlay">
            <div className="outside-center-cta">
              <button
                type="button"
                className="btn-accent"
                onClick={(e) => {
                  e.stopPropagation();
                  showroomRoom.triggerOpen(0);
                }}
              >
                {carsCounted < 7 ? `Parking ${carsCounted} of 7` : 'Open'}
              </button>
            </div>

            <div className="outside-bottom">
              <div className="outside-title-block">
                <h1 className="outside-heading wide-display">
                  The car
                  <br />
                  collection
                </h1>
                <p className="outside-sub">
                  Go in, walk around every car and pick its colour.
                </p>
              </div>
              <div className="outside-action-block">
                <button
                  type="button"
                  className="btn-accent btn-large"
                  onClick={(e) => {
                    e.stopPropagation();
                    showroomRoom.triggerOpen(0.3);
                  }}
                >
                  Open the showroom
                </button>
                <span className="outside-hint">
                  Click the building, or drag to look around
                </span>
              </div>
            </div>
          </div>
        )}

        {/* OPENING SKIP BUTTON */}
        {phase === 'opening' && (
          <div className="opening-hint">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => showroomRoom.skipToInside()}
            >
              Step inside
            </button>
          </div>
        )}

        {/* INSIDE HALL BAY CARD & RADIO DIAL */}
        {showHall && (
          <div className="hall-overlay">
            <div className="hall-card">
              <MileageCounter value={activeHallCar.powerPs} />
              <div className="hall-maker">{activeHallCar.maker}</div>
              <h2 className="hall-code wide-display">{activeHallCar.code}</h2>
              <div className="hall-model">{activeHallCar.model}</div>
              <p className="hall-tagline">{activeHallCar.tagline}</p>

              <dl className="hall-stats tabular">
                <div>
                  <dt>0 to 100</dt>
                  <dd>{activeHallCar.zeroToHundred.toFixed(1)} s</dd>
                </div>
                <div>
                  <dt>Top speed</dt>
                  <dd>{activeHallCar.topSpeedKmh} km/h</dd>
                </div>
                <div>
                  <dt>Torque</dt>
                  <dd>{activeHallCar.torqueNm} Nm</dd>
                </div>
              </dl>

              <div className="hall-card-actions">
                <button
                  type="button"
                  className="btn-accent"
                  onClick={() => showroomRoom.enterStudio(activeHallCar.id)}
                >
                  Walk around it
                </button>
                <button
                  type="button"
                  className="btn-ghost-sm"
                  onClick={() => {
                    document.querySelector('#race')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Skip to 0 to 100
                </button>
              </div>
            </div>

            {/* Radio-style bottom car dial */}
            <div className="hall-dial" role="tablist" aria-label="Showroom bays">
              <div className="dial-ticks" aria-hidden="true">
                {Array.from({ length: 49 }).map((_, i) => (
                  <span key={i} className={`dial-tick ${i % 8 === 0 ? 'is-major' : ''}`} />
                ))}
              </div>
              <div
                className="dial-needle"
                style={{ left: `${((activeHallCarIndex + 0.5) / CARS.length) * 100}%` }}
                aria-hidden="true"
              />
              <div className="dial-stops">
                {CARS.map((car, idx) => (
                  <button
                    key={car.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeHallCarIndex}
                    className={`dial-stop ${idx === activeHallCarIndex ? 'is-active' : ''}`}
                    onClick={() => jumpToBay(idx)}
                  >
                    <span className="dial-code">{car.code}</span>
                    <span className="dial-maker">{car.maker}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STUDIO UP-CLOSE WALK-AROUND PANEL */}
        {showStudio && (
          <div className="studio-overlay">
            <button
              type="button"
              className="studio-back"
              onClick={() => showroomRoom.exitStudio()}
            >
              Back to the hall
            </button>

            <div className="studio-view-bar" role="group" aria-label="Camera views">
              {STUDIO_VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={`view-pill ${studioView === v.id ? 'is-active' : ''}`}
                  onClick={() => {
                    baylineAudio.playClick(500);
                    showroomRoom.setStudioView(v.id);
                  }}
                >
                  {v.label}
                </button>
              ))}
              <span className="view-hint">or drag to turn it</span>
            </div>

            <aside className="studio-panel" aria-label={`${studioCar.fullName} configuration`}>
              <div className="studio-panel-body">
                <h2 className="studio-title wide-display">
                  {studioCar.maker} {studioCar.code}
                  <br />
                  {studioCar.model}
                </h2>
                <p className="studio-tagline">{studioCar.tagline}</p>

                <div className="studio-control-group">
                  <div className="studio-label-row">
                    <span className="studio-label">Paint</span>
                    <strong className="studio-value">{studioPaint.name}</strong>
                  </div>
                  <div className="swatch-row">
                    {studioCar.paints.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        aria-label={`Paint ${p.name}`}
                        aria-pressed={p.id === studioPaint.id}
                        className={`swatch-btn ${p.id === studioPaint.id ? 'is-active' : ''}`}
                        style={{
                          background: `linear-gradient(135deg, ${p.hex} 0%, ${p.lightHex} 100%)`,
                        }}
                        onClick={() => {
                          baylineAudio.playClick(540);
                          setCarPaint(studioCar.id, p.id);
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="studio-control-group">
                  <span className="studio-label">Light wall</span>
                  <div className="wall-mode-row">
                    {WALL_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`wall-btn ${wallMode === m.id ? 'is-active' : ''}`}
                        onClick={() => {
                          baylineAudio.playClick(460);
                          setState({ wallMode: m.id });
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="studio-switch-row">
                  <span className="studio-label">Headlights</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={headlightsOn}
                    className={`headlight-switch ${headlightsOn ? 'is-on' : ''}`}
                    onClick={() => {
                      baylineAudio.playClick(600);
                      setState({ headlightsOn: !headlightsOn });
                    }}
                  >
                    <span className="switch-thumb" />
                  </button>
                </div>

                <dl className="studio-specs tabular">
                  <div>
                    <dt>Engine</dt>
                    <dd>{studioCar.engine}</dd>
                  </div>
                  <div>
                    <dt>Power</dt>
                    <dd>{studioCar.powerPs} PS</dd>
                  </div>
                  <div>
                    <dt>Torque</dt>
                    <dd>{studioCar.torqueNm} Nm</dd>
                  </div>
                  <div>
                    <dt>0 to 100</dt>
                    <dd>{studioCar.zeroToHundred.toFixed(1)} s</dd>
                  </div>
                  <div>
                    <dt>Top speed</dt>
                    <dd>{studioCar.topSpeedKmh} km/h</dd>
                  </div>
                  <div>
                    <dt>Weight</dt>
                    <dd>{studioCar.weightKg.toLocaleString()} kg</dd>
                  </div>
                </dl>

                <p className="studio-credit">{studioCar.credit}</p>
              </div>

              <div className="studio-footer-nav">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => cycleStudioCar(-1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn-accent"
                  onClick={() => cycleStudioCar(1)}
                >
                  Next car
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
