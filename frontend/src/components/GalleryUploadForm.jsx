// Intended path: /frontend/src/components/GalleryUploadForm.jsx
import React, { useEffect, useRef, useState } from 'react';
import {
  createGalleryItem,
  updateGalleryItem,
  resolveImageUrl,
  handleImageFallback,
  isLocalMachinePath,
} from '../services/api';

const categories = ['Woodworking', 'Woodcarving', 'Home Decor', 'Accessories', 'Other'];

const initialForm = {
  title: '',
  imageUrl: '',
  price: '',
  description: '',
  category: 'Woodworking',
};

export default function GalleryUploadForm({
  idToken,
  editingItem = null,
  onItemCreated,
  onItemUpdated,
  onCancelEdit,
}) {
  const [form, setForm] = useState(initialForm);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [status, setStatus] = useState({ state: 'idle', message: '' });
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (editingItem) {
      setForm({
        title: editingItem.title || '',
        imageUrl: isLocalMachinePath(editingItem.imageUrl) ? '' : editingItem.imageUrl || '',
        price:
          editingItem.price !== undefined && editingItem.price !== null
            ? String(editingItem.price)
            : '',
        description: editingItem.description || '',
        category: editingItem.category || 'Woodworking',
      });
      setSelectedFile(null);
      setPreviewUrl('');
      setStatus({ state: 'idle', message: '' });
      if (fileInputRef.current) fileInputRef.current.value = '';
    } else {
      setForm(initialForm);
      setSelectedFile(null);
      setPreviewUrl('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [editingItem]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    setStatus({ state: 'idle', message: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedFile && isLocalMachinePath(form.imageUrl)) {
      setStatus({
        state: 'error',
        message:
          'Local computer paths (like C:\\...) cannot be read by browsers or Docker. Please select the photo file using "Upload Photo" below.',
      });
      return;
    }

    if (!selectedFile && !form.imageUrl.trim()) {
      setStatus({
        state: 'error',
        message: 'Please select a photo file to upload (or enter a valid hosted/relative URL).',
      });
      return;
    }

    setStatus({ state: 'submitting', message: '' });

    try {
      const payload = new FormData();
      payload.append('title', form.title.trim());
      payload.append('description', form.description);
      payload.append('category', form.category);
      payload.append('price', form.price !== '' ? form.price : '0');

      if (selectedFile) {
        payload.append('image', selectedFile);
      } else if (form.imageUrl.trim()) {
        payload.append('imageUrl', form.imageUrl.trim());
      }

      if (editingItem?._id) {
        const updated = await updateGalleryItem(idToken, editingItem._id, payload);
        setStatus({ state: 'success', message: 'Gallery item updated successfully.' });
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        onItemUpdated?.(updated);
      } else {
        const created = await createGalleryItem(idToken, payload);
        setStatus({ state: 'success', message: 'Gallery item uploaded and added to gallery.' });
        setForm(initialForm);
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        onItemCreated?.(created);
      }
    } catch (err) {
      setStatus({
        state: 'error',
        message: err.response?.data?.message || 'Failed to save gallery item.',
      });
    }
  };

  const activePreviewSrc =
    previewUrl || (form.imageUrl && !isLocalMachinePath(form.imageUrl) ? resolveImageUrl(form.imageUrl) : '');

  return (
    <form onSubmit={handleSubmit} className="card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h3 style={{ margin: 0 }}>{editingItem ? 'Edit Gallery Item' : 'Add Gallery Item'}</h3>
        {editingItem && (
          <button
            type="button"
            className="btn"
            style={{ padding: '6px 14px', fontSize: '0.85rem' }}
            onClick={onCancelEdit}
          >
            Cancel Edit
          </button>
        )}
      </div>

      <label htmlFor="title">Title</label>
      <input id="title" name="title" value={form.title} onChange={handleChange} required />

      <label htmlFor="fileUpload">Upload Photo</label>
      <input
        ref={fileInputRef}
        id="fileUpload"
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
      />
      {selectedFile && (
        <p style={{ fontSize: '0.85rem', color: 'var(--blue-main)', marginTop: -8, marginBottom: 12 }}>
          Selected file: <strong>{selectedFile.name}</strong> ({Math.round(selectedFile.size / 1024)} KB)
        </p>
      )}

      {activePreviewSrc && (
        <div style={{ marginBottom: 16 }}>
          <span style={{ display: 'block', fontSize: '0.82rem', color: 'var(--grey-silver)', marginBottom: 6 }}>
            Photo Preview
          </span>
          <img
            src={activePreviewSrc}
            alt={form.title || 'Preview'}
            onError={handleImageFallback}
            style={{
              width: '100%',
              maxHeight: 220,
              objectFit: 'cover',
              borderRadius: 12,
              border: '1px solid var(--beige-outline)',
            }}
          />
        </div>
      )}

      <label htmlFor="imageUrl">Or Hosted / Relative Image URL (optional)</label>
      <input
        id="imageUrl"
        name="imageUrl"
        placeholder="/uploads/... or https://..."
        value={form.imageUrl}
        onChange={handleChange}
      />

      <label htmlFor="price">Price in Rand (R)</label>
      <input
        id="price"
        name="price"
        type="number"
        min="0"
        step="0.01"
        placeholder="e.g. 450 (leave 0 for price on request)"
        value={form.price}
        onChange={handleChange}
      />

      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        name="description"
        rows={3}
        value={form.description}
        onChange={handleChange}
      />

      <label htmlFor="category">Category</label>
      <select
        id="category"
        name="category"
        value={form.category}
        onChange={handleChange}
        style={{
          width: '100%',
          padding: '12px 16px',
          borderRadius: 10,
          border: '1px solid var(--beige-outline)',
          background: 'var(--beige-alt)',
          fontFamily: 'var(--font-body)',
          marginBottom: 16,
        }}
      >
        {categories.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </select>

      <button type="submit" className="btn btn-solid" disabled={status.state === 'submitting'}>
        {status.state === 'submitting'
          ? 'Saving...'
          : editingItem
          ? 'Update Gallery Item'
          : 'Save to Gallery'}
      </button>

      {status.message && (
        <p style={{ marginTop: 12, color: status.state === 'error' ? 'crimson' : 'var(--blue-main)' }}>
          {status.message}
        </p>
      )}
    </form>
  );
}
