
import {
  ArrowRight,
  Droplets,
  MessageCircle,
} from "lucide-react";

import { domesticProducts } from "../../data/domesticProducts";
import ProductCard from "../products/ProductCard";
import "./DomesticProducts.css";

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

        <a href="/#contact">
          Talk to our team
          <ArrowRight size={17} />
        </a>
      </div>
    </section>
  );
}

export default DomesticProducts;
