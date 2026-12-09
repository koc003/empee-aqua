import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Award,
  Building2,
  CheckCircle2,
  Droplets,
  Factory,
  FileText,
  Sliders,
  Sparkles,
  Wrench,
} from "lucide-react";

import {
  commercialSolutions,
  commercialTrackRecord,
  customLphOffer,
  trendingCommercialPlant,
} from "../../data/commercialSolutions";
import "./CommercialProducts.css";

const ICON_MAP = {
  building: Building2,
  factory: Factory,
  droplets: Droplets,
  wrench: Wrench,
};

function CommercialProducts() {
  return (
    <section className="commercial-section" id="commercial">
      <div className="commercial-container">
        {/* Section Heading */}
        <div className="commercial-heading">
          <div className="commercial-tag">
            <Factory size={15} aria-hidden="true" />
            COMMERCIAL &amp; INDUSTRIAL SOLUTIONS
          </div>

          <h2>
            Engineered Water Purification for
            <span> Businesses &amp; Project Sites.</span>
          </h2>

          <p>
            From commercial drinking water units to customized LPH plants and
            water softeners, we design, install, and service purification
            systems built around your site requirements.
          </p>
        </div>

        {/* Proven Execution Proof Strip */}
        <div className="commercial-proof-bar">
          <div className="proof-badge-block">
            <div className="proof-icon">
              <Award size={24} aria-hidden="true" />
            </div>
            <div>
              <span className="proof-label">PROVEN TRACK RECORD</span>
              <strong>
                {commercialTrackRecord.highlightStat} —{" "}
                {commercialTrackRecord.clientReference}
              </strong>
            </div>
          </div>

          <p className="proof-summary">{commercialTrackRecord.summary}</p>
        </div>

        {/* Spotlight Row: Latest/Trending Plant + Customized LPH Plants */}
        <div className="commercial-spotlight-grid">
          {/* Card 1: Latest / Trending Plant Model */}
          <article className="spotlight-card trending-plant-card">
            <div className="trending-plant-media">
              {trendingCommercialPlant.badge && (
                <span className="spotlight-pill">
                  <Sparkles size={13} aria-hidden="true" />
                  {trendingCommercialPlant.badge}
                </span>
              )}

              {trendingCommercialPlant.image ? (
                <img
                  src={trendingCommercialPlant.image}
                  alt={trendingCommercialPlant.name}
                />
              ) : (
                <div className="trending-plant-placeholder">
                  <Factory size={52} strokeWidth={1.3} aria-hidden="true" />
                  <span>PLANT PHOTO — COMING SOON</span>
                </div>
              )}
            </div>

            <div className="spotlight-body">
              {trendingCommercialPlant.subtitle && (
                <span className="spotlight-eyebrow">
                  {trendingCommercialPlant.subtitle}
                </span>
              )}

              <h3>{trendingCommercialPlant.name}</h3>

              {trendingCommercialPlant.capacity && (
                <p className="spotlight-capacity">
                  Capacity: {trendingCommercialPlant.capacity}
                </p>
              )}

              <p className="spotlight-desc">
                {trendingCommercialPlant.description}
              </p>

              {trendingCommercialPlant.highlights?.length > 0 && (
                <ul className="spotlight-list">
                  {trendingCommercialPlant.highlights.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}

              {trendingCommercialPlant.specSheetUrl && (
                <div className="spotlight-doc-row">
                  <a
                    href={trendingCommercialPlant.specSheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="commercial-pdf-btn"
                  >
                    <FileText size={15} aria-hidden="true" />
                    Download Spec Sheet (PDF)
                  </a>
                </div>
              )}
            </div>
          </article>

          {/* Card 2: Customized LPH Plants (Area & Budget) */}
          <article className="spotlight-card custom-lph-card">
            <div className="custom-lph-header">
              <div className="commercial-icon-box">
                <Sliders size={22} aria-hidden="true" />
              </div>

              {customLphOffer.badge && (
                <span className="commercial-badge">{customLphOffer.badge}</span>
              )}
            </div>

            <h3>{customLphOffer.title}</h3>

            <p className="spotlight-desc">{customLphOffer.description}</p>

            {customLphOffer.pillars?.length > 0 && (
              <div className="custom-pillars">
                {customLphOffer.pillars.map((pillar) => (
                  <div key={pillar.label} className="custom-pillar-item">
                    <strong>{pillar.label}</strong>
                    <span>{pillar.detail}</span>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>

        {/* Core Commercial Solutions Grid (Clean — no repetitive Quote buttons) */}
        <div className="commercial-grid">
          {commercialSolutions.map((solution) => {
            const IconComponent = ICON_MAP[solution.iconKey] || Building2;

            return (
              <article key={solution.id} className="commercial-card">
                <div className="commercial-card-top">
                  <div className="commercial-icon-box">
                    <IconComponent size={22} aria-hidden="true" />
                  </div>

                  {solution.badge && (
                    <span className="commercial-badge">{solution.badge}</span>
                  )}
                </div>

                <h3>{solution.title}</h3>

                {solution.summary && (
                  <p className="commercial-summary">{solution.summary}</p>
                )}

                {solution.suitableFor?.length > 0 && (
                  <ul className="commercial-applications">
                    {solution.suitableFor.map((useCase) => (
                      <li key={useCase}>
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>{useCase}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {solution.specSheetUrl && (
                  <div className="commercial-card-doc">
                    <a
                      href={solution.specSheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="commercial-pdf-btn"
                    >
                      <FileText size={15} aria-hidden="true" />
                      Spec Sheet (PDF)
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {/* Single Unified CTA Banner at the Bottom */}
        <div className="commercial-banner">
          <div>
            <h3>Need a Customized LPH Plant or Commercial Quotation?</h3>
            <p>
              Tell us your available area, water source, approximate TDS, and
              budget range — we&apos;ll prepare a structured commercial quote
              tailored to your site.
            </p>
          </div>

          <div className="commercial-banner-actions">
            <Link
              to="/products?category=commercial"
              className="commercial-banner-secondary-btn"
            >
              View Commercial Catalogue
            </Link>

            <Link
              to="/request-quote?type=commercial"
              className="commercial-banner-btn"
            >
              Request a Quote
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default CommercialProducts;