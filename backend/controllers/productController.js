// Intended path: /backend/controllers/productController.js
const fs = require('fs');
const path = require('path');
const Product = require('../models/Product');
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

function sanitizeProductResponse(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.imageData;
  delete obj.imageMimeType;
  return obj;
}

// @desc    Get all products (supports optional ?category= filter)
// @route   GET /api/products
exports.getProducts = async (req, res) => {
  try {
    const filter = {};
    if (req.query.category) {
      filter.category = req.query.category;
    }
    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching products', error: error.message });
  }
};

// @desc    Get a single product by its Mongo _id or its slug
// @route   GET /api/products/:idOrSlug
exports.getProductByIdOrSlug = async (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const isValidObjectId = idOrSlug.match(/^[0-9a-fA-F]{24}$/);

    const product = isValidObjectId
      ? await Product.findById(idOrSlug)
      : await Product.findOne({ slug: idOrSlug });

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching product', error: error.message });
  }
};

// @desc    Create a new product (studio/admin use)
// @route   POST /api/products
exports.createProduct = async (req, res) => {
  try {
    const body = { ...req.body };

    if (!req.file && body.imageUrl && isFixedLocalMachinePath(body.imageUrl)) {
      return res.status(400).json({
        message:
          'Local computer file paths cannot be displayed in browsers or Docker. Please upload the image file.',
      });
    }

    if (req.file) {
      body.images = [req.file.relativeUrl];
      body.imageData = req.file.buffer;
      body.imageMimeType = req.file.mimetype;
    } else if (body.imageUrl) {
      body.images = [normalizeImageUrl(body.imageUrl)];
    }

    const product = new Product(body);
    const savedProduct = await product.save();
    res.status(201).json(sanitizeProductResponse(savedProduct));
  } catch (error) {
    res.status(400).json({ message: 'Error creating product', error: error.message });
  }
};

// @desc    Update an existing product (including replacing its photo)
// @route   PUT /api/products/:id
exports.updateProduct = async (req, res) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (!req.file && req.body.imageUrl && isFixedLocalMachinePath(req.body.imageUrl)) {
      return res.status(400).json({
        message:
          'Local computer file paths cannot be displayed in browsers or Docker. Please upload the image file.',
      });
    }

    const editableStringFields = [
      'name',
      'shortDescription',
      'detailedDescription',
      'woodType',
      'originStory',
      'careDetails',
      'category',
    ];
    for (const field of editableStringFields) {
      if (req.body[field] !== undefined && String(req.body[field]).trim() !== '') {
        existing[field] = String(req.body[field]).trim();
      }
    }

    if (req.body.price !== undefined && req.body.price !== '') {
      existing.price = Math.max(0, Number(req.body.price) || 0);
    }

    if (req.body.inStock !== undefined) {
      existing.inStock = req.body.inStock === true || req.body.inStock === 'true';
    }

    if (req.file) {
      const oldPrimary = existing.images?.[0];
      if (oldPrimary && oldPrimary !== req.file.relativeUrl) {
        removeUploadedFileIfLocal(oldPrimary);
      }
      existing.images = [req.file.relativeUrl, ...(existing.images || []).slice(1)];
      existing.imageData = req.file.buffer;
      existing.imageMimeType = req.file.mimetype;
    } else if (req.body.imageUrl !== undefined && String(req.body.imageUrl).trim() !== '') {
      const nextUrl = normalizeImageUrl(req.body.imageUrl);
      const oldPrimary = existing.images?.[0];
      if (oldPrimary && oldPrimary !== nextUrl) {
        removeUploadedFileIfLocal(oldPrimary);
      }
      existing.images = [nextUrl, ...(existing.images || []).slice(1)];
      existing.imageData = undefined;
      existing.imageMimeType = undefined;
    } else if (Array.isArray(req.body.images)) {
      existing.images = req.body.images.map(normalizeImageUrl).filter(Boolean);
    }

    const updatedProduct = await existing.save();
    res.json(sanitizeProductResponse(updatedProduct));
  } catch (error) {
    res.status(400).json({ message: 'Error updating product', error: error.message });
  }
};

// @desc    Delete a product
// @route   DELETE /api/products/:id
exports.deleteProduct = async (req, res) => {
  try {
    const deletedProduct = await Product.findByIdAndDelete(req.params.id);
    if (!deletedProduct) {
      return res.status(404).json({ message: 'Product not found' });
    }
    if (Array.isArray(deletedProduct.images)) {
      deletedProduct.images.forEach(removeUploadedFileIfLocal);
    }
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting product', error: error.message });
  }
};
