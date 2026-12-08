import {
  ArrowUpRight,
  Droplets,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import "./ProductCard.css";

function ProductCard({ product }) {
  const hasPrice = typeof product.price === "number";
  const productDetailsPath = `/products/${product.slug || product.id}`;
  const typeLabel =
    product.type === "own"
      ? "EMPEE AQUA"
      : product.type === "branded"
        ? "BRANDED PRODUCT"
        : null;

  return (
    <article className="product-card">
      <div className="product-image">
        {product.badge && (
          <span className="product-badge">
            <Sparkles size={13} aria-hidden="true" />
            {product.badge}
          </span>
        )}

        {product.image ? (
          <img src={product.image} alt={product.name} />
        ) : (
          <div className="product-placeholder">
            <Droplets size={65} strokeWidth={1.2} aria-hidden="true" />
            <span>PRODUCT IMAGE</span>
          </div>
        )}

        {typeLabel && (
          <span className="product-type">{typeLabel}</span>
        )}
      </div>

      <div className="product-info">
        {product.brand && (
          <span className="product-brand">{product.brand}</span>
        )}

        <h3>{product.name}</h3>

        {product.purificationTech && (
          <p className="product-tech">{product.purificationTech}</p>
        )}

        {product.description && (
          <p className="product-description">{product.description}</p>
        )}

        {product.features?.length > 0 && (
          <div className="product-features">
            {product.features.map((feature, index) => (
              <span key={`${feature}-${index}`}>{feature}</span>
            ))}
          </div>
        )}

        <div className="product-bottom">
          <div className="product-price">
            {hasPrice ? (
              <>
                <span>Starting from</span>
                <strong>
                  ₹{product.price.toLocaleString("en-IN")}
                </strong>
              </>
            ) : (
              <>
                <span>Pricing</span>
                <strong>Enquire for price</strong>
              </>
            )}
          </div>

          <div className="product-actions">
            <Link
              to={productDetailsPath}
              className="product-details-btn"
              aria-label={`View details for ${product.name}`}
            >
              View Details
            </Link>

            <Link
              to={`/book-demo?productId=${product.id}`}
              className="product-demo-btn"
              aria-label={`Book a demo for ${product.name}`}
            >
              Book a Demo
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default ProductCard;