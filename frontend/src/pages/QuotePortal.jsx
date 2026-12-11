import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle,
  Copy,
  Download,
  Droplets,
  ExternalLink,
  FileText,
  Printer,
  Upload,
} from "lucide-react";

import { useAuth } from "../context/useAuth";
import "./QuotePortal.css";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5001";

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

function formatInr(amount) {
  return Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function QuotePortal() {
  const { token } = useParams();
  const { user } = useAuth();

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const today = new Date().toLocaleDateString("en-CA");
  const [poNumber, setPoNumber] = useState("");
  const [poDate, setPoDate] = useState(today);
  const [clientRemarks, setClientRemarks] = useState("");
  const [poFile, setPoFile] = useState(null);
  const [submittingPo, setSubmittingPo] = useState(false);
  const [showReplaceForm, setShowReplaceForm] = useState(false);

  async function loadQuotation() {
    const response = await fetch(`${API_BASE}/api/quotations/${token}`);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Unable to load quotation.");
    }
    setPayload(data);
    if (data.quotation?.po_number) {
      setPoNumber(data.quotation.po_number);
    }
    if (data.quotation?.po_date) {
      setPoDate(data.quotation.po_date);
    }
    if (data.quotation?.client_remarks) {
      setClientRemarks(data.quotation.client_remarks);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const response = await fetch(`${API_BASE}/api/quotations/${token}`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Unable to load quotation.");
        }
        if (!cancelled) {
          setPayload(data);
          if (data.quotation?.po_number) setPoNumber(data.quotation.po_number);
          if (data.quotation?.po_date) setPoDate(data.quotation.po_date);
          if (data.quotation?.client_remarks) {
            setClientRemarks(data.quotation.client_remarks);
          }
        }
      } catch (err) {
        if (!cancelled) setErrorMessage(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    window.scrollTo(0, 0);
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Clipboard blocked on non-HTTPS contexts
    }
  }

  async function handlePoSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setSubmittingPo(true);

    try {
      const formData = new FormData();
      formData.append("po_number", poNumber.trim());
      formData.append("po_date", poDate || today);
      if (clientRemarks.trim()) {
        formData.append("client_remarks", clientRemarks.trim());
      }
      if (poFile) {
        formData.append("po_file", poFile);
      }

      const response = await fetch(`${API_BASE}/api/quotations/${token}/po`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to upload Purchase Order.");
      }

      await loadQuotation();
      setPoFile(null);
      setShowReplaceForm(false);
      setSuccessMessage(
        data.message || "Purchase Order uploaded and synced with Empee Aqua."
      );
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setSubmittingPo(false);
    }
  }

  const quotation = payload?.quotation;
  const req = payload?.quote_request;
  const company = payload?.company;

  const backTarget =
    user?.role === "admin"
      ? "/admin/quotes"
      : user?.role === "customer"
        ? "/dashboard/quotes"
        : "/";

  const poViewUrl = `${API_BASE}/api/quotations/${token}/po-file`;
  const poDownloadUrl = `${API_BASE}/api/quotations/${token}/po-file?download=1`;

  const canUploadPo =
    quotation && !["completed", "rejected"].includes(quotation.status);

  return (
    <div className="qp-page">
      {/* Action Bar (Hidden in Printed PDF) */}
      <header className="qp-topbar qp-no-print">
        <div className="qp-topbar-left">
          <Link to={backTarget} className="qp-back-btn">
            <ArrowLeft size={16} aria-hidden="true" />
            {user?.role === "admin"
              ? "Back to Admin Quotes"
              : user?.role === "customer"
                ? "Back to My Quotes"
                : "Empee Aqua Home"}
          </Link>
        </div>

        {quotation && (
          <div className="qp-topbar-actions">
            <button
              type="button"
              className="qp-btn-secondary"
              onClick={handleCopyLink}
            >
              <Copy size={15} aria-hidden="true" />
              {copiedLink ? "Link Copied!" : "Copy Share Link"}
            </button>

            {quotation.has_po_file && (
              <a
                href={poViewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="qp-btn-secondary"
              >
                <ExternalLink size={15} aria-hidden="true" />
                View Uploaded PO
              </a>
            )}

            <button
              type="button"
              className="qp-btn-primary"
              onClick={() => window.print()}
            >
              <Printer size={15} aria-hidden="true" />
              Print / Save Quotation PDF
            </button>
          </div>
        )}
      </header>

      <main className="qp-container">
        {loading ? (
          <div className="qp-state-card">Loading official quotation...</div>
        ) : errorMessage && !quotation ? (
          <div className="qp-state-card qp-error">{errorMessage}</div>
        ) : (
          <>
            {errorMessage && (
              <div className="api-error-banner qp-no-print" role="alert">
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div className="qp-success-banner qp-no-print" role="status">
                <CheckCircle size={18} aria-hidden="true" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* ===================== PRINTABLE GST QUOTATION DOCUMENT ===================== */}
            <section className="qp-sheet">
              <div className="qp-sheet-header">
                <div className="qp-brand-block">
                  <div className="qp-logo-box">
                    <Droplets size={24} aria-hidden="true" />
                  </div>
                  <div>
                    <h1>{company?.name || "Empee Aqua Water Treatment"}</h1>
                    <p>{company?.tagline}</p>
                    <small>{company?.location}</small>
                  </div>
                </div>

                <div className="qp-doc-meta">
                  <span className="qp-doc-label">COMMERCIAL QUOTATION</span>
                  <strong>{quotation.quote_number}</strong>
                  <span>Date: {formatDate(quotation.created_at)}</span>
                  <span>Valid Until: {formatDate(quotation.valid_until)}</span>
                  <span className={`qp-status qp-st-${quotation.status}`}>
                    Status: {quotation.status.replace("_", " ")}
                  </span>
                </div>
              </div>

              {/* Client & Technical Brief */}
              <div className="qp-info-grid">
                <div className="qp-info-box">
                  <h2>Quotation For</h2>
                  <strong>{req?.company_name || req?.full_name}</strong>
                  {req?.company_name && <span>Attn: {req.full_name}</span>}
                  {req?.gstin && <span>GSTIN: {req.gstin}</span>}
                  <span>Phone: {req?.phone}</span>
                  {req?.email && <span>Email: {req.email}</span>}
                  <span>
                    Address: {req?.address ? `${req.address}, ` : ""}
                    {req?.city}
                  </span>
                </div>

                <div className="qp-info-box">
                  <h2>Site &amp; Technical Reference</h2>
                  <span>Enquiry Ref: {req?.reference_code}</span>
                  <span>
                    System: {req?.product_name || "Custom Water Treatment"}
                  </span>
                  {req?.required_lph && (
                    <span>Capacity: {req.required_lph}</span>
                  )}
                  {req?.water_source && (
                    <span>Raw Water: {req.water_source}</span>
                  )}
                  {req?.approx_tds && (
                    <span>Input TDS: {req.approx_tds} ppm</span>
                  )}
                  {quotation.po_number && (
                    <span className="qp-po-inline">
                      PO Reference: #{quotation.po_number} (
                      {formatDate(quotation.po_date)})
                    </span>
                  )}
                </div>
              </div>

              {/* Itemized GST Table */}
              <div className="qp-table-wrap">
                <table className="qp-table">
                  <thead>
                    <tr>
                      <th style={{ width: 45 }}>#</th>
                      <th>Description of Goods / Services</th>
                      <th style={{ width: 95 }}>HSN/SAC</th>
                      <th className="num" style={{ width: 65 }}>
                        Qty
                      </th>
                      <th className="num" style={{ width: 120 }}>
                        Rate (₹)
                      </th>
                      <th className="num" style={{ width: 75 }}>
                        GST %
                      </th>
                      <th className="num" style={{ width: 135 }}>
                        Amount (₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(quotation.items || []).map((item, idx) => (
                      <tr key={idx}>
                        <td>{idx + 1}</td>
                        <td>
                          <strong>{item.description}</strong>
                        </td>
                        <td>{item.hsn_sac || "—"}</td>
                        <td className="num">{item.qty}</td>
                        <td className="num">{formatInr(item.unit_price)}</td>
                        <td className="num">{item.gst_percent}%</td>
                        <td className="num">
                          <strong>{formatInr(item.line_total)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary */}
              <div className="qp-totals-row">
                <div className="qp-terms-col">
                  {quotation.payment_terms && (
                    <div>
                      <h3>Payment Terms</h3>
                      <p>{quotation.payment_terms}</p>
                    </div>
                  )}
                  {quotation.delivery_terms && (
                    <div>
                      <h3>Delivery &amp; Commissioning</h3>
                      <p>{quotation.delivery_terms}</p>
                    </div>
                  )}
                  {quotation.admin_notes && (
                    <div>
                      <h3>Warranty &amp; Notes</h3>
                      <p>{quotation.admin_notes}</p>
                    </div>
                  )}
                </div>

                <div className="qp-totals-box">
                  <div>
                    <span>Taxable Subtotal</span>
                    <strong>₹{formatInr(quotation.subtotal)}</strong>
                  </div>
                  <div>
                    <span>Total GST</span>
                    <strong>₹{formatInr(quotation.tax_amount)}</strong>
                  </div>
                  <div className="qp-grand-row">
                    <span>Grand Total</span>
                    <strong>₹{formatInr(quotation.grand_total)}</strong>
                  </div>
                </div>
              </div>

              <div className="qp-sign-footer">
                <p>
                  This is a computer-generated official quotation from Empee
                  Aqua Water Treatment.
                </p>
                <div className="qp-sign-box">
                  <span>For Empee Aqua Water Treatment</span>
                  <small>Authorized Signatory</small>
                </div>
              </div>
            </section>

            {/* ===================== ONLINE PO SUBMISSION & VIEWER (HIDDEN IN PRINT) ===================== */}
            <section className="qp-po-section qp-no-print">
              <div className="qp-po-head">
                <div>
                  <h2>
                    <FileText size={18} aria-hidden="true" />
                    Purchase Order (PO) Portal
                  </h2>
                  <p>
                    Approve this quotation online by entering your PO number and
                    uploading your signed Purchase Order (PDF or image). Both
                    your team and Empee Aqua Admin can access the PO document
                    here anytime.
                  </p>
                </div>
              </div>

              {quotation.po_number && !showReplaceForm && (
                <div className="qp-po-received-card">
                  <div className="qp-po-received-top">
                    <div>
                      <span className="qp-po-badge">
                        <CheckCircle size={14} aria-hidden="true" />
                        Purchase Order Recorded
                      </span>
                      <h3>PO #{quotation.po_number}</h3>
                      <p>
                        PO Date: {formatDate(quotation.po_date)}
                        {quotation.po_file_name
                          ? ` • Document: ${quotation.po_file_name}`
                          : " • No file attached"}
                      </p>
                      {quotation.client_remarks && (
                        <p className="qp-po-remarks">
                          <strong>Client Remarks:</strong>{" "}
                          {quotation.client_remarks}
                        </p>
                      )}
                    </div>

                    <div className="qp-po-doc-actions">
                      {quotation.has_po_file && (
                        <>
                          <a
                            href={poViewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="qp-btn-primary"
                          >
                            <ExternalLink size={15} aria-hidden="true" />
                            View PO Document
                          </a>
                          <a href={poDownloadUrl} className="qp-btn-secondary">
                            <Download size={15} aria-hidden="true" />
                            Download PO
                          </a>
                        </>
                      )}

                      {canUploadPo && (
                        <button
                          type="button"
                          className="qp-btn-secondary"
                          onClick={() => setShowReplaceForm(true)}
                        >
                          Update / Re-upload PO
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {canUploadPo && (!quotation.po_number || showReplaceForm) && (
                <form className="qp-po-form" onSubmit={handlePoSubmit}>
                  <div className="qp-po-grid">
                    <div className="qp-field">
                      <label htmlFor="po-number">
                        Purchase Order (PO) Number *
                      </label>
                      <input
                        id="po-number"
                        type="text"
                        required
                        placeholder="e.g., PO/2026-27/0194"
                        value={poNumber}
                        onChange={(e) => setPoNumber(e.target.value)}
                      />
                    </div>

                    <div className="qp-field">
                      <label htmlFor="po-date">PO Date *</label>
                      <input
                        id="po-date"
                        type="date"
                        required
                        value={poDate}
                        onChange={(e) => setPoDate(e.target.value)}
                      />
                    </div>

                    <div className="qp-field">
                      <label htmlFor="po-file">
                        Upload Signed PO (PDF / JPG / PNG, max 10 MB)
                      </label>
                      <input
                        id="po-file"
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={(e) =>
                          setPoFile(e.target.files?.[0] || null)
                        }
                      />
                    </div>
                  </div>

                  <div className="qp-field">
                    <label htmlFor="po-remarks">
                      Delivery / Billing Remarks (Optional)
                    </label>
                    <textarea
                      id="po-remarks"
                      rows="2"
                      placeholder="e.g., Site engineer contact, delivery gate instructions, billing GST address..."
                      value={clientRemarks}
                      onChange={(e) => setClientRemarks(e.target.value)}
                    />
                  </div>

                  <div className="qp-po-form-actions">
                    <button
                      type="submit"
                      className="qp-btn-primary"
                      disabled={submittingPo}
                    >
                      <Upload size={15} aria-hidden="true" />
                      {submittingPo
                        ? "Uploading PO..."
                        : "Approve Quotation & Submit PO"}
                    </button>

                    {showReplaceForm && (
                      <button
                        type="button"
                        className="qp-btn-secondary"
                        onClick={() => setShowReplaceForm(false)}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default QuotePortal;