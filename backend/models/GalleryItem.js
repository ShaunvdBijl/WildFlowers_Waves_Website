// Intended path: /backend/models/GalleryItem.js
const mongoose = require('mongoose');

const galleryItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    imageUrl: {
      type: String,
      required: true,
    },
    imageData: {
      type: Buffer,
      select: false,
    },
    imageMimeType: {
      type: String,
      select: false,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      min: 0,
      default: 0,
    },
    category: {
      type: String,
      enum: ['Woodworking', 'Woodcarving', 'Home Decor', 'Accessories', 'Other'],
      default: 'Other',
    },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

module.exports = mongoose.model('GalleryItem', galleryItemSchema);
