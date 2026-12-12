import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Droplets,
  Factory,
  FileText,
  Info,
  Layers,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { useSiteData } from "../context/useSiteData";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./ProductDetails.css";

function ProductDetails() {
  const { allProducts, businessInfo, loading } = useSiteData();
  const { slug } = useParams();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  const product = allProducts.find(
    (item) =>
      item.slug === slug ||
      String(item.id) === slug ||
      (item.cmsId && String(item.cmsId) === slug)
  );

  // Loading state for newly added CMS products
  if (!product && loading) {
    return (
      <>
        <Navbar />
        <main className="product-details-page">
          <div className="product-details-container">
            <div className="details-not-found">
              <Droplets size={40} aria-hidden="true" />
              <h1>Loading Product Details...</h1>
            </div>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  // Product not found
  if (!product) {
    return (
      <>
        <Navbar />

        <main className="product-details-page">
          <div className="product-details-container">
            <Link to="/products" className="details-back">
              <ArrowLeft size={17} aria-hidden="true" />
              Browse All Products
            </Link>

            <div className="details-not-found">
              <AlertCircle size={48} aria-hidden="true" />
              <h1>Product Not Found</h1>
              <p>
                We could not find the water purification system you were looking
                for. It may have been moved or renamed.
              </p>
              <Link to="/products" className="details-primary-btn">
                Browse All Products
              </Link>
            </div>
          </div>
        </main>

        <Footer />
      </>
    );
  }

  const isDomestic = product.category === "domestic";
  const hasPrice = typeof product.price === "number";

  const typeLabel = !isDomestic
    ? product.type === "custom"
      ? "CUSTOM LPH"
      : "COMMERCIAL"
    : product.type === "own"
      ? "EMPEE AQUA"
      : product.type === "branded"
        ? "BRANDED PRODUCT"
        : null;

  const quotePath = isDomestic
    ? `/request-quote?productId=${product.id}`
    : `/request-quote?type=commercial&productId=${product.id}`;

  const hasPhone = Boolean(businessInfo.phoneDisplay && businessInfo.phoneHref);

  const whatsappUrl = businessInfo.whatsappNumber
    ? `https://wa.me/${businessInfo.whatsappNumber}?text=${encodeURIComponent(
        `Hi ${businessInfo.shortName}, I want to book ${product.name}. Please share availability and installation details.`
      )}`
    : null;

  const isWaterEligibilityString =
    typeof product.waterEligibility === "string" &&
    product.waterEligibility.trim().length > 0;

  const hasWaterEligibilityObject = Boolean(
    product.waterEligibility &&
      typeof product.waterEligibility === "object" &&
      (product.waterEligibility.inputTdsRange ||
        product.waterEligibility.suitableWaterSources?.length > 0 ||
        product.waterEligibility.idealFor)
  );

  const hasWaterEligibility =
    isWaterEligibilityString || hasWaterEligibilityObject;

  const displaySpecs = [
    ...(product.capacityLph
      ? [{ label: "Capacity", value: product.capacityLph }]
      : []),
    ...(product.storageCapacity
      ? [{ label: "Storage Capacity", value: product.storageCapacity }]
      : []),
    ...(product.specifications || []),
  ];

  const hasFiltrationStages = product.filtrationStages?.length > 0;
  const hasSpecifications = displaySpecs.length > 0;
  const hasWarranty = Boolean(product.warranty);
  const hasInstallationImages = product.installationImages?.length > 0;

  const hasDetailedData =
    hasWaterEligibility ||
    hasFiltrationStages ||
    hasSpecifications ||
    hasWarranty ||
    hasInstallationImages;

  return (
    <>
      <Navbar />

      <main className="product-details-page">
        <div className="product-details-container">
          <Link
            to={`/products?category=${isDomestic ? "domestic" : "commercial"}`}
            className="details-back"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            {isDomestic
              ? "Back to Domestic Models"
              : "Back to Commercial Plants"}
          </Link>

          {/* Product Overview Card */}
          <section className="details-hero-card">
            <div className="details-image-panel">
              {product.badge && (
                <span className="details-badge">
                  <Sparkles size={13} aria-hidden="true" />
                  {product.badge}
                </span>
              )}

              {product.image ? (
                <img src={product.image} alt={product.name} />
              ) : (
                <div className="details-image-placeholder">
                  {isDomestic ? (
                    <Droplets
                      size={76}
                      strokeWidth={1.2}
                      aria-hidden="true"
                    />
                  ) : (
                    <Factory
                      size={72}
                      strokeWidth={1.2}
                      aria-hidden="true"
                    />
                  )}
                  <span>{isDomestic ? "PRODUCT IMAGE" : "PLANT IMAGE"}</span>
                </div>
              )}

              {typeLabel && (
                <span className="details-type">{typeLabel}</span>
              )}
            </div>

            <div className="details-summary-panel">
              {product.brand && (
                <span className="details-brand">{product.brand}</span>
              )}

              <h1>{product.name}</h1>

              {product.purificationTech && (
                <p className="details-tech">{product.purificationTech}</p>
              )}

              {product.description && (
                <p className="details-description">{product.description}</p>
              )}

              {product.features?.length > 0 && (
                <div className="details-features">
                  {product.features.map((feature, index) => (
                    <span key={`${feature}-${index}`}>{feature}</span>
                  ))}
                </div>
              )}

              <div className="details-price-box">
                {hasPrice ? (
                  <>
                    <span>Starting from</span>
                    <strong>
                      ₹{product.price.toLocaleString("en-IN")}
                      {typeof product.mrp === "number" &&
                        product.mrp > product.price && (
                          <small
                            style={{
                              marginLeft: 10,
                              fontSize: "0.65em",
                              color: "#829ab1",
                              textDecoration: "line-through",
                              fontWeight: 500,
                            }}
                          >
                            ₹{product.mrp.toLocaleString("en-IN")}
                          </small>
                        )}
                    </strong>
                  </>
                ) : (
                  <>
                    <span>Pricing</span>
                    <strong>
                      {isDomestic
                        ? "Enquire for price"
                        : "Custom quotation based on site & LPH"}
                    </strong>
                  </>
                )}
              </div>

              <div className="details-cta-group">
                {isDomestic && (
                  <>
                    <Link
                      to={`/book-now?productId=${product.id}`}
                      className="details-primary-btn"
                    >
                      Book Now
                      <ArrowUpRight size={17} aria-hidden="true" />
                    </Link>

                    <Link
                      to={`/book-demo?productId=${product.id}`}
                      className="details-secondary-btn"
                    >
                      <Calendar size={15} aria-hidden="true" />
                      Book a Demo
                    </Link>
                  </>
                )}

                <Link
                  to={quotePath}
                  className={
                    isDomestic
                      ? "details-secondary-btn"
                      : "details-primary-btn"
                  }
                >
                  <Send size={15} aria-hidden="true" />
                  Request a Quote
                </Link>

                {product.specSheetUrl && (
                  <a
                    href={product.specSheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="details-secondary-btn"
                  >
                    <FileText size={16} aria-hidden="true" />
                    Technical Spec Sheet (PDF)
                  </a>
                )}
              </div>

              {isDomestic && (
                <div className="details-direct-book">
                  <div className="direct-book-copy">
                    <strong>
                      Prefer to book directly by call or WhatsApp?
                    </strong>
                    <p>
                      {hasPhone || whatsappUrl
                        ? "Contact our team directly to confirm stock availability and schedule installation."
                        : "Direct phone and WhatsApp booking numbers will be published here shortly. Meanwhile, use Book Now, Book a Demo, or Request a Quote above."}
                    </p>
                  </div>

                  {(hasPhone || whatsappUrl) && (
                    <div className="direct-book-actions">
                      {hasPhone && (
                        <a
                          href={`tel:${businessInfo.phoneHref}`}
                          className="direct-call-link"
                        >
                          <Phone size={15} aria-hidden="true" />
                          Call {businessInfo.phoneDisplay}
                        </a>
                      )}

                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="direct-whatsapp-link"
                        >
                          <MessageCircle size={15} aria-hidden="true" />
                          WhatsApp to Book
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}

              <p className="details-demo-note">
                {isDomestic
                  ? "Demo and quote requests are not automatically confirmed. Our team will contact you to verify your water source and finalize details."
                  : "Commercial quotations are prepared after reviewing your raw water TDS, daily output capacity (LPH), and site space requirements."}
              </p>
            </div>
          </section>

          {/* Conditional Detailed Sections */}
          {hasDetailedData ? (
            <div className="details-sections-stack">
              {hasWaterEligibility && (
                <section className="details-card">
                  <div className="details-card-header">
                    <Droplets size={20} aria-hidden="true" />
                    <h2>Water Eligibility &amp; Input TDS</h2>
                  </div>

                  {isWaterEligibilityString ? (
                    <div className="eligibility-grid">
                      <div className="eligibility-item">
                        <span>Recommended Water Sources &amp; TDS</span>
                        <strong>{product.waterEligibility}</strong>
                      </div>
                    </div>
                  ) : (
                    <div className="eligibility-grid">
                      {product.waterEligibility.inputTdsRange && (
                        <div className="eligibility-item">
                          <span>Supported Input TDS</span>
                          <strong>
                            {product.waterEligibility.inputTdsRange}
                          </strong>
                        </div>
                      )}

                      {product.waterEligibility.suitableWaterSources?.length >
                        0 && (
                        <div className="eligibility-item">
                          <span>Suitable Water Sources</span>
                          <strong>
                            {product.waterEligibility.suitableWaterSources.join(
                              ", "
                            )}
                          </strong>
                        </div>
                      )}

                      {product.waterEligibility.idealFor && (
                        <div className="eligibility-item">
                          <span>Recommended For</span>
                          <strong>{product.waterEligibility.idealFor}</strong>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {hasFiltrationStages && (
                <section className="details-card">
                  <div className="details-card-header">
                    <Layers size={20} aria-hidden="true" />
                    <h2>Filters &amp; Spares Breakdown</h2>
                  </div>

                  <ol className="stages-list">
                    {product.filtrationStages.map((item, index) => {
                      const stageNumber =
                        typeof item === "object" && item?.stage
                          ? item.stage
                          : index + 1;
                      const stageName =
                        typeof item === "string" ? item : item?.name || "";
                      const stageRole =
                        typeof item === "object" ? item?.role : null;

                      return (
                        <li
                          key={`${stageName}-${index}`}
                          className="stage-item"
                        >
                          <span className="stage-number">{stageNumber}</span>
                          <div>
                            <h3>{stageName}</h3>
                            {stageRole && <p>{stageRole}</p>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}

              {(hasSpecifications || hasWarranty) && (
                <section className="details-card">
                  <div className="details-card-header">
                    <ShieldCheck size={20} aria-hidden="true" />
                    <h2>Technical Specifications</h2>
                  </div>

                  {hasSpecifications && (
                    <dl className="specs-grid">
                      {displaySpecs.map((spec, index) => (
                        <div
                          key={`${spec.label}-${index}`}
                          className="spec-row"
                        >
                          <dt>{spec.label}</dt>
                          <dd>{spec.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {hasWarranty && (
                    <div className="warranty-box">
                      <ShieldCheck size={18} aria-hidden="true" />
                      <span>{product.warranty}</span>
                    </div>
                  )}
                </section>
              )}

              {hasInstallationImages && (
                <section className="details-card">
                  <div className="details-card-header">
                    <Sparkles size={20} aria-hidden="true" />
                    <h2>Recent Installations</h2>
                  </div>

                  <div className="installation-gallery">
                    {product.installationImages.map((photo, index) => {
                      const src =
                        typeof photo === "string" ? photo : photo?.src;
                      const caption =
                        typeof photo === "object" ? photo?.caption : null;
                      if (!src) return null;

                      return (
                        <figure
                          key={`${src}-${index}`}
                          className="installation-figure"
                        >
                          <img
                            src={src}
                            alt={
                              caption ||
                              `${product.name} installation ${index + 1}`
                            }
                          />
                          {caption && <figcaption>{caption}</figcaption>}
                        </figure>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          ) : (
            <section className="details-pending-card">
              <Info size={24} aria-hidden="true" />
              <div>
                <h2>
                  {isDomestic
                    ? "Detailed Specifications Being Updated"
                    : "Detailed Technical PDF & Specifications Being Updated"}
                </h2>
                <p>
                  {isDomestic
                    ? "Full filter stages, supported input TDS range, warranty terms, and recent installation photos for this model will be published once verified. In the meantime, book a demo or request a quote and our team will guide you based on your local water quality."
                    : "The complete 3–4 page PDF technical specification sheet (covering LPH flow ratings, membrane array, pump specs, and raw-water TDS limits) will be attached here once verified. Meanwhile, use Request a Quote to share your site details."}
                </p>
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default ProductDetails;