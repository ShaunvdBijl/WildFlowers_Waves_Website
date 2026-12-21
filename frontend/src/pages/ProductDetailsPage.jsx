import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getProductById,
  createOrder,
  resolveImageUrl,
  handleImageFallback,
} from '../services/api';

export default function ProductDetailsPage() {
  const { id } = useParams();
  const { firebaseUser } = useAuth();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [orderStatus, setOrderStatus] = useState({ state: 'idle', message: '' });

  useEffect(() => {
    setLoading(true);
    getProductById(id)
      .then((data) => {
        setProduct(data);
        setActiveImage(0);
      })
      .catch(() => setError('Product not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="container section">Loading product...</div>;
  if (error || !product)
    return (
      <div className="container section">
        <p>{error || 'Product not found.'}</p>
        <Link to="/gallery" className="btn">
          Back to Gallery
        </Link>
      </div>
    );

  const images = product.images && product.images.length > 0 ? product.images : [''];
  const unitPrice = Number(product.price) || 0;
  const totalAmount = unitPrice * quantity;

  const handleOrderProduct = async (e) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setOrderStatus({ state: 'submitting', message: '' });
    try {
      const idToken = await firebaseUser.getIdToken();
      await createOrder(idToken, {
        items: [
          {
            productId: product._id,
            name: product.name,
            imageUrl: images[0] || '',
            quantity,
            price: unitPrice,
          },
        ],
        totalAmount,
        notes: notes.trim(),
      });
      setOrderStatus({
        state: 'success',
        message: `Order placed for "${product.name}"!`,
      });
    } catch (err) {
      setOrderStatus({
        state: 'error',
        message: err.response?.data?.message || 'Failed to place order.',
      });
    }
  };

  return (
    <div className="section">
      <div className="container">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 48 }}>
          {/* Product image + thumbnail gallery */}
          <div style={{ flex: '1 1 400px' }}>
            <img
              src={resolveImageUrl(images[activeImage])}
              alt={product.name}
              onError={handleImageFallback}
              style={{
                borderRadius: 'var(--radius-soft)',
                width: '100%',
                aspectRatio: '4/3',
                objectFit: 'cover',
              }}
            />
            {images.length > 1 && (
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                {images.map((img, idx) => (
                  <img
                    key={img + idx}
                    src={resolveImageUrl(img)}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    onError={handleImageFallback}
                    onClick={() => setActiveImage(idx)}
                    style={{
                      width: 64,
                      height: 64,
                      objectFit: 'cover',
                      borderRadius: 8,
                      cursor: 'pointer',
                      border:
                        activeImage === idx ? '2px solid var(--blue-main)' : '2px solid transparent',
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Product details + ordering */}
          <div style={{ flex: '1 1 400px' }}>
            <h1>{product.name}</h1>
            <p style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--blue-main)' }}>
              R{product.price}
            </p>
            <p>{product.detailedDescription}</p>

            <div style={{ marginTop: 24 }}>
              <h3>Wood Info</h3>
              <p>{product.woodType}</p>
            </div>

            <div style={{ marginTop: 24 }}>
              <h3>Origin Story</h3>
              <p>{product.originStory}</p>
            </div>

            <div style={{ marginTop: 24 }}>
              <h3>Care Details</h3>
              <p>{product.careDetails}</p>
            </div>

            <div className="card" style={{ padding: 20, marginTop: 28 }}>
              <h3 style={{ marginTop: 0 }}>Order This Piece</h3>
              {orderStatus.state === 'success' ? (
                <div>
                  <p style={{ color: 'var(--blue-main)', fontWeight: 700 }}>{orderStatus.message}</p>
                  <Link to="/dashboard" className="btn btn-solid">
                    View My Orders
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleOrderProduct}>
                  <label htmlFor="prod-qty">Quantity</label>
                  <input
                    id="prod-qty"
                    type="number"
                    min={1}
                    max={99}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    style={{ maxWidth: 120 }}
                  />

                  <label htmlFor="prod-notes">Notes (optional)</label>
                  <textarea
                    id="prod-notes"
                    rows={2}
                    placeholder="Delivery or custom notes..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />

                  <p style={{ fontWeight: 700, color: 'var(--blue-main)' }}>Total: R{totalAmount}</p>

                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                    {firebaseUser ? (
                      <button
                        type="submit"
                        className="btn btn-solid"
                        disabled={orderStatus.state === 'submitting'}
                      >
                        {orderStatus.state === 'submitting' ? 'Placing Order...' : 'Place Order'}
                      </button>
                    ) : (
                      <Link
                        to={`/login?redirect=${encodeURIComponent(`/product/${id}`)}`}
                        className="btn btn-solid"
                      >
                        Log In to Order
                      </Link>
                    )}

                    <Link
                      to={`/contact?product=${encodeURIComponent(product.name)}`}
                      className="btn"
                    >
                      Enquire About This Piece
                    </Link>
                  </div>

                  {orderStatus.state === 'error' && (
                    <p style={{ color: 'crimson', marginTop: 12 }}>{orderStatus.message}</p>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
