import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import {
  Calendar,
  CheckCircle,
  ClipboardList,
  CreditCard,
  Droplets,
  Factory,
  IndianRupee,
  Mail,
  MapPin,
  Package,
  Phone,
  Play,
  RefreshCw,
  ShieldCheck,
  User,
  Users,
  Wrench,
} from "lucide-react";

import { apiGet, apiPatch } from "../api/client";
import { servicesList } from "../data/servicesData";
import PortalNavbar from "../components/PortalNavbar";
import SparesMultiSelect from "../components/SparesMultiSelect";
import Footer from "../components/Footer";
import "./TechnicianDashboard.css";

const TECH_SECTIONS = {
  schedule: "/technician/schedule",
  installations: "/technician/installations",
  completed: "/technician/completed",
  profile: "/technician/profile",
};

const PAYMENT_PREF_LABELS = {
  pay_on_installation: "Pay on Installation (UPI / Cash)",
  online_after_confirmation: "Online Payment after Confirmation",
  seasonal_emi: "0% Seasonal EMI Plan",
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

function TechJobCard({ job, sparesCatalog, onUpdate }) {
  const [replacedSpareIds, setReplacedSpareIds] = useState([]);
  const [sparesUsed, setSparesUsed] = useState(job.spares_used || "");
  const [notes, setNotes] = useState(job.technician_notes || "");
  const [serviceCharge, setServiceCharge] = useState(
    job.service_charge !== null && job.service_charge !== undefined
      ? String(job.service_charge)
      : ""
  );
  const [paymentCollected, setPaymentCollected] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState(
    job.payment_method || "upi"
  );
  const [saving, setSaving] = useState(false);

  const isCompleted = job.status === "completed";
  const unit = job.unit;

  async function submitUpdate(nextStatus) {
    setSaving(true);
    try {
      await onUpdate(job.id, {
        status: nextStatus,
        replaced_spare_ids: replacedSpareIds,
        spares_used: sparesUsed,
        technician_notes: notes,
        service_charge: serviceCharge === "" ? null : serviceCharge,
        payment_collected: paymentCollected,
        payment_method: paymentMethod,
      });
      setReplacedSpareIds([]);
      setPaymentCollected(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="td-job-card">
      <div className="td-job-top">
        <div>
          <div className="td-badges">
            <span className="td-ref">{job.ticket_ref}</span>
            <span
              className={`td-cat-pill ${
                job.unit_category === "commercial"
                  ? "td-cat-commercial"
                  : "td-cat-domestic"
              }`}
            >
              {job.unit_category === "commercial" ? (
                <Factory size={12} aria-hidden="true" />
              ) : (
                <Droplets size={12} aria-hidden="true" />
              )}
              {job.unit_category} RO
            </span>
            {unit?.amc_status === "active" && unit.category === "domestic" && (
              <span className="td-amc-pill">
                <ShieldCheck size={12} aria-hidden="true" />
                AMC Active (till {formatDate(unit.amc_expiry)})
              </span>
            )}
          </div>
          <h3>
            {getServiceLabel(job.service_type)} — {job.ro_model_name}
          </h3>
        </div>

        <span className={`td-status td-status-${job.status}`}>
          {job.status.replace("_", " ")}
        </span>
      </div>

      <p className="td-issue">{job.issue_description}</p>

      {/* Customer Contact & One-Tap Call */}
      <div className="td-contact-box">
        <div>
          <strong>{job.contact_name}</strong>
          {job.customer_number && (
            <span className="td-cust-no"> (Cust #{job.customer_number})</span>
          )}
        </div>

        <a href={`tel:${job.contact_phone}`} className="td-call-btn">
          <Phone size={14} aria-hidden="true" />
          Call {job.contact_phone}
        </a>
      </div>

      {/* Location, Slot, Unit & Payment Info */}
      <div className="td-meta">
        <span>
          <MapPin size={14} aria-hidden="true" />
          {job.address}, {job.city}
        </span>
        <span>
          <Calendar size={14} aria-hidden="true" />
          Scheduled Slot: {formatDate(job.preferred_date)}
          {job.preferred_time ? ` • ${job.preferred_time}` : ""}
        </span>
        {unit?.category === "domestic" && (
          <span>
            <Users size={14} aria-hidden="true" />
            {unit.household_members
              ? `${unit.household_members} household members`
              : "Default 4 members"}{" "}
            • {unit.pre_filter_label} (₹{unit.pre_filter_cost})
          </span>
        )}
        <span>
          <CreditCard size={14} aria-hidden="true" />
          Payment:{" "}
          {job.payment_status === "paid"
            ? `Paid ₹${Number(job.paid_amount).toLocaleString("en-IN")} via ${job.payment_method}`
            : job.payment_status === "pending"
              ? `Pending ₹${Number(job.service_charge).toLocaleString("en-IN")} (Collect UPI / Cash)`
              : "Not billed yet (Min. ₹300 local Hosur)"}
        </span>
      </div>

      {isCompleted ? (
        <div className="td-completed-summary">
          <div>
            <strong>Replaced Spares / Work:</strong>{" "}
            {job.spares_used || "None logged"}
          </div>
          {job.technician_notes && (
            <div>
              <strong>Field Notes:</strong> {job.technician_notes}
            </div>
          )}
          <div>
            <strong>Billing:</strong>{" "}
            {job.service_charge !== null
              ? `₹${Number(job.service_charge).toLocaleString("en-IN")} — ${
                  job.payment_status === "paid"
                    ? `Paid (${job.payment_method})`
                    : "Payment Pending"
                }`
              : "No charge logged"}
          </div>
        </div>
      ) : (
        <div className="td-work-form">
          {job.status === "assigned" && (
            <button
              type="button"
              className="td-start-btn"
              disabled={saving}
              onClick={() => submitUpdate("in_progress")}
            >
              <Play size={15} aria-hidden="true" />
              {saving ? "Starting..." : "Start Job (Arrived On Site)"}
            </button>
          )}

          {/* Searchable Multi-Select Replacement Spares Box */}
          <div className="td-field">
            <label>
              Replacement Spares (Search &amp; select one or more — auto-syncs to
              customer dashboard &amp; next service due date)
            </label>
            <SparesMultiSelect
              spares={sparesCatalog}
              selectedIds={replacedSpareIds}
              onChange={setReplacedSpareIds}
              preferredCategory={job.unit_category || "domestic"}
            />
          </div>

          <div className="td-form-grid">
            <div className="td-field">
              <label>Logged Spares / Extra Work Notes</label>
              <input
                type="text"
                placeholder="Auto-filled from dropdown or custom spares"
                value={sparesUsed}
                onChange={(e) => setSparesUsed(e.target.value)}
              />
            </div>

            <div className="td-field">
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
          </div>

          <div className="td-field">
            <label>TDS Reading / Tank Algae Check / Field Notes</label>
            <textarea
              rows="2"
              placeholder="e.g., Input TDS 780 ppm, Output 65 ppm. Overhead tank & sump clean (no algae)."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {job.payment_status !== "paid" && (
            <div className="td-payment-row">
              <label className="td-checkbox">
                <input
                  type="checkbox"
                  checked={paymentCollected}
                  onChange={(e) => setPaymentCollected(e.target.checked)}
                />
                <span>Collected payment on site</span>
              </label>

              {paymentCollected && (
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              )}
            </div>
          )}

          <div className="td-actions">
            <button
              type="button"
              className="td-secondary-btn"
              disabled={saving}
              onClick={() => submitUpdate(job.status)}
            >
              {saving ? "Saving..." : "Save Progress"}
            </button>

            <button
              type="button"
              className="td-complete-btn"
              disabled={saving}
              onClick={() => submitUpdate("completed")}
            >
              <CheckCircle size={15} aria-hidden="true" />
              {saving ? "Updating..." : "Mark Job Completed"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function TechInstallationCard({ booking, onUpdate }) {
  const [notes, setNotes] = useState(booking.technician_notes || "");
  const [paymentCollected, setPaymentCollected] = useState(false);
  const [collectedAmount, setCollectedAmount] = useState(
    booking.balance_due && booking.balance_due > 0
      ? String(booking.balance_due)
      : booking.quoted_price !== null && booking.quoted_price !== undefined
        ? String(booking.quoted_price)
        : ""
  );
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [saving, setSaving] = useState(false);

  const isInstalled = booking.status === "installed";

  async function submitInstall(nextStatus) {
    setSaving(true);
    try {
      await onUpdate(booking.id, {
        status: nextStatus,
        technician_notes: notes,
        payment_collected: paymentCollected,
        collected_amount: collectedAmount,
        payment_method: paymentMethod,
      });
      setPaymentCollected(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="td-job-card">
      <div className="td-job-top">
        <div>
          <div className="td-badges">
            <span className="td-ref">{booking.booking_ref}</span>
            <span className="td-cat-pill td-cat-domestic">
              <Package size={12} aria-hidden="true" />
              New RO Installation
            </span>
            {booking.has_old_ro_exchange && (
              <span className="td-exchange-badge">
                <RefreshCw size={12} aria-hidden="true" />
                Old RO Exchange
              </span>
            )}
          </div>
          <h3>{booking.product_name}</h3>
        </div>

        <span className={`td-status td-status-${booking.status}`}>
          {booking.status}
        </span>
      </div>

      <div className="td-contact-box">
        <div>
          <strong>{booking.full_name}</strong>
        </div>

        <a href={`tel:${booking.phone}`} className="td-call-btn">
          <Phone size={14} aria-hidden="true" />
          Call {booking.phone}
        </a>
      </div>

      <div className="td-meta">
        <span>
          <MapPin size={14} aria-hidden="true" />
          {booking.address}, {booking.city}
        </span>
        <span>
          <Calendar size={14} aria-hidden="true" />
          Installation Slot: {formatDate(booking.preferred_date)}
          {booking.preferred_time ? ` • ${booking.preferred_time}` : ""}
        </span>
        <span>
          <CreditCard size={14} aria-hidden="true" />
          Payment Mode:{" "}
          {PAYMENT_PREF_LABELS[booking.payment_preference] ||
            booking.payment_preference}
          {booking.quoted_price !== null &&
            ` • Price: ₹${Number(booking.quoted_price).toLocaleString("en-IN")}`}
          {booking.paid_amount > 0 &&
            ` • Paid: ₹${Number(booking.paid_amount).toLocaleString("en-IN")}`}
        </span>
      </div>

      {(booking.old_ro_details || booking.notes) && (
        <div className="td-install-info">
          {booking.old_ro_details && (
            <div>
              <strong>Exchange Unit:</strong> {booking.old_ro_details}
            </div>
          )}
          {booking.notes && (
            <div>
              <strong>Customer Notes:</strong> {booking.notes}
            </div>
          )}
        </div>
      )}

      {isInstalled ? (
        <div className="td-completed-summary">
          <div>
            <strong>Status:</strong> Installed &amp; Registered (1-Yr AMC +
            Default Warranties Active)
          </div>
          {booking.technician_notes && (
            <div>
              <strong>Installation Remarks:</strong> {booking.technician_notes}
            </div>
          )}
        </div>
      ) : (
        <div className="td-work-form">
          <div className="td-field">
            <label>
              Installation Remarks (Plumbing / Stand / Input &amp; Output TDS)
            </label>
            <textarea
              rows="2"
              placeholder="e.g., Wall-mounted with stand & cover, plumbing complete, output TDS 60 ppm."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {booking.payment_status !== "paid" && (
            <div className="td-payment-row">
              <label className="td-checkbox">
                <input
                  type="checkbox"
                  checked={paymentCollected}
                  onChange={(e) => setPaymentCollected(e.target.checked)}
                />
                <span>Collected payment / down payment on site</span>
              </label>

              {paymentCollected && (
                <>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    className="td-pay-amount-input"
                    placeholder="Amount (₹)"
                    value={collectedAmount}
                    onChange={(e) => setCollectedAmount(e.target.value)}
                  />
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </>
              )}
            </div>
          )}

          <div className="td-actions">
            <button
              type="button"
              className="td-secondary-btn"
              disabled={saving}
              onClick={() => submitInstall(booking.status)}
            >
              {saving ? "Saving..." : "Save Remarks"}
            </button>

            <button
              type="button"
              className="td-complete-btn"
              disabled={saving}
              onClick={() => submitInstall("installed")}
            >
              <CheckCircle size={15} aria-hidden="true" />
              {saving ? "Completing..." : "Mark Installed & Register Unit"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function TechnicianDashboard() {
  const { section } = useParams();
  const navigate = useNavigate();

  const isInvalidSection = Boolean(section && !TECH_SECTIONS[section]);
  const activeSection = section && TECH_SECTIONS[section] ? section : "schedule";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState("");

  async function loadJobs() {
    const response = await apiGet("/api/technician/jobs");
    setData(response);
  }

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeSection]);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitial() {
      try {
        const response = await apiGet("/api/technician/jobs");
        if (!cancelled) setData(response);
      } catch (error) {
        if (!cancelled) setErrorMessage(error.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  if (isInvalidSection) {
    return <Navigate to="/technician/schedule" replace />;
  }

  function goToSection(secId) {
    navigate(TECH_SECTIONS[secId] || "/technician/schedule");
  }

  function flash(msg) {
    setErrorMessage("");
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 4000);
  }

  async function handleUpdateJob(ticketId, payload) {
    setErrorMessage("");
    try {
      await apiPatch(`/api/technician/jobs/${ticketId}`, payload);
      await loadJobs();
      flash("Service job & replaced spares synced with Customer & Admin.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleUpdateInstallation(bookingId, payload) {
    setErrorMessage("");
    try {
      const res = await apiPatch(
        `/api/technician/installations/${bookingId}`,
        payload
      );
      await loadJobs();
      flash(res.message || "Installation updated.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  const tech = data?.technician;
  const stats = data?.stats || {};
  const sparesCatalog = data?.spares_catalog || [];
  const jobs = data?.jobs || [];
  const installations = data?.installations || [];

  const activeJobs = jobs.filter((j) =>
    ["assigned", "in_progress"].includes(j.status)
  );
  const completedJobs = jobs.filter((j) => j.status === "completed");
  const pendingInstallations = installations.filter((b) =>
    ["pending", "confirmed"].includes(b.status)
  );
  const completedInstallations = installations.filter(
    (b) => b.status === "installed"
  );

  const portalNavItems = [
    {
      id: "schedule",
      label: "Service Schedule",
      icon: Wrench,
      badge: activeJobs.length,
    },
    {
      id: "installations",
      label: "Installations",
      icon: Package,
      badge: pendingInstallations.length,
    },
    {
      id: "completed",
      label: "Completed Work",
      icon: ClipboardList,
      badge: completedJobs.length + completedInstallations.length,
    },
    {
      id: "profile",
      label: "My Profile",
      icon: User,
    },
  ];

  return (
    <>
      <PortalNavbar
        portalLabel="Technician Portal"
        navItems={portalNavItems}
        activeSection={activeSection}
        onSelectSection={goToSection}
        subtitle={tech ? `Field Technician • ${tech.phone}` : "Field Technician"}
      />

      <main className="td-page">
        <div className="td-container">
          <section className="td-hero">
            <div>
              <div className="td-eyebrow">
                <Wrench size={14} aria-hidden="true" />
                TECHNICIAN FIELD WORKSPACE
              </div>
              <h1>{tech ? `Welcome, ${tech.full_name}` : "Field Schedule"}</h1>
              <p>
                Manage assigned service visits &amp; new installations, select
                replaced spares from the master dropdown to auto-sync dates, and
                record on-site UPI/Cash payments.
              </p>
            </div>

            <button
              type="button"
              className="td-secondary-btn"
              onClick={() => loadJobs()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Refresh Schedule
            </button>
          </section>

          {errorMessage && (
            <div className="api-error-banner" role="alert">
              {errorMessage}
            </div>
          )}

          {feedback && (
            <div className="td-success-banner" role="status">
              <CheckCircle size={17} aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}

          {loading ? (
            <div className="td-state-card">Loading your field schedule...</div>
          ) : (
            <>
              <section className="td-stats-grid">
                <div className="td-stat-card">
                  <span>Active Service Calls</span>
                  <strong>{activeJobs.length}</strong>
                </div>
                <div className="td-stat-card">
                  <span>Pending Installations</span>
                  <strong>{stats.pending_installations ?? 0}</strong>
                </div>
                <div className="td-stat-card">
                  <span>Completed Total</span>
                  <strong>
                    {(stats.completed ?? 0) + (stats.completed_installations ?? 0)}
                  </strong>
                </div>
                <div className="td-stat-card td-stat-money">
                  <span>Collected Today</span>
                  <strong>
                    <IndianRupee size={18} aria-hidden="true" />
                    {Number(stats.collected_today || 0).toLocaleString("en-IN")}
                  </strong>
                </div>
              </section>

              <nav className="td-tabs" aria-label="Technician sections">
                <button
                  type="button"
                  className={`td-tab ${activeSection === "schedule" ? "active" : ""}`}
                  onClick={() => goToSection("schedule")}
                >
                  <Wrench size={14} aria-hidden="true" />
                  Service Schedule ({activeJobs.length})
                </button>
                <button
                  type="button"
                  className={`td-tab ${
                    activeSection === "installations" ? "active" : ""
                  }`}
                  onClick={() => goToSection("installations")}
                >
                  <Package size={14} aria-hidden="true" />
                  Installations ({pendingInstallations.length})
                </button>
                <button
                  type="button"
                  className={`td-tab ${
                    activeSection === "completed" ? "active" : ""
                  }`}
                  onClick={() => goToSection("completed")}
                >
                  <CheckCircle size={14} aria-hidden="true" />
                  Completed ({completedJobs.length + completedInstallations.length})
                </button>
                <button
                  type="button"
                  className={`td-tab ${activeSection === "profile" ? "active" : ""}`}
                  onClick={() => goToSection("profile")}
                >
                  <User size={14} aria-hidden="true" />
                  My Profile
                </button>
              </nav>

              {activeSection === "schedule" && (
                <>
                  {activeJobs.length === 0 ? (
                    <div className="td-empty-card">
                      No active service calls assigned right now. Refresh once
                      Admin assigns your next visit.
                    </div>
                  ) : (
                    <div className="td-jobs-list">
                      {activeJobs.map((job) => (
                        <TechJobCard
                          key={`${job.id}-${job.status}-${job.payment_status}-${job.spares_used || ""}`}
                          job={job}
                          sparesCatalog={sparesCatalog}
                          onUpdate={handleUpdateJob}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeSection === "installations" && (
                <>
                  {pendingInstallations.length === 0 ? (
                    <div className="td-empty-card">
                      No pending RO installations assigned right now.
                    </div>
                  ) : (
                    <div className="td-jobs-list">
                      {pendingInstallations.map((booking) => (
                        <TechInstallationCard
                          key={`${booking.id}-${booking.status}-${booking.paid_amount}`}
                          booking={booking}
                          onUpdate={handleUpdateInstallation}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeSection === "completed" && (
                <div className="td-jobs-list">
                  {completedJobs.length === 0 &&
                  completedInstallations.length === 0 ? (
                    <div className="td-empty-card">
                      No completed service calls or installations yet.
                    </div>
                  ) : (
                    <>
                      {completedJobs.map((job) => (
                        <TechJobCard
                          key={`done-sr-${job.id}`}
                          job={job}
                          sparesCatalog={sparesCatalog}
                          onUpdate={handleUpdateJob}
                        />
                      ))}
                      {completedInstallations.map((booking) => (
                        <TechInstallationCard
                          key={`done-bk-${booking.id}`}
                          booking={booking}
                          onUpdate={handleUpdateInstallation}
                        />
                      ))}
                    </>
                  )}
                </div>
              )}

              {activeSection === "profile" && tech && (
                <section className="td-profile-card">
                  <h2>Technician Profile</h2>
                  <p>
                    Your Empee Aqua field account details and job counts.
                  </p>

                  <dl className="td-profile-grid">
                    <div>
                      <dt>Full Name</dt>
                      <dd>{tech.full_name}</dd>
                    </div>
                    <div>
                      <dt>Mobile Number</dt>
                      <dd>
                        <Phone size={14} aria-hidden="true" />
                        {tech.phone}
                      </dd>
                    </div>
                    <div>
                      <dt>Email</dt>
                      <dd>
                        <Mail size={14} aria-hidden="true" />
                        {tech.email || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt>Role</dt>
                      <dd className="td-cap">{tech.role}</dd>
                    </div>
                    <div>
                      <dt>Services Completed</dt>
                      <dd>{stats.completed ?? 0}</dd>
                    </div>
                    <div>
                      <dt>Installations Completed</dt>
                      <dd>{stats.completed_installations ?? 0}</dd>
                    </div>
                  </dl>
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

export default TechnicianDashboard;