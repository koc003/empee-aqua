import { useEffect, useState } from "react";
import {
  Building2,
  Calendar,
  CheckCircle,
  Droplets,
  Factory,
  FileText,
  IndianRupee,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";

import { apiGet, apiPatch, apiPost } from "../api/client";
import { servicesList } from "../data/servicesData";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./AdminDashboard.css";

const TICKET_STATUSES = [
  "pending",
  "assigned",
  "in_progress",
  "completed",
  "cancelled",
];

const BOOKING_STATUSES = ["pending", "confirmed", "installed", "cancelled"];
const QUOTE_STATUSES = ["new", "contacted", "quoted", "converted", "closed"];
const CONTACT_STATUSES = ["unread", "replied", "resolved"];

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

function AdminTicketCard({ ticket, technicians, onSave }) {
  const [assignedTechId, setAssignedTechId] = useState(
    ticket.assigned_technician_id ? String(ticket.assigned_technician_id) : ""
  );
  const [status, setStatus] = useState(ticket.status);
  const [sparesUsed, setSparesUsed] = useState(ticket.spares_used || "");
  const [techNotes, setTechNotes] = useState(ticket.technician_notes || "");
  const [serviceCharge, setServiceCharge] = useState(
    ticket.service_charge !== null && ticket.service_charge !== undefined
      ? String(ticket.service_charge)
      : ""
  );
  const [markPaid, setMarkPaid] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState(
    ticket.payment_method || "upi"
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(ticket.id, {
        assigned_technician_id: assignedTechId || null,
        status,
        spares_used: sparesUsed,
        technician_notes: techNotes,
        service_charge: serviceCharge === "" ? null : serviceCharge,
        mark_paid: markPaid,
        payment_method: paymentMethod,
      });
      setMarkPaid(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="ad-item-card">
      <div className="ad-item-top">
        <div>
          <div className="ad-badges-inline">
            <span className="ad-ref">{ticket.ticket_ref}</span>
            <span
              className={`ad-cat-pill ${
                ticket.unit_category === "commercial"
                  ? "ad-cat-commercial"
                  : "ad-cat-domestic"
              }`}
            >
              {ticket.unit_category === "commercial" ? "Commercial" : "Domestic"}
            </span>
            {ticket.is_guest && <span className="ad-tag-muted">Guest</span>}
            {ticket.customer_number && (
              <span className="ad-tag-muted">
                Cust #{ticket.customer_number}
              </span>
            )}
          </div>
          <h3>
            {getServiceLabel(ticket.service_type)} — {ticket.ro_model_name}
          </h3>
        </div>

        <div className="ad-badges-inline">
          <span className={`ad-pill ad-pill-${ticket.status}`}>
            {ticket.status.replace("_", " ")}
          </span>
          <span className={`ad-pill ad-pay-${ticket.payment_status}`}>
            {ticket.payment_status === "paid"
              ? `Paid ₹${Number(ticket.paid_amount).toLocaleString("en-IN")} (${ticket.payment_method})`
              : ticket.payment_status === "pending"
                ? `Unpaid ₹${Number(ticket.service_charge).toLocaleString("en-IN")}`
                : "Not Billed"}
          </span>
        </div>
      </div>

      <p className="ad-desc">{ticket.issue_description}</p>

      <div className="ad-meta-row">
        <span>
          <Users size={13} aria-hidden="true" />
          {ticket.contact_name}
        </span>
        <a href={`tel:${ticket.contact_phone}`} className="ad-phone-link">
          <Phone size={13} aria-hidden="true" />
          {ticket.contact_phone}
        </a>
        <span>
          <MapPin size={13} aria-hidden="true" />
          {ticket.address}, {ticket.city}
        </span>
        <span>
          <Calendar size={13} aria-hidden="true" />
          Preferred: {formatDate(ticket.preferred_date)}
          {ticket.preferred_time ? ` • ${ticket.preferred_time}` : ""}
        </span>
      </div>

      <form className="ad-controls-form" onSubmit={handleSubmit}>
        <div className="ad-controls-grid">
          <div className="ad-field">
            <label>Assign Technician</label>
            <select
              value={assignedTechId}
              onChange={(e) => {
                const nextTech = e.target.value;
                setAssignedTechId(nextTech);
                if (nextTech && status === "pending") {
                  setStatus("assigned");
                }
              }}
            >
              <option value="">Unassigned</option>
              {technicians.map((tech) => (
                <option key={tech.id} value={String(tech.id)}>
                  {tech.full_name} ({tech.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="ad-field">
            <label>Ticket Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {TICKET_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>

          <div className="ad-field">
            <label>Service Charge (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g., 650"
              value={serviceCharge}
              onChange={(e) => setServiceCharge(e.target.value)}
            />
          </div>

          <div className="ad-field">
            <label>Spares / Work Done</label>
            <input
              type="text"
              placeholder="e.g., Sediment + Carbon filter"
              value={sparesUsed}
              onChange={(e) => setSparesUsed(e.target.value)}
            />
          </div>
        </div>

        <div className="ad-controls-bottom">
          <input
            type="text"
            className="ad-notes-input"
            placeholder="Internal / technician notes (TDS reading, follow-up...)"
            value={techNotes}
            onChange={(e) => setTechNotes(e.target.value)}
          />

          {ticket.payment_status !== "paid" && (
            <div className="ad-pay-toggle">
              <label className="ad-checkbox">
                <input
                  type="checkbox"
                  checked={markPaid}
                  onChange={(e) => setMarkPaid(e.target.checked)}
                />
                <span>Mark Paid</span>
              </label>

              {markPaid && (
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="razorpay">Razorpay</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              )}
            </div>
          )}

          <button type="submit" className="ad-save-btn" disabled={saving}>
            {saving ? "Saving..." : "Update Ticket"}
          </button>
        </div>
      </form>
    </article>
  );
}

function AdminBookingCard({ booking, onSave }) {
  const [status, setStatus] = useState(booking.status);
  const [quotedPrice, setQuotedPrice] = useState(
    booking.quoted_price !== null && booking.quoted_price !== undefined
      ? String(booking.quoted_price)
      : ""
  );
  const [saving, setSaving] = useState(false);

  async function handleUpdate(registerUnit = false) {
    setSaving(true);
    try {
      await onSave(booking.id, {
        status: registerUnit ? "installed" : status,
        quoted_price: quotedPrice === "" ? null : quotedPrice,
        register_unit: registerUnit,
      });
      if (registerUnit) setStatus("installed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="ad-item-card">
      <div className="ad-item-top">
        <div>
          <div className="ad-badges-inline">
            <span className="ad-ref">{booking.booking_ref}</span>
            {booking.has_old_ro_exchange && (
              <span className="ad-exchange-pill">
                <RefreshCw size={12} aria-hidden="true" />
                Old RO Exchange
              </span>
            )}
          </div>
          <h3>{booking.product_name}</h3>
        </div>

        <span className={`ad-pill ad-pill-${booking.status}`}>
          {booking.status}
        </span>
      </div>

      <div className="ad-meta-row">
        <span>
          <Users size={13} aria-hidden="true" />
          {booking.full_name}
        </span>
        <a href={`tel:${booking.phone}`} className="ad-phone-link">
          <Phone size={13} aria-hidden="true" />
          {booking.phone}
        </a>
        <span>
          <MapPin size={13} aria-hidden="true" />
          {booking.address}, {booking.city}
        </span>
        <span>
          <Calendar size={13} aria-hidden="true" />
          Slot: {formatDate(booking.preferred_date)}
          {booking.preferred_time ? ` • ${booking.preferred_time}` : ""}
        </span>
      </div>

      {(booking.old_ro_details || booking.notes) && (
        <div className="ad-info-strip">
          {booking.old_ro_details && (
            <span>
              <strong>Exchanging:</strong> {booking.old_ro_details}
            </span>
          )}
          {booking.notes && (
            <span>
              <strong>Notes:</strong> {booking.notes}
            </span>
          )}
        </div>
      )}

      <div className="ad-controls-bottom ad-booking-controls">
        <div className="ad-inline-fields">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {BOOKING_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="0"
            placeholder="Final Price (₹)"
            value={quotedPrice}
            onChange={(e) => setQuotedPrice(e.target.value)}
          />
        </div>

        <div className="ad-action-pair">
          <button
            type="button"
            className="ad-secondary-btn"
            disabled={saving}
            onClick={() => handleUpdate(false)}
          >
            {saving ? "Saving..." : "Save Status"}
          </button>

          {booking.status !== "installed" && (
            <button
              type="button"
              className="ad-save-btn"
              disabled={saving}
              onClick={() => handleUpdate(true)}
            >
              <CheckCircle size={14} aria-hidden="true" />
              Mark Installed &amp; Register Unit
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("tickets");
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackBanner, setFeedbackBanner] = useState("");
  const [ticketStatusFilter, setTicketStatusFilter] = useState("all");

  // Customer Register states
  const [customerQuery, setCustomerQuery] = useState("");
  const [searchingCustomers, setSearchingCustomers] = useState(false);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    customer_number: "",
    full_name: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    notes: "",
  });

  // Add RO Unit to Customer state
  const [addingUnitForId, setAddingUnitForId] = useState(null);
  const [newUnit, setNewUnit] = useState({
    category: "domestic",
    brand: "Empee Aqua",
    model_name: "",
    serial_number: "",
    installation_address: "",
    install_date: new Date().toLocaleDateString("en-CA"),
    warranty_end: "",
    amc_status: "none",
    amc_expiry: "",
    replaced_unit_id: "",
  });

  async function refreshOverview() {
    const data = await apiGet("/api/admin/overview");
    setOverview(data);
  }

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      try {
        const data = await apiGet("/api/admin/overview");
        if (!cancelled) setOverview(data);
      } catch (error) {
        if (!cancelled) setErrorMessage(error.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  function flashSuccess(message) {
    setErrorMessage("");
    setFeedbackBanner(message);
    setTimeout(() => setFeedbackBanner(""), 4000);
  }

  async function handleSaveTicket(ticketId, payload) {
    try {
      await apiPatch(`/api/admin/service-requests/${ticketId}`, payload);
      await refreshOverview();
      flashSuccess("Service ticket updated.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleSaveBooking(bookingId, payload) {
    try {
      const res = await apiPatch(`/api/admin/bookings/${bookingId}`, payload);
      await refreshOverview();
      flashSuccess(
        res.registered_unit
          ? "Booking marked installed and new RO unit registered on customer profile."
          : "Booking updated."
      );
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleQuoteStatus(quoteId, nextStatus) {
    try {
      await apiPatch(`/api/admin/quotes/${quoteId}`, { status: nextStatus });
      await refreshOverview();
      flashSuccess("Quotation status updated.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleContactStatus(enquiryId, nextStatus) {
    try {
      await apiPatch(`/api/admin/contact/${enquiryId}`, { status: nextStatus });
      await refreshOverview();
      flashSuccess("Contact enquiry updated.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleCustomerSearch(event) {
    event.preventDefault();
    setSearchingCustomers(true);
    setErrorMessage("");
    try {
      const qs = customerQuery.trim()
        ? `?q=${encodeURIComponent(customerQuery.trim())}`
        : "";
      const res = await apiGet(`/api/admin/customers${qs}`);
      setOverview((prev) =>
        prev ? { ...prev, customers: res.customers } : prev
      );
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setSearchingCustomers(false);
    }
  }

  async function handleAddCustomer(event) {
    event.preventDefault();
    setErrorMessage("");
    try {
      await apiPost("/api/admin/customers", newCustomer);
      setNewCustomer({
        customer_number: "",
        full_name: "",
        phone: "",
        email: "",
        city: "",
        address: "",
        notes: "",
      });
      setShowAddCustomer(false);
      await refreshOverview();
      flashSuccess("Customer added to Empee Aqua register.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleAddUnit(event, customerId) {
    event.preventDefault();
    setErrorMessage("");
    try {
      await apiPost(`/api/admin/customers/${customerId}/units`, {
        ...newUnit,
        replaced_unit_id: newUnit.replaced_unit_id || null,
      });
      setAddingUnitForId(null);
      setNewUnit({
        category: "domestic",
        brand: "Empee Aqua",
        model_name: "",
        serial_number: "",
        installation_address: "",
        install_date: new Date().toLocaleDateString("en-CA"),
        warranty_end: "",
        amc_status: "none",
        amc_expiry: "",
        replaced_unit_id: "",
      });
      await refreshOverview();
      flashSuccess("RO unit linked to customer profile.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  const stats = overview?.stats || {};
  const technicians = overview?.technicians || [];
  const tickets = overview?.service_requests || [];
  const bookings = overview?.bookings || [];
  const quotes = overview?.quote_requests || [];
  const enquiries = overview?.contact_enquiries || [];
  const customers = overview?.customers || [];

  const filteredTickets = tickets.filter((t) =>
    ticketStatusFilter === "all" ? true : t.status === ticketStatusFilter
  );

  return (
    <>
      <Navbar />

      <main className="ad-page">
        <div className="ad-container">
          <section className="ad-hero">
            <div>
              <div className="ad-eyebrow">
                <ShieldCheck size={14} aria-hidden="true" />
                EMPEE AQUA OPERATIONS DESK
              </div>
              <h1>Admin Control Center</h1>
              <p>
                Assign technicians, manage bookings &amp; upgrades, review
                commercial quotes, and maintain your customer RO register.
              </p>
            </div>

            <button
              type="button"
              className="ad-secondary-btn"
              onClick={() => refreshOverview()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Refresh Live Data
            </button>
          </section>

          {errorMessage && (
            <div className="api-error-banner" role="alert">
              {errorMessage}
            </div>
          )}

          {feedbackBanner && (
            <div className="ad-success-banner" role="status">
              <CheckCircle size={17} aria-hidden="true" />
              <span>{feedbackBanner}</span>
            </div>
          )}

          {loading ? (
            <div className="ad-state-card">Loading operations desk...</div>
          ) : (
            <>
              {/* KPI Metrics Bar */}
              <section className="ad-kpi-grid">
                <div className="ad-kpi-card">
                  <span>Open Tickets</span>
                  <strong>{stats.open_tickets ?? 0}</strong>
                </div>
                <div className="ad-kpi-card">
                  <span>Pending Bookings</span>
                  <strong>{stats.pending_bookings ?? 0}</strong>
                </div>
                <div className="ad-kpi-card">
                  <span>New Quotes / Demos</span>
                  <strong>{stats.new_quotes ?? 0}</strong>
                </div>
                <div className="ad-kpi-card">
                  <span>Registered Customers</span>
                  <strong>{stats.total_customers ?? 0}</strong>
                </div>
                <div className="ad-kpi-card">
                  <span>Active RO Units</span>
                  <strong>{stats.active_units ?? 0}</strong>
                </div>
                <div className="ad-kpi-card ad-kpi-revenue">
                  <span>Collected Revenue</span>
                  <strong>
                    <IndianRupee size={18} aria-hidden="true" />
                    {Number(stats.collected_revenue || 0).toLocaleString(
                      "en-IN"
                    )}
                  </strong>
                </div>
              </section>

              {/* Workspace Tabs */}
              <nav className="ad-tabs" aria-label="Admin sections">
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "tickets" ? "active" : ""}`}
                  onClick={() => setActiveTab("tickets")}
                >
                  <Wrench size={15} aria-hidden="true" />
                  Service Tickets ({tickets.length})
                </button>
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "bookings" ? "active" : ""}`}
                  onClick={() => setActiveTab("bookings")}
                >
                  <Package size={15} aria-hidden="true" />
                  Bookings ({bookings.length})
                </button>
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "quotes" ? "active" : ""}`}
                  onClick={() => setActiveTab("quotes")}
                >
                  <FileText size={15} aria-hidden="true" />
                  Quotes &amp; Demos ({quotes.length})
                </button>
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "enquiries" ? "active" : ""}`}
                  onClick={() => setActiveTab("enquiries")}
                >
                  <Mail size={15} aria-hidden="true" />
                  Contact ({enquiries.length})
                </button>
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "customers" ? "active" : ""}`}
                  onClick={() => setActiveTab("customers")}
                >
                  <Users size={15} aria-hidden="true" />
                  Customer Register ({customers.length})
                </button>
              </nav>

              {/* TAB 1: Service Tickets */}
              {activeTab === "tickets" && (
                <section className="ad-panel">
                  <div className="ad-panel-head">
                    <h2>Service Tickets Queue</h2>
                    <div className="ad-filter-bar">
                      {["all", ...TICKET_STATUSES].map((st) => (
                        <button
                          key={st}
                          type="button"
                          className={`ad-filter-chip ${
                            ticketStatusFilter === st ? "active" : ""
                          }`}
                          onClick={() => setTicketStatusFilter(st)}
                        >
                          {st.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredTickets.length === 0 ? (
                    <div className="ad-empty">
                      No service tickets match this filter.
                    </div>
                  ) : (
                    <div className="ad-stack">
                      {filteredTickets.map((ticket) => (
                        <AdminTicketCard
                          key={`${ticket.id}-${ticket.status}-${ticket.assigned_technician_id}-${ticket.payment_status}`}
                          ticket={ticket}
                          technicians={technicians}
                          onSave={handleSaveTicket}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* TAB 2: Bookings */}
              {activeTab === "bookings" && (
                <section className="ad-panel">
                  <div className="ad-panel-head">
                    <h2>Domestic RO Bookings &amp; Upgrades</h2>
                  </div>

                  {bookings.length === 0 ? (
                    <div className="ad-empty">No bookings recorded yet.</div>
                  ) : (
                    <div className="ad-stack">
                      {bookings.map((booking) => (
                        <AdminBookingCard
                          key={`${booking.id}-${booking.status}-${booking.quoted_price}`}
                          booking={booking}
                          onSave={handleSaveBooking}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* TAB 3: Quotes & Demos */}
              {activeTab === "quotes" && (
                <section className="ad-panel">
                  <div className="ad-panel-head">
                    <h2>Quotation &amp; Demo Requests</h2>
                  </div>

                  {quotes.length === 0 ? (
                    <div className="ad-empty">
                      No quotation or demo requests yet.
                    </div>
                  ) : (
                    <div className="ad-stack">
                      {quotes.map((quote) => (
                        <article key={quote.id} className="ad-item-card">
                          <div className="ad-item-top">
                            <div>
                              <div className="ad-badges-inline">
                                <span className="ad-ref">
                                  {quote.reference_code}
                                </span>
                                <span
                                  className={`ad-cat-pill ${
                                    quote.customer_type === "commercial"
                                      ? "ad-cat-commercial"
                                      : "ad-cat-domestic"
                                  }`}
                                >
                                  {quote.customer_type} {quote.request_kind}
                                </span>
                              </div>
                              <h3>
                                {quote.company_name
                                  ? `${quote.company_name} — `
                                  : ""}
                                {quote.product_name || "Custom Water Treatment"}
                              </h3>
                            </div>

                            <select
                              className="ad-compact-select"
                              value={quote.status}
                              onChange={(e) =>
                                handleQuoteStatus(quote.id, e.target.value)
                              }
                            >
                              {QUOTE_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="ad-meta-row">
                            <span>
                              <Users size={13} aria-hidden="true" />
                              {quote.full_name}
                            </span>
                            <a
                              href={`tel:${quote.phone}`}
                              className="ad-phone-link"
                            >
                              <Phone size={13} aria-hidden="true" />
                              {quote.phone}
                            </a>
                            <span>
                              <MapPin size={13} aria-hidden="true" />
                              {quote.city}
                            </span>
                            {quote.required_lph && (
                              <span>
                                <Building2 size={13} aria-hidden="true" />
                                Capacity: {quote.required_lph}
                              </span>
                            )}
                            {quote.approx_tds && (
                              <span>Input TDS: {quote.approx_tds} ppm</span>
                            )}
                            {quote.gstin && <span>GSTIN: {quote.gstin}</span>}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* TAB 4: Contact Enquiries */}
              {activeTab === "enquiries" && (
                <section className="ad-panel">
                  <div className="ad-panel-head">
                    <h2>Homepage Contact Enquiries</h2>
                  </div>

                  {enquiries.length === 0 ? (
                    <div className="ad-empty">No contact messages yet.</div>
                  ) : (
                    <div className="ad-stack">
                      {enquiries.map((item) => (
                        <article key={item.id} className="ad-item-card">
                          <div className="ad-item-top">
                            <div>
                              <span className="ad-ref">{item.topic}</span>
                              <h3>{item.full_name}</h3>
                            </div>

                            <select
                              className="ad-compact-select"
                              value={item.status}
                              onChange={(e) =>
                                handleContactStatus(item.id, e.target.value)
                              }
                            >
                              {CONTACT_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>

                          <p className="ad-desc">{item.message}</p>

                          <div className="ad-meta-row">
                            <a
                              href={`tel:${item.phone}`}
                              className="ad-phone-link"
                            >
                              <Phone size={13} aria-hidden="true" />
                              {item.phone}
                            </a>
                            {item.email && <span>{item.email}</span>}
                            <span>Received: {formatDate(item.created_at)}</span>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* TAB 5: Customer Register */}
              {activeTab === "customers" && (
                <section className="ad-panel">
                  <div className="ad-panel-head">
                    <h2>Customer &amp; RO Unit Register</h2>
                    <button
                      type="button"
                      className="ad-save-btn"
                      onClick={() => setShowAddCustomer((prev) => !prev)}
                    >
                      <Plus size={15} aria-hidden="true" />
                      {showAddCustomer ? "Close Form" : "Add Register Customer"}
                    </button>
                  </div>

                  {/* Search Bar */}
                  <form
                    className="ad-search-row"
                    onSubmit={handleCustomerSearch}
                  >
                    <div className="ad-search-input-wrap">
                      <Search size={16} aria-hidden="true" />
                      <input
                        type="text"
                        placeholder="Search by Customer #, Name, Phone, or City..."
                        value={customerQuery}
                        onChange={(e) => setCustomerQuery(e.target.value)}
                      />
                    </div>
                    <button
                      type="submit"
                      className="ad-secondary-btn"
                      disabled={searchingCustomers}
                    >
                      {searchingCustomers ? "Searching..." : "Search"}
                    </button>
                  </form>

                  {/* Add New Customer Form */}
                  {showAddCustomer && (
                    <form
                      className="ad-subform-card"
                      onSubmit={handleAddCustomer}
                    >
                      <h3>Add Customer to Register</h3>
                      <div className="ad-controls-grid">
                        <div className="ad-field">
                          <label>Customer Number (Register ID)</label>
                          <input
                            type="text"
                            placeholder="e.g., 1043"
                            value={newCustomer.customer_number}
                            onChange={(e) =>
                              setNewCustomer((p) => ({
                                ...p,
                                customer_number: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="ad-field">
                          <label>Full Name *</label>
                          <input
                            type="text"
                            required
                            value={newCustomer.full_name}
                            onChange={(e) =>
                              setNewCustomer((p) => ({
                                ...p,
                                full_name: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="ad-field">
                          <label>10-Digit Mobile *</label>
                          <input
                            type="tel"
                            pattern="[0-9]{10}"
                            maxLength={10}
                            required
                            value={newCustomer.phone}
                            onChange={(e) =>
                              setNewCustomer((p) => ({
                                ...p,
                                phone: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="ad-field">
                          <label>City *</label>
                          <input
                            type="text"
                            required
                            value={newCustomer.city}
                            onChange={(e) =>
                              setNewCustomer((p) => ({
                                ...p,
                                city: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </div>
                      <div className="ad-field">
                        <label>Full Address *</label>
                        <input
                          type="text"
                          required
                          value={newCustomer.address}
                          onChange={(e) =>
                            setNewCustomer((p) => ({
                              ...p,
                              address: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <button type="submit" className="ad-save-btn">
                        Save Customer
                      </button>
                    </form>
                  )}

                  {/* Customers List */}
                  <div className="ad-stack">
                    {customers.map((cust) => {
                      const activeCustUnits = (cust.units || []).filter(
                        (u) => u.status === "active"
                      );

                      return (
                        <article key={cust.id} className="ad-item-card">
                          <div className="ad-item-top">
                            <div>
                              <div className="ad-badges-inline">
                                {cust.customer_number && (
                                  <span className="ad-ref">
                                    Cust #{cust.customer_number}
                                  </span>
                                )}
                                <span className="ad-tag-muted">
                                  {cust.user_id
                                    ? "Online Account Active"
                                    : "Register Only (Not Signed In Yet)"}
                                </span>
                              </div>
                              <h3>{cust.full_name}</h3>
                            </div>

                            <button
                              type="button"
                              className="ad-secondary-btn"
                              onClick={() =>
                                setAddingUnitForId(
                                  addingUnitForId === cust.id ? null : cust.id
                                )
                              }
                            >
                              <Plus size={14} aria-hidden="true" />
                              Add RO Unit
                            </button>
                          </div>

                          <div className="ad-meta-row">
                            <a
                              href={`tel:${cust.phone}`}
                              className="ad-phone-link"
                            >
                              <Phone size={13} aria-hidden="true" />
                              {cust.phone}
                            </a>
                            <span>
                              <MapPin size={13} aria-hidden="true" />
                              {cust.address}, {cust.city}
                            </span>
                          </div>

                          {/* Linked RO Units Chips */}
                          {cust.units?.length > 0 && (
                            <div className="ad-units-strip">
                              {cust.units.map((u) => (
                                <span
                                  key={u.id}
                                  className={`ad-unit-chip ${
                                    u.status !== "active" ? "muted" : ""
                                  }`}
                                >
                                  {u.category === "commercial" ? (
                                    <Factory size={12} aria-hidden="true" />
                                  ) : (
                                    <Droplets size={12} aria-hidden="true" />
                                  )}
                                  <strong>{u.model_name}</strong> ({u.category}{" "}
                                  • {u.status})
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Inline Add RO Unit Form */}
                          {addingUnitForId === cust.id && (
                            <form
                              className="ad-subform-card ad-inline-unit-form"
                              onSubmit={(e) => handleAddUnit(e, cust.id)}
                            >
                              <h4>Add Domestic / Commercial RO Unit</h4>
                              <div className="ad-controls-grid">
                                <div className="ad-field">
                                  <label>Category *</label>
                                  <select
                                    value={newUnit.category}
                                    onChange={(e) =>
                                      setNewUnit((p) => ({
                                        ...p,
                                        category: e.target.value,
                                      }))
                                    }
                                  >
                                    <option value="domestic">Domestic RO</option>
                                    <option value="commercial">
                                      Commercial RO
                                    </option>
                                  </select>
                                </div>
                                <div className="ad-field">
                                  <label>Brand</label>
                                  <input
                                    type="text"
                                    value={newUnit.brand}
                                    onChange={(e) =>
                                      setNewUnit((p) => ({
                                        ...p,
                                        brand: e.target.value,
                                      }))
                                    }
                                  />
                                </div>
                                <div className="ad-field">
                                  <label>Model Name *</label>
                                  <input
                                    type="text"
                                    required
                                    placeholder="e.g., Home RO - Model 02 / 250 LPH Plant"
                                    value={newUnit.model_name}
                                    onChange={(e) =>
                                      setNewUnit((p) => ({
                                        ...p,
                                        model_name: e.target.value,
                                      }))
                                    }
                                  />
                                </div>
                                <div className="ad-field">
                                  <label>Install Date</label>
                                  <input
                                    type="date"
                                    value={newUnit.install_date}
                                    onChange={(e) =>
                                      setNewUnit((p) => ({
                                        ...p,
                                        install_date: e.target.value,
                                      }))
                                    }
                                  />
                                </div>
                                <div className="ad-field">
                                  <label>Warranty End</label>
                                  <input
                                    type="date"
                                    value={newUnit.warranty_end}
                                    onChange={(e) =>
                                      setNewUnit((p) => ({
                                        ...p,
                                        warranty_end: e.target.value,
                                      }))
                                    }
                                  />
                                </div>
                                <div className="ad-field">
                                  <label>AMC Status</label>
                                  <select
                                    value={newUnit.amc_status}
                                    onChange={(e) =>
                                      setNewUnit((p) => ({
                                        ...p,
                                        amc_status: e.target.value,
                                      }))
                                    }
                                  >
                                    <option value="none">None</option>
                                    <option value="active">Active</option>
                                    <option value="expired">Expired</option>
                                  </select>
                                </div>
                                <div className="ad-field">
                                  <label>Site / Branch Address (Optional)</label>
                                  <input
                                    type="text"
                                    placeholder="Leave blank if primary address"
                                    value={newUnit.installation_address}
                                    onChange={(e) =>
                                      setNewUnit((p) => ({
                                        ...p,
                                        installation_address: e.target.value,
                                      }))
                                    }
                                  />
                                </div>
                                {activeCustUnits.length > 0 && (
                                  <div className="ad-field">
                                    <label>Exchanging Existing Unit?</label>
                                    <select
                                      value={newUnit.replaced_unit_id}
                                      onChange={(e) =>
                                        setNewUnit((p) => ({
                                          ...p,
                                          replaced_unit_id: e.target.value,
                                        }))
                                      }
                                    >
                                      <option value="">
                                        No — additional unit
                                      </option>
                                      {activeCustUnits.map((u) => (
                                        <option key={u.id} value={String(u.id)}>
                                          Replaces {u.model_name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                )}
                              </div>

                              <button type="submit" className="ad-save-btn">
                                Register RO Unit
                              </button>
                            </form>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

export default AdminDashboard;