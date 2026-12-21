import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getGalleryItems, getProducts } from '../services/api';
import GalleryCarousel from '../components/GalleryCarousel';

export default function HomePage() {
  const [carouselItems, setCarouselItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getGalleryItems().catch((err) => {
        console.error('Failed to load gallery items', err);
        return [];
      }),
      getProducts().catch((err) => {
        console.error('Failed to load products', err);
        return [];
      }),
    ])
      .then(([galleryData, productData]) => {
        const mappedGallery = (galleryData || []).map((item) => ({
          _id: item._id,
          title: item.title,
          imageUrl: item.imageUrl,
          description: item.description,
          category: item.category,
          price: item.price || 0,
          sourceType: 'gallery',
        }));

        const mappedProducts = (productData || []).map((prod) => ({
          _id: prod._id,
          slug: prod.slug,
          title: prod.name,
          imageUrl: prod.images?.[0] || '',
          description: prod.shortDescription,
          category: prod.category,
          price: prod.price || 0,
          sourceType: 'product',
        }));

        setCarouselItems([...mappedGallery, ...mappedProducts]);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="section" style={{ paddingTop: 96, paddingBottom: 96 }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <h1 style={{ fontSize: '3.5rem' }}>Wildflowers &amp; Waves</h1>
          <p style={{ fontSize: '1.2rem', maxWidth: 600, margin: '0 auto 32px' }}>
            Handmade, sustainable woodworking and woodcarving from Saint Helena Bay - designed with
            a zero-waste policy and a love for the coast.
          </p>
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/gallery" className="btn btn-solid">
              Shop the Gallery
            </Link>
            <Link to="/about" className="btn">
              Our Story
            </Link>
          </div>
        </div>
      </section>

      {/* Featured gallery carousel */}
      <section className="section section-dark">
        <div className="container">
          <h2 style={{ marginBottom: 32, textAlign: 'center' }}>Featured Pieces</h2>
          {loading ? (
            <p style={{ textAlign: 'center' }}>Loading gallery...</p>
          ) : carouselItems.length === 0 ? (
            <p style={{ textAlign: 'center' }}>Gallery photos coming soon - check back shortly.</p>
          ) : (
            <GalleryCarousel items={carouselItems} />
          )}
        </div>
      </section>

      {/* Intro blurb */}
      <section className="section">
        <div className="container" style={{ maxWidth: 800, textAlign: 'center' }}>
          <h2>Sustainable, Eco-Friendly Design</h2>
          <p>
            We specialise in handmade artisan products, sold to locals and visitors at markets,
            festivals, and through local shops along the Western Cape coast.
          </p>
        </div>
      </section>
    </div>
  );
}
