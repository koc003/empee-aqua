import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle,
  Droplets,
  Factory,
  FileText,
  History,
  Info,
  LayoutDashboard,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Users,
  Wrench,
} from "lucide-react";

import { apiGet, apiPatch, apiPost } from "../api/client";
import { servicesList } from "../data/servicesData";
import PortalNavbar from "../components/PortalNavbar";
import Footer from "../components/Footer";
import "./AdminCustomerDetail.css";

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

function isUnitAmcActive(unit) {
  if (unit.category !== "domestic" || unit.amc_status !== "active") {
    return false;
  }
  if (!unit.amc_expiry) return true;
  const todayIso = new Date().toLocaleDateString("en-CA");
  return unit.amc_expiry >= todayIso;
}

function AdminUnitPanel({
  unit,
  onUpdateUnit,
  onReplaceComponent,
  onAddComponent,
}) {
  const isCommercial = unit.category === "commercial";
  const hasActiveAmc = isUnitAmcActive(unit);
  const today = new Date().toLocaleDateString("en-CA");

  // Domestic inline settings (Household members, Pre-filter type, AMC)
  const [members, setMembers] = useState(
    unit.household_members ? String(unit.household_members) : ""
  );
  const [preFilterType, setPreFilterType] = useState(
    unit.pre_filter_type || "normal_spun"
  );
  const [amcStatus, setAmcStatus] = useState(unit.amc_status || "none");
  const [amcExpiry, setAmcExpiry] = useState(unit.amc_expiry || "");
  const [savingUnit, setSavingUnit] = useState(false);

  // Quick replacement state
  const [replacingId, setReplacingId] = useState(null);
  const [replaceDate, setReplaceDate] = useState(today);
  const [replaceWarrantyMonths, setReplaceWarrantyMonths] = useState("0");
  const [replaceManufacturer, setReplaceManufacturer] = useState("");
  const [savingReplace, setSavingReplace] = useState(false);

  // Add new spare state
  const [showAddSpare, setShowAddSpare] = useState(false);
  const [newSpare, setNewSpare] = useState({
    component_name: "",
    component_type: isCommercial ? "commercial_spare" : "filter",
    manufacturer: "",
    installed_date: today,
    warranty_months: isCommercial ? "12" : "0",
    warranty_provider: isCommercial ? "manufacturer" : "none",
    notes: "",
  });
  const [savingSpare, setSavingSpare] = useState(false);

  async function handleSaveUnitSettings(event) {
    event.preventDefault();
    setSavingUnit(true);
    try {
      await onUpdateUnit(unit.id, {
        household_members: members === "" ? null : Number(members),
        pre_filter_type: preFilterType,
        amc_status: amcStatus,
        amc_expiry: amcExpiry || null,
      });
    } finally {
      setSavingUnit(false);
    }
  }

  function openReplaceRow(comp) {
    setReplacingId(comp.id);
    setReplaceDate(today);
    setReplaceWarrantyMonths(String(comp.warranty_months || 0));
    setReplaceManufacturer(comp.manufacturer || "");
  }

  async function submitReplacement(comp) {
    setSavingReplace(true);
    try {
      await onReplaceComponent(comp.id, {
        replace_now: true,
        installed_date: replaceDate || today,
        warranty_months: Number(replaceWarrantyMonths || 0),
        manufacturer: replaceManufacturer || null,
      });
      setReplacingId(null);
    } finally {
      setSavingReplace(false);
    }
  }

  async function handleAddSpareSubmit(event) {
    event.preventDefault();
    setSavingSpare(true);
    try {
      await onAddComponent(unit.id, {
        ...newSpare,
        warranty_months: Number(newSpare.warranty_months || 0),
      });
      setNewSpare({
        component_name: "",
        component_type: isCommercial ? "commercial_spare" : "filter",
        manufacturer: "",
        installed_date: today,
        warranty_months: isCommercial ? "12" : "0",
        warranty_provider: isCommercial ? "manufacturer" : "none",
        notes: "",
      });
      setShowAddSpare(false);
    } finally {
      setSavingSpare(false);
    }
  }

  return (
    <article className="acd-unit-card">
      <div className="acd-unit-header">
        <div>
          <div className="acd-badges">
            <span
              className={`acd-cat-pill ${
                isCommercial ? "acd-cat-commercial" : "acd-cat-domestic"
              }`}
            >
              {isCommercial ? (
                <Factory size={13} aria-hidden="true" />
              ) : (
                <Droplets size={13} aria-hidden="true" />
              )}
              {isCommercial ? "Commercial RO" : "Domestic RO"}
            </span>

            <span className={`acd-status-pill acd-st-${unit.status}`}>
              {unit.status}
            </span>

            {!isCommercial && unit.next_service_due && (
              <span
                className={`acd-due-pill ${
                  unit.days_until_service !== null &&
                  unit.days_until_service <= 0
                    ? "overdue"
                    : "upcoming"
                }`}
              >
                Next Service: {formatDate(unit.next_service_due)}
              </span>
            )}
          </div>

          <h3>
            {unit.model_name}{" "}
            <span className="acd-brand-sub">({unit.brand})</span>
          </h3>
          {unit.installation_address && (
            <p className="acd-site-addr">
              <MapPin size={13} aria-hidden="true" />
              {unit.installation_address}
            </p>
          )}
        </div>

        <button
          type="button"
          className="acd-secondary-btn"
          onClick={() => setShowAddSpare((prev) => !prev)}
        >
          <Plus size={14} aria-hidden="true" />
          {showAddSpare ? "Close Spare Form" : "Add Spare / Filter"}
        </button>
      </div>

      {/* Unit Summary Strip */}
      <dl className="acd-unit-meta">
        <div>
          <dt>Installed Date</dt>
          <dd>{formatDate(unit.install_date)}</dd>
        </div>
        {!isCommercial ? (
          <>
            <div>
              <dt>1-Year New-Unit AMC</dt>
              <dd className="acd-cap">
                {unit.amc_status}
                {unit.amc_expiry ? ` (till ${formatDate(unit.amc_expiry)})` : ""}
              </dd>
            </div>
            <div>
              <dt>Household Members</dt>
              <dd>
                {unit.household_members
                  ? `${unit.household_members} members`
                  : "Not set (defaults to 4)"}
              </dd>
            </div>
            <div>
              <dt>External Pre-Filter</dt>
              <dd>
                {unit.pre_filter_type === "yarn_special"
                  ? "Aquaguard / Yarn (₹450 • 1 yr)"
                  : `Normal Spun (₹150 • every ${
                      unit.pre_filter_interval_months || 4
                    } mo)`}
              </dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt>AMC Policy</dt>
              <dd>No AMC for Commercial Units</dd>
            </div>
            <div>
              <dt>Warranty Type</dt>
              <dd>Direct Manufacturer Warranty per Spare</dd>
            </div>
            <div>
              <dt>Serial Number</dt>
              <dd>{unit.serial_number || "—"}</dd>
            </div>
          </>
        )}
      </dl>

      {/* Domestic Inline Pre-Filter & AMC Controls */}
      {!isCommercial && unit.status === "active" && (
        <form className="acd-domestic-bar" onSubmit={handleSaveUnitSettings}>
          <label className="acd-mini-input">
            <span>Household Members</span>
            <input
              type="number"
              min="1"
              max="25"
              placeholder="e.g., 4"
              value={members}
              onChange={(e) => setMembers(e.target.value)}
            />
          </label>

          <label className="acd-mini-input">
            <span>Outer Pre-Filter</span>
            <select
              value={preFilterType}
              onChange={(e) => setPreFilterType(e.target.value)}
            >
              <option value="normal_spun">Normal Spun (₹150)</option>
              <option value="yarn_special">Aquaguard / Yarn (₹450 • 1 yr)</option>
            </select>
          </label>

          <label className="acd-mini-input">
            <span>AMC Status</span>
            <select
              value={amcStatus}
              onChange={(e) => setAmcStatus(e.target.value)}
            >
              <option value="none">None (Older Unit)</option>
              <option value="active">Active (New Unit)</option>
              <option value="expired">Expired</option>
            </select>
          </label>

          <label className="acd-mini-input">
            <span>AMC Expiry</span>
            <input
              type="date"
              value={amcExpiry}
              onChange={(e) => setAmcExpiry(e.target.value)}
            />
          </label>

          <button
            type="submit"
            className="acd-primary-btn"
            disabled={savingUnit}
          >
            {savingUnit ? "Saving..." : "Save Unit"}
          </button>
        </form>
      )}

      {/* Add Spare Form */}
      {showAddSpare && (
        <form className="acd-subform" onSubmit={handleAddSpareSubmit}>
          <h4>
            Add {isCommercial ? "Commercial Manufacturer Spare" : "Spare / Filter"}
          </h4>
          <div className="acd-form-grid">
            <label className="acd-mini-input">
              <span>Spare / Part Name *</span>
              <input
                type="text"
                required
                placeholder={
                  isCommercial
                    ? "e.g., 4040 RO Membrane, High-Pressure Pump, FRP Vessel"
                    : "e.g., UV Lamp, Inline Post-Carbon"
                }
                value={newSpare.component_name}
                onChange={(e) =>
                  setNewSpare((p) => ({ ...p, component_name: e.target.value }))
                }
              />
            </label>

            <label className="acd-mini-input">
              <span>Manufacturer / Brand</span>
              <input
                type="text"
                placeholder="e.g., CRI, Dow Filmtec, Grundfos"
                value={newSpare.manufacturer}
                onChange={(e) =>
                  setNewSpare((p) => ({ ...p, manufacturer: e.target.value }))
                }
              />
            </label>

            <label className="acd-mini-input">
              <span>Installed Date</span>
              <input
                type="date"
                value={newSpare.installed_date}
                onChange={(e) =>
                  setNewSpare((p) => ({ ...p, installed_date: e.target.value }))
                }
              />
            </label>

            <label className="acd-mini-input">
              <span>Warranty (Months)</span>
              <input
                type="number"
                min="0"
                max="120"
                value={newSpare.warranty_months}
                onChange={(e) =>
                  setNewSpare((p) => ({
                    ...p,
                    warranty_months: e.target.value,
                  }))
                }
              />
            </label>
          </div>
          <button
            type="submit"
            className="acd-primary-btn"
            disabled={savingSpare}
          >
            {savingSpare ? "Adding..." : "Save Spare"}
          </button>
        </form>
      )}

      {/* Spares & Warranty Table */}
      <div className="acd-table-wrap">
        <table className="acd-table">
          <thead>
            <tr>
              <th>Spare / Filter</th>
              {isCommercial && <th>Manufacturer</th>}
              <th>Installed / Replaced</th>
              <th>Warranty / AMC</th>
              <th>Next Due</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {(unit.components || []).length === 0 ? (
              <tr>
                <td colSpan={isCommercial ? 6 : 5} className="acd-table-empty">
                  No spares logged yet. Click <strong>Add Spare / Filter</strong>{" "}
                  above to track warranties and replacement dates.
                </td>
              </tr>
            ) : (
              unit.components.map((comp) => (
                <tr key={comp.id}>
                  <td>
                    <strong>{comp.component_name}</strong>
                    {comp.notes && (
                      <span className="acd-cell-note">{comp.notes}</span>
                    )}
                  </td>
                  {isCommercial && <td>{comp.manufacturer || "—"}</td>}
                  <td>{formatDate(comp.installed_date)}</td>
                  <td>
                    <div className="acd-cov-col">
                      {comp.warranty_months > 0 ? (
                        <span className={`acd-w-tag acd-w-${comp.warranty_state}`}>
                          {comp.warranty_months}m (
                          {comp.warranty_provider === "manufacturer"
                            ? "Mfr"
                            : "Empee"}
                          ) • till {formatDate(comp.warranty_end)}
                        </span>
                      ) : !hasActiveAmc ? (
                        <span className="acd-w-tag acd-w-none">No warranty</span>
                      ) : null}

                      {hasActiveAmc && (
                        <span className="acd-w-tag acd-w-amc">
                          Free under AMC (till {formatDate(unit.amc_expiry)})
                        </span>
                      )}
                    </div>
                  </td>
                  <td>{formatDate(comp.next_due_date)}</td>
                  <td>
                    {replacingId === comp.id ? (
                      <div className="acd-replace-inline">
                        <input
                          type="date"
                          value={replaceDate}
                          onChange={(e) => setReplaceDate(e.target.value)}
                          title="New installation date"
                        />
                        <input
                          type="number"
                          min="0"
                          max="120"
                          value={replaceWarrantyMonths}
                          onChange={(e) =>
                            setReplaceWarrantyMonths(e.target.value)
                          }
                          title="Warranty months (0 for filters)"
                          placeholder="Warr. mo"
                        />
                        {isCommercial && (
                          <input
                            type="text"
                            value={replaceManufacturer}
                            onChange={(e) =>
                              setReplaceManufacturer(e.target.value)
                            }
                            placeholder="Manufacturer"
                          />
                        )}
                        <button
                          type="button"
                          className="acd-tiny-save"
                          disabled={savingReplace}
                          onClick={() => submitReplacement(comp)}
                        >
                          {savingReplace ? "..." : "Save"}
                        </button>
                        <button
                          type="button"
                          className="acd-tiny-cancel"
                          onClick={() => setReplacingId(null)}
                        >
                          ×
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="acd-replace-btn"
                        onClick={() => openReplaceRow(comp)}
                      >
                        <RefreshCw size={12} aria-hidden="true" />
                        Log Replaced
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!isCommercial && (
        <div className="acd-policy-note">
          <Info size={14} aria-hidden="true" />
          <span>
            {hasActiveAmc
              ? "Active 1-year new-unit AMC: all spares (including filters & membrane) replaced free if overhead tank & ground sump are algae-free."
              : "No active AMC: replacement filters carry no AMC or warranty."}
          </span>
        </div>
      )}
    </article>
  );
}

function AdminCustomerDetail() {
  const { customerId } = useParams();
  const navigate = useNavigate();

  const [dossier, setDossier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [historyTab, setHistoryTab] = useState("services");
  const [showAddUnit, setShowAddUnit] = useState(false);

  const today = new Date().toLocaleDateString("en-CA");
  const [newUnit, setNewUnit] = useState({
    category: "domestic",
    is_new_unit: true,
    brand: "Empee Aqua",
    model_name: "",
    serial_number: "",
    installation_address: "",
    install_date: today,
    household_members: "4",
    pre_filter_type: "normal_spun",
    replaced_unit_id: "",
  });

  async function reloadDossier() {
    const data = await apiGet(`/api/admin/customers/${customerId}`);
    setDossier(data);
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await apiGet(`/api/admin/customers/${customerId}`);
        if (!cancelled) setDossier(data);
      } catch (error) {
        if (!cancelled) setErrorMessage(error.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    window.scrollTo(0, 0);
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  function flash(msg) {
    setErrorMessage("");
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 4000);
  }

  async function handleUpdateUnit(unitId, payload) {
    try {
      await apiPatch(`/api/admin/units/${unitId}`, payload);
      await reloadDossier();
      flash("Unit details & upcoming service schedule updated.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleReplaceComponent(compId, payload) {
    try {
      const res = await apiPatch(`/api/admin/components/${compId}`, payload);
      await reloadDossier();
      flash(res.message || "Replacement logged and due dates recalculated.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleAddComponent(unitId, payload) {
    try {
      await apiPost(`/api/admin/units/${unitId}/components`, payload);
      await reloadDossier();
      flash("Spare added to RO unit.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleAddUnit(event) {
    event.preventDefault();
    setErrorMessage("");
    try {
      await apiPost(`/api/admin/customers/${customerId}/units`, {
        ...newUnit,
        household_members:
          newUnit.category === "domestic" && newUnit.household_members
            ? Number(newUnit.household_members)
            : null,
        replaced_unit_id: newUnit.replaced_unit_id || null,
        auto_populate_spares: newUnit.category === "domestic",
      });
      setShowAddUnit(false);
      setNewUnit({
        category: "domestic",
        is_new_unit: true,
        brand: "Empee Aqua",
        model_name: "",
        serial_number: "",
        installation_address: "",
        install_date: today,
        household_members: "4",
        pre_filter_type: "normal_spun",
        replaced_unit_id: "",
      });
      await reloadDossier();
      flash("RO unit registered on customer profile.");
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  const adminNavItems = [
    { id: "tickets", label: "Service Tickets", icon: Wrench },
    { id: "bookings", label: "Bookings & Upgrades", icon: Package },
    { id: "quotes", label: "Quotes & Demos", icon: FileText },
    { id: "enquiries", label: "Contact Enquiries", icon: Mail },
    { id: "customers", label: "Customer Register", icon: Users },
    { id: "overview", label: "Operations Overview", icon: LayoutDashboard },
  ];

  const customer = dossier?.customer;
  const units = customer?.units || [];
  const activeUnits = units.filter((u) => u.status === "active");
  const historyUnits = units.filter((u) => u.status !== "active");
  const tickets = dossier?.service_requests || [];
  const bookings = dossier?.bookings || [];
  const quotes = dossier?.quote_requests || [];
  const pending = dossier?.pending_summary || {};

  return (
    <>
      <PortalNavbar
        portalLabel="Admin Desk"
        navItems={adminNavItems}
        activeSection="customers"
        onSelectSection={(id) =>
          navigate(id === "overview" ? "/admin" : `/admin/${id}`)
        }
      />

      <main className="acd-page">
        <div className="acd-container">
          <Link to="/admin/customers" className="acd-back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Customer Register
          </Link>

          {errorMessage && (
            <div className="api-error-banner" role="alert">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="acd-success-banner" role="status">
              <CheckCircle size={17} aria-hidden="true" />
              <span>{successMessage}</span>
            </div>
          )}

          {loading ? (
            <div className="acd-state-card">Loading customer dossier...</div>
          ) : !customer ? (
            <div className="acd-state-card">Customer record not found.</div>
          ) : (
            <>
              {/* Customer Profile Header */}
              <section className="acd-hero">
                <div>
                  <div className="acd-badges">
                    {customer.customer_number && (
                      <span className="acd-cust-pill">
                        Customer #{customer.customer_number}
                      </span>
                    )}
                    <span className="acd-meta-pill">
                      {customer.user_id
                        ? "Online Portal Activated"
                        : "Register Only (Not Signed In Yet)"}
                    </span>
                  </div>

                  <h1>{customer.full_name}</h1>

                  <div className="acd-contact-row">
                    <a href={`tel:${customer.phone}`} className="acd-call-link">
                      <Phone size={14} aria-hidden="true" />
                      {customer.phone}
                    </a>
                    {customer.alternate_phone && (
                      <span>Alt: {customer.alternate_phone}</span>
                    )}
                    {customer.email && (
                      <span>
                        <Mail size={14} aria-hidden="true" />
                        {customer.email}
                      </span>
                    )}
                    <span>
                      <MapPin size={14} aria-hidden="true" />
                      {customer.address}, {customer.city}
                    </span>
                  </div>

                  {customer.notes && (
                    <p className="acd-customer-notes">
                      <strong>Register Notes:</strong> {customer.notes}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  className="acd-primary-btn"
                  onClick={() => setShowAddUnit((prev) => !prev)}
                >
                  <Plus size={15} aria-hidden="true" />
                  {showAddUnit ? "Close Unit Form" : "Add RO Unit"}
                </button>
              </section>

              {/* Pending Attention Strip */}
              {(pending.open_tickets > 0 ||
                pending.pending_bookings > 0 ||
                pending.overdue_services > 0) && (
                <section className="acd-attention-strip">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div className="acd-attention-items">
                    <strong>Pending Attention:</strong>
                    {pending.open_tickets > 0 && (
                      <span>{pending.open_tickets} Open Service Ticket(s)</span>
                    )}
                    {pending.pending_bookings > 0 && (
                      <span>
                        {pending.pending_bookings} Pending Booking/Upgrade(s)
                      </span>
                    )}
                    {pending.overdue_services > 0 && (
                      <span>
                        {pending.overdue_services} Overdue Domestic Service(s)
                      </span>
                    )}
                  </div>
                </section>
              )}

              {/* Add RO Unit Form */}
              {showAddUnit && (
                <form className="acd-section-card acd-add-unit-form" onSubmit={handleAddUnit}>
                  <h2>Register Domestic / Commercial RO Unit</h2>
                  <div className="acd-form-grid">
                    <label className="acd-mini-input">
                      <span>Category *</span>
                      <select
                        value={newUnit.category}
                        onChange={(e) =>
                          setNewUnit((p) => ({ ...p, category: e.target.value }))
                        }
                      >
                        <option value="domestic">Domestic RO</option>
                        <option value="commercial">Commercial RO</option>
                      </select>
                    </label>

                    <label className="acd-mini-input">
                      <span>Model Name *</span>
                      <input
                        type="text"
                        required
                        placeholder="e.g., Home RO - Model 02 / 250 LPH Plant"
                        value={newUnit.model_name}
                        onChange={(e) =>
                          setNewUnit((p) => ({ ...p, model_name: e.target.value }))
                        }
                      />
                    </label>

                    <label className="acd-mini-input">
                      <span>Brand</span>
                      <input
                        type="text"
                        value={newUnit.brand}
                        onChange={(e) =>
                          setNewUnit((p) => ({ ...p, brand: e.target.value }))
                        }
                      />
                    </label>

                    <label className="acd-mini-input">
                      <span>Install Date</span>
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
                    </label>

                    {newUnit.category === "domestic" && (
                      <>
                        <label className="acd-mini-input">
                          <span>Unit Type (AMC Rule)</span>
                          <select
                            value={newUnit.is_new_unit ? "new" : "old"}
                            onChange={(e) =>
                              setNewUnit((p) => ({
                                ...p,
                                is_new_unit: e.target.value === "new",
                              }))
                            }
                          >
                            <option value="new">
                              New Unit (1-Yr AMC + 2-Yr Pump + 6-Mo Elec.)
                            </option>
                            <option value="old">
                              Existing / Older Unit (No AMC / No Warranty)
                            </option>
                          </select>
                        </label>

                        <label className="acd-mini-input">
                          <span>Household Members</span>
                          <input
                            type="number"
                            min="1"
                            max="25"
                            value={newUnit.household_members}
                            onChange={(e) =>
                              setNewUnit((p) => ({
                                ...p,
                                household_members: e.target.value,
                              }))
                            }
                          />
                        </label>

                        <label className="acd-mini-input">
                          <span>Outer Pre-Filter</span>
                          <select
                            value={newUnit.pre_filter_type}
                            onChange={(e) =>
                              setNewUnit((p) => ({
                                ...p,
                                pre_filter_type: e.target.value,
                              }))
                            }
                          >
                            <option value="normal_spun">
                              Normal Spun (₹150)
                            </option>
                            <option value="yarn_special">
                              Aquaguard / Yarn Spun (₹450 • 1 yr)
                            </option>
                          </select>
                        </label>
                      </>
                    )}

                    <label className="acd-mini-input">
                      <span>Site / Branch Address (Optional)</span>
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
                    </label>

                    {activeUnits.length > 0 && (
                      <label className="acd-mini-input">
                        <span>Exchanging Existing Unit?</span>
                        <select
                          value={newUnit.replaced_unit_id}
                          onChange={(e) =>
                            setNewUnit((p) => ({
                              ...p,
                              replaced_unit_id: e.target.value,
                            }))
                          }
                        >
                          <option value="">No — additional unit</option>
                          {activeUnits.map((u) => (
                            <option key={u.id} value={String(u.id)}>
                              Replaces {u.model_name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>

                  <button type="submit" className="acd-primary-btn">
                    Save &amp; Register Unit
                  </button>
                </form>
              )}

              {/* Active RO Units + Spares Tables */}
              <section className="acd-section-card">
                <div className="acd-section-head">
                  <div>
                    <h2>Active RO Units &amp; Spares Warranty ({activeUnits.length})</h2>
                    <p>
                      Log filter/spare replacements directly in the table below
                      to auto-update installation dates and upcoming service
                      reminders.
                    </p>
                  </div>
                </div>

                {activeUnits.length === 0 ? (
                  <div className="acd-empty">
                    No active RO units registered yet.
                  </div>
                ) : (
                  <div className="acd-stack">
                    {activeUnits.map((unit) => (
                      <AdminUnitPanel
                        key={`${unit.id}-${unit.next_service_due}-${unit.components?.length}`}
                        unit={unit}
                        onUpdateUnit={handleUpdateUnit}
                        onReplaceComponent={handleReplaceComponent}
                        onAddComponent={handleAddComponent}
                      />
                    ))}
                  </div>
                )}

                {historyUnits.length > 0 && (
                  <div className="acd-history-units">
                    <div className="acd-subhead">
                      <History size={14} aria-hidden="true" />
                      Exchanged / Past Units ({historyUnits.length})
                    </div>
                    <div className="acd-past-grid">
                      {historyUnits.map((u) => (
                        <div key={u.id} className="acd-past-item">
                          <span
                            className={`acd-cat-pill ${
                              u.category === "commercial"
                                ? "acd-cat-commercial"
                                : "acd-cat-domestic"
                            }`}
                          >
                            {u.category}
                          </span>
                          <strong>{u.model_name}</strong>
                          <span>
                            {u.brand} • Installed {formatDate(u.install_date)} •{" "}
                            {u.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Unified Customer Histories */}
              <section className="acd-section-card">
                <div className="acd-history-tabs">
                  <button
                    type="button"
                    className={`acd-htab ${
                      historyTab === "services" ? "active" : ""
                    }`}
                    onClick={() => setHistoryTab("services")}
                  >
                    <Wrench size={14} aria-hidden="true" />
                    Service History ({tickets.length})
                  </button>
                  <button
                    type="button"
                    className={`acd-htab ${
                      historyTab === "bookings" ? "active" : ""
                    }`}
                    onClick={() => setHistoryTab("bookings")}
                  >
                    <Package size={14} aria-hidden="true" />
                    Purchases &amp; Bookings ({bookings.length})
                  </button>
                  <button
                    type="button"
                    className={`acd-htab ${
                      historyTab === "quotes" ? "active" : ""
                    }`}
                    onClick={() => setHistoryTab("quotes")}
                  >
                    <FileText size={14} aria-hidden="true" />
                    Quotes &amp; Demos ({quotes.length})
                  </button>
                </div>

                {historyTab === "services" && (
                  <div className="acd-stack">
                    {tickets.length === 0 ? (
                      <div className="acd-empty">No service tickets recorded.</div>
                    ) : (
                      tickets.map((t) => (
                        <article key={t.id} className="acd-log-item">
                          <div className="acd-log-top">
                            <div>
                              <span className="acd-ref">{t.ticket_ref}</span>
                              <h4>
                                {getServiceLabel(t.service_type)} —{" "}
                                {t.ro_model_name}
                              </h4>
                            </div>
                            <span className={`acd-status-pill acd-st-${t.status}`}>
                              {t.status.replace("_", " ")}
                            </span>
                          </div>
                          <p className="acd-log-desc">{t.issue_description}</p>
                          <div className="acd-log-meta">
                            <span>
                              <Calendar size={13} aria-hidden="true" />
                              Logged: {formatDate(t.created_at)}
                            </span>
                            {t.assigned_technician_name && (
                              <span>Tech: {t.assigned_technician_name}</span>
                            )}
                            {t.spares_used && (
                              <span>Spares: {t.spares_used}</span>
                            )}
                            {t.service_charge !== null && (
                              <span>
                                Bill: ₹
                                {Number(t.service_charge).toLocaleString("en-IN")}{" "}
                                ({t.payment_status})
                              </span>
                            )}
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                )}

                {historyTab === "bookings" && (
                  <div className="acd-stack">
                    {bookings.length === 0 ? (
                      <div className="acd-empty">No bookings recorded.</div>
                    ) : (
                      bookings.map((b) => (
                        <article key={b.id} className="acd-log-item">
                          <div className="acd-log-top">
                            <div>
                              <span className="acd-ref">{b.booking_ref}</span>
                              <h4>{b.product_name}</h4>
                            </div>
                            <span className={`acd-status-pill acd-st-${b.status}`}>
                              {b.status}
                            </span>
                          </div>
                          <div className="acd-log-meta">
                            <span>
                              Preferred: {formatDate(b.preferred_date)}{" "}
                              {b.preferred_time || ""}
                            </span>
                            {b.quoted_price !== null && (
                              <span>
                                Price: ₹
                                {Number(b.quoted_price).toLocaleString("en-IN")}
                              </span>
                            )}
                            {b.has_old_ro_exchange && (
                              <span>
                                Exchange: {b.old_ro_details || "Old RO"}
                              </span>
                            )}
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                )}

                {historyTab === "quotes" && (
                  <div className="acd-stack">
                    {quotes.length === 0 ? (
                      <div className="acd-empty">
                        No quote or demo requests recorded.
                      </div>
                    ) : (
                      quotes.map((q) => (
                        <article key={q.id} className="acd-log-item">
                          <div className="acd-log-top">
                            <div>
                              <span className="acd-ref">{q.reference_code}</span>
                              <h4>
                                {q.company_name ? `${q.company_name} — ` : ""}
                                {q.product_name || "Custom Water Treatment"}
                              </h4>
                            </div>
                            <span className={`acd-status-pill acd-st-${q.status}`}>
                              {q.status.replace("_", " ")}
                            </span>
                          </div>
                          <div className="acd-log-meta">
                            <span>
                              {q.customer_type} {q.request_kind}
                            </span>
                            {q.required_lph && <span>LPH: {q.required_lph}</span>}
                            {q.approx_tds && <span>TDS: {q.approx_tds} ppm</span>}
                            <span>Submitted: {formatDate(q.created_at)}</span>
                          </div>
                        </article>
                      ))
                    )}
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

export default AdminCustomerDetail;