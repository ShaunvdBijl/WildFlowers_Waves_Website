// Intended path: /frontend/src/components/GalleryOrderDialog.jsx
import React, { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { createOrder, resolveImageUrl, handleImageFallback } from '../services/api';

export default function GalleryOrderDialog({ item, onClose }) {
  const dialogRef = useRef(null);
  const headingId = useId();
  const { firebaseUser } = useAuth();

  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState({ state: 'idle', message: '' });

  useEffect(() => {
    setQuantity(1);
    setNotes('');
    setStatus({ state: 'idle', message: '' });
  }, [item]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (item) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }

    const handleDialogClose = () => {
      dialog.returnValue = '';
      onClose?.();
    };

    dialog.addEventListener('close', handleDialogClose);

    // Fallback light-dismiss for browsers without native `<dialog closedby="any">`
    let handleBackdropClick = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      handleBackdropClick = (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isInside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!isInside) {
          dialog.close();
        }
      };
      dialog.addEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleDialogClose);
      if (handleBackdropClick) {
        dialog.removeEventListener('click', handleBackdropClick);
      }
    };
  }, [item, onClose]);

  const unitPrice = Number(item?.price) > 0 ? Number(item.price) : 0;
  const totalAmount = unitPrice * quantity;

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!item || !firebaseUser) return;

    setStatus({ state: 'submitting', message: '' });
    try {
      const idToken = await firebaseUser.getIdToken();
      await createOrder(idToken, {
        items: [
          {
            galleryItemId: item._id,
            name: item.title,
            imageUrl: item.imageUrl,
            quantity,
            price: unitPrice,
          },
        ],
        totalAmount,
        notes: notes.trim(),
      });
      setStatus({
        state: 'success',
        message: `Your order for "${item.title}" has been placed and sent for studio review!`,
      });
    } catch (err) {
      setStatus({
        state: 'error',
        message: err.response?.data?.message || 'Could not place order. Please try again.',
      });
    }
  };

  const redirectTarget = item ? `/gallery?orderItem=${encodeURIComponent(item._id)}` : '/gallery';

  return (
    <dialog
      ref={dialogRef}
      className="order-dialog"
      aria-labelledby={headingId}
      {...{ closedby: 'any' }}
    >
      {item && (
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            aria-label="Close order dialog"
            onClick={() => dialogRef.current?.close()}
            style={{
              position: 'absolute',
              top: 14,
              right: 14,
              zIndex: 2,
              width: 38,
              height: 38,
              borderRadius: '50%',
              border: '1px solid var(--beige-outline)',
              background: 'var(--beige-alt)',
              color: 'var(--black-blue)',
              fontSize: '1.35rem',
              lineHeight: 1,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            &times;
          </button>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            }}
          >
            <div style={{ background: 'var(--beige-main)', display: 'flex', alignItems: 'center' }}>
              <img
                src={resolveImageUrl(item.imageUrl)}
                alt={item.title}
                onError={handleImageFallback}
                style={{
                  width: '100%',
                  height: '100%',
                  maxHeight: 320,
                  objectFit: 'cover',
                }}
              />
            </div>

            <div style={{ padding: '28px 24px' }}>
              {item.category && (
                <span
                  style={{
                    display: 'inline-block',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: 'var(--blue-main)',
                    background: 'var(--beige-main)',
                    padding: '4px 12px',
                    borderRadius: 'var(--radius-pill)',
                    marginBottom: 10,
                  }}
                >
                  {item.category}
                </span>
              )}

              <h1 id={headingId} style={{ fontSize: '1.65rem', marginBottom: 8 }}>
                {item.title}
              </h1>

              <p
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  color: 'var(--blue-main)',
                  margin: '0 0 12px',
                }}
              >
                {unitPrice > 0 ? `R${unitPrice}` : 'Quote confirmed upon studio review'}
              </p>

              {item.description && (
                <p style={{ fontSize: '0.95rem', marginBottom: 20 }}>{item.description}</p>
              )}

              {status.state === 'success' ? (
                <div
                  style={{
                    background: 'var(--beige-main)',
                    border: '1px solid var(--beige-outline)',
                    borderRadius: 12,
                    padding: 16,
                  }}
                >
                  <p style={{ color: 'var(--blue-main)', fontWeight: 700, marginTop: 0 }}>
                    {status.message}
                  </p>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <Link
                      to="/dashboard"
                      className="btn btn-solid"
                      style={{ padding: '10px 20px' }}
                      onClick={() => dialogRef.current?.close()}
                    >
                      View My Orders
                    </Link>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '10px 20px' }}
                      onClick={() => dialogRef.current?.close()}
                    >
                      Continue Browsing
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handlePlaceOrder}>
                  <label htmlFor="order-quantity">Quantity</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                    <button
                      type="button"
                      className="btn"
                      aria-label="Decrease quantity"
                      style={{ padding: '6px 14px' }}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    >
                      &minus;
                    </button>
                    <input
                      id="order-quantity"
                      type="number"
                      min={1}
                      max={99}
                      autoFocus
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                      style={{ width: 80, textAlign: 'center', marginBottom: 0 }}
                    />
                    <button
                      type="button"
                      className="btn"
                      aria-label="Increase quantity"
                      style={{ padding: '6px 14px' }}
                      onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                    >
                      +
                    </button>
                  </div>

                  <label htmlFor="order-notes">Order Notes (optional)</label>
                  <textarea
                    id="order-notes"
                    rows={2}
                    placeholder="Custom dimensions, finish preference, or delivery notes..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />

                  {unitPrice > 0 && (
                    <p style={{ fontWeight: 700, margin: '0 0 16px', color: 'var(--dark-blue)' }}>
                      Total: R{totalAmount}
                    </p>
                  )}

                  {firebaseUser ? (
                    <button
                      type="submit"
                      className="btn btn-solid"
                      style={{ width: '100%' }}
                      disabled={status.state === 'submitting'}
                    >
                      {status.state === 'submitting' ? 'Placing Order...' : 'Place Order'}
                    </button>
                  ) : (
                    <div
                      style={{
                        background: 'var(--beige-main)',
                        borderRadius: 12,
                        padding: 14,
                        border: '1px solid var(--beige-outline)',
                      }}
                    >
                      <p style={{ margin: '0 0 12px', fontSize: '0.9rem' }}>
                        Sign in or create an account to place this order and track its status.
                      </p>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <Link
                          to={`/login?redirect=${encodeURIComponent(redirectTarget)}`}
                          className="btn btn-solid"
                          style={{ padding: '10px 18px', fontSize: '0.9rem' }}
                        >
                          Log In to Order
                        </Link>
                        <Link
                          to={`/signup?redirect=${encodeURIComponent(redirectTarget)}`}
                          className="btn"
                          style={{ padding: '10px 18px', fontSize: '0.9rem' }}
                        >
                          Sign Up
                        </Link>
                      </div>
                    </div>
                  )}

                  {status.state === 'error' && (
                    <p style={{ color: 'crimson', marginTop: 12, marginBottom: 0 }}>{status.message}</p>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
