// Intended path: /backend/routes/adminGallery.js
const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const requireRole = require('../middleware/role');
const { parseImageUpload } = require('../middleware/upload');
const {
  createGalleryItem,
  updateGalleryItem,
  getGalleryItems,
  deleteGalleryItem,
} = require('../controllers/adminGalleryController');

router.post('/gallery', requireAuth, requireRole('admin'), parseImageUpload('image'), createGalleryItem);
router.put('/gallery/:id', requireAuth, requireRole('admin'), parseImageUpload('image'), updateGalleryItem);
router.get('/gallery', requireAuth, requireRole('admin'), getGalleryItems);
router.delete('/gallery/:id', requireAuth, requireRole('admin'), deleteGalleryItem);

module.exports = router;
