import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Calendar,
  CheckCircle,
  Clock,
  Droplets,
  Factory,
  History,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from "lucide-react";

import { apiGet, apiPost } from "../api/client";
import { servicesList } from "../data/servicesData";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./CustomerDashboard.css";

const UPGRADE_STORAGE_KEY = "empee_upgrade_context";

const TICKET_STATUS_LABELS = {
  pending: "Pending Confirmation",
  assigned: "Technician Assigned",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const BOOKING_STATUS_LABELS = {
  pending: "Pending Confirmation",
  confirmed: "Confirmed",
  installed: "Installed",
  cancelled: "Cancelled",
};

function formatDate(isoString) {
  if (!isoString) return "—";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getServiceLabel(serviceId) {
  const found = servicesList.find((item) => item.id === serviceId);
  return found ? found.title : serviceId;
}

function CustomerDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const serviceFormRef = useRef(null);

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [unitFilter, setUnitFilter] = useState("all"); // "all" | "domestic" | "commercial"

  const [showServiceForm, setShowServiceForm] = useState(
    location.pathname === "/dashboard/services"
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [successBanner, setSuccessBanner] = useState("");

  const [serviceForm, setServiceForm] = useState({
    unitId: "",
    unitCategory: "domestic",
    roModelName: "",
    serviceType: "",
    issueDescription: "",
    preferredDate: "",
    preferredTime: "",
  });

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        const data = await apiGet("/api/customer/dashboard");
        if (cancelled) return;
        setDashboardData(data);

        const firstActiveUnit = data.units?.find((u) => u.status === "active");
        if (firstActiveUnit) {
          setServiceForm((prev) =>
            prev.unitId ? prev : { ...prev, unitId: String(firstActiveUnit.id) }
          );
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(error.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  const today = new Date().toLocaleDateString("en-CA");

  function startUpgradeFlow(unit = null) {
    const context = unit
      ? {
          unitId: unit.id,
          modelName: unit.model_name,
          brand: unit.brand,
          category: unit.category,
        }
      : {
          unitId: null,
          modelName: "Existing RO Unit",
          brand: "",
          category: "domestic",
        };

    sessionStorage.setItem(UPGRADE_STORAGE_KEY, JSON.stringify(context));

    const targetCategory =
      unit?.category === "commercial" ? "commercial" : "domestic";
    navigate(`/products?category=${targetCategory}&upgrade=1`);
  }

  function openServiceFormForUnit(unitId = "") {
    setFormError("");
    setSuccessBanner("");
    setShowServiceForm(true);
    if (unitId) {
      setServiceForm((prev) => ({ ...prev, unitId: String(unitId) }));
    }
    setTimeout(() => {
      serviceFormRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  }

  function handleFormChange(event) {
    const { name, value } = event.target;
    setFormError("");
    setServiceForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleRaiseService(event) {
    event.preventDefault();
    setFormError("");
    setSuccessBanner("");
    setSubmitting(true);

    try {
      const response = await apiPost("/api/customer/service-requests", {
        unit_id: serviceForm.unitId || "other",
        unit_category: serviceForm.unitCategory,
        ro_model_name: serviceForm.roModelName,
        service_type: serviceForm.serviceType,
        issue_description: serviceForm.issueDescription,
        preferred_date: serviceForm.preferredDate,
        preferred_time: serviceForm.preferredTime,
      });

      const createdTicket = response.service_request;

      setDashboardData((prev) =>
        prev
          ? {
              ...prev,
              service_requests: [
                createdTicket,
                ...(prev.service_requests || []),
              ],
            }
          : prev
      );

      setServiceForm((prev) => ({
        ...prev,
        roModelName: "",
        serviceType: "",
        issueDescription: "",
        preferredDate: "",
        preferredTime: "",
      }));
      setShowServiceForm(false);
      setSuccessBanner(
        `Service request ${createdTicket.ticket_ref} logged successfully. Our team will contact you to confirm the visit.`
      );
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  const customer = dashboardData?.customer;
  const units = dashboardData?.units || [];
  const tickets = dashboardData?.service_requests || [];
  const bookings = dashboardData?.bookings || [];

  const allActiveUnits = units.filter((u) => u.status === "active");
  const domesticCount = units.filter((u) => u.category === "domestic").length;
  const commercialCount = units.filter(
    (u) => u.category === "commercial"
  ).length;

  const filteredUnits = units.filter((u) =>
    unitFilter === "all" ? true : u.category === unitFilter
  );
  const activeUnits = filteredUnits.filter((u) => u.status === "active");
  const historyUnits = filteredUnits.filter((u) => u.status !== "active");

  const openTicketsCount = tickets.filter(
    (t) => !["completed", "cancelled"].includes(t.status)
  ).length;
  const activeAmcCount = allActiveUnits.filter(
    (u) => u.amc_status === "active"
  ).length;

  function findReplacementModelName(oldUnitId) {
    const replacement = units.find((u) => u.replaced_unit_id === oldUnitId);
    return replacement ? replacement.model_name : null;
  }

  return (
    <>
      <Navbar />

      <main className="cd-page">
        <div className="cd-container">
          {loading ? (
            <div className="cd-state-card">Loading your dashboard...</div>
          ) : loadError ? (
            <div className="cd-state-card cd-state-error">{loadError}</div>
          ) : (
            <>
              {/* Top Profile Header */}
              <section className="cd-hero">
                <div>
                  <div className="cd-eyebrow">
                    <Droplets size={14} aria-hidden="true" />
                    CUSTOMER PORTAL
                    {customer?.customer_number && (
                      <span className="cd-cust-badge">
                        Customer #{customer.customer_number}
                      </span>
                    )}
                  </div>

                  <h1>Welcome, {customer?.full_name}</h1>

                  <div className="cd-meta-row">
                    <span>
                      <Phone size={14} aria-hidden="true" />
                      {customer?.phone}
                    </span>
                    <span>
                      <MapPin size={14} aria-hidden="true" />
                      {customer?.address}, {customer?.city}
                    </span>
                  </div>
                </div>

                <div className="cd-hero-actions">
                  <button
                    type="button"
                    className="cd-primary-btn"
                    onClick={() => openServiceFormForUnit()}
                  >
                    <Plus size={16} aria-hidden="true" />
                    Raise Service Request
                  </button>

                  <Link to="/products" className="cd-secondary-btn">
                    Browse RO Models
                  </Link>
                </div>
              </section>

              {/* Dedicated Upgrade Existing Model CTA Banner */}
              <section className="cd-upgrade-banner">
                <div className="cd-upgrade-copy">
                  <span className="cd-upgrade-tag">
                    <RefreshCw size={13} aria-hidden="true" />
                    RO EXCHANGE &amp; UPGRADE
                  </span>
                  <h2>Want to upgrade an existing RO model?</h2>
                  <p>
                    Pick a newer domestic or commercial purifier from our
                    catalogue — your customer details and exchange info will be
                    auto-filled when you book.
                  </p>
                </div>

                <button
                  type="button"
                  className="cd-upgrade-btn"
                  onClick={() =>
                    startUpgradeFlow(
                      allActiveUnits.length === 1 ? allActiveUnits[0] : null
                    )
                  }
                >
                  Upgrade Existing Model
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </section>

              {successBanner && (
                <div className="cd-success-banner" role="status">
                  <CheckCircle size={18} aria-hidden="true" />
                  <span>{successBanner}</span>
                </div>
              )}

              {/* Summary Stats */}
              <section className="cd-stats-grid">
                <div className="cd-stat-card">
                  <span>Active RO Units</span>
                  <strong>{allActiveUnits.length}</strong>
                </div>
                <div className="cd-stat-card">
                  <span>Open Service Tickets</span>
                  <strong>{openTicketsCount}</strong>
                </div>
                <div className="cd-stat-card">
                  <span>Booking Requests</span>
                  <strong>{bookings.length}</strong>
                </div>
                <div className="cd-stat-card">
                  <span>Active AMC Plans</span>
                  <strong>{activeAmcCount}</strong>
                </div>
              </section>

              {/* Raise Service Request Form */}
              {showServiceForm && (
                <section className="cd-section-card" ref={serviceFormRef}>
                  <div className="cd-section-header">
                    <div>
                      <h2>Raise a Service Request</h2>
                      <p>
                        Select one of your registered RO units — your address
                        and model details are attached automatically.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="cd-text-btn"
                      onClick={() => setShowServiceForm(false)}
                    >
                      Cancel
                    </button>
                  </div>

                  {formError && (
                    <div className="api-error-banner" role="alert">
                      {formError}
                    </div>
                  )}

                  <form className="cd-form" onSubmit={handleRaiseService}>
                    <div className="cd-form-row">
                      <div className="cd-form-group">
                        <label htmlFor="cd-unitId">Select RO Unit *</label>
                        <select
                          id="cd-unitId"
                          name="unitId"
                          value={serviceForm.unitId}
                          onChange={handleFormChange}
                          required
                        >
                          <option value="">Choose a unit</option>
                          {allActiveUnits.map((unit) => (
                            <option key={unit.id} value={String(unit.id)}>
                              {unit.model_name} ({unit.brand} •{" "}
                              {unit.category === "commercial"
                                ? "Commercial"
                                : "Domestic"}
                              )
                            </option>
                          ))}
                          <option value="other">
                            Other / Unlisted RO Unit
                          </option>
                        </select>
                      </div>

                      <div className="cd-form-group">
                        <label htmlFor="cd-serviceType">
                          Service Required *
                        </label>
                        <select
                          id="cd-serviceType"
                          name="serviceType"
                          value={serviceForm.serviceType}
                          onChange={handleFormChange}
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
                    </div>

                    {serviceForm.unitId === "other" && (
                      <div className="cd-form-row">
                        <div className="cd-form-group">
                          <label htmlFor="cd-unitCategory">
                            RO System Type *
                          </label>
                          <select
                            id="cd-unitCategory"
                            name="unitCategory"
                            value={serviceForm.unitCategory}
                            onChange={handleFormChange}
                            required
                          >
                            <option value="domestic">Domestic RO</option>
                            <option value="commercial">Commercial RO</option>
                          </select>
                        </div>

                        <div className="cd-form-group">
                          <label htmlFor="cd-roModelName">
                            RO Brand / Model *
                          </label>
                          <input
                            id="cd-roModelName"
                            name="roModelName"
                            type="text"
                            placeholder="e.g., Kent Grand / 250 LPH Plant"
                            value={serviceForm.roModelName}
                            onChange={handleFormChange}
                            required
                          />
                        </div>
                      </div>
                    )}

                    <div className="cd-form-group">
                      <label htmlFor="cd-issueDescription">
                        Describe the Issue *
                      </label>
                      <textarea
                        id="cd-issueDescription"
                        name="issueDescription"
                        rows="3"
                        placeholder="e.g., Slow flow, TDS high, routine filter replacement, water leak..."
                        value={serviceForm.issueDescription}
                        onChange={handleFormChange}
                        required
                      />
                    </div>

                    <div className="cd-form-row">
                      <div className="cd-form-group">
                        <label htmlFor="cd-preferredDate">
                          Preferred Date *
                        </label>
                        <input
                          id="cd-preferredDate"
                          name="preferredDate"
                          type="date"
                          min={today}
                          value={serviceForm.preferredDate}
                          onChange={handleFormChange}
                          required
                        />
                      </div>

                      <div className="cd-form-group">
                        <label htmlFor="cd-preferredTime">
                          Preferred Time *
                        </label>
                        <select
                          id="cd-preferredTime"
                          name="preferredTime"
                          value={serviceForm.preferredTime}
                          onChange={handleFormChange}
                          required
                        >
                          <option value="">Select time window</option>
                          <option value="9 AM – 12 PM">9 AM – 12 PM</option>
                          <option value="12 PM – 3 PM">12 PM – 3 PM</option>
                          <option value="3 PM – 6 PM">3 PM – 6 PM</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="cd-primary-btn"
                      disabled={submitting}
                    >
                      {submitting
                        ? "Submitting Request..."
                        : "Submit Service Request"}
                    </button>
                  </form>
                </section>
              )}

              {/* Registered RO Units (Active + Model History with Category Filters) */}
              <section className="cd-section-card">
                <div className="cd-section-header">
                  <div>
                    <h2>My RO Units &amp; Model History</h2>
                    <p>
                      All domestic and commercial systems linked to your
                      account, separated into active units and past exchanges.
                    </p>
                  </div>

                  {units.length > 0 && (
                    <div
                      className="cd-filter-pills"
                      role="group"
                      aria-label="Filter RO units by category"
                    >
                      <button
                        type="button"
                        className={`cd-filter-pill ${
                          unitFilter === "all" ? "active" : ""
                        }`}
                        onClick={() => setUnitFilter("all")}
                      >
                        All ({units.length})
                      </button>
                      <button
                        type="button"
                        className={`cd-filter-pill ${
                          unitFilter === "domestic" ? "active" : ""
                        }`}
                        onClick={() => setUnitFilter("domestic")}
                      >
                        Domestic ({domesticCount})
                      </button>
                      <button
                        type="button"
                        className={`cd-filter-pill ${
                          unitFilter === "commercial" ? "active" : ""
                        }`}
                        onClick={() => setUnitFilter("commercial")}
                      >
                        Commercial ({commercialCount})
                      </button>
                    </div>
                  )}
                </div>

                {units.length === 0 ? (
                  <div className="cd-empty-box">
                    <p>
                      No RO units are linked to your account yet. Units
                      installed by Empee Aqua will appear here once updated by
                      our team.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Active Models */}
                    <div className="cd-subsection-label">
                      Active Units ({activeUnits.length})
                    </div>

                    {activeUnits.length === 0 ? (
                      <div className="cd-empty-box">
                        No active{" "}
                        {unitFilter === "all" ? "" : `${unitFilter} `}units
                        found.
                      </div>
                    ) : (
                      <div className="cd-units-grid">
                        {activeUnits.map((unit) => {
                          const isCommercial = unit.category === "commercial";
                          return (
                            <article key={unit.id} className="cd-unit-card">
                              <div className="cd-unit-top">
                                <span
                                  className={`cd-cat-tag ${
                                    isCommercial
                                      ? "cd-cat-commercial"
                                      : "cd-cat-domestic"
                                  }`}
                                >
                                  {isCommercial ? (
                                    <Factory size={13} aria-hidden="true" />
                                  ) : (
                                    <Droplets size={13} aria-hidden="true" />
                                  )}
                                  {isCommercial
                                    ? "Commercial RO"
                                    : "Domestic RO"}
                                </span>

                                <span className="cd-pill cd-pill-active">
                                  Active
                                </span>
                              </div>

                              <h3>{unit.model_name}</h3>
                              <p className="cd-unit-brand">
                                {unit.brand}
                                {unit.serial_number
                                  ? ` • Serial: ${unit.serial_number}`
                                  : ""}
                              </p>

                              {unit.installation_address && (
                                <p className="cd-unit-location">
                                  <MapPin size={13} aria-hidden="true" />
                                  {unit.installation_address}
                                </p>
                              )}

                              <dl className="cd-unit-details">
                                <div>
                                  <dt>Installed</dt>
                                  <dd>{formatDate(unit.install_date)}</dd>
                                </div>
                                <div>
                                  <dt>Warranty Till</dt>
                                  <dd>{formatDate(unit.warranty_end)}</dd>
                                </div>
                                <div>
                                  <dt>AMC Status</dt>
                                  <dd className="cd-capitalize">
                                    {unit.amc_status}
                                    {unit.amc_expiry
                                      ? ` (till ${formatDate(unit.amc_expiry)})`
                                      : ""}
                                  </dd>
                                </div>
                              </dl>

                              {unit.replaced_unit_id && (
                                <div className="cd-exchange-tag">
                                  <RefreshCw size={13} aria-hidden="true" />
                                  Upgraded via old RO exchange
                                </div>
                              )}

                              <div className="cd-unit-actions">
                                <button
                                  type="button"
                                  className="cd-unit-action-btn"
                                  onClick={() => openServiceFormForUnit(unit.id)}
                                >
                                  <Wrench size={14} aria-hidden="true" />
                                  Request Service
                                </button>

                                <button
                                  type="button"
                                  className="cd-unit-upgrade-btn"
                                  onClick={() => startUpgradeFlow(unit)}
                                >
                                  <RefreshCw size={14} aria-hidden="true" />
                                  Upgrade Model
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}

                    {/* Past / Exchanged Model History */}
                    {historyUnits.length > 0 && (
                      <div className="cd-history-block">
                        <div className="cd-subsection-label cd-history-label">
                          <History size={14} aria-hidden="true" />
                          Model History — Exchanged &amp; Past Units (
                          {historyUnits.length})
                        </div>

                        <div className="cd-history-list">
                          {historyUnits.map((unit) => {
                            const isCommercial = unit.category === "commercial";
                            const replacementName = findReplacementModelName(
                              unit.id
                            );
                            return (
                              <article
                                key={unit.id}
                                className="cd-history-item"
                              >
                                <div className="cd-history-main">
                                  <div className="cd-history-badges">
                                    <span
                                      className={`cd-cat-tag ${
                                        isCommercial
                                          ? "cd-cat-commercial"
                                          : "cd-cat-domestic"
                                      }`}
                                    >
                                      {isCommercial ? (
                                        <Factory size={12} aria-hidden="true" />
                                      ) : (
                                        <Droplets
                                          size={12}
                                          aria-hidden="true"
                                        />
                                      )}
                                      {isCommercial
                                        ? "Commercial RO"
                                        : "Domestic RO"}
                                    </span>

                                    <span
                                      className={`cd-pill cd-pill-${unit.status}`}
                                    >
                                      {unit.status === "exchanged"
                                        ? "Exchanged"
                                        : "Retired"}
                                    </span>
                                  </div>

                                  <h4>
                                    {unit.model_name}{" "}
                                    <span>({unit.brand})</span>
                                  </h4>

                                  <div className="cd-history-meta">
                                    <span>
                                      Installed: {formatDate(unit.install_date)}
                                    </span>
                                    {replacementName && (
                                      <span className="cd-replacement-note">
                                        <RefreshCw
                                          size={12}
                                          aria-hidden="true"
                                        />
                                        Upgraded to {replacementName}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>

              {/* Saved Booking & Upgrade Requests */}
              <section className="cd-section-card">
                <div className="cd-section-header">
                  <div>
                    <h2>My Bookings &amp; Upgrade Requests</h2>
                    <p>
                      Track your new RO orders, model upgrades, and installation
                      status.
                    </p>
                  </div>

                  <Link to="/products" className="cd-secondary-btn">
                    <Package size={15} aria-hidden="true" />
                    New Booking
                  </Link>
                </div>

                {bookings.length === 0 ? (
                  <div className="cd-empty-box">
                    <p>
                      You don&apos;t have any RO booking or upgrade requests
                      yet. Explore our models to book a new purifier or exchange
                      an older unit.
                    </p>
                  </div>
                ) : (
                  <div className="cd-tickets-list">
                    {bookings.map((booking) => (
                      <article key={booking.id} className="cd-ticket-card">
                        <div className="cd-ticket-top">
                          <div>
                            <span className="cd-ticket-ref">
                              {booking.booking_ref}
                            </span>
                            <h3>{booking.product_name}</h3>
                          </div>

                          <span
                            className={`cd-pill cd-pill-${booking.status}`}
                          >
                            {BOOKING_STATUS_LABELS[booking.status] ||
                              booking.status}
                          </span>
                        </div>

                        <div className="cd-ticket-meta">
                          <span>
                            <Calendar size={14} aria-hidden="true" />
                            Preferred Slot: {formatDate(booking.preferred_date)}
                            {booking.preferred_time
                              ? ` • ${booking.preferred_time}`
                              : ""}
                          </span>

                          <span>
                            <MapPin size={14} aria-hidden="true" />
                            {booking.address}, {booking.city}
                          </span>

                          <span>
                            <Clock size={14} aria-hidden="true" />
                            Submitted: {formatDate(booking.created_at)}
                          </span>
                        </div>

                        {booking.has_old_ro_exchange && (
                          <div className="cd-ticket-work">
                            <span className="cd-exchange-inline">
                              <RefreshCw size={14} aria-hidden="true" />
                              <strong>Upgrade / Exchange:</strong>{" "}
                              {booking.old_ro_details || "Old RO unit exchange"}
                            </span>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {/* Service Tickets History */}
              <section className="cd-section-card">
                <div className="cd-section-header">
                  <div>
                    <h2>Service Requests &amp; History</h2>
                    <p>
                      Track technician assignment, work notes, and billing
                      updates.
                    </p>
                  </div>
                </div>

                {tickets.length === 0 ? (
                  <div className="cd-empty-box">
                    <p>
                      You haven&apos;t raised any service requests online yet.
                      Use <strong>Raise Service Request</strong> above whenever
                      you need filter changes, repair, or AMC servicing.
                    </p>
                  </div>
                ) : (
                  <div className="cd-tickets-list">
                    {tickets.map((ticket) => (
                      <article key={ticket.id} className="cd-ticket-card">
                        <div className="cd-ticket-top">
                          <div>
                            <span className="cd-ticket-ref">
                              {ticket.ticket_ref}
                            </span>
                            <h3>
                              {getServiceLabel(ticket.service_type)} —{" "}
                              {ticket.ro_model_name}
                            </h3>
                          </div>

                          <span className={`cd-pill cd-pill-${ticket.status}`}>
                            {TICKET_STATUS_LABELS[ticket.status] ||
                              ticket.status}
                          </span>
                        </div>

                        <p className="cd-ticket-desc">
                          {ticket.issue_description}
                        </p>

                        <div className="cd-ticket-meta">
                          <span
                            className={`cd-cat-tag ${
                              ticket.unit_category === "commercial"
                                ? "cd-cat-commercial"
                                : "cd-cat-domestic"
                            }`}
                          >
                            {ticket.unit_category === "commercial"
                              ? "Commercial"
                              : "Domestic"}
                          </span>

                          <span>
                            <Calendar size={14} aria-hidden="true" />
                            Preferred: {formatDate(ticket.preferred_date)}
                            {ticket.preferred_time
                              ? ` • ${ticket.preferred_time}`
                              : ""}
                          </span>

                          <span>
                            <Clock size={14} aria-hidden="true" />
                            Logged: {formatDate(ticket.created_at)}
                          </span>

                          {ticket.assigned_technician_name && (
                            <span>
                              <ShieldCheck size={14} aria-hidden="true" />
                              Technician: {ticket.assigned_technician_name}
                            </span>
                          )}
                        </div>

                        {(ticket.spares_used ||
                          ticket.service_charge !== null) && (
                          <div className="cd-ticket-work">
                            {ticket.spares_used && (
                              <div>
                                <strong>Spares / Work:</strong>{" "}
                                {ticket.spares_used}
                              </div>
                            )}
                            {ticket.service_charge !== null && (
                              <div>
                                <strong>Service Charge:</strong> ₹
                                {Number(ticket.service_charge).toLocaleString(
                                  "en-IN"
                                )}{" "}
                                ({ticket.payment_status})
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default CustomerDashboard;