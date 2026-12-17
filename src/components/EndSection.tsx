'use client';

import { useEffect, useRef, useState } from 'react';
import { CARS, getPaintForCar } from '@/data/cars';
import { assetUrl } from '@/lib/assets';
import { baylineAudio } from '@/lib/audio';
import { getCarSideSvgDataUrl } from '@/lib/carMesh';
import { endRoom } from '@/lib/rooms/EndRoom';
import { stageEngine } from '@/lib/stageEngine';
import { setState, useAppState } from '@/lib/store';
import './EndSection.css';

export function EndSection() {
  const { footerCarId, paints, webglSupported } = useAppState();
  const secRef = useRef<HTMLElement | null>(null);
  const paneRef = useRef<HTMLDivElement | null>(null);
  const [downCount, setDownCount] = useState(0);

  useEffect(() => {
    endRoom.setDownListener(setDownCount);
    if (!paneRef.current || !secRef.current) return;
    stageEngine.registerPane('end', paneRef.current, secRef.current, endRoom);
    return () => stageEngine.unregisterPane('end');
  }, []);

  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - r.left) / Math.max(1, r.width);
    const normY = (e.clientY - r.top) / Math.max(1, r.height);
    endRoom.setDriveTargetFromScreen(normX, normY);
    baylineAudio.playCarPass(1.0);
  };

  return (
    <footer
      id="end"
      data-section="end"
      data-theme="dark"
      ref={secRef}
      className="end-section"
    >
      <div
        ref={paneRef}
        className="end-stage scene-pane"
        onPointerDown={onStagePointerDown}
        role="application"
        aria-label="Interactive 3D Bayline letters — click or tap anywhere on the floor to drive the car"
      >
        {!webglSupported && (
          <div className="end-fallback">
            <img
              src={assetUrl('/screenshots/17-the-end.jpg')}
              alt="Bayline 3D letters"
              style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0, opacity: 0.45 }}
            />
            <div className="end-fallback-letters wide-display" style={{ position: 'relative', zIndex: 1 }}>BAYLINE</div>
            <img
              src={getCarSideSvgDataUrl(
                CARS.find((c) => c.id === footerCarId) ?? CARS[5],
                getPaintForCar(CARS.find((c) => c.id === footerCarId) ?? CARS[5], paints[footerCarId])
              )}
              alt="Selected car"
              style={{ position: 'relative', zIndex: 1 }}
            />
          </div>
        )}
        <div className="end-drive-hint">Click or tap the floor to drive</div>
      </div>

      <div className="end-bar">
        <div className="end-status-row">
          <div className="end-counter wide-display tabular">{downCount} of 7 down</div>
          <div className="end-actions">
            <button
              type="button"
              className="end-btn-outline"
              onClick={() => {
                baylineAudio.playClick(460);
                endRoom.standLettersUp();
              }}
            >
              Stand them up
            </button>
            <button
              type="button"
              className="end-btn-paper"
              onClick={() => {
                baylineAudio.playClick(520);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              Back to the top
            </button>
          </div>
        </div>

        <div className="end-credits-grid" id="credits">
          <div className="end-car-picker">
            <span className="end-picker-label">Pick a car to drive</span>
            <div className="end-cars-row">
              {CARS.map((c) => {
                const active = c.id === footerCarId;
                const p = getPaintForCar(c, paints[c.id]);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`end-car-item ${active ? 'is-active' : ''}`}
                    style={active ? { borderTopColor: p.lightHex } : undefined}
                    onClick={() => {
                      baylineAudio.playClick(500);
                      setState({ footerCarId: c.id });
                    }}
                  >
                    <strong className="wide-display">{c.code}</strong>
                    <span>{c.maker}</span>
                    <small>{c.credit}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="end-legal">
            <p>
              Bayline is an unofficial design concept made for a portfolio. It is not connected to
              or approved by any car maker.
            </p>
            <p>
              The names and badges belong to the companies that make the cars. Figures are those
              published for each car when new; check with the maker before relying on them.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
