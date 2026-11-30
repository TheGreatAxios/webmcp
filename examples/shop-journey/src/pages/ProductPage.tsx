import { useState } from "react";
import { Link, useParams } from "react-router";
import { findProduct } from "../data/catalog";
import { ObjectIllustration } from "../components/ObjectIllustration";
import { useStore } from "../state/store";

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart } = useStore();
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const product = slug ? findProduct(slug) : undefined;

  if (!product) {
    return (
      <div className="empty-state">
        <p className="eyebrow">Archive Notice</p>
        <h1 className="display-empty">Object not found in the current edition.</h1>
        <Link to="/" className="btn btn-secondary">
          Return to Objects
        </Link>
      </div>
    );
  }

  const handleAdd = () => {
    addToCart(product.slug, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  return (
    <div className="product-page">
      <div className="breadcrumb-row">
        <Link to="/" className="text-link">
          ← All Objects
        </Link>
        <span className="mono muted-copy">{product.edition}</span>
      </div>

      <div className="product-layout">
        <div className="product-plate-large">
          <div className="plate-meta mono">
            <span>{product.sku}</span>
            <span>{product.origin}</span>
          </div>
          <div className="plate-figure-large">
            <ObjectIllustration slug={product.slug} className="plate-svg-large" />
          </div>
        </div>

        <div className="product-info">
          <p className="eyebrow">{product.category}</p>
          <div className="product-title-row">
            <h1 className="product-title">{product.name}</h1>
            <span className="product-price-large mono">${product.priceUsd}</span>
          </div>

          <p className="product-summary">{product.summary}</p>
          <p className="product-provenance">{product.provenance}</p>

          <div className="product-purchase-row">
            <div className="qty-stepper" aria-label="Quantity">
              <button
                type="button"
                className="qty-btn"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span className="qty-value mono">{quantity}</span>
              <button
                type="button"
                className="qty-btn"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              >
                +
              </button>
            </div>

            <button type="button" className="btn btn-primary" onClick={handleAdd}>
              {addedFeedback ? "Added to Bag" : `Add to Bag · $${product.priceUsd * quantity}`}
            </button>
            <Link to="/cart" className="btn btn-secondary">
              View Bag
            </Link>
          </div>

          <dl className="spec-list">
            <div className="spec-row">
              <dt>SKU</dt>
              <dd className="mono">{product.sku}</dd>
            </div>
            <div className="spec-row">
              <dt>Material</dt>
              <dd>{product.material}</dd>
            </div>
            <div className="spec-row">
              <dt>Origin</dt>
              <dd>{product.origin}</dd>
            </div>
            <div className="spec-row">
              <dt>Dimensions</dt>
              <dd className="mono">{product.dimensions}</dd>
            </div>
            <div className="spec-row">
              <dt>Weight</dt>
              <dd className="mono">{product.weight}</dd>
            </div>
            <div className="spec-row">
              <dt>Care</dt>
              <dd>{product.care}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
