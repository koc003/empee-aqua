import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, Droplets } from "lucide-react";
import "./Hero.css";

function Hero() {
  return (
    <section className="hero">
      <div className="hero-content">

        <div className="hero-tag">
          <Droplets size={15} />
          PURE WATER, BETTER LIVING
        </div>

        <h1>
          Pure Water.
          <br />
          <span>Healthy Living.</span>
          <br />
          Trusted Service.
        </h1>

        <p>
          Reliable water purification solutions for your home
          and business. Experience quality products and
          dedicated service backed by 17+ years of experience.
        </p>

        <div className="hero-buttons">
          <Link to="/products" className="primary-btn">
            Explore Products
            <ArrowRight size={18} />
          </Link>

          <Link to="/book-service" className="secondary-btn">
            Book a Service
          </Link>
        </div>

        <div className="hero-trust">
          <ShieldCheck size={20} />
          <span>17+ Years of Experience</span>
        </div>

      </div>

      <div className="hero-visual">
        <div className="hero-image-placeholder">
          <Droplets size={100} strokeWidth={1} />
          <span>YOUR WATER PURIFIER IMAGE</span>
        </div>

        <div className="experience-card">
          <strong>17+</strong>
          <span>Years of Trust</span>
        </div>
      </div>
    </section>
  );
}

export default Hero;