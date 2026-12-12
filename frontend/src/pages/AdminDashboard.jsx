import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Droplets,
  ExternalLink,
  Factory,
  FileText,
  Globe,
  IndianRupee,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sliders,
  Users,
  Wrench,
} from "lucide-react";

import { apiGet, apiPatch, apiPost } from "../api/client";
import { servicesList } from "../data/servicesData";
import PortalNavbar from "../components/PortalNavbar";
import SparesMultiSelect from "../components/SparesMultiSelect";
import AdminPaymentsHub from "../components/admin/AdminPaymentsHub";
import AdminQuotationBuilder from "../components/admin/AdminQuotationBuilder";
import AdminWebsiteEditor from "../components/admin/AdminWebsiteEditor";
import SparesCatalogManager from "../components/admin/SparesCatalogManager";
import Footer from "../components/Footer";
import "./AdminDashboard.css";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5001";

const ADMIN_SECTIONS = {
  tickets: "/admin/tickets",
  bookings: "/admin/bookings",
  quotes: "/admin/quotes",
  enquiries: "/admin/enquiries",
  customers: "/admin/customers",
  payments: "/admin/payments",
  website: "/admin/website",
};

const TICKET_STATUSES = [
  "pending",
  "assigned",
  "in_progress",
  "completed",
  "cancelled",
];

const BOOKING_STATUSES = ["pending", "confirmed", "installed", "cancelled"];
const QUOTE_STATUSES = [
  "new",
  "contacted",
  "quoted",
  "po_received",
  "converted",
  "closed",
];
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

function AdminTicketCard({ ticket, technicians, sparesCatalog, onSave }) {
  const [assignedTechId, setAssignedTechId] = useState(
    ticket.assigned_technician_id ? String(ticket.assigned_technician_id) : ""
  );
  const [status, setStatus] = useState(ticket.status);
  const [replacedSpareIds, setReplacedSpareIds] = useState([]);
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
        replaced_spare_ids: replacedSpareIds,
        spares_used: sparesUsed,
        technician_notes: techNotes,
        service_charge: serviceCharge === "" ? null : serviceCharge,
        mark_paid: markPaid,
        payment_method: paymentMethod,
      });
      setReplacedSpareIds([]);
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
            {ticket.customer_id && (
              <Link
                to={`/admin/customers/${ticket.customer_id}`}
                className="ad-cust-link-pill"
              >
                {ticket.customer_number
                  ? `Cust #${ticket.customer_number}`
                  : "View Customer"}
              </Link>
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
        <div className="ad-field">
          <label>
            Replacement Spares (Search &amp; select multiple — auto-syncs to
            customer dashboard &amp; due dates)
          </label>
          <SparesMultiSelect
            spares={sparesCatalog}
            selectedIds={replacedSpareIds}
            onChange={setReplacedSpareIds}
            preferredCategory={ticket.unit_category || "domestic"}
          />
        </div>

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
              placeholder="Min ₹300 (Hosur)"
              value={serviceCharge}
              onChange={(e) => setServiceCharge(e.target.value)}
            />
          </div>

          <div className="ad-field">
            <label>Logged Spares / Work Summary</label>
            <input
              type="text"
              placeholder="Auto-filled from dropdown or custom notes"
              value={sparesUsed}
              onChange={(e) => setSparesUsed(e.target.value)}
            />
          </div>
        </div>

        <div className="ad-controls-bottom">
          <input
            type="text"
            className="ad-notes-input"
            placeholder="Internal / technician notes (TDS reading, algae check...)"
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

function AdminBookingCard({ booking, technicians, sparesCatalog, onSave }) {
  const [assignedTechId, setAssignedTechId] = useState(
    booking.assigned_technician_id ? String(booking.assigned_technician_id) : ""
  );
  const [status, setStatus] = useState(booking.status);
  const [quotedPrice, setQuotedPrice] = useState(
    booking.quoted_price !== null && booking.quoted_price !== undefined
      ? String(booking.quoted_price)
      : ""
  );
  const [techNotes, setTechNotes] = useState(booking.technician_notes || "");
  const [customSpareIds, setCustomSpareIds] = useState(() =>
    (booking.custom_spares || []).map((s) => s.id)
  );
  const [saving, setSaving] = useState(false);

  async function handleUpdate(registerUnit = false) {
    setSaving(true);
    try {
      await onSave(booking.id, {
        assigned_technician_id: assignedTechId || null,
        status: registerUnit ? "installed" : status,
        quoted_price: quotedPrice === "" ? null : quotedPrice,
        technician_notes: techNotes,
        custom_spare_ids: customSpareIds,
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
            {booking.has_custom_spares && (
              <span className="ad-cat-pill ad-cat-commercial">
                <Sliders size={11} aria-hidden="true" />
                Custom Spares ({booking.custom_spares.length})
              </span>
            )}
            {booking.payment_preference === "seasonal_emi" && (
              <span className="ad-cat-pill ad-cat-domestic">
                Requested 0% EMI
              </span>
            )}
            {booking.customer_id && (
              <Link
                to={`/admin/customers/${booking.customer_id}`}
                className="ad-cust-link-pill"
              >
                View Customer Profile
              </Link>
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
        {booking.assigned_technician_name && (
          <span>
            <Wrench size={13} aria-hidden="true" />
            Tech: {booking.assigned_technician_name}
          </span>
        )}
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
              <strong>Customer Notes:</strong> {booking.notes}
            </span>
          )}
        </div>
      )}

      <div className="ad-controls-form">
        <div className="ad-field">
          <label>
            Custom Unit Spares (Optional — if selected, ONLY these limited spares
            will be registered on the new unit; leave empty for standard 9-part
            kit)
          </label>
          <SparesMultiSelect
            spares={sparesCatalog}
            selectedIds={customSpareIds}
            onChange={setCustomSpareIds}
            preferredCategory="domestic"
            placeholder="Optional: pick only the custom spares included in this cabinet..."
          />
        </div>

        <div className="ad-controls-grid">
          <div className="ad-field">
            <label>Assign Technician</label>
            <select
              value={assignedTechId}
              onChange={(e) => {
                const nextTech = e.target.value;
                setAssignedTechId(nextTech);
                if (nextTech && status === "pending") {
                  setStatus("confirmed");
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
            <label>Booking Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {BOOKING_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="ad-field">
            <label>Final Price (₹)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g., 12500"
              value={quotedPrice}
              onChange={(e) => setQuotedPrice(e.target.value)}
            />
          </div>

          <div className="ad-field">
            <label>Technician Notes / Remarks</label>
            <input
              type="text"
              placeholder="Plumbing, stand, TDS reading, remarks..."
              value={techNotes}
              onChange={(e) => setTechNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="ad-controls-bottom">
          <div />
          <div className="ad-action-pair">
            <button
              type="button"
              className="ad-secondary-btn"
              disabled={saving}
              onClick={() => handleUpdate(false)}
            >
              {saving ? "Saving..." : "Save Booking"}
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
      </div>
    </article>
  );
}

function AdminQuoteCard({
  quote,
  onStatusChange,
  onQuotationCreated,
  onUpdateOfficialQuotation,
  onNotify,
  onError,
}) {
  const [expanded, setExpanded] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [busyQuotationId, setBusyQuotationId] = useState(null);

  async function handleCopyClientLink(accessToken) {
    const shareUrl = `${window.location.origin}/quote/${accessToken}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify("Client Quotation & PO link copied to clipboard.");
    } catch {
      onNotify(`Share this client link: ${shareUrl}`);
    }
  }

  async function handleQuotationAction(quotationId, payload) {
    setBusyQuotationId(quotationId);
    try {
      await onUpdateOfficialQuotation(quotationId, payload);
    } finally {
      setBusyQuotationId(null);
    }
  }

  return (
    <article className="ad-item-card">
      <div className="ad-item-top">
        <div>
          <div className="ad-badges-inline">
            <span className="ad-ref">{quote.reference_code}</span>
            <span
              className={`ad-cat-pill ${
                quote.customer_type === "commercial"
                  ? "ad-cat-commercial"
                  : "ad-cat-domestic"
              }`}
            >
              {quote.customer_type} {quote.request_kind}
            </span>
            <span className={`ad-pill ad-pill-${quote.status}`}>
              {quote.status.replace("_", " ")}
            </span>
            {quote.quotations?.length > 0 && (
              <span className="ad-tag-muted">
                {quote.quotations.length} Official Quote
                {quote.quotations.length === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <h3>
            {quote.company_name ? `${quote.company_name} — ` : ""}
            {quote.product_name || "Custom Water Treatment"}
          </h3>
        </div>

        <div className="ad-badges-inline">
          <select
            className="ad-compact-select"
            value={quote.status}
            onChange={(e) => onStatusChange(quote.id, e.target.value)}
          >
            {QUOTE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st.replace("_", " ")}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="ad-secondary-btn"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? (
              <>
                Hide Brief <ChevronUp size={14} aria-hidden="true" />
              </>
            ) : (
              <>
                View Full Brief <ChevronDown size={14} aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>

      <div className="ad-meta-row">
        <span>
          <Users size={13} aria-hidden="true" />
          {quote.full_name}
        </span>
        <a href={`tel:${quote.phone}`} className="ad-phone-link">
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
        <span>Submitted: {formatDate(quote.created_at)}</span>
      </div>

      {expanded && (
        <div className="ad-quote-expanded">
          <dl className="ad-quote-grid">
            <div>
              <dt>Contact Person</dt>
              <dd>{quote.full_name}</dd>
            </div>
            <div>
              <dt>Mobile</dt>
              <dd>{quote.phone}</dd>
            </div>
            {quote.email && (
              <div>
                <dt>Email</dt>
                <dd>{quote.email}</dd>
              </div>
            )}
            {quote.company_name && (
              <div>
                <dt>Organization / Company</dt>
                <dd>{quote.company_name}</dd>
              </div>
            )}
            {quote.gstin && (
              <div>
                <dt>GSTIN</dt>
                <dd>{quote.gstin}</dd>
              </div>
            )}
            <div>
              <dt>City / Area</dt>
              <dd>{quote.city}</dd>
            </div>
            {quote.address && (
              <div className="ad-quote-full">
                <dt>Site / Installation Address</dt>
                <dd>{quote.address}</dd>
              </div>
            )}
            {quote.water_source && (
              <div>
                <dt>Raw Water Source</dt>
                <dd>{quote.water_source}</dd>
              </div>
            )}
            {quote.approx_tds && (
              <div>
                <dt>Approximate Input TDS</dt>
                <dd>{quote.approx_tds} ppm</dd>
              </div>
            )}
            {quote.required_lph && (
              <div>
                <dt>Required Output Capacity</dt>
                <dd>{quote.required_lph}</dd>
              </div>
            )}
            {quote.preferred_date && (
              <div>
                <dt>Preferred Demo Slot</dt>
                <dd>
                  {formatDate(quote.preferred_date)}{" "}
                  {quote.preferred_time ? `• ${quote.preferred_time}` : ""}
                </dd>
              </div>
            )}
            {quote.site_area && (
              <div>
                <dt>Site Area</dt>
                <dd>{quote.site_area}</dd>
              </div>
            )}
            {quote.budget_range && (
              <div>
                <dt>Budget Range</dt>
                <dd>{quote.budget_range}</dd>
              </div>
            )}
            {quote.notes && (
              <div className="ad-quote-full">
                <dt>Additional Requirements / Notes</dt>
                <dd>{quote.notes}</dd>
              </div>
            )}
          </dl>

          {!showBuilder ? (
            <div className="ad-controls-bottom">
              <button
                type="button"
                className="ad-save-btn"
                onClick={() => setShowBuilder(true)}
              >
                <Plus size={14} aria-hidden="true" />
                Create Official GST Quotation
              </button>
            </div>
          ) : (
            <AdminQuotationBuilder
              quoteRequest={quote}
              onCancel={() => setShowBuilder(false)}
              onError={onError}
              onCreated={async (createdQuotation) => {
                setShowBuilder(false);
                await onQuotationCreated(createdQuotation);
              }}
            />
          )}

          {quote.quotations?.length > 0 && (
            <div className="ad-linked-quotes">
              <strong>Official Quotations &amp; Uploaded POs:</strong>
              {quote.quotations.map((oq) => (
                <div key={oq.id} className="ad-linked-quote-row">
                  <div>
                    <strong>{oq.quote_number}</strong> • ₹
                    {Number(oq.grand_total).toLocaleString("en-IN")} •{" "}
                    <span className={`ad-pill ad-pill-${oq.status}`}>
                      {oq.status.replace("_", " ")}
                    </span>
                    {oq.po_number && (
                      <span>
                        {" "}
                        • <strong>PO #{oq.po_number}</strong> (
                        {formatDate(oq.po_date)})
                      </span>
                    )}
                  </div>

                  <div className="ad-inst-actions">
                    <Link
                      to={`/quote/${oq.access_token}`}
                      className="ad-tiny-btn-primary"
                    >
                      <FileText size={12} aria-hidden="true" />
                      Quote PDF / PO
                    </Link>

                    <button
                      type="button"
                      className="ad-tiny-btn"
                      onClick={() => handleCopyClientLink(oq.access_token)}
                    >
                      <Copy size={12} aria-hidden="true" />
                      Copy Link
                    </button>

                    {oq.has_po_file && (
                      <a
                        href={`${API_BASE}/api/quotations/${oq.access_token}/po-file`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ad-tiny-btn"
                      >
                        <ExternalLink size={12} aria-hidden="true" />
                        View PO File
                      </a>
                    )}

                    {oq.status === "po_received" && (
                      <button
                        type="button"
                        className="ad-tiny-btn-primary"
                        disabled={busyQuotationId === oq.id}
                        onClick={() =>
                          handleQuotationAction(oq.id, { status: "approved" })
                        }
                      >
                        Approve PO
                      </button>
                    )}

                    {oq.status !== "completed" && oq.status !== "rejected" && (
                      <button
                        type="button"
                        className="ad-tiny-btn"
                        disabled={busyQuotationId === oq.id}
                        onClick={() =>
                          handleQuotationAction(oq.id, {
                            convert_to_unit: true,
                          })
                        }
                      >
                        <CheckCircle size={12} aria-hidden="true" />
                        {busyQuotationId === oq.id
                          ? "Registering..."
                          : "Mark Installed & Register Unit"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function AdminDashboard() {
  const { section } = useParams();
  const navigate = useNavigate();

  const isInvalidSection = Boolean(section && !ADMIN_SECTIONS[section]);
  const activeTab = section && ADMIN_SECTIONS[section] ? section : "tickets";
  const isPaymentsWorkspace = activeTab === "payments";
  const isWebsiteWorkspace = activeTab === "website";
  const isWorkDesk = !isPaymentsWorkspace && !isWebsiteWorkspace;

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackBanner, setFeedbackBanner] = useState("");

  const [ticketStatusFilter, setTicketStatusFilter] = useState("all");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("all");
  const [quoteStatusFilter, setQuoteStatusFilter] = useState("all");
  const [quoteKindFilter, setQuoteKindFilter] = useState("all");
  const [showSparesManager, setShowSparesManager] = useState(false);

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

  const refreshOverview = useCallback(async () => {
    const data = await apiGet("/api/admin/overview");
    setOverview(data);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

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

  const flashSuccess = useCallback((message) => {
    setErrorMessage("");
    setFeedbackBanner(message);
    setTimeout(() => setFeedbackBanner(""), 4500);
  }, []);

  if (isInvalidSection) {
    return <Navigate to="/admin/tickets" replace />;
  }

  function goToTab(tabId) {
    const target = ADMIN_SECTIONS[tabId] || "/admin/tickets";
    navigate(target);
  }

  async function handleSaveTicket(ticketId, payload) {
    try {
      await apiPatch(`/api/admin/service-requests/${ticketId}`, payload);
      await refreshOverview();
      flashSuccess("Service ticket & replaced spares synced.");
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
          ? `Booking marked installed and new RO unit registered with ${
              res.registered_unit.components?.length || 0
            } spare(s).`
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

  async function handleQuotationCreated(createdQuotation) {
    await refreshOverview();
    flashSuccess(
      `Published ${createdQuotation.quote_number}. Use 'Copy Link' to share with the client for PDF review & online PO upload.`
    );
  }

  async function handleUpdateOfficialQuotation(quotationId, payload) {
    try {
      const res = await apiPatch(`/api/admin/quotations/${quotationId}`, payload);
      await refreshOverview();
      flashSuccess(res.message || "Official quotation updated.");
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

  const stats = overview?.stats || {};
  const technicians = overview?.technicians || [];
  const sparesCatalog = overview?.spares_catalog || [];
  const tickets = overview?.service_requests || [];
  const bookings = overview?.bookings || [];
  const quotes = overview?.quote_requests || [];
  const enquiries = overview?.contact_enquiries || [];
  const customers = overview?.customers || [];

  const filteredTickets = tickets.filter((t) =>
    ticketStatusFilter === "all" ? true : t.status === ticketStatusFilter
  );

  const filteredBookings = bookings.filter((b) =>
    bookingStatusFilter === "all" ? true : b.status === bookingStatusFilter
  );

  const filteredQuotes = quotes.filter((q) => {
    const statusOk =
      quoteStatusFilter === "all" ? true : q.status === quoteStatusFilter;
    const kindOk =
      quoteKindFilter === "all" ? true : q.request_kind === quoteKindFilter;
    return statusOk && kindOk;
  });

  const portalNavItems = [
    {
      id: "tickets",
      label: "Service Tickets",
      icon: Wrench,
      badge: stats.open_tickets || 0,
    },
    {
      id: "bookings",
      label: "Bookings & Upgrades",
      icon: Package,
      badge: stats.pending_bookings || 0,
    },
    {
      id: "quotes",
      label: "Quotes & Demos",
      icon: FileText,
      badge: stats.new_quotes || 0,
    },
    {
      id: "enquiries",
      label: "Contact Enquiries",
      icon: Mail,
      badge: stats.unread_enquiries || 0,
    },
    {
      id: "customers",
      label: "Customer Register",
      icon: Users,
      badge: stats.total_customers || 0,
    },
    {
      id: "payments",
      label: "Payments & 0% EMIs",
      icon: CreditCard,
    },
    {
      id: "website",
      label: "Website Editor (Live CMS)",
      icon: Globe,
    },
  ];

  return (
    <>
      <PortalNavbar
        portalLabel="Admin Desk"
        navItems={portalNavItems}
        activeSection={activeTab}
        onSelectSection={goToTab}
      />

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
                Manage daily operations under Work Desk, collections &amp; 0%
                EMIs under Payments, and live public storefront content under
                Website Editor.
              </p>
            </div>

            <div className="ad-workspace-switch" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={isWorkDesk}
                className={`ad-ws-btn ${isWorkDesk ? "active" : ""}`}
                onClick={() => goToTab("tickets")}
              >
                <Briefcase size={15} aria-hidden="true" />
                Work Desk
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={isPaymentsWorkspace}
                className={`ad-ws-btn ${isPaymentsWorkspace ? "active" : ""}`}
                onClick={() => goToTab("payments")}
              >
                <CreditCard size={15} aria-hidden="true" />
                Payments &amp; EMIs
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={isWebsiteWorkspace}
                className={`ad-ws-btn ${isWebsiteWorkspace ? "active" : ""}`}
                onClick={() => goToTab("website")}
              >
                <Globe size={15} aria-hidden="true" />
                Website Editor
              </button>
            </div>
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
          ) : isPaymentsWorkspace ? (
            <AdminPaymentsHub
              onNotify={flashSuccess}
              onError={setErrorMessage}
              onParentRefresh={refreshOverview}
            />
          ) : isWebsiteWorkspace ? (
            <AdminWebsiteEditor
              onNotify={flashSuccess}
              onError={setErrorMessage}
            />
          ) : (
            <>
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

              <nav className="ad-tabs" aria-label="Work Desk sections">
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "tickets" ? "active" : ""}`}
                  onClick={() => goToTab("tickets")}
                >
                  <Wrench size={15} aria-hidden="true" />
                  Service Tickets ({tickets.length})
                </button>
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "bookings" ? "active" : ""}`}
                  onClick={() => goToTab("bookings")}
                >
                  <Package size={15} aria-hidden="true" />
                  Bookings ({bookings.length})
                </button>
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "quotes" ? "active" : ""}`}
                  onClick={() => goToTab("quotes")}
                >
                  <FileText size={15} aria-hidden="true" />
                  Quotes &amp; Demos ({quotes.length})
                </button>
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "enquiries" ? "active" : ""}`}
                  onClick={() => goToTab("enquiries")}
                >
                  <Mail size={15} aria-hidden="true" />
                  Contact ({enquiries.length})
                </button>
                <button
                  type="button"
                  className={`ad-tab ${activeTab === "customers" ? "active" : ""}`}
                  onClick={() => goToTab("customers")}
                >
                  <Users size={15} aria-hidden="true" />
                  Customer Register ({customers.length})
                </button>
              </nav>

              {/* TAB 1: Service Tickets */}
              {activeTab === "tickets" && (
                <section className="ad-panel">
                  <div className="ad-panel-head">
                    <div>
                      <h2>Service Tickets Queue</h2>
                      <div className="ad-filter-bar ad-kind-bar">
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

                    <button
                      type="button"
                      className="ad-secondary-btn"
                      onClick={() => setShowSparesManager((prev) => !prev)}
                    >
                      <Settings2 size={15} aria-hidden="true" />
                      {showSparesManager
                        ? "Close Spares Manager"
                        : `Manage Spares List (${sparesCatalog.length})`}
                    </button>
                  </div>

                  {showSparesManager && (
                    <SparesCatalogManager
                      spares={sparesCatalog}
                      onUpdated={refreshOverview}
                      onNotify={flashSuccess}
                      onError={setErrorMessage}
                    />
                  )}

                  {filteredTickets.length === 0 ? (
                    <div className="ad-empty">
                      No service tickets match this filter.
                    </div>
                  ) : (
                    <div className="ad-stack">
                      {filteredTickets.map((ticket) => (
                        <AdminTicketCard
                          key={`${ticket.id}-${ticket.status}-${ticket.assigned_technician_id}-${ticket.payment_status}-${ticket.spares_used || ""}`}
                          ticket={ticket}
                          technicians={technicians}
                          sparesCatalog={sparesCatalog}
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
                    <div className="ad-filter-bar">
                      {["all", ...BOOKING_STATUSES].map((st) => (
                        <button
                          key={st}
                          type="button"
                          className={`ad-filter-chip ${
                            bookingStatusFilter === st ? "active" : ""
                          }`}
                          onClick={() => setBookingStatusFilter(st)}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredBookings.length === 0 ? (
                    <div className="ad-empty">
                      No bookings match this filter.
                    </div>
                  ) : (
                    <div className="ad-stack">
                      {filteredBookings.map((booking) => (
                        <AdminBookingCard
                          key={`${booking.id}-${booking.status}-${booking.quoted_price}-${booking.assigned_technician_id}-${booking.technician_notes || ""}-${(booking.custom_spares || []).length}`}
                          booking={booking}
                          technicians={technicians}
                          sparesCatalog={sparesCatalog}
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
                    <div>
                      <h2>Quotation &amp; Demo Requests</h2>
                      <div className="ad-filter-bar ad-kind-bar">
                        {[
                          { id: "all", label: "All Types" },
                          { id: "quote", label: "Quotes Only" },
                          { id: "demo", label: "Demos Only" },
                        ].map((k) => (
                          <button
                            key={k.id}
                            type="button"
                            className={`ad-filter-chip ${
                              quoteKindFilter === k.id ? "active" : ""
                            }`}
                            onClick={() => setQuoteKindFilter(k.id)}
                          >
                            {k.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="ad-filter-bar">
                      {["all", ...QUOTE_STATUSES].map((st) => (
                        <button
                          key={st}
                          type="button"
                          className={`ad-filter-chip ${
                            quoteStatusFilter === st ? "active" : ""
                          }`}
                          onClick={() => setQuoteStatusFilter(st)}
                        >
                          {st.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredQuotes.length === 0 ? (
                    <div className="ad-empty">
                      No quotation or demo requests match this filter.
                    </div>
                  ) : (
                    <div className="ad-stack">
                      {filteredQuotes.map((quote) => (
                        <AdminQuoteCard
                          key={`${quote.id}-${quote.status}-${(quote.quotations || []).length}`}
                          quote={quote}
                          onStatusChange={handleQuoteStatus}
                          onQuotationCreated={handleQuotationCreated}
                          onUpdateOfficialQuotation={
                            handleUpdateOfficialQuotation
                          }
                          onNotify={flashSuccess}
                          onError={setErrorMessage}
                        />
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

              {/* TAB 5: Clickable Customer Register */}
              {activeTab === "customers" && (
                <section className="ad-panel">
                  <div className="ad-panel-head">
                    <div>
                      <h2>Customer &amp; RO Unit Register</h2>
                      <p className="ad-panel-sub">
                        Click any customer card to view their full 360° profile,
                        spares &amp; warranty tables, household pre-filter
                        details, and complete history.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="ad-save-btn"
                      onClick={() => setShowAddCustomer((prev) => !prev)}
                    >
                      <Plus size={15} aria-hidden="true" />
                      {showAddCustomer ? "Close Form" : "Add Register Customer"}
                    </button>
                  </div>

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

                  <div className="ad-stack">
                    {customers.map((cust) => {
                      const activeCustUnits = (cust.units || []).filter(
                        (u) => u.status === "active"
                      );

                      return (
                        <article
                          key={cust.id}
                          className="ad-item-card ad-clickable-card"
                          onClick={() => navigate(`/admin/customers/${cust.id}`)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              navigate(`/admin/customers/${cust.id}`);
                            }
                          }}
                        >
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
                                    : "Register Only"}
                                </span>
                                <span className="ad-tag-muted">
                                  {activeCustUnits.length} Active Unit
                                  {activeCustUnits.length === 1 ? "" : "s"}
                                </span>
                              </div>
                              <h3>{cust.full_name}</h3>
                            </div>

                            <span className="ad-open-dossier-link">
                              Open Full Dossier
                              <ArrowRight size={14} aria-hidden="true" />
                            </span>
                          </div>

                          <div className="ad-meta-row">
                            <span>
                              <Phone size={13} aria-hidden="true" />
                              {cust.phone}
                            </span>
                            <span>
                              <MapPin size={13} aria-hidden="true" />
                              {cust.address}, {cust.city}
                            </span>
                          </div>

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
                                  <strong>{u.model_name}</strong> ({u.category}
                                  {u.category === "domestic" &&
                                  u.household_members
                                    ? ` • ${u.household_members} members`
                                    : ""}
                                  {u.status !== "active"
                                    ? ` • ${u.status}`
                                    : ""}
                                  )
                                </span>
                              ))}
                            </div>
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