import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle,
  Clock,
  Droplets,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from "lucide-react";

import { useSiteData } from "../../context/useSiteData";
import { apiPost } from "../../api/client";
import "./Contact.css";

const INITIAL_FORM_STATE = {
  fullName: "",
  phone: "",
  email: "",
  topic: "General Enquiry",
  message: "",
};

function Contact() {
  const { businessInfo } = useSiteData();
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const hasPhone = Boolean(businessInfo.phoneDisplay && businessInfo.phoneHref);
  const whatsappUrl = businessInfo.whatsappNumber
    ? `https://wa.me/${businessInfo.whatsappNumber}?text=${encodeURIComponent(
        `Hi ${businessInfo.shortName}, I have a question regarding your RO water purification products and services.`
      )}`
    : null;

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
      await apiPost("/api/contact", {
        full_name: formData.fullName,
        phone: formData.phone,
        email: formData.email,
        topic: formData.topic,
        message: formData.message,
      });

      setSubmitted(true);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setFormData(INITIAL_FORM_STATE);
    setSubmitError("");
    setSubmitted(false);
  }

  return (
    <section className="contact-section" id="contact">
      <div className="contact-container">
        <div className="contact-heading">
          <div className="contact-tag">
            <Droplets size={15} aria-hidden="true" />
            GET IN TOUCH
          </div>

          <h2>
            Have a Water Quality Question?
            <span> Talk to Our Team.</span>
          </h2>

          <p>
            Reach out for product guidance, domestic or commercial enquiries,
            AMC questions, or help choosing the right RO system for your water
            source.
          </p>
        </div>

        <div className="contact-layout">
          <aside className="contact-info-panel">
            <h3>Direct Contact Details</h3>
            <p className="contact-info-intro">
              Speak directly with {businessInfo.name} for practical advice on
              purifiers, spares, and site installations.
            </p>

            <div className="contact-items">
              <div className="contact-item">
                <div className="contact-item-icon">
                  <Phone size={19} aria-hidden="true" />
                </div>
                <div>
                  <span className="contact-item-label">Phone</span>
                  {hasPhone ? (
                    <a
                      href={`tel:${businessInfo.phoneHref}`}
                      className="contact-item-link"
                    >
                      {businessInfo.phoneDisplay}
                    </a>
                  ) : (
                    <span className="contact-item-pending">
                      Business phone number will be updated shortly
                    </span>
                  )}
                </div>
              </div>

              <div className="contact-item">
                <div className="contact-item-icon">
                  <MessageCircle size={19} aria-hidden="true" />
                </div>
                <div>
                  <span className="contact-item-label">WhatsApp</span>
                  {whatsappUrl ? (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="contact-item-link"
                    >
                      Chat on WhatsApp
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="contact-item-pending">
                      WhatsApp contact will be updated shortly
                    </span>
                  )}
                </div>
              </div>

              {businessInfo.email && (
                <div className="contact-item">
                  <div className="contact-item-icon">
                    <Mail size={19} aria-hidden="true" />
                  </div>
                  <div>
                    <span className="contact-item-label">Email</span>
                    <a
                      href={`mailto:${businessInfo.email}`}
                      className="contact-item-link"
                    >
                      {businessInfo.email}
                    </a>
                  </div>
                </div>
              )}

              <div className="contact-item">
                <div className="contact-item-icon">
                  <MapPin size={19} aria-hidden="true" />
                </div>
                <div>
                  <span className="contact-item-label">Business Address</span>
                  {businessInfo.address ? (
                    <p className="contact-item-text">{businessInfo.address}</p>
                  ) : (
                    <span className="contact-item-pending">
                      Office &amp; service address will be published shortly
                    </span>
                  )}

                  {businessInfo.googleMapsUrl && (
                    <a
                      href={businessInfo.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="contact-maps-link"
                    >
                      Open in Google Maps
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              {businessInfo.businessHours && (
                <div className="contact-item">
                  <div className="contact-item-icon">
                    <Clock size={19} aria-hidden="true" />
                  </div>
                  <div>
                    <span className="contact-item-label">Working Hours</span>
                    <p className="contact-item-text">
                      {businessInfo.businessHours}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {businessInfo.googleMapsEmbedUrl && (
              <div className="contact-map-embed">
                <iframe
                  src={businessInfo.googleMapsEmbedUrl}
                  title={`${businessInfo.name} Location`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            )}

            <div className="contact-quick-links">
              <span>Looking for a specific request?</span>
              <div className="contact-quick-actions">
                <Link to="/book-service">Get a Service</Link>
                <Link to="/request-quote?type=commercial">
                  Commercial Quote
                </Link>
              </div>
            </div>
          </aside>

          <div className="contact-form-panel">
            {submitted ? (
              <div className="contact-success">
                <CheckCircle size={48} aria-hidden="true" />
                <h3>Message Received</h3>
                <p>
                  Thank you for reaching out. Your enquiry has been saved to{" "}
                  {businessInfo.shortName}&apos;s inbox and our team will get
                  back to you shortly.
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="contact-reset-btn"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form className="contact-form" onSubmit={handleSubmit}>
                <h3>Send Us a Message</h3>

                {submitError && (
                  <div className="api-error-banner" role="alert">
                    {submitError}
                  </div>
                )}

                <div className="contact-form-row">
                  <div className="contact-group">
                    <label htmlFor="contact-fullName">Full Name *</label>
                    <input
                      id="contact-fullName"
                      name="fullName"
                      type="text"
                      placeholder="Enter your full name"
                      value={formData.fullName}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="contact-group">
                    <label htmlFor="contact-phone">Mobile Number *</label>
                    <input
                      id="contact-phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]{10}"
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      value={formData.phone}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="contact-form-row">
                  <div className="contact-group">
                    <label htmlFor="contact-email">Email (Optional)</label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      placeholder="Enter email address"
                      value={formData.email}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="contact-group">
                    <label htmlFor="contact-topic">Enquiry Topic *</label>
                    <select
                      id="contact-topic"
                      name="topic"
                      value={formData.topic}
                      onChange={handleChange}
                      required
                    >
                      <option value="General Enquiry">General Enquiry</option>
                      <option value="Domestic RO Recommendation">
                        Domestic RO Recommendation
                      </option>
                      <option value="Commercial / Industrial Plant">
                        Commercial / Industrial Plant
                      </option>
                      <option value="RO Servicing / AMC">
                        RO Servicing / AMC
                      </option>
                      <option value="Spares & Filter Enquiry">
                        Spares &amp; Filter Enquiry
                      </option>
                    </select>
                  </div>
                </div>

                <div className="contact-group">
                  <label htmlFor="contact-message">Your Message *</label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows="4"
                    placeholder="Tell us about your water source, city/area, or how we can help..."
                    value={formData.message}
                    onChange={handleChange}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="contact-submit-btn"
                  disabled={submitting}
                >
                  <Send size={16} aria-hidden="true" />
                  {submitting ? "Sending Enquiry..." : "Send Enquiry"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default Contact;