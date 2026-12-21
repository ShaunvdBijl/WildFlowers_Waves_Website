// Intended path: /frontend/src/components/GalleryCarousel.jsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { resolveImageUrl, handleImageFallback } from '../services/api';

const AUTO_ADVANCE_MS = 4500;

export default function GalleryCarousel({ items = [] }) {
  const navigate = useNavigate();
  const trackRef = useRef(null);
  const pendingIndexRef = useRef(null);
  const settledIndexRef = useRef(0);
  const userInitiatedRef = useRef(false);

  const [activeIndex, setActiveIndex] = useState(0);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [paused, setPaused] = useState(false);

  const total = items.length;

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const findNearestIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track || track.children.length === 0) return 0;
    const trackCenter = track.scrollLeft + track.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Infinity;

    Array.from(track.children).forEach((child, idx) => {
      const childCenter = child.offsetLeft + child.clientWidth / 2;
      const dist = Math.abs(childCenter - trackCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    return bestIdx;
  }, []);

  const scrollToSlide = useCallback((targetIdx, isUserAction = false) => {
    const track = trackRef.current;
    if (!track || total === 0) return;

    const wrappedIdx = ((targetIdx % total) + total) % total;
    const slideEl = track.children[wrappedIdx];
    if (!slideEl) return;

    userInitiatedRef.current = isUserAction;
    pendingIndexRef.current = wrappedIdx;
    setActiveIndex(wrappedIdx);

    const targetLeft = slideEl.offsetLeft - (track.clientWidth - slideEl.clientWidth) / 2;
    track.scrollTo({
      left: targetLeft,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [total]);

  // Track live scroll + settled scroll (`scrollend` with debounced fallback)
  useEffect(() => {
    const track = trackRef.current;
    if (!track || total === 0) return undefined;

    let rafId = null;
    let debounceTimer = null;
    const supportsScrollEnd = 'onscrollend' in window;

    const handleSettle = () => {
      const settledIdx = findNearestIndex();
      pendingIndexRef.current = null;
      setActiveIndex(settledIdx);

      if (userInitiatedRef.current && settledIdx !== settledIndexRef.current) {
        const slideTitle = items[settledIdx]?.title || '';
        setLiveAnnouncement(`Slide ${settledIdx + 1} of ${total}${slideTitle ? `: ${slideTitle}` : ''}`);
      }
      settledIndexRef.current = settledIdx;
      userInitiatedRef.current = false;
    };

    const handleScroll = () => {
      if (pendingIndexRef.current === null && rafId === null) {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          const nearest = findNearestIndex();
          setActiveIndex((prev) => (prev === nearest ? prev : nearest));
        });
      }

      if (!supportsScrollEnd) {
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(handleSettle, 140);
      }
    };

    track.addEventListener('scroll', handleScroll, { passive: true });
    if (supportsScrollEnd) {
      track.addEventListener('scrollend', handleSettle);
    }

    return () => {
      track.removeEventListener('scroll', handleScroll);
      if (supportsScrollEnd) {
        track.removeEventListener('scrollend', handleSettle);
      }
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.clearTimeout(debounceTimer);
    };
  }, [findNearestIndex, items, total]);

  // Auto-advance through all gallery images when more than 1 image exists
  useEffect(() => {
    if (total <= 1 || paused || prefersReducedMotion()) return undefined;

    const intervalId = window.setInterval(() => {
      const current = pendingIndexRef.current !== null ? pendingIndexRef.current : settledIndexRef.current;
      scrollToSlide((current + 1) % total, false);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(intervalId);
  }, [total, paused, scrollToSlide]);

  if (total === 0) return null;

  const handleStep = (delta) => {
    const base = pendingIndexRef.current !== null ? pendingIndexRef.current : activeIndex;
    scrollToSlide(base + delta, true);
  };

  const handleOpenItem = (item) => {
    if (item.sourceType === 'product') {
      navigate(`/product/${item.slug || item._id}`);
    } else {
      navigate(`/gallery?orderItem=${encodeURIComponent(item._id)}`);
    }
  };

  return (
    <div
      className="carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured gallery pieces"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setPaused(false);
        }
      }}
    >
      <div className="carousel-viewport">
        <div className="carousel-controls">
          <button
            type="button"
            className="carousel-btn"
            aria-label="Previous gallery image"
            disabled={total <= 1}
            onClick={() => handleStep(-1)}
          >
            &#8249;
          </button>
          <button
            type="button"
            className="carousel-btn"
            aria-label="Next gallery image"
            disabled={total <= 1}
            onClick={() => handleStep(1)}
          >
            &#8250;
          </button>
        </div>

        <div
          ref={trackRef}
          className="carousel-track"
          tabIndex={0}
          role="group"
          aria-label="Gallery slides"
        >
          {items.map((item, idx) => (
            <div
              key={item._id || idx}
              className="carousel-slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${total}`}
            >
              <button
                type="button"
                className="carousel-slide-media"
                onClick={() => handleOpenItem(item)}
                aria-label={`View and order ${item.title}`}
              >
                <img
                  src={resolveImageUrl(item.imageUrl)}
                  alt={item.title}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  onError={handleImageFallback}
                />
              </button>

              <div className="carousel-slide-info">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  {item.category && (
                    <span
                      style={{
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: 'var(--blue-main)',
                        background: 'var(--beige-main)',
                        padding: '4px 12px',
                        borderRadius: 'var(--radius-pill)',
                      }}
                    >
                      {item.category}
                    </span>
                  )}
                  <span style={{ fontSize: '0.82rem', color: 'var(--grey-silver)', fontWeight: 600 }}>
                    {idx + 1} / {total}
                  </span>
                </div>

                <h3 style={{ fontSize: '1.3rem', marginBottom: 8 }}>{item.title}</h3>

                {item.description && (
                  <p
                    style={{
                      marginBottom: 14,
                      fontSize: '0.88rem',
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {item.description}
                  </p>
                )}

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: 12,
                    borderTop: '1px solid var(--beige-outline)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: '1.05rem',
                      color: 'var(--blue-main)',
                    }}
                  >
                    {item.price > 0 ? `R${item.price}` : 'Custom Quote'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-solid"
                    style={{ padding: '8px 18px', fontSize: '0.85rem' }}
                    onClick={() => handleOpenItem(item)}
                  >
                    Order
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {liveAnnouncement}
      </p>

      <nav className="carousel-markers" aria-label="Choose a gallery image">
        {items.map((item, idx) => (
          <button
            key={item._id || idx}
            type="button"
            className="carousel-marker-btn"
            aria-label={`Go to image ${idx + 1}: ${item.title}`}
            aria-current={activeIndex === idx ? 'true' : undefined}
            onClick={() => scrollToSlide(idx, true)}
          >
            <span className="carousel-marker-dot" />
          </button>
        ))}
      </nav>
    </div>
  );
}
