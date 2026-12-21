// Intended path: /frontend/src/services/api.js
import axios from 'axios';

const getApiBaseUrl = () => {
  if (process.env.REACT_APP_API_URL) {
    return process.env.REACT_APP_API_URL.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:5000/api`;
  }
  return 'http://localhost:5000/api';
};

export const API_BASE_URL = getApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Clean branded SVG placeholder used when an image is missing or fails to load
export const FALLBACK_IMAGE_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">' +
      '<rect width="600" height="420" fill="#f3f0df"/>' +
      '<text x="300" y="198" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="#1351aa">Wildflowers &amp; Waves</text>' +
      '<text x="300" y="230" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#838383">Handcrafted Studio Piece</text>' +
    '</svg>'
  );

export const isLocalMachinePath = (value) => {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  return (
    /^[a-zA-Z]:[/\\]/.test(trimmed) ||
    /^file:\/\//i.test(trimmed) ||
    /^\\\\/.test(trimmed) ||
    /^\/(?:Users|home|var|tmp|mnt)\//i.test(trimmed)
  );
};

/**
 * Resolves stored non-fixed relative paths (e.g. `/uploads/photo.jpg`) dynamically
 * against the active backend API base URL so images load properly in local dev,
 * inside Docker Compose, and in deployed environments.
 */
export const resolveImageUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return FALLBACK_IMAGE_URL;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === '/placeholder.jpg' || isLocalMachinePath(trimmed)) {
    return FALLBACK_IMAGE_URL;
  }

  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // Normalize any path referencing `uploads/<filename>` (even legacy localhost URLs)
  // to the dynamic `/api/uploads/<filename>` endpoint on the active backend.
  const normalizedSlashes = trimmed.replace(/\\/g, '/');
  const uploadsMatch = normalizedSlashes.match(/(?:^|\/)uploads\/([^/?#]+)$/i);
  if (uploadsMatch) {
    return `${API_BASE_URL}/uploads/${encodeURIComponent(decodeURIComponent(uploadsMatch[1]))}`;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  return `${API_BASE_URL}/${trimmed}`;
};

export const handleImageFallback = (e) => {
  if (e.currentTarget.src !== FALLBACK_IMAGE_URL) {
    e.currentTarget.src = FALLBACK_IMAGE_URL;
  }
};

export const getProducts = (category) =>
  api.get('/products', { params: category ? { category } : {} }).then((res) => res.data);

export const getProductById = (idOrSlug) =>
  api.get(`/products/${idOrSlug}`).then((res) => res.data);

export const getGalleryItems = (category) =>
  api.get('/gallery', { params: category ? { category } : {} }).then((res) => res.data);

export const submitContactForm = (formData) =>
  api.post('/contact', formData).then((res) => res.data);

// ---------- Auth helper ----------
const authHeaders = (idToken) => ({ headers: { Authorization: `Bearer ${idToken}` } });

// ---------- Users ----------
export const syncUserProfile = (idToken, extra = {}) =>
  api.post('/users/sync', extra, authHeaders(idToken)).then((res) => res.data);

export const getMyProfile = (idToken) =>
  api.get('/users/me', authHeaders(idToken)).then((res) => res.data);

// ---------- Client orders ----------
export const getMyOrders = (idToken) =>
  api.get('/orders/me', authHeaders(idToken)).then((res) => res.data);

export const createOrder = (idToken, orderData) =>
  api.post('/orders', orderData, authHeaders(idToken)).then((res) => res.data);

// ---------- Admin: orders ----------
export const getAllOrdersAdmin = (idToken, status) =>
  api
    .get('/admin/orders', { ...authHeaders(idToken), params: status ? { status } : {} })
    .then((res) => res.data);

export const updateOrderStatus = (idToken, orderId, status) =>
  api
    .patch(`/admin/orders/${orderId}/status`, { status }, authHeaders(idToken))
    .then((res) => res.data);

// ---------- Admin: gallery ----------
export const createGalleryItem = (idToken, galleryData) =>
  api.post('/admin/gallery', galleryData, authHeaders(idToken)).then((res) => res.data);

export const updateGalleryItem = (idToken, itemId, galleryData) =>
  api.put(`/admin/gallery/${itemId}`, galleryData, authHeaders(idToken)).then((res) => res.data);

export const deleteGalleryItem = (idToken, itemId) =>
  api.delete(`/admin/gallery/${itemId}`, authHeaders(idToken)).then((res) => res.data);

export const getAdminGalleryItems = (idToken) =>
  api.get('/admin/gallery', authHeaders(idToken)).then((res) => res.data);

// ---------- Admin: products ----------
export const updateProductAdmin = (idToken, productId, productData) =>
  api.put(`/products/${productId}`, productData, authHeaders(idToken)).then((res) => res.data);

export const deleteProductAdmin = (idToken, productId) =>
  api.delete(`/products/${productId}`, authHeaders(idToken)).then((res) => res.data);

export default api;
