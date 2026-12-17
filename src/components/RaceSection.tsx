'use client';

import { useEffect, useRef, useState } from 'react';
import { CARS, getPaintForCar } from '@/data/cars';
import { assetUrl } from '@/lib/assets';
import { baylineAudio } from '@/lib/audio';
import { getCarSideSvgDataUrl } from '@/lib/carMesh';
import { raceRoom, type RaceTelemetry } from '@/lib/rooms/RaceRoom';
import { stageEngine } from '@/lib/stageEngine';
import { useAppState } from '@/lib/store';
import './RaceSection.css';

function formatPlace(place: number): string {
  if (place === 1) return 'First';
  if (place === 2) return '2nd';
  if (place === 3) return '3rd';
  return `${place}th`;
}

export function RaceSection() {
  const { paints, webglSupported } = useAppState();
  const secRef = useRef<HTMLElement | null>(null);
  const paneRef = useRef<HTMLDivElement | null>(null);
  const startedOnce = useRef(false);

  const [clock, setClock] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [phase, setPhase] = useState('idle');
  const [rows, setRows] = useState<RaceTelemetry[]>(() =>
    CARS.map((c) => ({ carId: c.id, speedKmh: 0, finished: false, timeSec: 0, place: 0 }))
  );

  useEffect(() => {
    raceRoom.setListener((c, cd, ph, r) => {
      setClock(c);
      setCountdown(cd);
      setPhase(ph);
      setRows(r);
    });
  }, []);

  useEffect(() => {
    if (!paneRef.current || !secRef.current) return;
    stageEngine.registerPane('race', paneRef.current, secRef.current, raceRoom);

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !startedOnce.current) {
          startedOnce.current = true;
          raceRoom.startRace();
        }
      },
      { threshold: 0.45 }
    );
    observer.observe(secRef.current);

    return () => {
      observer.disconnect();
      stageEngine.unregisterPane('race');
    };
  }, []);

  return (
    <section id="race" data-section="race" data-theme="light" ref={secRef} className="race-section">
      <div ref={paneRef} className="race-pane scene-pane">
        {!webglSupported && (
          <div className="race-fallback-grid">
            <img
              src={assetUrl('/screenshots/07-race.jpg')}
              alt="0 to 100 race"
              style={{ gridColumn: '1 / -1', width: '100%', maxHeight: '38vh', objectFit: 'cover' }}
            />
            {CARS.map((c) => (
              <img
                key={c.id}
                src={getCarSideSvgDataUrl(c, getPaintForCar(c, paints[c.id]))}
                alt={c.fullName}
              />
            ))}
          </div>
        )}

        <div className="race-header">
          <div className="race-title-col">
            <h2 className="race-heading wide-display">0 to 100</h2>
            <p className="race-lead">
              Seven cars leave together. Each one reaches 100 km/h in the time its maker gives for it.
            </p>
          </div>

          <div className="race-gantry" aria-label="Start lights">
            {[1, 2, 3, 4, 5].map((lamp) => (
              <span
                key={lamp}
                className={`gantry-lamp ${countdown >= lamp ? 'is-lit' : ''}`}
              />
            ))}
          </div>

          <div className="race-clock-col">
            <div className="race-clock wide-display tabular">
              {clock.toFixed(1)}
              <span className="clock-unit">s</span>
            </div>
            {phase === 'done' && (
              <button
                type="button"
                className="race-again-btn"
                onClick={() => {
                  baylineAudio.playClick(520);
                  raceRoom.startRace();
                }}
              >
                Race again
              </button>
            )}
          </div>
        </div>

        <div className="race-board" role="region" aria-label="0 to 100 results">
          {CARS.map((car, idx) => {
            const row = rows[idx] ?? { speedKmh: 0, finished: false, timeSec: 0, place: 0 };
            const paint = getPaintForCar(car, paints[car.id]);
            const pct = row.finished ? 100 : Math.min(100, row.speedKmh);

            return (
              <div key={car.id} className="board-col">
                <div className="board-bar-track">
                  <div
                    className="board-bar-fill"
                    style={{ width: `${pct}%`, backgroundColor: paint.hex }}
                  />
                </div>
                <div className="board-metrics tabular">
                  <strong className="board-val">
                    {row.finished ? (
                      <>
                        {row.timeSec.toFixed(1)}
                        <span>s</span>
                      </>
                    ) : (
                      <>
                        {row.speedKmh}
                        <span>km/h</span>
                      </>
                    )}
                  </strong>
                  {row.place > 0 && (
                    <span className={`board-place ${row.place === 1 ? 'is-first' : ''}`}>
                      {formatPlace(row.place)}
                    </span>
                  )}
                </div>
                <div className="board-car">
                  <strong>{car.code}</strong> <span>{car.maker}</span>
                </div>
              </div>
            );
          })}
        </div>

        <p className="race-footnote">
          The times are the makers’ own. The pull in between follows one curve for all seven.
        </p>
      </div>
    </section>
  );
}
