// Intended path: /frontend/src/pages/AdminDashboard.jsx
import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getAllOrdersAdmin,
  getAdminGalleryItems,
  getProducts,
  deleteGalleryItem,
  resolveImageUrl,
  handleImageFallback,
  isLocalMachinePath,
} from '../services/api';
import GalleryUploadForm from '../components/GalleryUploadForm';
import OrderManagementTable from '../components/OrderManagementTable';

export default function AdminDashboard() {
  const { firebaseUser, profile } = useAuth();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(searchParams.get('tab') === 'gallery' ? 'gallery' : 'orders');
  const [orders, setOrders] = useState([]);
  const [galleryItems, setGalleryItems] = useState([]);
  const [productsCount, setProductsCount] = useState(0);
  const [editingItem, setEditingItem] = useState(null);
  const [brokenIds, setBrokenIds] = useState({});
  const [loading, setLoading] = useState(true);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [idToken, setIdToken] = useState(null);

  const loadOrders = useCallback(async (token) => {
    setLoading(true);
    try {
      const data = await getAllOrdersAdmin(token);
      setOrders(data);
    } catch (err) {
      console.error('Failed to load orders', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadGallery = useCallback(async (token) => {
    setGalleryLoading(true);
    try {
      const [data, prods] = await Promise.all([
        getAdminGalleryItems(token),
        getProducts().catch(() => []),
      ]);
      setGalleryItems(data);
      setProductsCount(Array.isArray(prods) ? prods.length : 0);
    } catch (err) {
      console.error('Failed to load gallery items', err);
    } finally {
      setGalleryLoading(false);
    }
  }, []);

  useEffect(() => {
    async function init() {
      if (!firebaseUser) return;
      const token = await firebaseUser.getIdToken();
      setIdToken(token);
      loadOrders(token);
      loadGallery(token);
    }
    init();
  }, [firebaseUser, loadOrders, loadGallery]);

  const handleOrderUpdated = (updatedOrder) => {
    setOrders((prev) => prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o)));
  };

  const handleItemCreated = (newItem) => {
    setGalleryItems((prev) => [newItem, ...prev]);
  };

  const handleItemUpdated = (updatedItem) => {
    setGalleryItems((prev) => prev.map((item) => (item._id === updatedItem._id ? updatedItem : item)));
    setBrokenIds((prev) => {
      const next = { ...prev };
      delete next[updatedItem._id];
      return next;
    });
    setEditingItem(null);
  };

  const handleDeleteItem = async (itemId) => {
    if (!idToken) return;
    if (!window.confirm('Remove this item from the gallery?')) return;
    try {
      await deleteGalleryItem(idToken, itemId);
      setGalleryItems((prev) => prev.filter((item) => item._id !== itemId));
      if (editingItem?._id === itemId) setEditingItem(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete gallery item.');
    }
  };

  return (
    <div className="section">
      <div className="container">
        <h1>Admin Dashboard</h1>
        <p style={{ color: 'var(--grey-silver)', marginBottom: 32 }}>
          Signed in as {profile?.name} ({profile?.role})
        </p>

        <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn"
            onClick={() => setTab('orders')}
            style={tab === 'orders' ? { background: 'var(--blue-main)', color: 'var(--beige-alt)' } : undefined}
          >
            Order Management
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setTab('gallery')}
            style={tab === 'gallery' ? { background: 'var(--blue-main)', color: 'var(--beige-alt)' } : undefined}
          >
            Add / Upload Product Photo
          </button>
          <Link to="/admin/products" className="btn btn-solid">
            View Products ({galleryItems.length + productsCount})
          </Link>
        </div>

        {tab === 'orders' &&
          (loading ? (
            <p>Loading orders...</p>
          ) : (
            <OrderManagementTable idToken={idToken} orders={orders} onOrderUpdated={handleOrderUpdated} />
          ))}

        {tab === 'gallery' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 32,
              alignItems: 'start',
            }}
          >
            <div>
              <GalleryUploadForm
                idToken={idToken}
                editingItem={editingItem}
                onItemCreated={handleItemCreated}
                onItemUpdated={handleItemUpdated}
                onCancelEdit={() => setEditingItem(null)}
              />
            </div>

            <div>
              <h3 style={{ marginTop: 0, marginBottom: 16 }}>Current Gallery Items</h3>
              {galleryLoading ? (
                <p>Loading gallery items...</p>
              ) : galleryItems.length === 0 ? (
                <p style={{ color: 'var(--grey-silver)' }}>No gallery photos uploaded yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {galleryItems.map((item) => {
                    const hasBrokenPath = isLocalMachinePath(item.imageUrl) || brokenIds[item._id];
                    return (
                      <div
                        key={item._id}
                        className="card"
                        style={{
                          display: 'flex',
                          gap: 16,
                          padding: 16,
                          alignItems: 'center',
                          flexWrap: 'wrap',
                        }}
                      >
                        <img
                          src={resolveImageUrl(item.imageUrl)}
                          alt={item.title}
                          onError={(e) => {
                            setBrokenIds((prev) => ({ ...prev, [item._id]: true }));
                            handleImageFallback(e);
                          }}
                          style={{
                            width: 96,
                            height: 76,
                            objectFit: 'cover',
                            borderRadius: 10,
                            flexShrink: 0,
                            border: '1px solid var(--beige-outline)',
                          }}
                        />
                        <div style={{ flex: '1 1 180px' }}>
                          <h4 style={{ margin: '0 0 4px' }}>{item.title}</h4>
                          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--grey-silver)' }}>
                            {item.category} &bull;{' '}
                            {item.price > 0 ? `R${item.price}` : 'Price on request'}
                          </p>
                          {hasBrokenPath && (
                            <p
                              style={{
                                margin: '6px 0 0',
                                fontSize: '0.8rem',
                                color: '#b45309',
                                fontWeight: 600,
                              }}
                            >
                              Photo path could not load — click Edit to upload the photo file.
                            </p>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '6px 14px', fontSize: '0.85rem' }}
                            onClick={() => setEditingItem(item)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={{
                              padding: '6px 14px',
                              fontSize: '0.85rem',
                              borderColor: 'crimson',
                              color: 'crimson',
                            }}
                            onClick={() => handleDeleteItem(item._id)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
