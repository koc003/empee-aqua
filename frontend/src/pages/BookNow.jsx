import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle,
  Droplets,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { apiGet, apiPost } from "../api/client";
import { useAuth } from "../context/useAuth";
import { useSiteData } from "../context/useSiteData";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./BookNow.css";

const UPGRADE_STORAGE_KEY = "empee_upgrade_context";

function readUpgradeContext() {
  try {
    const raw = sessionStorage.getItem(UPGRADE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function cleanPlaceholder(value) {
  if (!value) return "";
  const lower = value.toLowerCase();
  if (lower.includes("pending update")) return "";
  return value;
}

function BookNow() {
  const { domesticProducts, businessInfo } = useSiteData();
  const [searchParams] = useSearchParams();
  const productIdParam = searchParams.get("productId");
  const { customer, isAuthenticated } = useAuth();

  const initialProduct = domesticProducts.find(
    (product) =>
      String(product.id) === productIdParam ||
      (product.cmsId && String(product.cmsId) === productIdParam)
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [activeEmiOffers, setActiveEmiOffers] = useState([]);

  useEffect(() => {
    let cancelled = false;
    apiGet("/api/emi-offers/active")
      .then((res) => {
        if (!cancelled) setActiveEmiOffers(res.emi_offers || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const [upgradeContext] = useState(() => readUpgradeContext());
  const [hydratedCustomerId, setHydratedCustomerId] = useState(
    () => customer?.id ?? null
  );

  const [formData, setFormData] = useState(() => {
    const existingUnitText = upgradeContext
      ? `${upgradeContext.modelName}${
          upgradeContext.brand ? ` (${upgradeContext.brand})` : ""
        }`
      : "";

    return {
      productId: initialProduct
        ? String(initialProduct.id)
        : productIdParam || "",
      fullName: customer?.full_name || "",
      phone: customer?.phone || "",
      city: cleanPlaceholder(customer?.city),
      address: cleanPlaceholder(customer?.address),
      preferredDate: "",
      preferredTime: "",
      hasOldRoExchange: Boolean(upgradeContext),
      oldRoBrandOrModel: existingUnitText,
      paymentPreference: "pay_on_installation",
      notes: "",
    };
  });

  // Auto-fill if AuthContext finishes hydrating customer profile after initial mount
  if (customer && customer.id !== hydratedCustomerId) {
    setHydratedCustomerId(customer.id);
    setFormData((prev) => ({
      ...prev,
      fullName: prev.fullName || customer.full_name || "",
      phone: prev.phone || customer.phone || "",
      city: prev.city || cleanPlaceholder(customer.city),
      address: prev.address || cleanPlaceholder(customer.address),
    }));
  }

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [bookingConfirmation, setBookingConfirmation] = useState(null);

  const selectedProduct = domesticProducts.find(
    (product) =>
      String(product.id) === formData.productId ||
      (product.cmsId && String(product.cmsId) === formData.productId)
  );

  const activeEmiForSelected = activeEmiOffers.find(
    (offer) =>
      String(offer.product_id) === String(formData.productId) ||
      (selectedProduct &&
        String(offer.product_id) === String(selectedProduct.id))
  );

  const hasSelectedPrice =
    selectedProduct && typeof selectedProduct.price === "number";

  const today = new Date().toLocaleDateString("en-CA");

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    setSubmitError("");

    setFormData((previousData) => {
      const next = {
        ...previousData,
        [name]: type === "checkbox" ? checked : value,
      };
      if (
        name === "productId" &&
        previousData.paymentPreference === "seasonal_emi"
      ) {
        const stillHasOffer = activeEmiOffers.some(
          (offer) => String(offer.product_id) === String(value)
        );
        if (!stillHasOffer) {
          next.paymentPreference = "pay_on_installation";
        }
      }
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");
    setSubmitting(true);

    try {
      const response = await apiPost("/api/bookings", {
        product_id: selectedProduct
          ? String(selectedProduct.id)
          : formData.productId || null,
        product_name: selectedProduct
          ? selectedProduct.name
          : "Domestic RO Unit",
        full_name: formData.fullName,
        phone: formData.phone,
        city: formData.city,
        address: formData.address,
        preferred_date: formData.preferredDate,
        preferred_time: formData.preferredTime,
        has_old_ro_exchange: formData.hasOldRoExchange,
        old_ro_details: formData.oldRoBrandOrModel,
        payment_preference: formData.paymentPreference,
        notes: formData.notes,
      });

      sessionStorage.removeItem(UPGRADE_STORAGE_KEY);
      const saved = response.booking;

      setBookingConfirmation({
        bookingRef: saved.booking_ref,
        productName: saved.product_name,
        fullName: saved.full_name,
        phone: saved.phone,
        preferredDate: saved.preferred_date,
        preferredTime: saved.preferred_time,
        hasOldRoExchange: saved.has_old_ro_exchange,
        oldRoBrandOrModel: saved.old_ro_details,
      });

      window.scrollTo(0, 0);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Navbar />

      <main className="bn-page">
        <div className="bn-container">
          <Link to="/" className="bn-back">
            <ArrowLeft size={17} aria-hidden="true" />
            Back to Home
          </Link>

          {bookingConfirmation ? (
            <section className="bn-success-card">
              <CheckCircle size={54} aria-hidden="true" />

              <h1>Booking Request Confirmed</h1>

              <p className="bn-success-lead">
                Your domestic RO booking has been recorded with{" "}
                {businessInfo.shortName}. Our team will call you shortly to
                confirm availability, final pricing, and your installation
                visit.
              </p>

              <dl className="bn-confirmation-summary">
                <div>
                  <dt>Booking Reference</dt>
                  <dd>{bookingConfirmation.bookingRef}</dd>
                </div>

                <div>
                  <dt>Selected Model</dt>
                  <dd>{bookingConfirmation.productName}</dd>
                </div>

                <div>
                  <dt>Customer</dt>
                  <dd>
                    {bookingConfirmation.fullName} (
                    {bookingConfirmation.phone})
                  </dd>
                </div>

                <div>
                  <dt>Preferred Installation Slot</dt>
                  <dd>
                    {bookingConfirmation.preferredDate} •{" "}
                    {bookingConfirmation.preferredTime}
                  </dd>
                </div>

                {bookingConfirmation.hasOldRoExchange && (
                  <div>
                    <dt>Old RO Exchange</dt>
                    <dd>
                      Yes
                      {bookingConfirmation.oldRoBrandOrModel
                        ? ` (${bookingConfirmation.oldRoBrandOrModel})`
                        : ""}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="bn-success-actions">
                {isAuthenticated && (
                  <Link to="/dashboard/bookings" className="bn-primary-btn">
                    View Booking Status in Dashboard
                  </Link>
                )}

                <Link
                  to="/"
                  className={
                    isAuthenticated ? "bn-secondary-btn" : "bn-primary-btn"
                  }
                >
                  Return to Home
                </Link>
              </div>
            </section>
          ) : (
            <>
              <div className="bn-heading">
                <div className="bn-tag">
                  <Droplets size={15} aria-hidden="true" />
                  {upgradeContext
                    ? "EXISTING MODEL UPGRADE BOOKING"
                    : "DIRECT INSTALLATION BOOKING"}
                </div>

                <h1>
                  {upgradeContext
                    ? "Upgrade Your Domestic RO"
                    : "Book Your Domestic RO"}
                </h1>

                <p>
                  {customer
                    ? "Your saved customer details have been pre-filled below. Review your address, choose a convenient installation slot, and confirm."
                    : "Reserve your water purifier and choose a convenient installation slot. Our team will call to confirm availability, exact pricing, and installation timing."}
                </p>
              </div>

              <div className="bn-layout">
                <form className="bn-form" onSubmit={handleSubmit}>
                  {submitError && (
                    <div className="api-error-banner" role="alert">
                      {submitError}
                    </div>
                  )}

                  <div className="bn-section-title">1. Selected RO Model</div>

                  <div className="bn-group">
                    <label htmlFor="productId">Domestic RO Model *</label>

                    <select
                      id="productId"
                      name="productId"
                      value={
                        selectedProduct
                          ? String(selectedProduct.id)
                          : formData.productId
                      }
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select a domestic RO model</option>

                      {domesticProducts.map((product) => {
                        const isSameUpgradeModel = Boolean(
                          upgradeContext?.modelName &&
                            product.name.trim().toLowerCase() ===
                              upgradeContext.modelName.trim().toLowerCase()
                        );

                        return (
                          <option
                            key={product.slug || product.id}
                            value={String(product.id)}
                            disabled={isSameUpgradeModel}
                          >
                            {product.name} ({product.brand})
                            {isSameUpgradeModel ? " — Current Model" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="bn-divider" />

                  <div className="bn-section-title">
                    2. Customer &amp; Installation Address
                  </div>

                  <div className="bn-row">
                    <div className="bn-group">
                      <label htmlFor="fullName">Full Name *</label>
                      <input
                        id="fullName"
                        name="fullName"
                        type="text"
                        placeholder="Enter your full name"
                        value={formData.fullName}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="bn-group">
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

                  <div className="bn-group">
                    <label htmlFor="city">City / Area *</label>
                    <input
                      id="city"
                      name="city"
                      type="text"
                      placeholder="Enter your city or locality"
                      value={formData.city}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="bn-group">
                    <label htmlFor="address">
                      Full Installation Address *
                    </label>
                    <textarea
                      id="address"
                      name="address"
                      rows="3"
                      placeholder="Door no., street, landmark, and PIN code"
                      value={formData.address}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="bn-divider" />

                  <div className="bn-section-title">
                    3. Preferred Installation Schedule
                  </div>

                  <div className="bn-row">
                    <div className="bn-group">
                      <label htmlFor="preferredDate">Preferred Date *</label>
                      <input
                        id="preferredDate"
                        name="preferredDate"
                        type="date"
                        min={today}
                        value={formData.preferredDate}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="bn-group">
                      <label htmlFor="preferredTime">Preferred Time *</label>
                      <select
                        id="preferredTime"
                        name="preferredTime"
                        value={formData.preferredTime}
                        onChange={handleChange}
                        required
                      >
                        <option value="">Select time window</option>
                        <option value="9 AM – 12 PM">9 AM – 12 PM</option>
                        <option value="12 PM – 3 PM">12 PM – 3 PM</option>
                        <option value="3 PM – 6 PM">3 PM – 6 PM</option>
                      </select>
                    </div>
                  </div>

                  <div className="bn-exchange-box">
                    <label className="bn-checkbox-label">
                      <input
                        type="checkbox"
                        name="hasOldRoExchange"
                        checked={formData.hasOldRoExchange}
                        onChange={handleChange}
                      />

                      <span>
                        <RefreshCw size={15} aria-hidden="true" />
                        I have an existing RO unit to exchange
                      </span>
                    </label>

                    {formData.hasOldRoExchange && (
                      <div className="bn-group bn-exchange-input">
                        <label htmlFor="oldRoBrandOrModel">
                          Existing RO Brand / Condition (Optional)
                        </label>
                        <input
                          id="oldRoBrandOrModel"
                          name="oldRoBrandOrModel"
                          type="text"
                          placeholder="e.g., Old Empee Aqua / Branded unit, working or non-working"
                          value={formData.oldRoBrandOrModel}
                          onChange={handleChange}
                        />
                      </div>
                    )}
                  </div>

                  <div className="bn-divider" />

                  <div className="bn-section-title">
                    4. Payment Preference &amp; Notes
                  </div>

                  <div className="bn-group">
                    <label htmlFor="paymentPreference">
                      Preferred Payment Mode
                    </label>

                    <select
                      id="paymentPreference"
                      name="paymentPreference"
                      value={formData.paymentPreference}
                      onChange={handleChange}
                    >
                      <option value="pay_on_installation">
                        Pay on Installation (UPI / Cash)
                      </option>
                      <option value="online_after_confirmation">
                        Online Payment after Order Confirmation
                      </option>
                      {activeEmiForSelected && (
                        <option value="seasonal_emi">
                          {activeEmiForSelected.season_label} — 0% Interest (Up
                          to {activeEmiForSelected.max_months} months
                          {activeEmiForSelected.min_down_payment
                            ? `, min ₹${activeEmiForSelected.min_down_payment.toLocaleString("en-IN")} down`
                            : ""}
                          )
                        </option>
                      )}
                    </select>
                  </div>

                  <div className="bn-group">
                    <label htmlFor="notes">
                      Installation Notes (Optional)
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      rows="2"
                      placeholder="Mention borewell/municipal water source, kitchen counter or wall-mount preference, etc."
                      value={formData.notes}
                      onChange={handleChange}
                    />
                  </div>

                  <p className="bn-notice">
                    No upfront online payment is charged right now. Our team
                    will contact you to confirm the final price and schedule
                    installation.
                  </p>

                  <button
                    type="submit"
                    className="bn-submit-btn"
                    disabled={submitting}
                  >
                    {submitting
                      ? "Submitting Booking..."
                      : "Confirm Booking Request"}
                  </button>
                </form>

                <aside className="bn-summary-card">
                  <h2>Order Summary</h2>

                  {selectedProduct ? (
                    <>
                      <div className="bn-summary-media">
                        {selectedProduct.image ? (
                          <img
                            src={selectedProduct.image}
                            alt={selectedProduct.name}
                          />
                        ) : (
                          <div className="bn-summary-placeholder">
                            <Droplets
                              size={44}
                              strokeWidth={1.3}
                              aria-hidden="true"
                            />
                            <span>PRODUCT IMAGE</span>
                          </div>
                        )}
                      </div>

                      {selectedProduct.brand && (
                        <span className="bn-summary-brand">
                          {selectedProduct.brand}
                        </span>
                      )}

                      <h3>{selectedProduct.name}</h3>

                      {selectedProduct.purificationTech && (
                        <p className="bn-summary-tech">
                          {selectedProduct.purificationTech}
                        </p>
                      )}

                      <div className="bn-summary-price">
                        <span>Estimated Price</span>
                        <strong>
                          {hasSelectedPrice
                            ? `₹${selectedProduct.price.toLocaleString("en-IN")}`
                            : "Confirmed before installation"}
                        </strong>
                      </div>

                      <Link
                        to={`/products/${selectedProduct.slug || selectedProduct.id}`}
                        className="bn-summary-details-link"
                      >
                        View full model specifications
                      </Link>
                    </>
                  ) : (
                    <p className="bn-summary-empty">
                      Select a domestic RO model from the form to preview its
                      summary here.
                    </p>
                  )}

                  <ul className="bn-reassurance-list">
                    <li>
                      <Calendar size={16} aria-hidden="true" />
                      <span>
                        Installation date &amp; time confirmed over call before
                        technician dispatch.
                      </span>
                    </li>

                    <li>
                      <ShieldCheck size={16} aria-hidden="true" />
                      <span>
                        Input TDS check &amp; output calibration included during
                        installation.
                      </span>
                    </li>
                  </ul>
                </aside>
              </div>
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default BookNow;