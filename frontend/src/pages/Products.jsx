import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Factory,
  Menu,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import { useSiteData } from "../context/useSiteData";
import ProductCard from "../components/products/ProductCard";
import Footer from "../components/Footer";
import "./Products.css";

function matchesSearchQuery(product, normalizedQuery) {
  if (!normalizedQuery) return true;

  const searchableParts = [
    product.name,
    product.brand,
    product.badge,
    product.purificationTech,
    product.description,
    ...(product.features || []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return searchableParts.includes(normalizedQuery);
}

function isSameAsUpgradeModel(product, upgradeContext) {
  if (!upgradeContext?.modelName) return false;

  return (
    product.name.trim().toLowerCase() ===
    upgradeContext.modelName.trim().toLowerCase()
  );
}

function Products() {
  const { domesticProducts, commercialProducts } = useSiteData();
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get("category");

  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const [upgradeContext, setUpgradeContext] = useState(() => {
    try {
      const raw = sessionStorage.getItem("empee_upgrade_context");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  function cancelUpgradeMode() {
    sessionStorage.removeItem("empee_upgrade_context");
    setUpgradeContext(null);
  }

  const navRef = useRef(null);
  const domesticSectionRef = useRef(null);
  const commercialSectionRef = useRef(null);
  const domesticTrackRef = useRef(null);
  const commercialTrackRef = useRef(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredDomestic = useMemo(
    () =>
      domesticProducts.filter((product) =>
        matchesSearchQuery(product, normalizedQuery)
      ),
    [domesticProducts, normalizedQuery]
  );

  const filteredCommercial = useMemo(
    () =>
      commercialProducts.filter((product) =>
        matchesSearchQuery(product, normalizedQuery)
      ),
    [commercialProducts, normalizedQuery]
  );

  const totalMatches = filteredDomestic.length + filteredCommercial.length;

  // Handle ?category=domestic or ?category=commercial deep links from homepage
  useEffect(() => {
    if (categoryParam === "commercial" && commercialSectionRef.current) {
      commercialSectionRef.current.scrollIntoView({ behavior: "smooth" });
    } else if (categoryParam === "domestic" && domesticSectionRef.current) {
      domesticSectionRef.current.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollTo(0, 0);
    }
  }, [categoryParam]);

  // Close mobile dropdown on outside click or Escape key
  useEffect(() => {
    function handleClickOutside(event) {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setMobileMenuOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        setMobileSearchOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function scrollTrack(trackRef, direction) {
    if (!trackRef.current) return;

    const distance = direction === "left" ? -370 : 370;
    trackRef.current.scrollBy({ left: distance, behavior: "smooth" });
  }

  function clearSearch() {
    setSearchQuery("");
  }

  return (
    <div className="cat-page">
      {/* Streamlined Catalogue Navbar */}
      <header className="cat-navbar" ref={navRef}>
        <Link
          to="/"
          className="cat-brand"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="cat-brand-icon">
            <Droplets size={25} aria-hidden="true" />
          </div>

          <div className="cat-brand-text">
            <span>EMPEE AQUA</span>
            <small>WATER TREATMENT</small>
          </div>
        </Link>

        <nav className="cat-nav-links" aria-label="Catalogue navigation">
          <Link to="/">Home</Link>
          <a href="#catalogue-domestic">Domestic</a>
          <a href="#catalogue-commercial">Commercial</a>
        </nav>

        {/* Desktop Search Bar */}
        <div className="cat-search-box">
          <Search
            size={16}
            className="cat-search-icon"
            aria-hidden="true"
          />

          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search RO models..."
            aria-label="Search RO models by name or feature"
          />

          {searchQuery && (
            <button
              type="button"
              className="cat-search-clear"
              onClick={clearSearch}
              aria-label="Clear search"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Mobile Actions: Search Icon + Hamburger */}
        <div className="cat-mobile-controls">
          <button
            type="button"
            className="cat-icon-btn"
            aria-label={mobileSearchOpen ? "Close search" : "Search models"}
            aria-expanded={mobileSearchOpen}
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setMobileMenuOpen(false);
            }}
          >
            {mobileSearchOpen ? (
              <X size={21} aria-hidden="true" />
            ) : (
              <Search size={21} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="cat-icon-btn"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="cat-mobile-nav"
            onClick={() => {
              setMobileMenuOpen((prev) => !prev);
              setMobileSearchOpen(false);
            }}
          >
            {mobileMenuOpen ? (
              <X size={24} aria-hidden="true" />
            ) : (
              <Menu size={24} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile Search Drawer */}
        {mobileSearchOpen && (
          <div className="cat-mobile-search-bar">
            <div className="cat-search-box cat-search-box-mobile">
              <Search
                size={16}
                className="cat-search-icon"
                aria-hidden="true"
              />

              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search domestic or commercial models..."
                aria-label="Search RO models"
              />

              {searchQuery && (
                <button
                  type="button"
                  className="cat-search-clear"
                  onClick={clearSearch}
                  aria-label="Clear search"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Mobile Navigation Dropdown */}
        <nav
          id="cat-mobile-nav"
          className={`cat-mobile-nav ${mobileMenuOpen ? "open" : ""}`}
          aria-hidden={!mobileMenuOpen}
        >
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            tabIndex={mobileMenuOpen ? 0 : -1}
          >
            Home
          </Link>

          <a
            href="#catalogue-domestic"
            onClick={() => setMobileMenuOpen(false)}
            tabIndex={mobileMenuOpen ? 0 : -1}
          >
            Domestic RO Models
          </a>

          <a
            href="#catalogue-commercial"
            onClick={() => setMobileMenuOpen(false)}
            tabIndex={mobileMenuOpen ? 0 : -1}
          >
            Commercial RO Plants
          </a>
        </nav>
      </header>

      <main className="cat-main">
        {/* Upgrade Context Banner */}
        {upgradeContext && (
          <div className="cat-upgrade-banner">
            <div className="cat-container cat-upgrade-banner-inner">
              <div className="cat-upgrade-banner-text">
                <RefreshCw size={16} aria-hidden="true" />

                <span>
                  <strong>Upgrading from:</strong> {upgradeContext.modelName}
                  {upgradeContext.brand ? ` (${upgradeContext.brand})` : ""} —
                  Select your new model below and click{" "}
                  <strong>Book Now</strong>; your details and exchange info
                  will auto-fill.
                </span>
              </div>

              <button
                type="button"
                onClick={cancelUpgradeMode}
                className="cat-clear-link"
              >
                Cancel upgrade
              </button>
            </div>
          </div>
        )}

        {/* Live Search Status Banner */}
        {normalizedQuery && (
          <div className="cat-search-status">
            <div className="cat-container cat-search-status-inner">
              <span>
                Showing <strong>{totalMatches}</strong>{" "}
                {totalMatches === 1 ? "model" : "models"} matching{" "}
                <strong>&ldquo;{searchQuery.trim()}&rdquo;</strong>
              </span>

              <button
                type="button"
                onClick={clearSearch}
                className="cat-clear-link"
              >
                Clear search
              </button>
            </div>
          </div>
        )}

        {/* Global Empty Search State */}
        {normalizedQuery && totalMatches === 0 ? (
          <section className="cat-empty-section">
            <div className="cat-container">
              <div className="cat-empty-card">
                <Search size={42} aria-hidden="true" />

                <h1>No matching RO models found</h1>

                <p>
                  We couldn&apos;t find any domestic or commercial model
                  matching &ldquo;{searchQuery.trim()}&rdquo;. Try another
                  keyword, clear your search, or request a custom model quote.
                </p>

                <div className="cat-empty-actions">
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="cat-primary-btn"
                  >
                    Show All Models
                  </button>

                  <Link to="/request-quote" className="cat-secondary-btn">
                    Request Custom Quote
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* Section 1: Domestic RO Horizontal Scroll Row */}
            {(!normalizedQuery || filteredDomestic.length > 0) && (
              <section
                id="catalogue-domestic"
                ref={domesticSectionRef}
                className="cat-row-section cat-row-domestic"
              >
                <div className="cat-container">
                  <div className="cat-row-header">
                    <div className="cat-row-copy">
                      <div className="cat-section-tag">
                        <Droplets size={14} aria-hidden="true" />
                        DOMESTIC RO COLLECTION

                        <span className="cat-count-pill">
                          {filteredDomestic.length}
                        </span>
                      </div>

                      <h1>Domestic Water Purifiers</h1>

                      <blockquote className="cat-quote">
                        &ldquo;Safe, great-tasting drinking water tailored to
                        your home&apos;s water source — built for everyday
                        family health and effortless long-term servicing.&rdquo;
                      </blockquote>
                    </div>

                    <div
                      className="cat-scroll-controls"
                      aria-label="Scroll domestic models"
                    >
                      <button
                        type="button"
                        className="cat-scroll-btn"
                        onClick={() => scrollTrack(domesticTrackRef, "left")}
                        aria-label="Scroll domestic models left"
                      >
                        <ChevronLeft size={20} aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        className="cat-scroll-btn"
                        onClick={() => scrollTrack(domesticTrackRef, "right")}
                        aria-label="Scroll domestic models right"
                      >
                        <ChevronRight size={20} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div
                    className="cat-scroll-track"
                    ref={domesticTrackRef}
                    role="region"
                    aria-label="Domestic RO models carousel"
                  >
                    {filteredDomestic.map((product) => (
                      <div key={product.slug || product.id} className="cat-card-slide">
                        <ProductCard
                          product={product}
                          isCurrentUpgradeModel={isSameAsUpgradeModel(
                            product,
                            upgradeContext
                          )}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Section 2: Commercial RO Horizontal Scroll Row */}
            {(!normalizedQuery || filteredCommercial.length > 0) && (
              <section
                id="catalogue-commercial"
                ref={commercialSectionRef}
                className="cat-row-section cat-row-commercial"
              >
                <div className="cat-container">
                  <div className="cat-row-header">
                    <div className="cat-row-copy">
                      <div className="cat-section-tag">
                        <Factory size={14} aria-hidden="true" />
                        COMMERCIAL &amp; INDUSTRIAL COLLECTION

                        <span className="cat-count-pill">
                          {filteredCommercial.length}
                        </span>
                      </div>

                      <h2>Commercial RO &amp; Water Treatment Plants</h2>

                      <blockquote className="cat-quote">
                        &ldquo;Engineered for high daily flow, demanding raw
                        water, and site reliability — from standard plants to
                        customized LPH systems built around your area and
                        budget.&rdquo;
                      </blockquote>
                    </div>

                    <div
                      className="cat-scroll-controls"
                      aria-label="Scroll commercial models"
                    >
                      <button
                        type="button"
                        className="cat-scroll-btn"
                        onClick={() => scrollTrack(commercialTrackRef, "left")}
                        aria-label="Scroll commercial models left"
                      >
                        <ChevronLeft size={20} aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        className="cat-scroll-btn"
                        onClick={() => scrollTrack(commercialTrackRef, "right")}
                        aria-label="Scroll commercial models right"
                      >
                        <ChevronRight size={20} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div
                    className="cat-scroll-track"
                    ref={commercialTrackRef}
                    role="region"
                    aria-label="Commercial RO plants carousel"
                  >
                    {filteredCommercial.map((product) => (
                      <div key={product.slug || product.id} className="cat-card-slide">
                        <ProductCard
                          product={product}
                          isCurrentUpgradeModel={isSameAsUpgradeModel(
                            product,
                            upgradeContext
                          )}
                        />
                      </div>
                    ))}
                  </div>

                  {/* Unified Bottom Consultation Note */}
                  <div className="cat-commercial-note">
                    <div>
                      <strong>
                        Need a custom LPH capacity not listed above?
                      </strong>

                      <p>
                        Share your raw water source, approximate TDS,
                        installation space, and budget to receive a tailored
                        commercial quotation.
                      </p>
                    </div>

                    <Link
                      to="/request-quote?type=commercial"
                      className="cat-primary-btn"
                    >
                      Request Custom Quote
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default Products;