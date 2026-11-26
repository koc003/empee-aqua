
import { Droplets, Menu, ArrowUpRight } from "lucide-react";
import "./Navbar.css";

function Navbar() {
  return (
    <header className="navbar">
      <a href="/" className="brand">
        <div className="brand-icon">
          <Droplets size={25} />
        </div>

        <div className="brand-text">
          <span>EMPEE AQUA</span>
          <small>WATER TREATMENT</small>
        </div>
      </a>

      <nav className="nav-links">
        <a href="/">Home</a>
        <a href="#domestic">Domestic RO</a>
        <a href="#commercial">Commercial RO</a>
        <a href="#about">About Us</a>
      </nav>

      <div className="nav-actions">
        <a href="/login" className="login-link">
          Sign In
        </a>

        <a href="#contact" className="service-btn">
          Get a Service
          <ArrowUpRight size={16} />
        </a>
      </div>

      <button className="mobile-menu" aria-label="Open menu">
        <Menu size={25} />
      </button>
    </header>
  );
}

export default Navbar;
