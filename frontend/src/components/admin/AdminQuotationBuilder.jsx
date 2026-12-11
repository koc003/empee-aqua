import { useState } from "react";
import { FileText, Plus, Trash2 } from "lucide-react";
import { apiPost } from "../../api/client";

function getDefaultValidUntil() {
  const dt = new Date();
  dt.setDate(dt.getDate() + 30);
  return dt.toLocaleDateString("en-CA");
}

function AdminQuotationBuilder({ quoteRequest, onCreated, onCancel, onError }) {
  const defaultTitle = quoteRequest.required_lph
    ? `${quoteRequest.required_lph} ${quoteRequest.product_name || "Commercial RO Plant"}`
    : quoteRequest.product_name || "Commercial RO Water Treatment Plant";

  const [items, setItems] = useState([
    {
      description: defaultTitle,
      hsn_sac: "842121",
      qty: "1",
      unit_price: "",
      gst_percent: "18",
    },
    {
      description: "Installation, Piping, Testing & Commissioning",
      hsn_sac: "995461",
      qty: "1",
      unit_price: "0",
      gst_percent: "18",
    },
  ]);

  const [validUntil, setValidUntil] = useState(getDefaultValidUntil);
  const [paymentTerms, setPaymentTerms] = useState(
    "50% advance along with Purchase Order (PO), 40% before dispatch, 10% after commissioning."
  );
  const [deliveryTerms, setDeliveryTerms] = useState(
    "7–14 working days from PO & advance receipt. Complete plumbing, stand & commissioning included."
  );
  const [adminNotes, setAdminNotes] = useState(
    "Commercial spares carry direct manufacturer warranty as per individual component terms."
  );
  const [saving, setSaving] = useState(false);

  function updateItem(index, field, value) {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  }

  function addItemRow() {
    setItems((prev) => [
      ...prev,
      {
        description: "",
        hsn_sac: "842121",
        qty: "1",
        unit_price: "",
        gst_percent: "18",
      },
    ]);
  }

  function removeItemRow(index) {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  // Live totals preview
  const totals = items.reduce(
    (acc, row) => {
      const qty = Number(row.qty) || 0;
      const rate = Number(row.unit_price) || 0;
      const gst = Number(row.gst_percent) || 0;
      const base = qty * rate;
      const tax = (base * gst) / 100;
      return {
        subtotal: acc.subtotal + base,
        tax: acc.tax + tax,
        grand: acc.grand + base + tax,
      };
    },
    { subtotal: 0, tax: 0, grand: 0 }
  );

  async function handlePublish(event) {
    event.preventDefault();
    onError("");
    setSaving(true);
    try {
      const res = await apiPost(
        `/api/admin/quote-requests/${quoteRequest.id}/quotations`,
        {
          items,
          valid_until: validUntil || null,
          payment_terms: paymentTerms,
          delivery_terms: deliveryTerms,
          admin_notes: adminNotes,
        }
      );
      await onCreated(res.quotation);
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="ad-subform-card" onSubmit={handlePublish}>
      <div className="ad-item-top">
        <div>
          <h3>Create Official GST Quotation</h3>
          <p className="ad-panel-sub">
            Generates a formal printable Quotation PDF and a secure client link
            for online PO submission.
          </p>
        </div>
        <button
          type="button"
          className="ad-tiny-btn"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>

      <div className="ad-table-wrap">
        <table className="ad-emi-table">
          <thead>
            <tr>
              <th style={{ minWidth: 220 }}>Item Description *</th>
              <th style={{ width: 95 }}>HSN/SAC</th>
              <th style={{ width: 70 }}>Qty</th>
              <th style={{ width: 120 }}>Rate (₹) *</th>
              <th style={{ width: 80 }}>GST %</th>
              <th style={{ width: 115 }}>Line Total</th>
              <th style={{ width: 42 }} />
            </tr>
          </thead>
          <tbody>
            {items.map((row, index) => {
              const lineBase = (Number(row.qty) || 0) * (Number(row.unit_price) || 0);
              const lineTotal = lineBase * (1 + (Number(row.gst_percent) || 0) / 100);
              return (
                <tr key={index}>
                  <td>
                    <input
                      type="text"
                      required
                      className="ad-mini-cell-input"
                      style={{ width: "100%" }}
                      placeholder="e.g., 500 LPH SS Skid RO Plant"
                      value={row.description}
                      onChange={(e) =>
                        updateItem(index, "description", e.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      className="ad-mini-cell-input"
                      style={{ width: "100%" }}
                      value={row.hsn_sac}
                      onChange={(e) =>
                        updateItem(index, "hsn_sac", e.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      className="ad-mini-cell-input"
                      style={{ width: "100%" }}
                      value={row.qty}
                      onChange={(e) => updateItem(index, "qty", e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      className="ad-mini-cell-input"
                      style={{ width: "100%" }}
                      placeholder="e.g., 145000"
                      value={row.unit_price}
                      onChange={(e) =>
                        updateItem(index, "unit_price", e.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      className="ad-mini-cell-input"
                      style={{ width: "100%" }}
                      value={row.gst_percent}
                      onChange={(e) =>
                        updateItem(index, "gst_percent", e.target.value)
                      }
                    />
                  </td>
                  <td>
                    <strong>
                      ₹{Math.round(lineTotal).toLocaleString("en-IN")}
                    </strong>
                  </td>
                  <td>
                    {items.length > 1 && (
                      <button
                        type="button"
                        className="ad-tiny-btn"
                        aria-label="Remove item"
                        onClick={() => removeItemRow(index)}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="ad-controls-bottom">
        <button
          type="button"
          className="ad-secondary-btn"
          onClick={addItemRow}
        >
          <Plus size={14} aria-hidden="true" />
          Add Line Item
        </button>

        <div className="ad-emi-totals">
          <span>
            Subtotal:{" "}
            <strong>
              ₹{totals.subtotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </strong>
          </span>
          <span>
            GST:{" "}
            <strong>
              ₹{totals.tax.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </strong>
          </span>
          <span className="ad-emi-bal">
            Grand Total:{" "}
            <strong>
              ₹{totals.grand.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
            </strong>
          </span>
        </div>
      </div>

      <div className="ad-controls-grid">
        <div className="ad-field">
          <label>Valid Until</label>
          <input
            type="date"
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
          />
        </div>
        <div className="ad-field">
          <label>Payment Terms</label>
          <input
            type="text"
            value={paymentTerms}
            onChange={(e) => setPaymentTerms(e.target.value)}
          />
        </div>
        <div className="ad-field">
          <label>Delivery &amp; Commissioning</label>
          <input
            type="text"
            value={deliveryTerms}
            onChange={(e) => setDeliveryTerms(e.target.value)}
          />
        </div>
        <div className="ad-field">
          <label>Warranty / Notes</label>
          <input
            type="text"
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
          />
        </div>
      </div>

      <div className="ad-controls-bottom">
        <div />
        <button type="submit" className="ad-save-btn" disabled={saving}>
          <FileText size={14} aria-hidden="true" />
          {saving ? "Publishing Quotation..." : "Publish Quotation & Get Client Link"}
        </button>
      </div>
    </form>
  );
}

export default AdminQuotationBuilder;