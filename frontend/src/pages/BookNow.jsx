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

import { domesticProducts } from "../data/domesticProducts";
import { businessInfo } from "../data/businessInfo";
import Navbar from "../components/Navbar";
import "./BookNow.css";

function BookNow() {
  const [searchParams] = useSearchParams();
  const productIdParam = searchParams.get("productId");

  const initialProduct = domesticProducts.find(
    (product) => String(product.id) === productIdParam
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [formData, setFormData] = useState({
    productId: initialProduct ? String(initialProduct.id) : "",
    fullName: "",
    phone: "",
    city: "",
    address: "",
    preferredDate: "",
    preferredTime: "",
    hasOldRoExchange: false,
    oldRoBrandOrModel: "",
    paymentPreference: "pay_on_installation",
    notes: "",
  });

  const [bookingConfirmation, setBookingConfirmation] = useState(null);

  const selectedProduct = domesticProducts.find(
    (product) => String(product.id) === formData.productId
  );

  const hasSelectedPrice =
    selectedProduct && typeof selectedProduct.price === "number";

  const today = new Date().toLocaleDateString("en-CA");

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();

    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);

    // Backend order creation & Razorpay integration will be connected in Phase 2.
    setBookingConfirmation({
      bookingRef: `EA-BK-${dateStamp}-${randomSuffix}`,
      productName: selectedProduct ? selectedProduct.name : "Domestic RO Unit",
      productBrand: selectedProduct ? selectedProduct.brand : businessInfo.shortName,
      price: hasSelectedPrice ? selectedProduct.price : null,
      ...formData,
    });

    window.scrollTo(0, 0);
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

              <h1>Booking Request Received</h1>

              <p className="bn-success-lead">
                Frontend validation passed. Once backend integration is active,
                this order request will be recorded directly for{" "}
                {businessInfo.shortName} to confirm stock, final price, and your
                installation visit.
              </p>

              <dl className="bn-confirmation-summary">
                <div>
                  <dt>Preview Reference</dt>
                  <dd>{bookingConfirmation.bookingRef}</dd>
                </div>
                <div>
                  <dt>Selected Model</dt>
                  <dd>{bookingConfirmation.productName}</dd>
                </div>
                <div>
                  <dt>Customer</dt>
                  <dd>
                    {bookingConfirmation.fullName} ({bookingConfirmation.phone})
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
                <Link to="/" className="bn-primary-btn">
                  Return to Home
                </Link>
              </div>
            </section>
          ) : (
            <>
              <div className="bn-heading">
                <div className="bn-tag">
                  <Droplets size={15} aria-hidden="true" />
                  DIRECT INSTALLATION BOOKING
                </div>

                <h1>Book Your Domestic RO</h1>

                <p>
                  Reserve your water purifier and choose a convenient
                  installation slot. Our team will call to confirm availability,
                  exact pricing, and installation timing.
                </p>
              </div>

              <div className="bn-layout">
                {/* Left Column: Booking Form */}
                <form className="bn-form" onSubmit={handleSubmit}>
                  <div className="bn-section-title">1. Selected RO Model</div>

                  <div className="bn-group">
                    <label htmlFor="productId">Domestic RO Model *</label>
                    <select
                      id="productId"
                      name="productId"
                      value={formData.productId}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select a domestic RO model</option>
                      {domesticProducts.map((product) => (
                        <option key={product.id} value={String(product.id)}>
                          {product.name} ({product.brand})
                        </option>
                      ))}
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

                  {/* Old RO Exchange Option */}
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

                  <button type="submit" className="bn-submit-btn">
                    Confirm Booking Request
                  </button>
                </form>

                {/* Right Column: Live Order Summary Card */}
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
    </>
  );
}

export default BookNow;