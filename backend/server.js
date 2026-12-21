// Intended path: /backend/server.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');
const GalleryItem = require('./models/GalleryItem');
const Product = require('./models/Product');
const { getUploadsDir } = require('./middleware/upload');

const productRoutes = require('./routes/products');
const galleryRoutes = require('./routes/gallery');
const contactRoutes = require('./routes/contact');
const userRoutes = require('./routes/users');
const orderRoutes = require('./routes/orders');
const adminOrderRoutes = require('./routes/adminOrders');
const adminGalleryRoutes = require('./routes/adminGallery');

const app = express();
const uploadsDir = getUploadsDir();

// Connect to MongoDB
connectDB();

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : '*',
  })
);
app.use(express.json({ limit: '15mb' }));
app.use(morgan('dev'));

// Serve uploaded images via relative non-fixed paths (/uploads/... and /api/uploads/...)
app.use('/uploads', express.static(uploadsDir));
app.use('/api/uploads', express.static(uploadsDir));

// Fallback handler: if a container disk was reset, re-hydrate the image file from MongoDB
app.get(['/uploads/:filename', '/api/uploads/:filename'], async (req, res, next) => {
  try {
    const safeFilename = path.basename(req.params.filename || '');
    if (!safeFilename) return next();

    const relativeUrl = `/uploads/${safeFilename}`;
    let item = await GalleryItem.findOne({ imageUrl: relativeUrl }).select('+imageData +imageMimeType');
    if (!item || !item.imageData) {
      item = await Product.findOne({ images: relativeUrl }).select('+imageData +imageMimeType');
    }

    if (!item || !item.imageData) {
      return res.status(404).json({ message: 'Image not found' });
    }

    // Re-cache onto local/Docker disk for subsequent static reads
    const diskPath = path.join(uploadsDir, safeFilename);
    fs.writeFile(diskPath, item.imageData, () => {});

    res.setHeader('Content-Type', item.imageMimeType || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(item.imageData);
  } catch (err) {
    return next(err);
  }
});

// Routes
app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'wildflowers-waves-backend' });
});
app.use('/api/products', productRoutes);
app.use('/api/gallery', galleryRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/users', userRoutes);
app.use('/api/orders', orderRoutes);
// Both admin route files are mounted under /api/admin - each file defines its
// own sub-paths (e.g. /orders, /gallery), and both apply requireRole('admin') internally.
app.use('/api/admin', adminOrderRoutes);
app.use('/api/admin', adminGalleryRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'wildflowers-waves-backend' });
});

// Fallback 404
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Wildflowers & Waves backend running on port ${PORT}`);
  });
}

module.exports = app;
