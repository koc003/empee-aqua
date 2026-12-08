import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle,
  Copy,
  Droplets,
  FileText,
  Home,
  Printer,
} from "lucide-react";

import { domesticProducts } from "../data/domesticProducts";
import { businessInfo } from "../data/businessInfo";
import Navbar from "../components/Navbar";
import "./RequestQuote.css";

function RequestQuote() {
  const [searchParams] = useSearchParams();

  const productIdParam = searchParams.get("productId");
  const typeParam = searchParams.get("type");

  const matchedProduct = domesticProducts.find(
    (product) => String(product.id) === productIdParam
  );

  const initialCategory =
    typeParam === "commercial" || matchedProduct?.category === "commercial"
      ? "commercial"
      : "domestic";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [formData, setFormData] = useState({
    enquiryCategory: initialCategory,
    productId: matchedProduct ? String(matchedProduct.id) : "",
    fullName: "",
    organizationName: "",
    gstin: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    waterSource: "",
    approxTds: "",
    requiredCapacity: "",
    dailyUsageHours: "",
    applicationType: "",
    timeline: "",
    notes: "",
  });

  const [submittedBrief, setSubmittedBrief] = useState(null);
  const [copied, setCopied] = useState(false);

  const isCommercial = formData.enquiryCategory === "commercial";

  function handleCategoryChange(category) {
    setFormData((previousData) => ({
      ...previousData,
      enquiryCategory: category,
      productId: category === "commercial" ? "" : previousData.productId,
    }));
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();

    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);

    const chosenProduct = domesticProducts.find(
      (item) => String(item.id) === formData.productId
    );

    // Structured payload designed to map directly to the future backend & admin quote builder
    const brief = {
      referenceNo: `EA-QR-${dateStamp}-${randomSuffix}`,
      createdAt: now.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      ...formData,
      selectedProductName: chosenProduct ? chosenProduct.name : null,
    };

    setSubmittedBrief(brief);
    window.scrollTo(0, 0);
  }

  function formatBriefAsText(brief) {
    const lines = [
      `${businessInfo.name.toUpperCase()} — QUOTATION REQUEST BRIEF`,
      `Reference No: ${brief.referenceNo}`,
      `Date: ${brief.createdAt}`,
      `Category: ${
        brief.enquiryCategory === "commercial"
          ? "Commercial / Industrial RO"
          : "Domestic RO"
      }`,
      "",
      "--- CLIENT DETAILS ---",
      `Contact Name: ${brief.fullName}`,
      brief.organizationName
        ? `Organization: ${brief.organizationName}`
        : null,
      brief.gstin ? `GSTIN: ${brief.gstin}` : null,
      `Mobile: ${brief.phone}`,
      brief.email ? `Email: ${brief.email}` : null,
      `City / Location: ${brief.city}`,
      brief.address ? `Site Address: ${brief.address}` : null,
      "",
      "--- TECHNICAL & SITE REQUIREMENTS ---",
      brief.selectedProductName
        ? `Selected Model: ${brief.selectedProductName}`
        : null,
      brief.applicationType
        ? `Application: ${brief.applicationType}`
        : null,
      brief.waterSource ? `Raw Water Source: ${brief.waterSource}` : null,
      brief.approxTds ? `Approx. Input TDS: ${brief.approxTds} ppm` : null,
      brief.requiredCapacity
        ? `Required Capacity: ${brief.requiredCapacity}`
        : null,
      brief.dailyUsageHours
        ? `Daily Operating Hours: ${brief.dailyUsageHours}`
        : null,
      brief.timeline ? `Expected Timeline: ${brief.timeline}` : null,
      brief.notes ? `Additional Notes: ${brief.notes}` : null,
    ].filter((line) => line !== null);

    return lines.join("\n");
  }

  async function handleCopySummary() {
    if (!submittedBrief) return;

    try {
      await navigator.clipboard.writeText(formatBriefAsText(submittedBrief));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <Navbar />

      <main className="quote-page">
        <div className="quote-container">
          <Link to="/" className="quote-back no-print">
            <ArrowLeft size={17} aria-hidden="true" />
            Back to Home
          </Link>

          {submittedBrief ? (
            <div className="quote-result-wrapper">
              <div className="quote-status-banner no-print">
                <CheckCircle size={40} aria-hidden="true" />
                <div>
                  <h1>Quotation Request Format Generated</h1>
                  <p>
                    Frontend validation passed. Once backend integration is
                    connected, this structured brief will go straight to{" "}
                    {businessInfo.shortName}&apos;s admin quotation desk to
                    prepare your official quote and PO workflow.
                  </p>
                </div>
              </div>

              {/* Structured Printable / Shareable Quotation Request Sheet */}
              <section className="quote-sheet">
                <div className="quote-sheet-header">
                  <div>
                    <span className="quote-sheet-brand">
                      {businessInfo.name}
                    </span>
                    <h2>Quotation Request Summary</h2>
                  </div>

                  <div className="quote-sheet-meta">
                    <div>
                      <span>Preview Ref #</span>
                      <strong>{submittedBrief.referenceNo}</strong>
                    </div>
                    <div>
                      <span>Date</span>
                      <strong>{submittedBrief.createdAt}</strong>
                    </div>
                  </div>
                </div>

                <div className="quote-sheet-badge-row">
                  <span className="quote-category-pill">
                    {submittedBrief.enquiryCategory === "commercial"
                      ? "Commercial / Industrial System"
                      : "Domestic Water Purifier"}
                  </span>
                  <span className="quote-stage-pill">
                    Status: Pending Official Quote
                  </span>
                </div>

                <div className="quote-sheet-section">
                  <h3>1. Client &amp; Site Details</h3>
                  <dl className="quote-summary-grid">
                    <div>
                      <dt>Contact Person</dt>
                      <dd>{submittedBrief.fullName}</dd>
                    </div>

                    {submittedBrief.organizationName && (
                      <div>
                        <dt>Organization / Business</dt>
                        <dd>{submittedBrief.organizationName}</dd>
                      </div>
                    )}

                    {submittedBrief.gstin && (
                      <div>
                        <dt>GSTIN</dt>
                        <dd>{submittedBrief.gstin}</dd>
                      </div>
                    )}

                    <div>
                      <dt>Mobile Number</dt>
                      <dd>{submittedBrief.phone}</dd>
                    </div>

                    {submittedBrief.email && (
                      <div>
                        <dt>Email</dt>
                        <dd>{submittedBrief.email}</dd>
                      </div>
                    )}

                    <div>
                      <dt>City / Area</dt>
                      <dd>{submittedBrief.city}</dd>
                    </div>

                    {submittedBrief.address && (
                      <div className="quote-summary-full">
                        <dt>Installation Address</dt>
                        <dd>{submittedBrief.address}</dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="quote-sheet-section">
                  <h3>2. Water &amp; System Requirements</h3>
                  <dl className="quote-summary-grid">
                    {submittedBrief.selectedProductName && (
                      <div>
                        <dt>Selected Model</dt>
                        <dd>{submittedBrief.selectedProductName}</dd>
                      </div>
                    )}

                    {submittedBrief.applicationType && (
                      <div>
                        <dt>Application</dt>
                        <dd>{submittedBrief.applicationType}</dd>
                      </div>
                    )}

                    {submittedBrief.waterSource && (
                      <div>
                        <dt>Raw Water Source</dt>
                        <dd>{submittedBrief.waterSource}</dd>
                      </div>
                    )}

                    {submittedBrief.approxTds && (
                      <div>
                        <dt>Approximate Input TDS</dt>
                        <dd>{submittedBrief.approxTds} ppm</dd>
                      </div>
                    )}

                    {submittedBrief.requiredCapacity && (
                      <div>
                        <dt>Required Output Capacity</dt>
                        <dd>{submittedBrief.requiredCapacity}</dd>
                      </div>
                    )}

                    {submittedBrief.dailyUsageHours && (
                      <div>
                        <dt>Daily Operating Hours</dt>
                        <dd>{submittedBrief.dailyUsageHours}</dd>
                      </div>
                    )}

                    {submittedBrief.timeline && (
                      <div>
                        <dt>Expected Timeline</dt>
                        <dd>{submittedBrief.timeline}</dd>
                      </div>
                    )}

                    {submittedBrief.notes && (
                      <div className="quote-summary-full">
                        <dt>Additional Requirements</dt>
                        <dd>{submittedBrief.notes}</dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="quote-sheet-footer-note">
                  <strong>Next Step:</strong> {businessInfo.shortName} will
                  review these water parameters, conduct a site or TDS check if
                  required, and issue a formal itemized quotation.
                </div>
              </section>

              <div className="quote-result-actions no-print">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="quote-secondary-btn"
                >
                  {copied ? (
                    <>
                      <Check size={16} aria-hidden="true" />
                      Copied Brief
                    </>
                  ) : (
                    <>
                      <Copy size={16} aria-hidden="true" />
                      Copy Summary
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="quote-secondary-btn"
                >
                  <Printer size={16} aria-hidden="true" />
                  Print / Save PDF
                </button>

                <Link to="/" className="quote-primary-btn">
                  Return to Home
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="quote-heading">
                <div className="quote-tag">
                  <Droplets size={15} aria-hidden="true" />
                  EMPEE AQUA QUOTATION DESK
                </div>

                <h1>Request a Quotation</h1>

                <p>
                  Share your water source and capacity requirements. We will
                  structure your request for our engineering team to prepare
                  an accurate quotation.
                </p>
              </div>

              <form className="quote-form" onSubmit={handleSubmit}>
                {/* Category Switcher */}
                <div className="form-section-title">
                  1. Select Requirement Type
                </div>

                <div
                  className="category-toggle-group"
                  role="group"
                  aria-label="Requirement category"
                >
                  <button
                    type="button"
                    className={`category-toggle-btn ${
                      !isCommercial ? "active" : ""
                    }`}
                    onClick={() => handleCategoryChange("domestic")}
                    aria-pressed={!isCommercial}
                  >
                    <Home size={18} aria-hidden="true" />
                    <div>
                      <strong>Domestic RO</strong>
                      <span>Homes, apartments &amp; villas</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`category-toggle-btn ${
                      isCommercial ? "active" : ""
                    }`}
                    onClick={() => handleCategoryChange("commercial")}
                    aria-pressed={isCommercial}
                  >
                    <Building2 size={18} aria-hidden="true" />
                    <div>
                      <strong>Commercial / Industrial</strong>
                      <span>Plants, softeners, schools &amp; institutions</span>
                    </div>
                  </button>
                </div>

                <div className="form-divider" />

                {/* Contact & Organization Details */}
                <div className="form-section-title">
                  2. {isCommercial ? "Organization & Contact Details" : "Your Contact Details"}
                </div>

                {isCommercial && (
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="organizationName">
                        Organization / Company Name *
                      </label>
                      <input
                        id="organizationName"
                        name="organizationName"
                        type="text"
                        placeholder="e.g., ABC Hospital / Manufacturing Unit"
                        value={formData.organizationName}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="gstin">
                        GSTIN (Optional — for Tax Invoice / PO)
                      </label>
                      <input
                        id="gstin"
                        name="gstin"
                        type="text"
                        maxLength={15}
                        placeholder="15-character GSTIN"
                        value={formData.gstin}
                        onChange={handleChange}
                      />
                    </div>
                  </div>
                )}

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="fullName">
                      {isCommercial ? "Contact Person Name *" : "Full Name *"}
                    </label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      placeholder="Enter full name"
                      value={formData.fullName}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="phone">Mobile Number *</label>
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]{10}"
                      maxLength={10}
                      placeholder="Enter 10-digit mobile number"
                      value={formData.phone}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="email">
                      Email Address {isCommercial ? "*" : "(Optional)"}
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="Enter email to receive quote copy"
                      value={formData.email}
                      onChange={handleChange}
                      required={isCommercial}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="city">City / Area *</label>
                    <input
                      id="city"
                      name="city"
                      type="text"
                      placeholder="Enter city or industrial area"
                      value={formData.city}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="address">
                    Site / Installation Address {isCommercial ? "*" : "(Optional)"}
                  </label>
                  <textarea
                    id="address"
                    name="address"
                    rows="2"
                    placeholder="Enter installation site address"
                    value={formData.address}
                    onChange={handleChange}
                    required={isCommercial}
                  />
                </div>

                <div className="form-divider" />

                {/* System & Water Parameters */}
                <div className="form-section-title">
                  3. Water &amp; System Specifications
                </div>

                {!isCommercial ? (
                  <div className="form-group">
                    <label htmlFor="productId">
                      Interested Domestic Model (Optional)
                    </label>
                    <select
                      id="productId"
                      name="productId"
                      value={formData.productId}
                      onChange={handleChange}
                    >
                      <option value="">
                        Not sure — recommend based on my water source
                      </option>
                      {domesticProducts.map((product) => (
                        <option key={product.id} value={String(product.id)}>
                          {product.name} ({product.brand})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="applicationType">
                        Application / System Type *
                      </label>
                      <select
                        id="applicationType"
                        name="applicationType"
                        value={formData.applicationType}
                        onChange={handleChange}
                        required
                      >
                        <option value="">Select application</option>
                        <option value="Commercial Drinking Water RO">
                          Commercial Drinking Water RO
                        </option>
                        <option value="Industrial RO Plant">
                          Industrial RO Plant
                        </option>
                        <option value="Water Softener System">
                          Water Softener System
                        </option>
                        <option value="DM (Demineralization) / Process Water">
                          DM (Demineralization) / Process Water
                        </option>
                        <option value="Custom Water Treatment Solution">
                          Custom Water Treatment Solution
                        </option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="requiredCapacity">
                        Required Output Capacity (LPH) *
                      </label>
                      <select
                        id="requiredCapacity"
                        name="requiredCapacity"
                        value={formData.requiredCapacity}
                        onChange={handleChange}
                        required
                      >
                        <option value="">Select capacity</option>
                        <option value="25 – 50 LPH">25 – 50 LPH</option>
                        <option value="100 LPH">100 LPH</option>
                        <option value="250 LPH">250 LPH</option>
                        <option value="500 LPH">500 LPH</option>
                        <option value="1000 LPH">1000 LPH</option>
                        <option value="2000+ LPH (Custom)">
                          2000+ LPH (Custom)
                        </option>
                        <option value="Not sure — need site assessment">
                          Not sure — need site assessment
                        </option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="waterSource">Raw Water Source *</label>
                    <select
                      id="waterSource"
                      name="waterSource"
                      value={formData.waterSource}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select water source</option>
                      <option value="Borewell Water">Borewell Water</option>
                      <option value="Municipal / Corporation Supply">
                        Municipal / Corporation Supply
                      </option>
                      <option value="Tanker Water">Tanker Water</option>
                      <option value="Open Well / River Water">
                        Open Well / River Water
                      </option>
                      <option value="Mixed / Not Sure">
                        Mixed / Not Sure
                      </option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="approxTds">
                      Approximate Input TDS in ppm (If known)
                    </label>
                    <input
                      id="approxTds"
                      name="approxTds"
                      type="number"
                      min="0"
                      max="20000"
                      placeholder="e.g., 650 (leave blank if unknown)"
                      value={formData.approxTds}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                {isCommercial && (
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="dailyUsageHours">
                        Estimated Daily Operating Hours
                      </label>
                      <select
                        id="dailyUsageHours"
                        name="dailyUsageHours"
                        value={formData.dailyUsageHours}
                        onChange={handleChange}
                      >
                        <option value="">Select operating hours</option>
                        <option value="2 – 4 hours / day">
                          2 – 4 hours / day
                        </option>
                        <option value="4 – 8 hours / day">
                          4 – 8 hours / day
                        </option>
                        <option value="8 – 16 hours / day">
                          8 – 16 hours / day
                        </option>
                        <option value="16 – 24 hours / day (Continuous)">
                          16 – 24 hours / day (Continuous)
                        </option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="timeline">Expected Purchase Timeline</label>
                      <select
                        id="timeline"
                        name="timeline"
                        value={formData.timeline}
                        onChange={handleChange}
                      >
                        <option value="">Select timeline</option>
                        <option value="Immediate (Within 1 week)">
                          Immediate (Within 1 week)
                        </option>
                        <option value="Within 1 month">Within 1 month</option>
                        <option value="Budgeting / Tender / Future project">
                          Budgeting / Tender / Future project
                        </option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="notes">
                    Additional Site Details or Requirements (Optional)
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows="3"
                    placeholder={
                      isCommercial
                        ? "Mention storage tank requirements, SS/FRP skid preference, AMC needs, or raw water test report notes..."
                        : "Mention family size, kitchen mounting space, or existing RO exchange details..."
                    }
                    value={formData.notes}
                    onChange={handleChange}
                  />
                </div>

                <div className="quote-notice">
                  <FileText size={16} aria-hidden="true" />
                  <span>
                    Submitting generates a structured Quotation Request Brief.
                    Final pricing is prepared by {businessInfo.shortName}{" "}
                    after reviewing your raw water quality and site setup.
                  </span>
                </div>

                <button type="submit" className="quote-submit">
                  Generate Quotation Request
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </>
  );
}

export default RequestQuote;