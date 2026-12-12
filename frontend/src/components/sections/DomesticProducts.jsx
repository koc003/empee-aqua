import { Link } from "react-router-dom";
import {
  ArrowRight,
  Droplets,
  MessageCircle,
} from "lucide-react";

import { useSiteData } from "../../context/useSiteData";
import ProductCard from "../products/ProductCard";
import "./DomesticProducts.css";

function DomesticProducts() {
  const { domesticProducts } = useSiteData();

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
            key={product.slug || product.id}
            product={product}
          />
        ))}
      </div>

      <div className="catalogue-footer">
        <div>
          <MessageCircle size={21} />
          <span>Need help choosing the right RO?</span>
        </div>

        <div className="catalogue-footer-actions">
          <a href="/#contact" className="catalogue-contact-link">
            Talk to our team
          </a>

          <Link
            to="/products?category=domestic"
            className="catalogue-all-btn"
          >
            View All Domestic Models
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default DomesticProducts;