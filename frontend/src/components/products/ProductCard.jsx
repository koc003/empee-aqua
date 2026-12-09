import {
  ArrowUpRight,
  Ban,
  Droplets,
  Factory,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import "./ProductCard.css";

function ProductCard({ product, isCurrentUpgradeModel = false }) {
  const isCommercial = product.category === "commercial";
  const hasPrice = typeof product.price === "number";
  const productDetailsPath = `/products/${product.slug || product.id}`;

  const typeLabel = isCommercial
    ? product.type === "custom"
      ? "CUSTOM LPH"
      : "COMMERCIAL"
    : product.type === "own"
      ? "EMPEE AQUA"
      : product.type === "branded"
        ? "BRANDED PRODUCT"
        : null;

  return (
    <article
      className={`product-card ${
        isCurrentUpgradeModel ? "product-card-current" : ""
      }`}
    >
      <div className="product-image">
        {isCurrentUpgradeModel ? (
          <span className="product-badge product-badge-current">
            Current Model
          </span>
        ) : (
          product.badge && (
            <span className="product-badge">
              <Sparkles size={13} aria-hidden="true" />
              {product.badge}
            </span>
          )
        )}

        {product.image ? (
          <img src={product.image} alt={product.name} />
        ) : (
          <div className="product-placeholder">
            {isCommercial ? (
              <Factory size={62} strokeWidth={1.2} aria-hidden="true" />
            ) : (
              <Droplets size={65} strokeWidth={1.2} aria-hidden="true" />
            )}
            <span>{isCommercial ? "PLANT IMAGE" : "PRODUCT IMAGE"}</span>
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
                <strong>
                  {isCommercial ? "Custom quotation" : "Enquire for price"}
                </strong>
              </>
            )}
          </div>

          <div
            className={`product-actions ${
              isCommercial ? "product-actions-commercial" : ""
            }`}
          >
            <Link
              to={productDetailsPath}
              className="product-details-btn"
              aria-label={`View details for ${product.name}`}
            >
              View Details
            </Link>

            {isCurrentUpgradeModel ? (
              <button
                type="button"
                className="product-demo-btn product-btn-blocked"
                disabled
                title="You are currently upgrading from this model"
              >
                <Ban size={14} aria-hidden="true" />
                Current Model
              </button>
            ) : isCommercial ? (
              <Link
                to={`/request-quote?type=commercial&productId=${product.id}`}
                className="product-demo-btn"
                aria-label={`Request a quote for ${product.name}`}
              >
                Request a Quote
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            ) : (
              <Link
                to={`/book-now?productId=${product.id}`}
                className="product-demo-btn"
                aria-label={`Book ${product.name} now`}
              >
                Book Now
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default ProductCard;