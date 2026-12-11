import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle,
  CreditCard,
  Edit3,
  IndianRupee,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Tag,
  Wrench,
} from "lucide-react";

import { apiGet, apiPatch, apiPost, apiPut } from "../../api/client";
import { domesticProducts } from "../../data/domesticProducts";
import { servicesList } from "../../data/servicesData";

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

function ServiceBillRow({ bill, onCollect }) {
  const [charge, setCharge] = useState(
    bill.service_charge !== null && bill.service_charge !== undefined
      ? String(bill.service_charge)
      : ""
  );
  const [method, setMethod] = useState(bill.payment_method || "upi");
  const [saving, setSaving] = useState(false);

  async function handleMarkPaid(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onCollect(bill.id, {
        service_charge: charge === "" ? null : charge,
        mark_paid: true,
        payment_method: method,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="ad-item-card">
      <div className="ad-item-top">
        <div>
          <div className="ad-badges-inline">
            <span className="ad-ref">{bill.ticket_ref}</span>
            <span className={`ad-pill ad-pill-${bill.status}`}>
              {bill.status.replace("_", " ")}
            </span>
            {bill.customer_id && (
              <Link
                to={`/admin/customers/${bill.customer_id}`}
                className="ad-cust-link-pill"
              >
                {bill.customer_number
                  ? `Cust #${bill.customer_number}`
                  : "View Customer"}
              </Link>
            )}
          </div>
          <h3>
            {getServiceLabel(bill.service_type)} — {bill.ro_model_name}
          </h3>
        </div>

        <span className={`ad-pill ad-pay-${bill.payment_status}`}>
          {bill.payment_status === "paid"
            ? `Paid ₹${Number(bill.paid_amount).toLocaleString("en-IN")} (${bill.payment_method})`
            : bill.payment_status === "pending"
              ? `Due ₹${Number(bill.service_charge).toLocaleString("en-IN")}`
              : "Not Billed"}
        </span>
      </div>

      <div className="ad-meta-row">
        <span>{bill.contact_name}</span>
        <a href={`tel:${bill.contact_phone}`} className="ad-phone-link">
          <Phone size={13} aria-hidden="true" />
          {bill.contact_phone}
        </a>
        {bill.assigned_technician_name && (
          <span>Tech: {bill.assigned_technician_name}</span>
        )}
        <span>Logged: {formatDate(bill.created_at)}</span>
      </div>

      {bill.payment_status !== "paid" && (
        <form className="ad-pay-action-row" onSubmit={handleMarkPaid}>
          <input
            type="number"
            min="1"
            step="0.01"
            required
            placeholder="Service Charge (₹)"
            value={charge}
            onChange={(e) => setCharge(e.target.value)}
          />
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="razorpay">Razorpay</option>
          </select>
          <button type="submit" className="ad-save-btn" disabled={saving}>
            <CheckCircle size={14} aria-hidden="true" />
            {saving ? "Recording..." : "Mark Paid"}
          </button>
        </form>
      )}
    </article>
  );
}

function BookingPaymentRow({ booking, onRecordPayment, onStartEmi }) {
  const [quotedPrice, setQuotedPrice] = useState(
    booking.quoted_price !== null && booking.quoted_price !== undefined
      ? String(booking.quoted_price)
      : ""
  );
  const [payAmount, setPayAmount] = useState(
    booking.balance_due && booking.balance_due > 0
      ? String(booking.balance_due)
      : ""
  );
  const [method, setMethod] = useState("upi");
  const [saving, setSaving] = useState(false);

  async function handleRecord(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onRecordPayment(booking.id, {
        quoted_price: quotedPrice === "" ? null : quotedPrice,
        amount: payAmount,
        payment_method: method,
      });
      setPayAmount("");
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
            <span className={`ad-pill ad-pill-${booking.status}`}>
              {booking.status}
            </span>
            {booking.emi_plan_id && (
              <span className="ad-cat-pill ad-cat-domestic">
                0% EMI Plan Active
              </span>
            )}
            {booking.payment_preference === "seasonal_emi" &&
              !booking.emi_plan_id && (
                <span className="ad-exchange-pill">
                  Requested Seasonal EMI
                </span>
              )}
          </div>
          <h3>{booking.product_name}</h3>
        </div>

        <span
          className={`ad-pill ${
            booking.payment_status === "paid"
              ? "ad-pay-paid"
              : booking.payment_status === "not_quoted"
                ? "ad-pay-not_billed"
                : "ad-pay-pending"
          }`}
        >
          {booking.payment_status === "paid"
            ? `Paid ₹${Number(booking.paid_amount).toLocaleString("en-IN")}`
            : booking.payment_status === "not_quoted"
              ? "Price Not Set"
              : `Balance ₹${Number(booking.balance_due).toLocaleString("en-IN")}`}
        </span>
      </div>

      <div className="ad-meta-row">
        <span>{booking.full_name}</span>
        <a href={`tel:${booking.phone}`} className="ad-phone-link">
          <Phone size={13} aria-hidden="true" />
          {booking.phone}
        </a>
        <span>
          Total:{" "}
          {booking.quoted_price !== null
            ? `₹${Number(booking.quoted_price).toLocaleString("en-IN")}`
            : "—"}
        </span>
        <span>
          Paid: ₹{Number(booking.paid_amount || 0).toLocaleString("en-IN")}
        </span>
      </div>

      {booking.status !== "cancelled" &&
        !booking.emi_plan_id &&
        booking.payment_status !== "paid" && (
          <form className="ad-pay-action-row" onSubmit={handleRecord}>
            <input
              type="number"
              min="1"
              step="0.01"
              placeholder="Total Price (₹)"
              value={quotedPrice}
              onChange={(e) => setQuotedPrice(e.target.value)}
            />
            <input
              type="number"
              min="1"
              step="0.01"
              required
              placeholder="Amount Received (₹)"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="razorpay">Razorpay</option>
            </select>
            <button type="submit" className="ad-save-btn" disabled={saving}>
              {saving ? "Saving..." : "Record Payment"}
            </button>
            <button
              type="button"
              className="ad-secondary-btn"
              onClick={() =>
                onStartEmi({
                  ...booking,
                  quoted_price:
                    quotedPrice !== "" ? quotedPrice : booking.quoted_price,
                })
              }
            >
              Setup 0% EMI
            </button>
          </form>
        )}
    </article>
  );
}

function EmiPlanCard({ plan, onUpdateInstallment }) {
  const [editingId, setEditingId] = useState(null);
  const [editAmount, setEditAmount] = useState("");
  const [editDate, setEditDate] = useState("");
  const [payMethodByInst, setPayMethodByInst] = useState({});
  const [busyId, setBusyId] = useState(null);

  function openEdit(inst) {
    setEditingId(inst.id);
    setEditAmount(String(inst.amount));
    setEditDate(inst.due_date || "");
  }

  async function saveOverride(instId) {
    setBusyId(instId);
    try {
      await onUpdateInstallment(instId, {
        amount: editAmount,
        due_date: editDate,
      });
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  }

  async function markPaid(instId) {
    setBusyId(instId);
    try {
      await onUpdateInstallment(instId, {
        mark_paid: true,
        payment_method: payMethodByInst[instId] || "upi",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <article className="ad-item-card">
      <div className="ad-item-top">
        <div>
          <div className="ad-badges-inline">
            <span className="ad-cat-pill ad-cat-domestic">
              {plan.offer_label || "0% EMI Plan"}
            </span>
            <span
              className={`ad-pill ${
                plan.status === "completed"
                  ? "ad-pay-paid"
                  : "ad-pill-assigned"
              }`}
            >
              {plan.status}
            </span>
            {plan.customer_id && (
              <Link
                to={`/admin/customers/${plan.customer_id}`}
                className="ad-cust-link-pill"
              >
                {plan.customer_name}
                {plan.customer_number ? ` (#${plan.customer_number})` : ""}
              </Link>
            )}
          </div>
          <h3>{plan.product_name}</h3>
        </div>

        <div className="ad-emi-totals">
          <span>
            Total: <strong>₹{plan.total_amount.toLocaleString("en-IN")}</strong>
          </span>
          <span>
            Paid: <strong>₹{plan.total_paid.toLocaleString("en-IN")}</strong>
          </span>
          <span className="ad-emi-bal">
            Balance:{" "}
            <strong>₹{plan.balance_remaining.toLocaleString("en-IN")}</strong>
          </span>
        </div>
      </div>

      <div className="ad-meta-row">
        {plan.customer_phone && (
          <a href={`tel:${plan.customer_phone}`} className="ad-phone-link">
            <Phone size={13} aria-hidden="true" />
            {plan.customer_phone}
          </a>
        )}
        <span>
          Down Payment: ₹{plan.down_payment.toLocaleString("en-IN")}
        </span>
        <span>
          Progress: {plan.paid_installments_count} / {plan.installment_count}{" "}
          installments paid
        </span>
      </div>

      <div className="ad-table-wrap">
        <table className="ad-emi-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Due Date</th>
              <th>Amount (0% Int.)</th>
              <th>Status</th>
              <th>Action / Custom Override</th>
            </tr>
          </thead>
          <tbody>
            {plan.installments.map((inst) => {
              const isOverdue =
                inst.status === "pending" &&
                inst.days_until_due !== null &&
                inst.days_until_due < 0;

              return (
                <tr key={inst.id}>
                  <td>EMI {inst.installment_number}</td>
                  <td>
                    {editingId === inst.id ? (
                      <input
                        type="date"
                        className="ad-mini-cell-input"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                      />
                    ) : (
                      formatDate(inst.due_date)
                    )}
                  </td>
                  <td>
                    {editingId === inst.id ? (
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        className="ad-mini-cell-input"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                      />
                    ) : (
                      <strong>₹{inst.amount.toLocaleString("en-IN")}</strong>
                    )}
                  </td>
                  <td>
                    {inst.status === "paid" ? (
                      <span className="ad-pill ad-pay-paid">
                        Paid ({inst.payment_method})
                      </span>
                    ) : isOverdue ? (
                      <span className="ad-pill ad-pay-pending">
                        Overdue ({Math.abs(inst.days_until_due)}d)
                      </span>
                    ) : (
                      <span className="ad-pill ad-pill-pending">Pending</span>
                    )}
                  </td>
                  <td>
                    {inst.status === "pending" ? (
                      editingId === inst.id ? (
                        <div className="ad-inst-actions">
                          <button
                            type="button"
                            className="ad-tiny-btn-primary"
                            disabled={busyId === inst.id}
                            onClick={() => saveOverride(inst.id)}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="ad-tiny-btn"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="ad-inst-actions">
                          <select
                            className="ad-tiny-select"
                            value={payMethodByInst[inst.id] || "upi"}
                            onChange={(e) =>
                              setPayMethodByInst((prev) => ({
                                ...prev,
                                [inst.id]: e.target.value,
                              }))
                            }
                          >
                            <option value="upi">UPI</option>
                            <option value="cash">Cash</option>
                            <option value="bank_transfer">Bank</option>
                          </select>
                          <button
                            type="button"
                            className="ad-tiny-btn-primary"
                            disabled={busyId === inst.id}
                            onClick={() => markPaid(inst.id)}
                          >
                            {busyId === inst.id ? "..." : "Mark Paid"}
                          </button>
                          <button
                            type="button"
                            className="ad-tiny-btn"
                            title="Custom override amount or due date"
                            onClick={() => openEdit(inst)}
                          >
                            <Edit3 size={12} aria-hidden="true" />
                            Edit
                          </button>
                        </div>
                      )
                    ) : (
                      <span className="ad-paid-on">
                        {formatDate(inst.paid_at)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </article>
  );
}

function SeasonalOfferRow({ product, existingOffer, onSaveOffer }) {
  const [isActive, setIsActive] = useState(Boolean(existingOffer?.is_active));
  const [seasonLabel, setSeasonLabel] = useState(
    existingOffer?.season_label || "Festive 0% EMI Offer"
  );
  const [maxMonths, setMaxMonths] = useState(
    String(existingOffer?.max_months || 6)
  );
  const [minDown, setMinDown] = useState(
    existingOffer?.min_down_payment !== null &&
      existingOffer?.min_down_payment !== undefined
      ? String(existingOffer.min_down_payment)
      : ""
  );
  const [saving, setSaving] = useState(false);

  async function handleSave(nextActiveState = isActive) {
    setSaving(true);
    try {
      await onSaveOffer({
        product_id: String(product.id),
        product_name: product.name,
        is_active: nextActiveState,
        season_label: seasonLabel,
        max_months: Number(maxMonths || 6),
        min_down_payment: minDown === "" ? null : minDown,
      });
      setIsActive(nextActiveState);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ad-offer-row">
      <div className="ad-offer-info">
        <div className="ad-badges-inline">
          <strong>{product.name}</strong>
          <span
            className={`ad-pill ${
              isActive ? "ad-pay-paid" : "ad-pay-not_billed"
            }`}
          >
            {isActive ? "Active on Storefront" : "Hidden (Normal Mode)"}
          </span>
        </div>
        <small>{product.brand}</small>
      </div>

      <div className="ad-offer-controls">
        <input
          type="text"
          placeholder="Season label"
          value={seasonLabel}
          onChange={(e) => setSeasonLabel(e.target.value)}
        />
        <input
          type="number"
          min="2"
          max="24"
          className="ad-offer-months"
          title="Max EMI months"
          placeholder="Months"
          value={maxMonths}
          onChange={(e) => setMaxMonths(e.target.value)}
        />
        <input
          type="number"
          min="0"
          className="ad-offer-dp"
          placeholder="Min Down (₹)"
          value={minDown}
          onChange={(e) => setMinDown(e.target.value)}
        />
        <button
          type="button"
          className={isActive ? "ad-secondary-btn" : "ad-save-btn"}
          disabled={saving}
          onClick={() => handleSave(!isActive)}
        >
          {saving ? "..." : isActive ? "Turn Off" : "Activate EMI"}
        </button>
        {isActive && (
          <button
            type="button"
            className="ad-tiny-btn-primary"
            disabled={saving}
            onClick={() => handleSave(true)}
          >
            Save
          </button>
        )}
      </div>
    </div>
  );
}

function AdminPaymentsHub({ onNotify, onError, onParentRefresh }) {
  const [paySubTab, setPaySubTab] = useState("service"); // "service" | "units"
  const [servicePayFilter, setServicePayFilter] = useState("pending");
  const [bookingPayFilter, setBookingPayFilter] = useState("pending");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showEmiForm, setShowEmiForm] = useState(false);
  const emiFormRef = useRef(null);
  const [linkedBookingMeta, setLinkedBookingMeta] = useState(null);
  const [creatingEmi, setCreatingEmi] = useState(false);

  const defaultFirstDue = (() => {
    const dt = new Date();
    dt.setMonth(dt.getMonth() + 1);
    return dt.toLocaleDateString("en-CA");
  })();

  const [emiForm, setEmiForm] = useState({
    customer_id: "",
    booking_id: "",
    unit_id: "",
    product_name: "",
    offer_label: "0% Seasonal EMI Offer",
    total_amount: "",
    down_payment: "",
    installment_count: "6",
    first_due_date: defaultFirstDue,
    down_payment_method: "upi",
    notes: "",
  });

  async function reloadPayments() {
    const res = await apiGet("/api/admin/payments/overview");
    setData(res);
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await apiGet("/api/admin/payments/overview");
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) onError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [onError]);

  async function handleCollectService(ticketId, payload) {
    try {
      await apiPatch(`/api/admin/service-requests/${ticketId}`, payload);
      await reloadPayments();
      if (onParentRefresh) await onParentRefresh();
      onNotify("Service bill marked paid.");
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleRecordBookingPayment(bookingId, payload) {
    try {
      await apiPost(`/api/admin/bookings/${bookingId}/payments`, payload);
      await reloadPayments();
      if (onParentRefresh) await onParentRefresh();
      onNotify("Booking payment recorded.");
    } catch (err) {
      onError(err.message);
    }
  }

function openEmiFormForBooking(booking) {
    onError("");
    setLinkedBookingMeta({
      booking_ref: booking.booking_ref,
      full_name: booking.full_name,
      phone: booking.phone,
    });
    setEmiForm({
      customer_id: booking.customer_id ? String(booking.customer_id) : "",
      booking_id: String(booking.id),
      unit_id: "",
      product_name: booking.product_name || "",
      offer_label: "0% Seasonal EMI Offer",
      total_amount:
        booking.quoted_price !== null && booking.quoted_price !== undefined
          ? String(booking.quoted_price)
          : "",
      down_payment: "",
      installment_count: "6",
      first_due_date: defaultFirstDue,
      down_payment_method: "upi",
      notes: `Linked to ${booking.booking_ref}`,
    });
    setShowEmiForm(true);
    setTimeout(() => {
      emiFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  async function handleCreateEmiPlan(event) {
    event.preventDefault();
    onError("");
    setCreatingEmi(true);
    try {
      const res = await apiPost("/api/admin/emi-plans", {
        ...emiForm,
        customer_id: emiForm.customer_id || null,
        booking_id: emiForm.booking_id || null,
        unit_id: emiForm.unit_id || null,
        down_payment: emiForm.down_payment === "" ? 0 : emiForm.down_payment,
        installment_count: Number(emiForm.installment_count),
        record_down_payment: true,
      });
      setShowEmiForm(false);
      setLinkedBookingMeta(null);
      await reloadPayments();
      if (onParentRefresh) await onParentRefresh();
      onNotify(res.message || "0% EMI plan created.");
    } catch (err) {
      onError(err.message);
    } finally {
      setCreatingEmi(false);
    }
  }

  async function handleUpdateInstallment(instId, payload) {
    try {
      await apiPatch(`/api/admin/emi-installments/${instId}`, payload);
      await reloadPayments();
      if (onParentRefresh) await onParentRefresh();
      onNotify("EMI installment updated.");
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleSaveOffer(payload) {
    try {
      const res = await apiPut("/api/admin/emi-offers", payload);
      await reloadPayments();
      onNotify(res.message);
    } catch (err) {
      onError(err.message);
    }
  }

  if (loading) {
    return <div className="ad-state-card">Loading payment ledger...</div>;
  }

  const summary = data?.summary || {};
  const serviceBills = data?.service_bills || [];
  const bookingBills = data?.booking_bills || [];
  const emiPlans = data?.emi_plans || [];
  const emiOffers = data?.emi_offers || [];
  const customers = data?.customers || [];

  const filteredServiceBills = serviceBills.filter((b) =>
    servicePayFilter === "all" ? true : b.payment_status === servicePayFilter
  );

  const filteredBookingBills = bookingBills.filter((b) => {
    if (bookingPayFilter === "all") return true;
    if (bookingPayFilter === "pending") {
      return (
        b.status !== "cancelled" &&
        !b.emi_plan_id &&
        b.payment_status !== "paid"
      );
    }
    return b.payment_status === bookingPayFilter;
  });

  const selectedCustomerObj = customers.find(
    (c) => String(c.id) === emiForm.customer_id
  );

  return (
    <div className="ad-payments-wrap">
      {/* Payments Summary Strip */}
      <section className="ad-pay-kpi-grid">
        <div className="ad-kpi-card ad-kpi-revenue">
          <span>Total Collected</span>
          <strong>
            <IndianRupee size={17} aria-hidden="true" />
            {Number(summary.total_collected || 0).toLocaleString("en-IN")}
          </strong>
        </div>
        <div className="ad-kpi-card">
          <span>Pending Service Bills ({summary.pending_service_count || 0})</span>
          <strong>
            ₹{Number(summary.pending_service_amount || 0).toLocaleString("en-IN")}
          </strong>
        </div>
        <div className="ad-kpi-card">
          <span>Pending Booking Dues</span>
          <strong>
            ₹{Number(summary.pending_booking_amount || 0).toLocaleString("en-IN")}
          </strong>
        </div>
        <div className="ad-kpi-card">
          <span>
            Pending 0% EMIs
            {summary.overdue_emi_count > 0
              ? ` (${summary.overdue_emi_count} Overdue)`
              : ""}
          </span>
          <strong>
            ₹{Number(summary.pending_emi_amount || 0).toLocaleString("en-IN")}
          </strong>
        </div>
      </section>

      {/* Sub-Tabs: Service Payments vs Bookings / New Units & EMIs */}
      <div className="ad-pay-subtabs">
        <button
          type="button"
          className={`ad-tab ${paySubTab === "service" ? "active" : ""}`}
          onClick={() => setPaySubTab("service")}
        >
          <Wrench size={15} aria-hidden="true" />
          Service Payments ({summary.pending_service_count || 0} Due)
        </button>

        <button
          type="button"
          className={`ad-tab ${paySubTab === "units" ? "active" : ""}`}
          onClick={() => setPaySubTab("units")}
        >
          <Package size={15} aria-hidden="true" />
          Bookings, New Units &amp; 0% EMIs ({emiPlans.length})
        </button>

        <button
          type="button"
          className="ad-secondary-btn"
          onClick={() => reloadPayments()}
        >
          <RefreshCw size={14} aria-hidden="true" />
          Sync
        </button>
      </div>

      {/* SUB-TAB 1: SERVICE PAYMENTS */}
      {paySubTab === "service" && (
        <section className="ad-panel">
          <div className="ad-panel-head">
            <h2>Service Bills &amp; Pending Collections</h2>
            <div className="ad-filter-bar">
              {[
                { id: "pending", label: "Pending" },
                { id: "not_billed", label: "Not Billed" },
                { id: "paid", label: "Paid" },
                { id: "all", label: "All" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`ad-filter-chip ${
                    servicePayFilter === f.id ? "active" : ""
                  }`}
                  onClick={() => setServicePayFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredServiceBills.length === 0 ? (
            <div className="ad-empty">
              No service bills in this payment category.
            </div>
          ) : (
            <div className="ad-stack">
              {filteredServiceBills.map((bill) => (
                <ServiceBillRow
                  key={`${bill.id}-${bill.payment_status}-${bill.service_charge}`}
                  bill={bill}
                  onCollect={handleCollectService}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 2: BOOKINGS / NEW UNITS / 0% EMIS / SEASONAL OFFERS */}
      {paySubTab === "units" && (
        <div className="ad-stack">
          {/* Active & Completed 0% EMI Plans */}
          <section className="ad-panel">
            <div className="ad-panel-head">
              <div>
                <h2>0% Interest EMI Plans ({emiPlans.length})</h2>
                <p className="ad-panel-sub">
                  Zero-interest monthly installments with custom amount/due-date
                  overrides per installment.
                </p>
              </div>
              <button
                type="button"
                className="ad-save-btn"
                onClick={() => { setShowEmiForm((prev) => !prev); setLinkedBookingMeta(null); }}
              >
                <Plus size={15} aria-hidden="true" />
                {showEmiForm ? "Close EMI Form" : "Create 0% EMI Plan"}
              </button>
            </div>

            {showEmiForm && (
              <form ref={emiFormRef} className="ad-subform-card" onSubmit={handleCreateEmiPlan}>
                <h3>Setup 0% Interest Monthly EMI Plan</h3>
                {linkedBookingMeta && (
                  <div className="ad-info-strip">
                    <span>
                      <strong>Linked Booking:</strong>{" "}
                      {linkedBookingMeta.booking_ref} —{" "}
                      {linkedBookingMeta.full_name} ({linkedBookingMeta.phone})
                    </span>
                    <button
                      type="button"
                      className="ad-tiny-btn"
                      onClick={() => {
                        setLinkedBookingMeta(null);
                        setEmiForm((p) => ({ ...p, booking_id: "" }));
                      }}
                    >
                      Unlink
                    </button>
                  </div>
                )}
                <div className="ad-controls-grid">
                  <div className="ad-field">
                    <label>
                      {emiForm.booking_id
                        ? "Customer (Auto-linked from booking)"
                        : "Customer *"}
                    </label>
                    <button
                        type="submit"
                        className="ad-save-btn"
                        disabled={creatingEmi}
                    >
                        <CreditCard size={14} aria-hidden="true" />
                        {creatingEmi
                            ? "Generating EMI Plan..."
                            : "Generate 0% EMI Schedule"}
                    </button>
                    <select
                      required={!emiForm.booking_id}
                      value={emiForm.customer_id}
                      onChange={(e) =>
                        setEmiForm((p) => ({
                          ...p,
                          customer_id: e.target.value,
                          unit_id: "",
                        }))
                      }
                    >
                      <option value="">Select customer</option>
                      {customers.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.full_name}
                          {c.customer_number ? ` (#${c.customer_number})` : ""} —{" "}
                          {c.phone}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ad-field">
                    <label>Linked Unit (Optional)</label>
                    <select
                      value={emiForm.unit_id}
                      onChange={(e) => {
                        const chosen = selectedCustomerObj?.units?.find(
                          (u) => String(u.id) === e.target.value
                        );
                        setEmiForm((p) => ({
                          ...p,
                          unit_id: e.target.value,
                          product_name: chosen?.model_name || p.product_name,
                        }));
                      }}
                    >
                      <option value="">None / Select after install</option>
                      {(selectedCustomerObj?.units || []).map((u) => (
                        <option key={u.id} value={String(u.id)}>
                          {u.model_name} ({u.status})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ad-field">
                    <label>RO Model / Product Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Home RO - Model 01"
                      value={emiForm.product_name}
                      onChange={(e) =>
                        setEmiForm((p) => ({ ...p, product_name: e.target.value }))
                      }
                    />
                  </div>

                  <div className="ad-field">
                    <label>Seasonal Offer Tag</label>
                    <input
                      type="text"
                      value={emiForm.offer_label}
                      onChange={(e) =>
                        setEmiForm((p) => ({ ...p, offer_label: e.target.value }))
                      }
                    />
                  </div>

                  <div className="ad-field">
                    <label>Total Unit Price (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      placeholder="e.g., 14000"
                      value={emiForm.total_amount}
                      onChange={(e) =>
                        setEmiForm((p) => ({ ...p, total_amount: e.target.value }))
                      }
                    />
                  </div>

                  <div className="ad-field">
                    <label>Down Payment (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="e.g., 2000"
                      value={emiForm.down_payment}
                      onChange={(e) =>
                        setEmiForm((p) => ({ ...p, down_payment: e.target.value }))
                      }
                    />
                  </div>

                  <div className="ad-field">
                    <label>No. of Monthly EMIs *</label>
                    <input
                      type="number"
                      min="1"
                      max="36"
                      required
                      value={emiForm.installment_count}
                      onChange={(e) =>
                        setEmiForm((p) => ({
                          ...p,
                          installment_count: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div className="ad-field">
                    <label>First EMI Due Date *</label>
                    <input
                      type="date"
                      required
                      value={emiForm.first_due_date}
                      onChange={(e) =>
                        setEmiForm((p) => ({
                          ...p,
                          first_due_date: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="ad-controls-bottom">
                  <select
                    className="ad-compact-select"
                    value={emiForm.down_payment_method}
                    onChange={(e) =>
                      setEmiForm((p) => ({
                        ...p,
                        down_payment_method: e.target.value,
                      }))
                    }
                  >
                    <option value="upi">Down Payment via UPI</option>
                    <option value="cash">Down Payment via Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>

                  <button type="submit" className="ad-save-btn">
                    <CreditCard size={14} aria-hidden="true" />
                    Generate 0% EMI Schedule
                  </button>
                </div>
              </form>
            )}

            {emiPlans.length === 0 ? (
              <div className="ad-empty">
                No EMI plans created yet. Click <strong>Create 0% EMI Plan</strong>{" "}
                above or convert any pending booking below.
              </div>
            ) : (
              <div className="ad-stack">
                {emiPlans.map((plan) => (
                  <EmiPlanCard
                    key={`${plan.id}-${plan.total_paid}-${plan.balance_remaining}`}
                    plan={plan}
                    onUpdateInstallment={handleUpdateInstallment}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Direct Booking & New Unit Payments */}
          <section className="ad-panel">
            <div className="ad-panel-head">
              <h2>New Unit &amp; Booking Payments</h2>
              <div className="ad-filter-bar">
                {[
                  { id: "pending", label: "Pending / Unpaid" },
                  { id: "paid", label: "Paid" },
                  { id: "all", label: "All" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`ad-filter-chip ${
                      bookingPayFilter === f.id ? "active" : ""
                    }`}
                    onClick={() => setBookingPayFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredBookingBills.length === 0 ? (
              <div className="ad-empty">
                No booking payments match this filter.
              </div>
            ) : (
              <div className="ad-stack">
                {filteredBookingBills.map((b) => (
                  <BookingPaymentRow
                    key={`${b.id}-${b.paid_amount}-${b.emi_plan_id}`}
                    booking={b}
                    onRecordPayment={handleRecordBookingPayment}
                    onStartEmi={openEmiFormForBooking}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Seasonal Per-Product 0% EMI Controls */}
          <section className="ad-panel">
            <div className="ad-panel-head">
              <div>
                <h2>
                  <Tag size={16} aria-hidden="true" /> Seasonal 0% EMI Offers
                  (Storefront Controls)
                </h2>
                <p className="ad-panel-sub">
                  Activate EMI for specific models only during seasonal offers.
                  Turning an offer off hides it from new buyers while keeping
                  active customer EMI plans untouched.
                </p>
              </div>
            </div>

            <div className="ad-offers-list">
              {domesticProducts.map((product) => {
                const match = emiOffers.find(
                  (o) => String(o.product_id) === String(product.id)
                );
                return (
                  <SeasonalOfferRow
                    key={`${product.id}-${match?.is_active}-${match?.updated_at}`}
                    product={product}
                    existingOffer={match}
                    onSaveOffer={handleSaveOffer}
                  />
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default AdminPaymentsHub;