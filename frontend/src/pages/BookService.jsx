import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Droplets,
  LogIn,
  ShieldCheck,
  UserPlus,
  Wrench,
} from "lucide-react";

import { servicesList } from "../data/servicesData";
import { useSiteData } from "../context/useSiteData";
import { apiPost } from "../api/client";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./BookService.css";

function BookService() {
  const { businessInfo } = useSiteData();
  const [viewMode, setViewMode] = useState("gateway"); // "gateway" | "guest"
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [ticketConfirmation, setTicketConfirmation] = useState(null);

  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    city: "",
    address: "",
    unitCategory: "domestic",
    roModelName: "",
    serviceType: "",
    approxInstallYear: "",
    issueDescription: "",
    preferredDate: "",
    preferredTime: "",
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [viewMode]);

  const today = new Date().toLocaleDateString("en-CA");
  const minVisitCharge = businessInfo?.minVisitCharge ?? 300;
  const localCity = businessInfo?.city || "Hosur";
  const shortName = businessInfo?.shortName || "Empee Aqua";

  function handleChange(event) {
    const { name, value } = event.target;
    setSubmitError("");

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  }

  async function handleGuestSubmit(event) {
    event.preventDefault();
    setSubmitError("");
    setSubmitting(true);

    try {
      const response = await apiPost("/api/service-requests/guest", {
        contact_name: formData.fullName,
        contact_phone: formData.phone,
        city: formData.city,
        address: formData.address,
        unit_category: formData.unitCategory,
        ro_model_name: formData.roModelName,
        service_type: formData.serviceType,
        approx_install_year: formData.approxInstallYear || null,
        issue_description: formData.issueDescription,
        preferred_date: formData.preferredDate,
        preferred_time: formData.preferredTime,
      });

      const saved = response.service_request;
      const matchedService = servicesList.find(
        (item) => item.id === saved.service_type
      );

      setTicketConfirmation({
        ticketRef: saved.ticket_ref,
        serviceLabel: matchedService
          ? matchedService.title
          : saved.service_type,
        roModelName: saved.ro_model_name,
        unitCategory: saved.unit_category,
        fullName: saved.contact_name,
        phone: saved.contact_phone,
        preferredDate: saved.preferred_date,
        preferredTime: saved.preferred_time,
        city: saved.city,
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

      <main className="bs-page">
        <div className="bs-container">
          {viewMode === "guest" && !ticketConfirmation ? (
            <button
              type="button"
              onClick={() => setViewMode("gateway")}
              className="bs-back-btn"
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Back to Service Options
            </button>
          ) : (
            <Link to="/" className="bs-back-link">
              <ArrowLeft size={17} aria-hidden="true" />
              Back to Home
            </Link>
          )}

          {ticketConfirmation ? (
            <section className="bs-success-card">
              <CheckCircle size={54} aria-hidden="true" />

              <h1>Service Request Logged</h1>

              <p className="bs-success-lead">
                Your guest service ticket has been saved with {shortName}&apos;s
                service desk. Please note your ticket reference below — our team
                will call you to confirm the technician visit.
              </p>

              <dl className="bs-confirmation-grid">
                <div>
                  <dt>Ticket Reference</dt>
                  <dd>{ticketConfirmation.ticketRef}</dd>
                </div>
                <div>
                  <dt>Service Type</dt>
                  <dd>{ticketConfirmation.serviceLabel}</dd>
                </div>
                <div>
                  <dt>RO Model &amp; Category</dt>
                  <dd>
                    {ticketConfirmation.roModelName} (
                    {ticketConfirmation.unitCategory === "commercial"
                      ? "Commercial"
                      : "Domestic"}
                    )
                  </dd>
                </div>
                <div>
                  <dt>Customer</dt>
                  <dd>
                    {ticketConfirmation.fullName} ({ticketConfirmation.phone})
                  </dd>
                </div>
                <div>
                  <dt>Preferred Visit Slot</dt>
                  <dd>
                    {ticketConfirmation.preferredDate} •{" "}
                    {ticketConfirmation.preferredTime}
                  </dd>
                </div>
                <div>
                  <dt>Location</dt>
                  <dd>{ticketConfirmation.city}</dd>
                </div>
              </dl>

              <div className="bs-success-actions">
                <Link to="/" className="bs-primary-btn">
                  Return to Home
                </Link>
              </div>
            </section>
          ) : viewMode === "gateway" ? (
            <>
              <div className="bs-heading">
                <div className="bs-tag">
                  <Droplets size={15} aria-hidden="true" />
                  {shortName.toUpperCase()} SERVICE DESK
                </div>

                <h1>Get RO Service &amp; Maintenance</h1>

                <p>
                  Already an {shortName} customer? Sign in to request service
                  directly from your registered RO units. First time booking
                  online? You can submit a guest service request in under a
                  minute.
                </p>
              </div>

              <div className="bs-gateway-grid">
                <article className="bs-choice-card bs-choice-featured">
                  <div className="bs-choice-icon">
                    <ShieldCheck size={24} aria-hidden="true" />
                  </div>

                  <span className="bs-choice-eyebrow">
                    EXISTING {shortName.toUpperCase()} CUSTOMER
                  </span>

                  <h2>Sign In to Your Customer Account</h2>

                  <p>
                    Access your dashboard to raise a service request without
                    re-entering your address or RO model details.
                  </p>

                  <ul className="bs-choice-benefits">
                    <li>Select directly from your domestic or commercial RO units</li>
                    <li>View past service history, warranty, and AMC status</li>
                    <li>Track live technician status &amp; pay service bills online</li>
                  </ul>

                  <div className="bs-choice-actions">
                    <Link
                      to="/login?redirect=/dashboard/services"
                      className="bs-primary-btn bs-full-btn"
                    >
                      <LogIn size={16} aria-hidden="true" />
                      Sign In &amp; Request Service
                    </Link>

                    <Link
                      to="/login?mode=signup&redirect=/dashboard/services"
                      className="bs-secondary-btn bs-full-btn"
                    >
                      <UserPlus size={16} aria-hidden="true" />
                      Create Customer Account
                    </Link>
                  </div>
                </article>

                <article className="bs-choice-card">
                  <div className="bs-choice-icon">
                    <Wrench size={24} aria-hidden="true" />
                  </div>

                  <span className="bs-choice-eyebrow">
                    NEW OR GUEST REQUEST
                  </span>

                  <h2>Continue as a Guest</h2>

                  <p>
                    Don&apos;t have an online account yet or need servicing for
                    another RO brand? Share your model name, address, and issue
                    directly.
                  </p>

                  <ul className="bs-choice-benefits">
                    <li>No account required to raise a repair or filter call</li>
                    <li>Supports both {shortName} and other RO brands</li>
                    <li>Our team calls to verify details and confirm the visit</li>
                  </ul>

                  <div className="bs-choice-actions">
                    <button
                      type="button"
                      onClick={() => setViewMode("guest")}
                      className="bs-secondary-btn bs-full-btn"
                    >
                      Continue with Guest Service Form
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              </div>
            </>
          ) : (
            <>
              <div className="bs-heading">
                <div className="bs-tag">
                  <Wrench size={15} aria-hidden="true" />
                  GUEST SERVICE REQUEST
                </div>

                <h1>Book a Service as a Guest</h1>

                <p>
                  Please enter your RO model name and address accurately so our
                  technician can carry the right compatible spares and filters.
                </p>
              </div>

              <form className="bs-form" onSubmit={handleGuestSubmit}>
                {submitError && (
                  <div className="api-error-banner" role="alert">
                    {submitError}
                  </div>
                )}

                <div className="bs-section-title">
                  1. Contact &amp; Service Address
                </div>

                <div className="bs-row">
                  <div className="bs-group">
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

                  <div className="bs-group">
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

                <div className="bs-group">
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

                <div className="bs-group">
                  <label htmlFor="address">Full Service Address *</label>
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

                <div className="bs-divider" />

                <div className="bs-section-title">
                  2. RO Unit &amp; Issue Details
                </div>

                <div className="bs-row">
                  <div className="bs-group">
                    <label htmlFor="unitCategory">RO System Type *</label>
                    <select
                      id="unitCategory"
                      name="unitCategory"
                      value={formData.unitCategory}
                      onChange={handleChange}
                      required
                    >
                      <option value="domestic">Domestic RO Purifier</option>
                      <option value="commercial">
                        Commercial / Industrial RO Plant
                      </option>
                    </select>
                  </div>

                  <div className="bs-group">
                    <label htmlFor="roModelName">
                      RO Brand / Model Name *
                    </label>
                    <input
                      id="roModelName"
                      name="roModelName"
                      type="text"
                      placeholder="e.g., Empee Aqua Home RO, Kent Grand, 250 LPH Plant"
                      value={formData.roModelName}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="bs-row">
                  <div className="bs-group">
                    <label htmlFor="serviceType">Service Required *</label>
                    <select
                      id="serviceType"
                      name="serviceType"
                      value={formData.serviceType}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select service type</option>
                      {servicesList.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bs-group">
                    <label htmlFor="approxInstallYear">
                      Approx. Installation Year (Optional)
                    </label>
                    <input
                      id="approxInstallYear"
                      name="approxInstallYear"
                      type="number"
                      min="2005"
                      max={new Date().getFullYear()}
                      placeholder="e.g., 2023"
                      value={formData.approxInstallYear}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="bs-group">
                  <label htmlFor="issueDescription">
                    Describe the Issue or Service Need *
                  </label>
                  <textarea
                    id="issueDescription"
                    name="issueDescription"
                    rows="3"
                    placeholder="e.g., Slow water output, high TDS taste, water leaking under sink, or routine filter change due"
                    value={formData.issueDescription}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="bs-divider" />

                <div className="bs-section-title">
                  3. Preferred Visit Schedule
                </div>

                <div className="bs-row">
                  <div className="bs-group">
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

                  <div className="bs-group">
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

                <p className="bs-notice">
                  <strong>Minimum Service Charge:</strong> A minimum visit
                  charge of <strong>₹{minVisitCharge}</strong> applies within
                  local {localCity} (varies by distance/location), excluding
                  replaced spares or filters. Preferred slots are confirmed over
                  call before technician dispatch.
                </p>

                <button
                  type="submit"
                  className="bs-primary-btn bs-full-btn"
                  disabled={submitting}
                >
                  {submitting
                    ? "Submitting Service Request..."
                    : "Submit Guest Service Request"}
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

export default BookService;