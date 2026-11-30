import { useState } from "react";
import { Link } from "react-router";
import { CATEGORIES, filterCatalog, type ProductCategory } from "../data/catalog";
import { ObjectIllustration } from "../components/ObjectIllustration";
import { useStore } from "../state/store";

export function CatalogPage() {
  const {
    searchQuery,
    selectedCategory,
    setSearchQuery,
    setSelectedCategory,
    addToCart,
  } = useStore();
  const [recentlyAdded, setRecentlyAdded] = useState<string | null>(null);

  const products = filterCatalog(searchQuery, selectedCategory);

  const handleQuickAdd = (slug: string) => {
    addToCart(slug, 1);
    setRecentlyAdded(slug);
    setTimeout(() => {
      setRecentlyAdded((current) => (current === slug ? null : current));
    }, 1600);
  };

  return (
    <div className="catalog-page">
      <section className="editorial-intro">
        <p className="eyebrow">Autumn / Winter Edition</p>
        <h1 className="display-title">Quiet instruments for the study and table.</h1>
        <p className="intro-lede">
          Small-batch vessels, drafting tools, and architectural lighting fabricated in raw iron,
          turned cypress, Shigaraki clay, and unbleached flax.
        </p>
      </section>

      <section className="filter-bar" aria-label="Filter objects">
        <div className="category-tabs" role="tablist" aria-label="Object categories">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                className={`category-tab${active ? " is-active" : ""}`}
                onClick={() => setSelectedCategory(category as "All" | ProductCategory)}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="search-wrap">
          <label htmlFor="catalog-search" className="sr-only">
            Search objects
          </label>
          <input
            id="catalog-search"
            type="search"
            className="search-input"
            placeholder="Filter by material, origin, or SKU"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>
      </section>

      {products.length === 0 ? (
        <div className="empty-state">
          <p className="display-empty">No objects match your current selection.</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategory("All");
            }}
          >
            Reset Archive View
          </button>
        </div>
      ) : (
        <section className="catalog-grid" aria-label="Objects archive">
          {products.map((product) => {
            const isAdded = recentlyAdded === product.slug;
            return (
              <article key={product.slug} className="object-card">
                <Link to={`/product/${product.slug}`} className="object-plate">
                  <div className="plate-meta mono">
                    <span>{product.sku}</span>
                    <span>{product.category}</span>
                  </div>
                  <div className="plate-figure">
                    <ObjectIllustration slug={product.slug} className="plate-svg" />
                  </div>
                </Link>

                <div className="object-details">
                  <div className="object-header-row">
                    <h2 className="object-name">
                      <Link to={`/product/${product.slug}`}>{product.name}</Link>
                    </h2>
                    <span className="object-price mono">${product.priceUsd}</span>
                  </div>
                  <p className="object-material">{product.material}</p>
                  <div className="object-actions">
                    <Link to={`/product/${product.slug}`} className="text-link">
                      View plate
                    </Link>
                    <button
                      type="button"
                      className={`card-add-btn${isAdded ? " is-added" : ""}`}
                      onClick={() => handleQuickAdd(product.slug)}
                    >
                      {isAdded ? "Added to bag" : "Add to bag"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
