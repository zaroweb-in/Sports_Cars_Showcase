'use client';

import { useEffect, useRef, useState } from 'react';
import {
  LOGO_ROOFLINE_POINTS,
  LOGO_UNDERBODY_POINTS,
  LOGO_WHEELS,
  pointsToSvgPath,
} from '@/lib/logoPoints';
import { baylineAudio } from '@/lib/audio';
import { setState, type SectionId, useAppState } from '@/lib/store';
import './Header.css';

const NAV_LINKS: Array<{ id: SectionId; label: string; href: string }> = [
  { id: 'showroom', label: 'Showroom', href: '#showroom' },
  { id: 'race', label: '0 to 100', href: '#race' },
  { id: 'tunnel', label: 'Wind tunnel', href: '#tunnel' },
  { id: 'stunts', label: 'Stunts', href: '#stunts' },
  { id: 'films', label: 'Films', href: '#films' },
  { id: 'allseven', label: 'All seven', href: '#allseven' },
];

export function Header() {
  const { activeSection, sectionProgress, headerDark, muted } = useAppState();
  const [hidden, setHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const lastScrollY = useRef(0);
  const lockUntilRef = useRef(0);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (performance.now() < lockUntilRef.current) {
        lastScrollY.current = y;
        return;
      }
      // Keep visible near top or while focus is inside the bar (pseudocode #5)
      if (y < 90 || (headerRef.current && headerRef.current.contains(document.activeElement))) {
        setHidden(false);
        lastScrollY.current = y;
        return;
      }
      const dy = y - lastScrollY.current;
      if (dy > 14) {
        setHidden(true);
      } else if (dy < -8) {
        setHidden(false);
      }
      lastScrollY.current = y;
    };

    const onResize = () => {
      lockUntilRef.current = performance.now() + 500;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const jumpTo = (href: string, id?: SectionId) => {
    lockUntilRef.current = performance.now() + 900;
    setHidden(false);
    setMenuOpen(false);
    baylineAudio.playClick(480);
    if (id) setState({ activeSection: id });
    const target = document.querySelector(href);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <header
        ref={headerRef}
        className={`bayline-header ${headerDark ? 'is-dark' : 'is-light'} ${hidden && !menuOpen ? 'is-hidden' : ''}`}
      >
        <div className="header-inner">
          <a
            id="bayline-header-logo"
            href="#showroom"
            className="header-logo"
            aria-label="Bayline home"
            onClick={(e) => {
              e.preventDefault();
              jumpTo('#showroom', 'showroom');
            }}
          >
            <svg viewBox="0 0 140 36" className="header-logo-svg" aria-hidden="true">
              <path d={pointsToSvgPath(LOGO_ROOFLINE_POINTS)} className="logo-stroke" />
              <path d={pointsToSvgPath(LOGO_UNDERBODY_POINTS)} className="logo-stroke" />
              {LOGO_WHEELS.map((w, i) => (
                <circle key={i} cx={w.cx} cy={w.cy} r={w.r} className="logo-stroke" />
              ))}
              <text x="70" y="25" textAnchor="middle" className="logo-word">
                BAYLINE
              </text>
            </svg>
          </a>

          <span className="header-concept">
            Unofficial
            <br />
            concept
          </span>

          <nav className="header-nav" aria-label="Showroom sections">
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.id}
                  href={link.href}
                  className={`header-link ${isActive ? 'is-active' : ''}`}
                  onClick={(e) => {
                    e.preventDefault();
                    jumpTo(link.href, link.id);
                  }}
                >
                  <span className="header-link-label">{link.label}</span>
                  {isActive && (
                    <span className="header-gable" aria-hidden="true">
                      <span
                        className="header-gable-fill"
                        style={{ transform: `scaleX(${Math.max(0.08, sectionProgress)})` }}
                      />
                    </span>
                  )}
                </a>
              );
            })}
          </nav>

          <a
            href="#book"
            className={`header-book ${activeSection === 'book' ? 'is-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              jumpTo('#book', 'book');
            }}
          >
            Book a drive
          </a>

          <button
            type="button"
            className="header-sound"
            aria-label={muted ? 'Turn sound on' : 'Mute sound'}
            aria-pressed={!muted}
            onClick={() => baylineAudio.toggleMute()}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                d="M4 9v6h4l5 4V5L8 9H4z"
                fill="currentColor"
              />
              {!muted ? (
                <path
                  d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M17 9l4 6M21 9l-4 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>

          <button
            type="button"
            className="header-menu-toggle"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => {
              baylineAudio.playClick(420);
              setMenuOpen((v) => !v);
            }}
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>
        <div className="header-baseline" aria-hidden="true" />
      </header>

      {/* Mobile full-screen slatted menu matching showroom front wall */}
      <div className={`mobile-slat-menu ${menuOpen ? 'is-open' : ''}`} aria-hidden={!menuOpen}>
        <div className="slat-backdrop" />
        <nav className="slat-nav" aria-label="Mobile sections">
          {[...NAV_LINKS, { id: 'book' as SectionId, label: 'Book a drive', href: '#book' }].map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={`slat-item ${activeSection === item.id ? 'is-active' : ''}`}
              style={{ transitionDelay: `${idx * 45}ms` }}
              onClick={() => jumpTo(item.href, item.id)}
            >
              <span className="slat-name wide-display">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}
