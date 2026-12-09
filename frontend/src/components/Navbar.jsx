import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Droplets, Menu, X, ArrowUpRight } from "lucide-react";
import { useAuth } from "../context/useAuth";
import "./Navbar.css";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  const closeMenu = () => setMenuOpen(false);

  const dashboardPath =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "technician"
        ? "/technician"
        : "/dashboard";

  function handleSignOut() {
    logout();
    closeMenu();
    navigate("/");
  }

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
      <Link to="/" className="brand" onClick={closeMenu}>
        <div className="brand-icon">
          <Droplets size={25} />
        </div>
        <div className="brand-text">
          <span>EMPEE AQUA</span>
          <small>WATER TREATMENT</small>
        </div>
      </Link>

      <nav className="nav-links">
        <Link to="/">Home</Link>
        <Link to="/products">Products</Link>
        <a href="/#domestic">Domestic RO</a>
        <a href="/#commercial">Commercial RO</a>
        <a href="/#services">Services</a>
        <a href="/#about">About Us</a>
        <a href="/#contact">Contact Us</a>
      </nav>

      <div className="nav-actions">
        {isAuthenticated ? (
          <>
            <Link to={dashboardPath} className="login-link">
              Dashboard
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="login-link nav-logout-btn"
            >
              Sign Out
            </button>
          </>
        ) : (
          <Link to="/login" className="login-link">
            Sign In
          </Link>
        )}

        <Link to="/book-service" className="service-btn">
          Get a Service <ArrowUpRight size={16} />
        </Link>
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
        <Link to="/" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          Home
        </Link>
        <Link to="/products" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          Products
        </Link>
        <a href="/#domestic" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          Domestic RO
        </a>
        <a href="/#commercial" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          Commercial RO
        </a>
        <a href="/#services" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          Services
        </a>
        <a href="/#about" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          About Us
        </a>
        <a href="/#contact" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          Contact Us
        </a>

        {isAuthenticated ? (
          <>
            <Link
              to={dashboardPath}
              onClick={closeMenu}
              tabIndex={menuOpen ? 0 : -1}
            >
              Dashboard
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="mobile-logout-btn"
              tabIndex={menuOpen ? 0 : -1}
            >
              Sign Out
            </button>
          </>
        ) : (
          <Link to="/login" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
            Sign In
          </Link>
        )}

        <Link
          to="/book-service"
          className="mobile-service-btn"
          onClick={closeMenu}
          tabIndex={menuOpen ? 0 : -1}
        >
          Get a Service <ArrowUpRight size={16} />
        </Link>
      </nav>
    </header>
  );
}

export default Navbar;