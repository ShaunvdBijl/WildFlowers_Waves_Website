import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  getProducts,
  getGalleryItems,
  resolveImageUrl,
  handleImageFallback,
} from '../services/api';
import ProductCard from '../components/ProductCard';
import GalleryOrderDialog from '../components/GalleryOrderDialog';

const categories = ['All', 'Woodworking', 'Woodcarving', 'Home Decor', 'Accessories'];

export default function GalleryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedOrderItemId = searchParams.get('orderItem');

  const [products, setProducts] = useState([]);
  const [galleryItems, setGalleryItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');

  useEffect(() => {
    setLoading(true);
    const categoryParam = activeCategory === 'All' ? undefined : activeCategory;
    Promise.all([
      getProducts(categoryParam).catch((err) => {
        console.error('Failed to load products', err);
        return [];
      }),
      getGalleryItems(categoryParam).catch((err) => {
        console.error('Failed to load gallery items', err);
        return [];
      }),
    ])
      .then(([prodData, galleryData]) => {
        setProducts(prodData);
        setGalleryItems(galleryData);
      })
      .finally(() => setLoading(false));
  }, [activeCategory]);

  // Open order dialog automatically when navigated via ?orderItem=<id>
  useEffect(() => {
    if (!requestedOrderItemId || galleryItems.length === 0) return;
    const match = galleryItems.find((item) => item._id === requestedOrderItemId);
    if (match) {
      setSelectedItem(match);
    }
  }, [requestedOrderItemId, galleryItems]);

  const handleCloseDialog = useCallback(() => {
    setSelectedItem(null);
    if (searchParams.has('orderItem')) {
      const next = new URLSearchParams(searchParams);
      next.delete('orderItem');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  return (
    <div className="section">
      <div className="container">
        <h1 style={{ textAlign: 'center' }}>Gallery</h1>
        <p style={{ textAlign: 'center', maxWidth: 620, margin: '0 auto 32px' }}>
          Browse our handmade, sustainably crafted pieces - click on any piece to view details and
          place an order.
        </p>

        <div
          style={{
            display: 'flex',
            gap: 10,
            justifyContent: 'center',
            marginBottom: 36,
            flexWrap: 'wrap',
          }}
        >
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className="btn"
              style={{
                padding: '10px 20px',
                fontSize: '0.88rem',
                ...(activeCategory === cat
                  ? { background: 'var(--blue-main)', color: 'var(--beige-alt)' }
                  : {}),
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <p style={{ textAlign: 'center' }}>Loading gallery...</p>
        ) : products.length === 0 && galleryItems.length === 0 ? (
          <p style={{ textAlign: 'center' }}>No products found in this category yet.</p>
        ) : (
          <>
            {products.length > 0 && (
              <div className="product-grid">
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
            )}

            {galleryItems.length > 0 && (
              <div style={{ marginTop: products.length > 0 ? 48 : 0 }}>
                <h2 style={{ textAlign: 'center', marginBottom: 28 }}>Studio Gallery</h2>
                <div className="product-grid">
                  {galleryItems.map((item) => (
                    <article
                      key={item._id}
                      className="card product-card-compact"
                      onClick={() => setSelectedItem(item)}
                    >
                      <button
                        type="button"
                        className="product-card-media-btn"
                        aria-label={`View and order ${item.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedItem(item);
                        }}
                      >
                        <img
                          src={resolveImageUrl(item.imageUrl)}
                          alt={item.title}
                          onError={handleImageFallback}
                        />
                      </button>

                      <div className="product-card-content">
                        <h3 className="product-card-title">{item.title}</h3>
                        {item.description && (
                          <p className="product-card-desc">{item.description}</p>
                        )}

                        <div className="product-card-footer">
                          <span className="product-card-price">
                            {item.price > 0 ? `R${item.price}` : 'Custom Quote'}
                          </span>
                          <button
                            type="button"
                            className="btn btn-solid product-card-action"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedItem(item);
                            }}
                          >
                            Order
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <GalleryOrderDialog item={selectedItem} onClose={handleCloseDialog} />
      </div>
    </div>
  );
}
