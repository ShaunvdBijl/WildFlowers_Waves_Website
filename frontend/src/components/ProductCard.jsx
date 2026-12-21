import React from 'react';
import { Link } from 'react-router-dom';
import { resolveImageUrl, handleImageFallback } from '../services/api';

export default function ProductCard({ product }) {
  const rawImage = product.images && product.images.length > 0 ? product.images[0] : '';
  const productPath = `/product/${product.slug || product._id}`;

  return (
    <Link to={productPath} className="card product-card-compact">
      <div className="product-card-media-btn">
        <img
          src={resolveImageUrl(rawImage)}
          alt={product.name}
          onError={handleImageFallback}
        />
      </div>
      <div className="product-card-content">
        <h3 className="product-card-title">{product.name}</h3>
        <p className="product-card-desc">{product.shortDescription}</p>
        <div className="product-card-footer">
          <span className="product-card-price">
            {product.price !== undefined && product.price > 0 ? `R${product.price}` : 'Custom Quote'}
          </span>
          <span className="btn btn-solid product-card-action">Order</span>
        </div>
      </div>
    </Link>
  );
}
