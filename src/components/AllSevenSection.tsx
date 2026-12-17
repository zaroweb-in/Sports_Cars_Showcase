'use client';

import { useEffect, useRef, useState } from 'react';
import { CARS, type CarId, getPaintForCar } from '@/data/cars';
import { assetUrl } from '@/lib/assets';
import { baylineAudio } from '@/lib/audio';
import { getCarSideSvgDataUrl } from '@/lib/carMesh';
import { allSevenRoom } from '@/lib/rooms/AllSevenRoom';
import { showroomRoom } from '@/lib/rooms/ShowroomRoom';
import { stageEngine } from '@/lib/stageEngine';
import { useAppState } from '@/lib/store';
import './AllSevenSection.css';

export function AllSevenSection() {
  const { paints, webglSupported } = useAppState();
  const trackRef = useRef<HTMLElement | null>(null);
  const paneRef = useRef<HTMLDivElement | null>(null);
  const [isNight, setIsNight] = useState(false);

  useEffect(() => {
    if (!paneRef.current || !trackRef.current) return;
    stageEngine.registerPane('allseven', paneRef.current, trackRef.current, allSevenRoom);

    const onScroll = () => {
      const tr = trackRef.current;
      if (!tr) return;
      const r = tr.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      const p = Math.min(1, Math.max(0, -r.top / span));
      setIsNight(p > 0.42);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      stageEngine.unregisterPane('allseven');
    };
  }, []);

  const pickCar = (id: CarId) => {
    baylineAudio.playClick(520);
    showroomRoom.enterStudio(id);
    document.querySelector('#showroom')?.scrollIntoView({ behavior: 'smooth' });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    const ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
    allSevenRoom.setMouse(nx, ny);
  };

  const onStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - r.left) / Math.max(1, r.width);
    const normY = (e.clientY - r.top) / Math.max(1, r.height);
    const picked = allSevenRoom.pickCarAt(normX, normY);
    if (picked) pickCar(picked);
  };

  return (
    <section
      id="allseven"
      data-section="allseven"
      data-theme={isNight ? 'dark' : 'light'}
      ref={trackRef}
      className="allseven-track"
    >
      <div
        ref={paneRef}
        className={`allseven-sticky scene-pane ${isNight ? 'is-night' : 'is-day'}`}
        onPointerMove={onPointerMove}
        onClick={onStageClick}
      >
        {!webglSupported && (
          <div className="allseven-fallback">
            <img
              src={assetUrl(isNight ? '/screenshots/14-all-seven-night.jpg' : '/screenshots/13-all-seven.jpg')}
              alt="All seven cars from above"
              style={{ gridColumn: '1 / -1', width: '100%', maxHeight: '36vh', objectFit: 'cover' }}
            />
            {CARS.map((c) => (
              <button
                key={c.id}
                type="button"
                className="allseven-fallback-btn"
                onClick={() => pickCar(c.id)}
              >
                <img src={getCarSideSvgDataUrl(c, getPaintForCar(c, paints[c.id]))} alt={c.fullName} />
                <span>{c.code}</span>
              </button>
            ))}
          </div>
        )}

        {/* Accessible transparent click buttons aligned along the 7 bays */}
        <div className="allseven-hit-grid" role="group" aria-label="Pick a car to inspect">
          {CARS.map((car) => (
            <button
              key={car.id}
              type="button"
              className="allseven-hit-btn"
              aria-label={`Inspect ${car.fullName}`}
              onClick={(e) => {
                e.stopPropagation();
                pickCar(car.id);
              }}
            />
          ))}
        </div>

        <div className="allseven-bottom">
          <h2 className="allseven-heading wide-display">All seven</h2>
          <p className="allseven-sub">Pick a car to walk around it.</p>
        </div>
      </div>
    </section>
  );
}
