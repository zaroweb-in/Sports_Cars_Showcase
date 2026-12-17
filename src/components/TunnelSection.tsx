'use client';

import { useEffect, useRef, useState } from 'react';
import { type CarId, getCarById, getPaintForCar, WIND_TUNNEL_CAR_IDS } from '@/data/cars';
import { assetUrl } from '@/lib/assets';
import { baylineAudio } from '@/lib/audio';
import { getCarSideSvgDataUrl } from '@/lib/carMesh';
import { tunnelRoom } from '@/lib/rooms/TunnelRoom';
import { stageEngine } from '@/lib/stageEngine';
import { useAppState } from '@/lib/store';
import './TunnelSection.css';

export function TunnelSection() {
  const { paints, webglSupported } = useAppState();
  const secRef = useRef<HTMLElement | null>(null);
  const paneRef = useRef<HTMLDivElement | null>(null);
  const [activeId, setActiveId] = useState<CarId>('sf90');
  const [showPressure, setShowPressure] = useState(false);

  useEffect(() => {
    if (!paneRef.current || !secRef.current) return;
    stageEngine.registerPane('tunnel', paneRef.current, secRef.current, tunnelRoom);
    return () => stageEngine.unregisterPane('tunnel');
  }, []);

  const selectCar = (id: CarId) => {
    baylineAudio.playClick(470);
    setActiveId(id);
    tunnelRoom.setCar(id);
  };

  const togglePressure = () => {
    const next = !showPressure;
    baylineAudio.playClick(next ? 560 : 420);
    setShowPressure(next);
    tunnelRoom.setPressureMode(next);
  };

  const car = getCarById(activeId);
  const paint = getPaintForCar(car, paints[car.id]);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    const ny = -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
    tunnelRoom.setCursor(nx, ny);
  };

  return (
    <section
      id="tunnel"
      data-section="tunnel"
      data-theme="dark"
      ref={secRef}
      className="tunnel-section"
    >
      <div ref={paneRef} className="tunnel-pane scene-pane" onPointerMove={onPointerMove}>
        {!webglSupported && (
          <div className="no-webgl-fallback">
            <img
              src={assetUrl(showPressure ? '/screenshots/09-pressure.jpg' : '/screenshots/08-wind-tunnel.jpg')}
              alt={car.fullName}
              style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0, opacity: 0.6 }}
            />
            <img src={getCarSideSvgDataUrl(car, paint)} alt={car.fullName} style={{ position: 'relative', zIndex: 1 }} />
          </div>
        )}

        <div className="tunnel-hero-number wide-display tabular" aria-hidden="true">
          {car.downforceKg ?? Math.round((car.dragCd ?? 0.32) * 100)}
        </div>

        <div className="tunnel-bottom">
          <div className="tunnel-info">
            <div className="tunnel-metric">
              {car.downforceKg
                ? `Downforce at 250 km/h ${car.downforceKg} kg`
                : `Drag coefficient Cd ${car.dragCd ?? 0.3}`}
            </div>
            <h2 className="tunnel-name wide-display">
              {car.maker} {car.code}
              <br />
              {car.model}
            </h2>
            <p className="tunnel-note">{car.tunnelNote ?? car.tagline}</p>
            <p className="tunnel-disclaimer">
              Smoke lines are an illustration over the bodywork. Figures are the makers’ own.
            </p>
          </div>

          <div className="tunnel-controls">
            <button
              type="button"
              className={`pressure-btn ${showPressure ? 'is-active' : ''}`}
              aria-pressed={showPressure}
              onClick={togglePressure}
            >
              {showPressure ? 'Hide the pressure' : 'Show the pressure'}
            </button>

            <div className="tunnel-car-tabs" role="tablist" aria-label="Wind tunnel cars">
              {WIND_TUNNEL_CAR_IDS.map((id) => {
                const c = getCarById(id);
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={id === activeId}
                    className={`tunnel-tab ${id === activeId ? 'is-active' : ''}`}
                    onClick={() => selectCar(id)}
                  >
                    {c.code}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
