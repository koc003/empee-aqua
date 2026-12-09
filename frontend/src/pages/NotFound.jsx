import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Compass, Droplets, Wrench } from "lucide-react";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./NotFound.css";

function NotFound() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <Navbar />

      <main className="nf-page">
        <div className="nf-card">
          <div className="nf-icon">
            <Compass size={42} strokeWidth={1.6} aria-hidden="true" />
          </div>

          <span className="nf-code">404 • PAGE NOT FOUND</span>

          <h1>We couldn&apos;t find that page.</h1>

          <p>
            The link you opened may have moved or been mistyped. Jump back to
            the homepage, browse our RO models, or raise a service request
            below.
          </p>

          <div className="nf-actions">
            <Link to="/" className="nf-primary-btn">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to Home
            </Link>

            <Link to="/products" className="nf-secondary-btn">
              <Droplets size={16} aria-hidden="true" />
              Explore Products
            </Link>

            <Link to="/book-service" className="nf-secondary-btn">
              <Wrench size={16} aria-hidden="true" />
              Get a Service
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default NotFound;