import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { ArrowLeft, Droplets, CheckCircle } from "lucide-react";

import { apiPost } from "../api/client";
import { useSiteData } from "../context/useSiteData";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./BookDemo.css";

function BookDemo() {
  const { domesticProducts, businessInfo } = useSiteData();
  const [searchParams] = useSearchParams();
  const productIdParam = searchParams.get("productId");

  const initialProduct = domesticProducts.find(
    (product) =>
      String(product.id) === productIdParam ||
      (product.cmsId && String(product.cmsId) === productIdParam)
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    city: "",
    address: "",
    productId: initialProduct
      ? String(initialProduct.id)
      : productIdParam || "",
    preferredDate: "",
    preferredTime: "",
    message: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [demoRef, setDemoRef] = useState(null);

  const selectedProduct = domesticProducts.find(
    (product) =>
      String(product.id) === formData.productId ||
      (product.cmsId && String(product.cmsId) === formData.productId)
  );

  function handleChange(event) {
    const { name, value } = event.target;
    setSubmitError("");

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");
    setSubmitting(true);

    try {
      const response = await apiPost("/api/quotes", {
        request_kind: "demo",
        customer_type: "domestic",
        product_id: selectedProduct
          ? String(selectedProduct.id)
          : formData.productId || null,
        product_name: selectedProduct ? selectedProduct.name : null,
        full_name: formData.name,
        phone: formData.phone,
        city: formData.city,
        address: formData.address,
        preferred_date: formData.preferredDate,
        preferred_time: formData.preferredTime,
        notes: formData.message,
      });

      setDemoRef(response.quote_request.reference_code);
      window.scrollTo(0, 0);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  const today = new Date().toLocaleDateString("en-CA");
  const minVisitCharge = businessInfo?.minVisitCharge ?? 300;
  const localCity = businessInfo?.city || "Hosur";

  return (
    <>
      <Navbar />

      <main className="booking-page">
        <div className="booking-container">
          <Link to="/" className="booking-back">
            <ArrowLeft size={17} />
            Back to Home
          </Link>

          {demoRef ? (
            <div className="booking-success">
              <CheckCircle size={55} />

              <h1>Demo Request Received!</h1>

              <p>
                Your demo request has been recorded under reference{" "}
                <strong>{demoRef}</strong>. Our team will contact you shortly to
                confirm your water test and demonstration slot.
              </p>

              <Link to="/" className="booking-submit">
                Return to Home
              </Link>
            </div>
          ) : (
            <>
              <div className="booking-heading">
                <div className="booking-tag">
                  <Droplets size={15} />
                  {(businessInfo?.shortName || "EMPEE AQUA").toUpperCase()}
                </div>

                <h1>Book Your RO Demo</h1>

                <p>
                  Interested in one of our water purifiers? Share your details
                  and preferred schedule. Our team will contact you to confirm
                  the visit.
                </p>
              </div>

              <form className="booking-form" onSubmit={handleSubmit}>
                {submitError && (
                  <div className="api-error-banner" role="alert">
                    {submitError}
                  </div>
                )}

                <div className="form-section-title">Your Details</div>

                <div className="form-group">
                  <label htmlFor="name">Full Name *</label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    placeholder="Enter your full name"
                    value={formData.name}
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

                <div className="form-group">
                  <label htmlFor="city">City / Area *</label>
                  <input
                    id="city"
                    name="city"
                    type="text"
                    placeholder="Enter your city or area"
                    value={formData.city}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="address">Full Address</label>
                  <textarea
                    id="address"
                    name="address"
                    rows="3"
                    placeholder="Enter your address for the demo visit"
                    value={formData.address}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-divider" />

                <div className="form-section-title">Demo Preferences</div>

                <div className="form-group">
                  <label htmlFor="productId">Interested Product *</label>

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
                    <option value="">Select a product</option>

                    {domesticProducts.map((product) => (
                      <option
                        key={product.slug || product.id}
                        value={String(product.id)}
                      >
                        {product.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-row">
                  <div className="form-group">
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

                  <div className="form-group">
                    <label htmlFor="preferredTime">Preferred Time *</label>

                    <select
                      id="preferredTime"
                      name="preferredTime"
                      value={formData.preferredTime}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select time</option>
                      <option value="09:00-12:00">9 AM – 12 PM</option>
                      <option value="12:00-15:00">12 PM – 3 PM</option>
                      <option value="15:00-18:00">3 PM – 6 PM</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="message">Additional Message (Optional)</label>

                  <textarea
                    id="message"
                    name="message"
                    rows="3"
                    placeholder="Any specific requirements?"
                    value={formData.message}
                    onChange={handleChange}
                  />
                </div>

                <p className="booking-notice">
                  <strong>Visit &amp; Demo Charge Notice:</strong> A minimum
                  service/visit charge of <strong>₹{minVisitCharge}</strong>{" "}
                  applies for local {localCity} visits (charges vary for
                  outstation locations). Preferred dates and times are requests
                  — our team will call to confirm your slot.
                </p>

                <button
                  type="submit"
                  className="booking-submit"
                  disabled={submitting}
                >
                  {submitting ? "Submitting Request..." : "Submit Demo Request"}
                </button>
              </form>
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default BookDemo;