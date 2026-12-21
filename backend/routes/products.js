// Intended path: /backend/routes/products.js
const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const requireRole = require('../middleware/role');
const { parseImageUpload } = require('../middleware/upload');
const {
  getProducts,
  getProductByIdOrSlug,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');

router.get('/', getProducts);
router.get('/:idOrSlug', getProductByIdOrSlug);
router.post('/', requireAuth, requireRole('admin'), parseImageUpload('image'), createProduct);
router.put('/:id', requireAuth, requireRole('admin'), parseImageUpload('image'), updateProduct);
router.delete('/:id', requireAuth, requireRole('admin'), deleteProduct);

module.exports = router;
