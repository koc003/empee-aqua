import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Droplets,
  ExternalLink,
  LogOut,
  User,
} from "lucide-react";

import { useAuth } from "../context/useAuth";
import "./PortalNavbar.css";

function getInitials(name) {
  if (!name) return "EA";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function PortalNavbar({
  portalLabel = "Portal",
  navItems = [],
  activeSection = "",
  onSelectSection,
  subtitle = "",
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const { user, customer, logout } = useAuth();

  useEffect(() => {
    function handleOutsideClick(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function handleSelect(itemId) {
    setMenuOpen(false);
    if (onSelectSection) {
      onSelectSection(itemId);
    }
  }

  function handleSignOut() {
    setMenuOpen(false);
    logout();
    navigate("/");
  }

  const displayName = user?.full_name || "Account";
  const firstName = displayName.split(/\s+/)[0];

  return (
    <header className="pn-bar">
      <div className="pn-left">
        <Link
          to="/"
          className="pn-brand"
          title="Go to Empee Aqua Public Website"
        >
          <div className="pn-brand-icon">
            <Droplets size={22} aria-hidden="true" />
          </div>
          <div className="pn-brand-text">
            <span>EMPEE AQUA</span>
            <small>WATER TREATMENT</small>
          </div>
        </Link>

        <span className="pn-divider" aria-hidden="true" />
        <span className="pn-portal-pill">{portalLabel}</span>
      </div>

      <div className="pn-right" ref={menuRef}>
        <button
          type="button"
          className={`pn-profile-trigger ${menuOpen ? "open" : ""}`}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span className="pn-avatar" aria-hidden="true">
            {getInitials(displayName)}
          </span>
          <span className="pn-trigger-name">{firstName}</span>
          <ChevronDown size={15} aria-hidden="true" />
        </button>

        {menuOpen && (
          <div className="pn-dropdown" role="menu">
            <div className="pn-dropdown-head">
              <div className="pn-avatar pn-avatar-lg" aria-hidden="true">
                {getInitials(displayName)}
              </div>
              <div className="pn-dropdown-user">
                <strong>{displayName}</strong>
                <span>
                  {subtitle ||
                    (customer?.customer_number
                      ? `Customer #${customer.customer_number}`
                      : user?.phone || user?.role)}
                </span>
              </div>
            </div>

            {navItems.length > 0 && (
              <div className="pn-dropdown-nav">
                {navItems.map((item) => {
                  const Icon = item.icon || User;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      className={`pn-nav-item ${isActive ? "active" : ""}`}
                      onClick={() => handleSelect(item.id)}
                    >
                      <span className="pn-nav-item-left">
                        <Icon size={16} aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === "number" && item.badge > 0 && (
                        <span className="pn-nav-badge">{item.badge}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="pn-dropdown-footer">
              <Link
                to="/"
                className="pn-footer-link"
                onClick={() => setMenuOpen(false)}
              >
                <ExternalLink size={15} aria-hidden="true" />
                Visit Public Website
              </Link>

              <button
                type="button"
                className="pn-signout-btn"
                onClick={handleSignOut}
              >
                <LogOut size={15} aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export default PortalNavbar;