
import { useState, useEffect, useRef } from "react";
import { Droplets, Menu, X, ArrowUpRight } from "lucide-react";
import "./Navbar.css";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        closeMenu();
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <header className="navbar" ref={menuRef}>
      <a href="/" className="brand" onClick={closeMenu}>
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
        <a href="/#domestic">Domestic RO</a>
        <a href="/#commercial">Commercial RO</a>
        <a href="/#about">About Us</a>
      </nav>

      <div className="nav-actions">
        <a href="/login" className="login-link">Sign In</a>
        <a href="/#contact" className="service-btn">
          Get a Service <ArrowUpRight size={16} />
        </a>
      </div>

      <button
        className="mobile-menu"
        aria-label={menuOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuOpen}
        aria-controls="mobile-navigation"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        {menuOpen ? <X size={25} /> : <Menu size={25} />}
      </button>

      <nav
        id="mobile-navigation"
        className={`mobile-nav ${menuOpen ? "open" : ""}`}
        aria-hidden={!menuOpen}
      >
        <a href="/" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>Home</a>
        <a href="/#domestic" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>Domestic RO</a>
        <a href="/#commercial" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>Commercial RO</a>
        <a href="/#about" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>About Us</a>
        <a href="/login" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>Sign In</a>

        <a
          href="/#contact"
          className="mobile-service-btn"
          onClick={closeMenu}
          tabIndex={menuOpen ? 0 : -1}
        >
          Get a Service <ArrowUpRight size={16} />
        </a>
      </nav>
    </header>
  );
}

export default Navbar;
