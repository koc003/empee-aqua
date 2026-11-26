
import {
  ArrowRight,
  ArrowUpRight,
  Droplets,
  MessageCircle,
  Sparkles,
} from "lucide-react";

import { domesticProducts } from "../data/domesticProducts";
import "./DomesticProducts.css";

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

        <span className="product-brand">
          {product.brand}
        </span>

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

          <a
            href="#contact"
            className="product-enquire"
            aria-label={`Enquire about ${product.name}`}
          >
            <ArrowUpRight size={19} />
          </a>

        </div>
      </div>
    </article>
  );
}

function DomesticProducts() {
  return (
    <section className="domestic-section" id="domestic">

      <div className="section-heading">

        <div className="section-tag">
          <Droplets size={15} />
          OUR PRODUCT COLLECTION
        </div>

        <h2>
          Find the Right RO for
          <span> Your Home.</span>
        </h2>

        <p>
          Explore our range of domestic water purifiers,
          thoughtfully selected to bring reliable water
          purification solutions to your home.
        </p>

      </div>

      <div className="product-grid">
        {domesticProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
          />
        ))}
      </div>

      <div className="catalogue-footer">
        <div>
          <MessageCircle size={21} />
          <span>Need help choosing the right RO?</span>
        </div>

        <a href="#contact">
          Talk to our team
          <ArrowRight size={17} />
        </a>
      </div>

    </section>
  );
}

export default DomesticProducts;
