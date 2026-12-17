'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CARS, type CarId, getCarById, getPaintForCar } from '@/data/cars';
import { assetUrl } from '@/lib/assets';
import { baylineAudio } from '@/lib/audio';
import { getCarSideSvgDataUrl } from '@/lib/carMesh';
import { bookRoom } from '@/lib/rooms/BookRoom';
import { stageEngine } from '@/lib/stageEngine';
import { setCarPaint, setState, useAppState } from '@/lib/store';
import './BookSection.css';

function buildUpcomingDays(): Array<{ weekday: string; day: string; full: string }> {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const base = new Date();
  return Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + i + 1);
    const wd = days[d.getDay()];
    const num = String(d.getDate());
    return {
      weekday: wd,
      day: num,
      full: `${wd} ${num} ${months[d.getMonth()]}`,
    };
  });
}

export function BookSection() {
  const { bookingCarId, paints, webglSupported } = useAppState();
  const secRef = useRef<HTMLElement | null>(null);
  const paneRef = useRef<HTMLDivElement | null>(null);

  const upcoming = useMemo(() => buildUpcomingDays(), []);
  const [driverName, setDriverName] = useState('');
  const [nameError, setNameError] = useState('');
  const [dayIdx, setDayIdx] = useState(3);
  const [stamped, setStamped] = useState(false);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!paneRef.current || !secRef.current) return;
    stageEngine.registerPane('book', paneRef.current, secRef.current, bookRoom);
    return () => stageEngine.unregisterPane('book');
  }, []);

  const car = getCarById(bookingCarId);
  const paint = getPaintForCar(car, paints[car.id]);
  const selectedDay = upcoming[dayIdx] ?? upcoming[0];

  const handleSelectCar = (id: CarId) => {
    baylineAudio.playCarPass(0.95);
    setStamped(false);
    setSnapshotUrl(null);
    setState({ bookingCarId: id });
    bookRoom.selectCar(id);
  };

  const handleMakePass = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = driverName.trim();
    if (!clean) {
      setNameError('Type a driver name for the pass.');
      return;
    }
    setNameError('');
    bookRoom.setDriverName(clean);
    const snap = bookRoom.capturePassSnapshot();
    if (snap) setSnapshotUrl(snap);
    setStamped(true);
    baylineAudio.playCarPass(1.15);
    bookRoom.triggerDriveOff();
  };

  const handleSavePass = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#f2f4f7';
    ctx.fillRect(0, 0, 720, 960);

    // Header
    ctx.fillStyle = '#0a0c0f';
    ctx.font = '600 22px Archivo, Arial, sans-serif';
    ctx.fillText('Bayline', 44, 58);
    ctx.fillText(car.maker, 310, 58);
    ctx.fillText(`Bay ${car.bay}`, 610, 58);

    ctx.font = '800 84px Archivo, Arial, sans-serif';
    ctx.fillText(car.code, 44, 154);

    // Diagonal color band behind car
    ctx.fillStyle = paint.lightHex;
    ctx.fillRect(44, 210, 632, 240);

    const finishDownload = () => {
      ctx.fillStyle = '#0a0c0f';
      ctx.font = '500 20px Archivo, Arial, sans-serif';
      ctx.fillText(`Paint: ${paint.name}`, 44, 510);
      ctx.fillText(`Driver: ${driverName.trim() || 'Guest'}`, 44, 566);
      ctx.fillText(`Day: ${selectedDay.full}`, 44, 622);

      // Stamp
      ctx.save();
      ctx.translate(470, 740);
      ctx.rotate(-0.14);
      ctx.strokeStyle = '#d92b2b';
      ctx.lineWidth = 4;
      ctx.strokeRect(-165, -42, 330, 84);
      ctx.fillStyle = '#d92b2b';
      ctx.font = '800 22px Archivo, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DEMO PASS', 0, -6);
      ctx.font = '600 16px Archivo, Arial, sans-serif';
      ctx.fillText('NOT A BOOKING', 0, 22);
      ctx.restore();

      const a = document.createElement('a');
      a.download = `bayline-pass-${car.id}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    };

    if (snapshotUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 44, 210, 632, 240);
        finishDownload();
      };
      img.src = snapshotUrl;
    } else {
      finishDownload();
    }
  };

  return (
    <section
      id="book"
      data-section="book"
      data-theme="dark"
      ref={secRef}
      className="book-section"
    >
      <div ref={paneRef} className="book-pane scene-pane">
        {!webglSupported && (
          <div className="no-webgl-fallback">
            <img
              src={assetUrl(stamped ? '/screenshots/16-pass.jpg' : '/screenshots/15-book.jpg')}
              alt={car.fullName}
            />
          </div>
        )}

        <div className="book-left">
          <h2 className="book-heading wide-display">
            Take
            <br />
            one out
          </h2>

          <div className="book-selector-wrap">
            <span className="book-selector-label">Which one?</span>
            <div className="book-car-strip" role="radiogroup" aria-label="Choose a car">
              {CARS.map((c) => {
                const p = getPaintForCar(c, paints[c.id]);
                const active = c.id === car.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`book-car-card ${active ? 'is-active' : ''}`}
                    style={
                      active
                        ? { background: `linear-gradient(155deg, ${p.lightHex} 0%, #f3f5f7 68%)` }
                        : undefined
                    }
                    onClick={() => handleSelectCar(c.id)}
                  >
                    <img src={getCarSideSvgDataUrl(c, p)} alt={c.fullName} />
                    <span>{c.code}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Perforated paper pass on the right */}
        <form className={`book-pass ${stamped ? 'is-stamped' : ''}`} onSubmit={handleMakePass} noValidate>
          <div className="pass-header">
            <span>Bayline</span>
            <span>{car.maker}</span>
            <span>Bay {car.bay}</span>
          </div>

          <div className="pass-code wide-display">{car.code}</div>

          <div className="pass-visual" style={{ backgroundColor: paint.lightHex }}>
            <img
              src={snapshotUrl ?? getCarSideSvgDataUrl(car, paint)}
              alt={`${car.fullName} in ${paint.name}`}
              className="pass-visual-img"
            />
          </div>

          <div className="pass-section">
            <div className="pass-label-row">
              <span>Paint</span>
              <strong>{paint.name}</strong>
            </div>
            <div className="pass-swatches">
              {car.paints.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-label={`Select paint ${p.name}`}
                  className={`pass-swatch ${p.id === paint.id ? 'is-active' : ''}`}
                  style={{ background: `linear-gradient(135deg, ${p.hex}, ${p.lightHex})` }}
                  onClick={() => {
                    baylineAudio.playClick(540);
                    setCarPaint(car.id, p.id);
                  }}
                />
              ))}
            </div>
          </div>

          <div className="pass-perforation" aria-hidden="true" />

          <div className="pass-stub">
            <label className="pass-field">
              <span>Driver</span>
              <input
                type="text"
                value={driverName}
                placeholder="Your name"
                maxLength={32}
                disabled={stamped}
                onChange={(e) => {
                  setDriverName(e.target.value);
                  if (nameError) setNameError('');
                }}
              />
            </label>
            {nameError && (
              <p className="pass-error" role="alert">
                {nameError}
              </p>
            )}

            <div className="pass-day-row">
              <span>Day</span>
              <strong>{selectedDay.full}</strong>
            </div>
            <div className="pass-days">
              {upcoming.map((d, idx) => (
                <button
                  key={d.day}
                  type="button"
                  disabled={stamped}
                  className={`day-btn ${idx === dayIdx ? 'is-active' : ''}`}
                  onClick={() => {
                    baylineAudio.playClick(450);
                    setDayIdx(idx);
                  }}
                >
                  <span className="day-wd">{d.weekday}</span>
                  <strong className="day-num tabular">{d.day}</strong>
                </button>
              ))}
            </div>

            {!stamped ? (
              <button type="submit" className="pass-submit">
                Make my pass
              </button>
            ) : (
              <div className="pass-stamped-actions">
                <div className="demo-stamp" aria-label="Demo pass, not a booking">
                  DEMO PASS · NOT A BOOKING
                </div>
                <div className="stamped-btns">
                  <button type="button" className="pass-submit" onClick={handleSavePass}>
                    Save the pass
                  </button>
                  <button
                    type="button"
                    className="pass-reset"
                    onClick={() => {
                      setStamped(false);
                      setSnapshotUrl(null);
                      bookRoom.resetCarPosition();
                    }}
                  >
                    Bring it back
                  </button>
                </div>
              </div>
            )}

            <p className="pass-note">A design demo. Nothing is sent or saved.</p>
          </div>
        </form>
      </div>
    </section>
  );
}
