// Intended path: /backend/controllers/adminGalleryController.js
const fs = require('fs');
const path = require('path');
const GalleryItem = require('../models/GalleryItem');
const { getUploadsDir } = require('../middleware/upload');

function isFixedLocalMachinePath(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  return (
    /^[a-zA-Z]:[/\\]/.test(trimmed) ||
    /^file:\/\//i.test(trimmed) ||
    /^\\\\/.test(trimmed) ||
    /^\/(?:Users|home|var|tmp|mnt|c|d)\//i.test(trimmed)
  );
}

function normalizeImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // Convert any URL pointing to an /uploads/<file> path into a non-fixed relative path
  const uploadsMatch = trimmed.replace(/\\/g, '/').match(/(?:^|\/)uploads\/([^/?#]+)$/i);
  if (uploadsMatch) {
    return `/uploads/${path.basename(uploadsMatch[1])}`;
  }

  return trimmed;
}

function removeUploadedFileIfLocal(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) return;
  const filename = path.basename(imageUrl);
  if (!filename || filename === '.gitkeep') return;
  const targetPath = path.join(getUploadsDir(), filename);
  fs.unlink(targetPath, () => {});
}

function sanitizeGalleryResponse(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.imageData;
  delete obj.imageMimeType;
  return obj;
}

// @desc    Save a new gallery item (accepts multipart file upload or relative/hosted imageUrl)
// @route   POST /api/admin/gallery
// @access  Private (admin only)
exports.createGalleryItem = async (req, res) => {
  try {
    const { title, description, category, price } = req.body;
    let resolvedUrl = req.file ? req.file.relativeUrl : normalizeImageUrl(req.body.imageUrl);

    if (!req.file && isFixedLocalMachinePath(req.body.imageUrl)) {
      return res.status(400).json({
        message:
          'Local computer file paths cannot be displayed in browsers or Docker. Please select the photo file using the file picker.',
      });
    }

    if (!title || !resolvedUrl) {
      return res.status(400).json({ message: 'A title and an uploaded photo (or valid image URL) are required.' });
    }

    const parsedPrice = price !== undefined && price !== '' ? Math.max(0, Number(price) || 0) : 0;

    const payload = {
      title: title.trim(),
      imageUrl: resolvedUrl,
      description: description || '',
      category: category || 'Woodworking',
      price: parsedPrice,
    };

    if (req.file) {
      payload.imageData = req.file.buffer;
      payload.imageMimeType = req.file.mimetype;
    }

    const item = await GalleryItem.create(payload);
    res.status(201).json(sanitizeGalleryResponse(item));
  } catch (error) {
    res.status(400).json({ message: 'Error saving gallery item', error: error.message });
  }
};

// @desc    Update an existing gallery item (including replacing its photo)
// @route   PUT /api/admin/gallery/:id
// @access  Private (admin only)
exports.updateGalleryItem = async (req, res) => {
  try {
    const existing = await GalleryItem.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Gallery item not found' });
    }

    if (!req.file && req.body.imageUrl && isFixedLocalMachinePath(req.body.imageUrl)) {
      return res.status(400).json({
        message:
          'Local computer file paths cannot be displayed in browsers or Docker. Please select the photo file using the file picker.',
      });
    }

    if (req.body.title !== undefined && req.body.title.trim()) {
      existing.title = req.body.title.trim();
    }
    if (req.body.description !== undefined) {
      existing.description = req.body.description;
    }
    if (req.body.category !== undefined) {
      existing.category = req.body.category;
    }
    if (req.body.price !== undefined && req.body.price !== '') {
      existing.price = Math.max(0, Number(req.body.price) || 0);
    }

    if (req.file) {
      if (existing.imageUrl && existing.imageUrl !== req.file.relativeUrl) {
        removeUploadedFileIfLocal(existing.imageUrl);
      }
      existing.imageUrl = req.file.relativeUrl;
      existing.imageData = req.file.buffer;
      existing.imageMimeType = req.file.mimetype;
    } else if (req.body.imageUrl !== undefined && req.body.imageUrl.trim()) {
      const nextUrl = normalizeImageUrl(req.body.imageUrl);
      if (nextUrl !== existing.imageUrl) {
        removeUploadedFileIfLocal(existing.imageUrl);
        existing.imageUrl = nextUrl;
        existing.imageData = undefined;
        existing.imageMimeType = undefined;
      }
    }

    const saved = await existing.save();
    res.json(sanitizeGalleryResponse(saved));
  } catch (error) {
    res.status(400).json({ message: 'Error updating gallery item', error: error.message });
  }
};

// @desc    List all gallery items (admin view, includes management metadata)
// @route   GET /api/admin/gallery
// @access  Private (admin only)
exports.getGalleryItems = async (req, res) => {
  try {
    const items = await GalleryItem.find().sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching gallery items', error: error.message });
  }
};

// @desc    Remove a gallery item
// @route   DELETE /api/admin/gallery/:id
// @access  Private (admin only)
exports.deleteGalleryItem = async (req, res) => {
  try {
    const deleted = await GalleryItem.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Gallery item not found' });
    removeUploadedFileIfLocal(deleted.imageUrl);
    res.json({ message: 'Gallery item deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting gallery item', error: error.message });
  }
};
