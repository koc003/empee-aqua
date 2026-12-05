
import { useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { ArrowLeft, Droplets, CheckCircle } from "lucide-react";

import { domesticProducts } from "../data/domesticProducts";
import Navbar from "../components/Navbar";
import "./BookDemo.css";

function BookDemo() {
  const [searchParams] = useSearchParams();

  const productId = searchParams.get("productId");

  const selectedProduct = domesticProducts.find(
    (product) => String(product.id) === productId
  );

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    city: "",
    address: "",
    productId: selectedProduct ? String(selectedProduct.id) : "",
    preferredDate: "",
    preferredTime: "",
    message: "",
  });

  const [submitted, setSubmitted] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();

    // Backend integration will be added later.
    // For now, this only demonstrates frontend validation and UI.
    setSubmitted(true);
  }

  const today = new Date().toLocaleDateString("en-CA");

  return (
    <>
      <Navbar />

      <main className="booking-page">
        <div className="booking-container">

          <Link to="/" className="booking-back">
            <ArrowLeft size={17} />
            Back to Home
          </Link>

          {submitted ? (
            <div className="booking-success">
              <CheckCircle size={55} />

              <h1>Thank You!</h1>

              <p>
                Your demo request form has passed frontend
                validation. Actual submission and confirmation
                will be enabled after backend integration.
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
                  EMPEE AQUA
                </div>

                <h1>Book Your RO Demo</h1>

                <p>
                  Interested in one of our water purifiers?
                  Share your details and preferred schedule.
                  Our team will contact you to confirm the visit.
                </p>
              </div>

              <form
                className="booking-form"
                onSubmit={handleSubmit}
              >
                <div className="form-section-title">
                  Your Details
                </div>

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

                <div className="form-section-title">
                  Demo Preferences
                </div>

                <div className="form-group">
                  <label htmlFor="productId">
                    Interested Product *
                  </label>

                  <select
                    id="productId"
                    name="productId"
                    value={formData.productId}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select a product</option>

                    {domesticProducts.map((product) => (
                      <option
                        key={product.id}
                        value={String(product.id)}
                      >
                        {product.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="preferredDate">
                      Preferred Date *
                    </label>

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
                    <label htmlFor="preferredTime">
                      Preferred Time *
                    </label>

                    <select
                      id="preferredTime"
                      name="preferredTime"
                      value={formData.preferredTime}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select time</option>
                      <option value="09:00-12:00">
                        9 AM – 12 PM
                      </option>
                      <option value="12:00-15:00">
                        12 PM – 3 PM
                      </option>
                      <option value="15:00-18:00">
                        3 PM – 6 PM
                      </option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="message">
                    Additional Message (Optional)
                  </label>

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
                  Your preferred date and time are requests,
                  not confirmed appointments. Our team will
                  contact you to finalize the schedule.
                </p>

                <button
                  type="submit"
                  className="booking-submit"
                >
                  Submit Demo Request
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </>
  );
}

export default BookDemo;
