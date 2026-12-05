
import {
  ArrowUpRight,
  Droplets,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";

function ProductCard({ product }) {
  return (
    <article className="product-card">
      <div className="product-image">
        <span className="product-badge">
          <Sparkles size={13} />
          {product.badge}
        </span>

        {product.image ? (
          <img src={product.image} alt={product.name} />
        ) : (
          <div className="product-placeholder">
            <Droplets size={65} strokeWidth={1.2} />
            <span>PRODUCT IMAGE</span>
          </div>
        )}

        <span className="product-type">
          {product.type === "own"
            ? "EMPEE AQUA"
            : "BRANDED PRODUCT"}
        </span>
      </div>

      <div className="product-info">
        <span className="product-brand">{product.brand}</span>

        <h3>{product.name}</h3>

        <p>{product.description}</p>

        <div className="product-features">
          {product.features.map((feature) => (
            <span key={feature}>{feature}</span>
          ))}
        </div>

        <div className="product-bottom">
          <div className="product-price">
            {product.price !== null ? (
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

          <Link
            to={`/book-demo?productId=${product.id}`}
            className="product-enquire"
            aria-label={`Book a demo for ${product.name}`}
          >
            <ArrowUpRight size={19} />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default ProductCard;
