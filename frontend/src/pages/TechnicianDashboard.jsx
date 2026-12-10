import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle,
  Droplets,
  Factory,
  IndianRupee,
  MapPin,
  Phone,
  Play,
  RefreshCw,
  Wrench,
} from "lucide-react";

import { apiGet, apiPatch } from "../api/client";
import { servicesList } from "../data/servicesData";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./TechnicianDashboard.css";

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

function TechJobCard({ job, onUpdate }) {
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

  async function submitUpdate(nextStatus) {
    setSaving(true);
    try {
      await onUpdate(job.id, {
        status: nextStatus,
        spares_used: sparesUsed,
        technician_notes: notes,
        service_charge: serviceCharge === "" ? null : serviceCharge,
        payment_collected: paymentCollected,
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
              {job.unit_category}
            </span>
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

      <div className="td-meta">
        <span>
          <MapPin size={14} aria-hidden="true" />
          {job.address}, {job.city}
        </span>
        <span>
          <Calendar size={14} aria-hidden="true" />
          Slot: {formatDate(job.preferred_date)}
          {job.preferred_time ? ` • ${job.preferred_time}` : ""}
        </span>
      </div>

      {isCompleted ? (
        <div className="td-completed-summary">
          <div>
            <strong>Spares / Work:</strong> {job.spares_used || "None logged"}
          </div>
          {job.technician_notes && (
            <div>
              <strong>Notes:</strong> {job.technician_notes}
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
              {saving ? "Starting..." : "Start Job (On Site)"}
            </button>
          )}

          <div className="td-form-grid">
            <div className="td-field">
              <label>Spares / Filters Replaced</label>
              <input
                type="text"
                placeholder="e.g., PP Spun, Carbon, RO Membrane"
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
                placeholder="e.g., 550"
                value={serviceCharge}
                onChange={(e) => setServiceCharge(e.target.value)}
              />
            </div>
          </div>

          <div className="td-field">
            <label>TDS Reading / Work Notes</label>
            <textarea
              rows="2"
              placeholder="e.g., Input TDS 780 ppm, Output TDS 65 ppm. Leak fixed."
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
              {saving ? "Saving..." : "Save Notes"}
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

function TechnicianDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState("");
  const [filterTab, setFilterTab] = useState("active"); // "active" | "completed"

  async function loadJobs() {
    const response = await apiGet("/api/technician/jobs");
    setData(response);
  }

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

  async function handleUpdateJob(ticketId, payload) {
    setErrorMessage("");
    try {
      await apiPatch(`/api/technician/jobs/${ticketId}`, payload);
      await loadJobs();
      setFeedback("Job updated and synced with Admin & Customer.");
      setTimeout(() => setFeedback(""), 3500);
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  const tech = data?.technician;
  const stats = data?.stats || {};
  const jobs = data?.jobs || [];

  const activeJobs = jobs.filter((j) =>
    ["assigned", "in_progress"].includes(j.status)
  );
  const completedJobs = jobs.filter((j) => j.status === "completed");
  const displayedJobs = filterTab === "active" ? activeJobs : completedJobs;

  return (
    <>
      <Navbar />

      <main className="td-page">
        <div className="td-container">
          <section className="td-hero">
            <div>
              <div className="td-eyebrow">
                <Wrench size={14} aria-hidden="true" />
                TECHNICIAN FIELD PORTAL
              </div>
              <h1>{tech ? `Welcome, ${tech.full_name}` : "Assigned Jobs"}</h1>
              <p>
                View assigned service calls, log spares &amp; TDS checks, and
                record on-site UPI/Cash payments.
              </p>
            </div>

            <button
              type="button"
              className="td-secondary-btn"
              onClick={() => loadJobs()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Refresh Jobs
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
            <div className="td-state-card">Loading assigned jobs...</div>
          ) : (
            <>
              <section className="td-stats-grid">
                <div className="td-stat-card">
                  <span>Assigned</span>
                  <strong>{stats.assigned ?? 0}</strong>
                </div>
                <div className="td-stat-card">
                  <span>In Progress</span>
                  <strong>{stats.in_progress ?? 0}</strong>
                </div>
                <div className="td-stat-card">
                  <span>Completed</span>
                  <strong>{stats.completed ?? 0}</strong>
                </div>
                <div className="td-stat-card td-stat-money">
                  <span>Collected Today</span>
                  <strong>
                    <IndianRupee size={18} aria-hidden="true" />
                    {Number(stats.collected_today || 0).toLocaleString("en-IN")}
                  </strong>
                </div>
              </section>

              <div className="td-tabs">
                <button
                  type="button"
                  className={`td-tab ${filterTab === "active" ? "active" : ""}`}
                  onClick={() => setFilterTab("active")}
                >
                  Active Jobs ({activeJobs.length})
                </button>
                <button
                  type="button"
                  className={`td-tab ${
                    filterTab === "completed" ? "active" : ""
                  }`}
                  onClick={() => setFilterTab("completed")}
                >
                  Completed ({completedJobs.length})
                </button>
              </div>

              {displayedJobs.length === 0 ? (
                <div className="td-empty-card">
                  {filterTab === "active"
                    ? "No active jobs assigned right now. Check back after Admin assigns your next service visit."
                    : "No completed jobs logged yet."}
                </div>
              ) : (
                <div className="td-jobs-list">
                  {displayedJobs.map((job) => (
                    <TechJobCard
                      key={`${job.id}-${job.status}-${job.payment_status}`}
                      job={job}
                      onUpdate={handleUpdateJob}
                    />
                  ))}
                </div>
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