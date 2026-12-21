// Intended path: /frontend/src/pages/AdminProductsPage.jsx
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getProducts,
  getAdminGalleryItems,
  updateGalleryItem,
  deleteGalleryItem,
  updateProductAdmin,
  deleteProductAdmin,
  resolveImageUrl,
  handleImageFallback,
  isLocalMachinePath,
} from '../services/api';

const categories = ['All', 'Woodworking', 'Woodcarving', 'Home Decor', 'Accessories', 'Other'];
const editableCategories = ['Woodworking', 'Woodcarving', 'Home Decor', 'Accessories', 'Other'];

function normalizeUnifiedItems(galleryList = [], productList = []) {
  const fromGallery = galleryList.map((g) => ({
    _id: g._id,
    sourceType: 'gallery',
    title: g.title || '',
    imageUrl: g.imageUrl || '',
    price: Number(g.price) || 0,
    category: g.category || 'Other',
    description: g.description || '',
    createdAt: g.createdAt,
  }));

  const fromProducts = productList.map((p) => ({
    _id: p._id,
    sourceType: 'product',
    title: p.name || '',
    imageUrl: p.images?.[0] || '',
    price: Number(p.price) || 0,
    category: p.category || 'Other',
    description: p.shortDescription || p.detailedDescription || '',
    createdAt: p.createdAt,
  }));

  return [...fromProducts, ...fromGallery];
}

export default function AdminProductsPage() {
  const { firebaseUser } = useAuth();
  const [idToken, setIdToken] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');
  const [brokenIds, setBrokenIds] = useState({});
  const [selectedItem, setSelectedItem] = useState(null);

  const loadAllItems = useCallback(async (token) => {
    setLoading(true);
    try {
      const [galleryData, productData] = await Promise.all([
        getAdminGalleryItems(token).catch((err) => {
          console.error('Failed to load admin gallery items', err);
          return [];
        }),
        getProducts().catch((err) => {
          console.error('Failed to load products', err);
          return [];
        }),
      ]);
      setItems(normalizeUnifiedItems(galleryData, productData));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    async function init() {
      if (!firebaseUser) return;
      const token = await firebaseUser.getIdToken();
      setIdToken(token);
      loadAllItems(token);
    }
    init();
  }, [firebaseUser, loadAllItems]);

  const handleItemSaved = (updatedUnifiedItem) => {
    setItems((prev) =>
      prev.map((item) =>
        item._id === updatedUnifiedItem._id && item.sourceType === updatedUnifiedItem.sourceType
          ? updatedUnifiedItem
          : item
      )
    );
    setBrokenIds((prev) => {
      const next = { ...prev };
      delete next[updatedUnifiedItem._id];
      return next;
    });
    setSelectedItem(updatedUnifiedItem);
  };

  const handleItemDeleted = (deletedItem) => {
    setItems((prev) =>
      prev.filter(
        (item) => !(item._id === deletedItem._id && item.sourceType === deletedItem.sourceType)
      )
    );
    setSelectedItem(null);
  };

  const filteredItems =
    activeCategory === 'All'
      ? items
      : items.filter((item) => item.category === activeCategory);

  return (
    <div className="section">
      <div className="container">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
            marginBottom: 16,
          }}
        >
          <div>
            <h1 style={{ marginBottom: 6 }}>View Products</h1>
            <p style={{ margin: 0, color: 'var(--grey-silver)' }}>
              Click any product below to view its full photo, upload a replacement photo, or delete
              it.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/admin?tab=gallery" className="btn btn-solid">
              + Add New Product Photo
            </Link>
            <Link to="/admin" className="btn">
              &larr; Back to Admin Dashboard
            </Link>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 10,
            margin: '28px 0 36px',
            flexWrap: 'wrap',
          }}
        >
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className="btn"
              style={
                activeCategory === cat
                  ? { background: 'var(--blue-main)', color: 'var(--beige-alt)', padding: '10px 20px' }
                  : { padding: '10px 20px' }
              }
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <p>Loading products...</p>
        ) : filteredItems.length === 0 ? (
          <div className="card" style={{ padding: 32, textAlign: 'center' }}>
            <p style={{ marginTop: 0, color: 'var(--grey-silver)' }}>
              No products found in this category yet.
            </p>
            <Link to="/admin?tab=gallery" className="btn btn-solid">
              Upload Your First Product
            </Link>
          </div>
        ) : (
          <div className="product-grid">
            {filteredItems.map((item) => {
              const hasBrokenPhoto = isLocalMachinePath(item.imageUrl) || brokenIds[item._id];
              return (
                <article
                  key={`${item.sourceType}-${item._id}`}
                  className="card product-card-compact"
                  onClick={() => setSelectedItem(item)}
                >
                  <button
                    type="button"
                    className="product-card-media-btn"
                    aria-label={`Manage ${item.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedItem(item);
                    }}
                  >
                    <img
                      src={resolveImageUrl(item.imageUrl)}
                      alt={item.title}
                      onError={(e) => {
                        setBrokenIds((prev) => ({ ...prev, [item._id]: true }));
                        handleImageFallback(e);
                      }}
                    />
                    {hasBrokenPhoto && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          background: '#b45309',
                          color: '#fff',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: 'var(--radius-pill)',
                        }}
                      >
                        Needs Photo Update
                      </span>
                    )}
                  </button>

                  <div className="product-card-content">
                    <span
                      style={{
                        alignSelf: 'flex-start',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        color: 'var(--blue-main)',
                        background: 'var(--beige-main)',
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-pill)',
                        marginBottom: 6,
                      }}
                    >
                      {item.category}
                    </span>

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
                        Manage
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <AdminProductDetailDialog
          idToken={idToken}
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onSaved={handleItemSaved}
          onDeleted={handleItemDeleted}
        />
      </div>
    </div>
  );
}

function AdminProductDetailDialog({ idToken, item, onClose, onSaved, onDeleted }) {
  const dialogRef = useRef(null);
  const fileInputRef = useRef(null);
  const headingId = useId();

  const [form, setForm] = useState({
    title: '',
    price: '',
    category: 'Woodworking',
    description: '',
    imageUrl: '',
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [status, setStatus] = useState({ state: 'idle', message: '' });

  useEffect(() => {
    if (item) {
      setForm({
        title: item.title || '',
        price: item.price !== undefined ? String(item.price) : '0',
        category: item.category || 'Woodworking',
        description: item.description || '',
        imageUrl: isLocalMachinePath(item.imageUrl) ? '' : item.imageUrl || '',
      });
      setSelectedFile(null);
      setPreviewUrl('');
      setConfirmingDelete(false);
      setStatus({ state: 'idle', message: '' });
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [item]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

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

  const handleSave = async (e) => {
    e.preventDefault();
    if (!item || !idToken) return;

    if (!selectedFile && isLocalMachinePath(form.imageUrl)) {
      setStatus({
        state: 'error',
        message:
          'Local computer paths cannot be displayed in browsers or Docker. Please select a photo file using "Change Photo".',
      });
      return;
    }

    setStatus({ state: 'saving', message: '' });

    try {
      const payload = new FormData();
      if (item.sourceType === 'product') {
        payload.append('name', form.title.trim());
        payload.append('shortDescription', form.description);
      } else {
        payload.append('title', form.title.trim());
        payload.append('description', form.description);
      }
      payload.append('category', form.category);
      payload.append('price', form.price !== '' ? form.price : '0');

      if (selectedFile) {
        payload.append('image', selectedFile);
      } else if (form.imageUrl.trim()) {
        payload.append('imageUrl', form.imageUrl.trim());
      }

      if (item.sourceType === 'product') {
        const updated = await updateProductAdmin(idToken, item._id, payload);
        const unified = {
          _id: updated._id,
          sourceType: 'product',
          title: updated.name,
          imageUrl: updated.images?.[0] || '',
          price: Number(updated.price) || 0,
          category: updated.category || 'Other',
          description: updated.shortDescription || updated.detailedDescription || '',
          createdAt: updated.createdAt,
        };
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setStatus({ state: 'success', message: 'Product updated successfully.' });
        onSaved?.(unified);
      } else {
        const updated = await updateGalleryItem(idToken, item._id, payload);
        const unified = {
          _id: updated._id,
          sourceType: 'gallery',
          title: updated.title,
          imageUrl: updated.imageUrl,
          price: Number(updated.price) || 0,
          category: updated.category || 'Other',
          description: updated.description || '',
          createdAt: updated.createdAt,
        };
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setStatus({ state: 'success', message: 'Product photo & details updated successfully.' });
        onSaved?.(unified);
      }
    } catch (err) {
      setStatus({
        state: 'error',
        message: err.response?.data?.message || 'Failed to update product.',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!item || !idToken) return;
    setStatus({ state: 'deleting', message: '' });
    try {
      if (item.sourceType === 'product') {
        await deleteProductAdmin(idToken, item._id);
      } else {
        await deleteGalleryItem(idToken, item._id);
      }
      onDeleted?.(item);
    } catch (err) {
      setStatus({
        state: 'error',
        message: err.response?.data?.message || 'Failed to delete product.',
      });
      setConfirmingDelete(false);
    }
  };

  const displayedPhotoSrc = previewUrl || resolveImageUrl(item?.imageUrl);

  return (
    <dialog
      ref={dialogRef}
      className="order-dialog"
      style={{ maxWidth: 880 }}
      aria-labelledby={headingId}
      {...{ closedby: 'any' }}
    >
      {item && (
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            aria-label="Close product dialog"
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
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            }}
          >
            {/* Full Photo Viewer Pane */}
            <div
              style={{
                background: 'var(--beige-main)',
                padding: 20,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <img
                src={displayedPhotoSrc}
                alt={item.title}
                onError={handleImageFallback}
                style={{
                  width: '100%',
                  maxHeight: 440,
                  objectFit: 'contain',
                  borderRadius: 12,
                  background: 'var(--beige-alt)',
                  border: '1px solid var(--beige-outline)',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  width: '100%',
                  fontSize: '0.82rem',
                  color: 'var(--grey-silver)',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span>
                  {previewUrl
                    ? `New photo preview: ${selectedFile?.name}`
                    : `Stored path: ${item.imageUrl || 'none'}`}
                </span>
                {!previewUrl && item.imageUrl && !isLocalMachinePath(item.imageUrl) && (
                  <a
                    href={resolveImageUrl(item.imageUrl)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontWeight: 600 }}
                  >
                    Open Full Photo &#8599;
                  </a>
                )}
              </div>
            </div>

            {/* Edit Photo / Details / Delete Pane */}
            <div style={{ padding: '28px 24px' }}>
              <h1 id={headingId} style={{ fontSize: '1.5rem', marginBottom: 16 }}>
                Manage Product
              </h1>

              <form onSubmit={handleSave}>
                <label htmlFor="admin-prod-photo">Change Photo (Upload New Image)</label>
                <input
                  ref={fileInputRef}
                  id="admin-prod-photo"
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setSelectedFile(file);
                    setStatus({ state: 'idle', message: '' });
                  }}
                />

                <label htmlFor="admin-prod-title">Product Title</label>
                <input
                  id="admin-prod-title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />

                <div style={{ display: 'flex', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <label htmlFor="admin-prod-price">Price (R)</label>
                    <input
                      id="admin-prod-price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label htmlFor="admin-prod-cat">Category</label>
                    <select
                      id="admin-prod-cat"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: 10,
                        border: '1px solid var(--beige-outline)',
                        background: 'var(--beige-alt)',
                        fontFamily: 'var(--font-body)',
                        marginBottom: 16,
                      }}
                    >
                      {editableCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label htmlFor="admin-prod-desc">Description</label>
                <textarea
                  id="admin-prod-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />

                <button
                  type="submit"
                  className="btn btn-solid"
                  style={{ width: '100%' }}
                  disabled={status.state === 'saving' || status.state === 'deleting'}
                >
                  {status.state === 'saving' ? 'Saving Changes...' : 'Save Photo & Changes'}
                </button>
              </form>

              {status.message && (
                <p
                  style={{
                    marginTop: 12,
                    marginBottom: 0,
                    color: status.state === 'error' ? 'crimson' : 'var(--blue-main)',
                    fontWeight: 600,
                  }}
                >
                  {status.message}
                </p>
              )}

              <hr
                style={{
                  border: 'none',
                  borderTop: '1px solid var(--beige-outline)',
                  margin: '20px 0',
                }}
              />

              {!confirmingDelete ? (
                <button
                  type="button"
                  className="btn"
                  style={{
                    width: '100%',
                    borderColor: 'crimson',
                    color: 'crimson',
                  }}
                  onClick={() => setConfirmingDelete(true)}
                  disabled={status.state === 'saving' || status.state === 'deleting'}
                >
                  Delete Product
                </button>
              ) : (
                <div
                  style={{
                    background: '#fff5f5',
                    border: '1px solid #feb2b2',
                    borderRadius: 12,
                    padding: 14,
                  }}
                >
                  <p style={{ margin: '0 0 12px', color: 'crimson', fontWeight: 700, fontSize: '0.9rem' }}>
                    Permanently delete &ldquo;{item.title}&rdquo; and remove its photo?
                  </p>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      type="button"
                      className="btn"
                      autoFocus
                      style={{ flex: 1, padding: '10px 14px' }}
                      onClick={() => setConfirmingDelete(false)}
                      disabled={status.state === 'deleting'}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-solid"
                      style={{
                        flex: 1,
                        padding: '10px 14px',
                        background: 'crimson',
                        borderColor: 'crimson',
                      }}
                      onClick={handleConfirmDelete}
                      disabled={status.state === 'deleting'}
                    >
                      {status.state === 'deleting' ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
