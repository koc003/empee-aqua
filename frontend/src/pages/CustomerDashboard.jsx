import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Calendar,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Droplets,
  Factory,
  FileText,
  History,
  Home,
  Info,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sliders,
  User,
  Users,
  Wrench,
} from "lucide-react";

import { apiGet, apiPatch, apiPost } from "../api/client";
import { useSiteData } from "../context/useSiteData";
import { servicesList } from "../data/servicesData";
import PortalNavbar from "../components/PortalNavbar";
import SparesMultiSelect from "../components/SparesMultiSelect";
import Footer from "../components/Footer";
import "./CustomerDashboard.css";

const UPGRADE_STORAGE_KEY = "empee_upgrade_context";

const SECTION_ROUTES = {
  overview: "/dashboard",
  profile: "/dashboard/profile",
  units: "/dashboard/units",
  services: "/dashboard/services",
  bookings: "/dashboard/bookings",
  payments: "/dashboard/payments",
  quotes: "/dashboard/quotes",
};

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

function isUnitAmcActive(unit) {
  if (unit.category !== "domestic" || unit.amc_status !== "active") {
    return false;
  }
  if (!unit.amc_expiry) return true;
  const todayIso = new Date().toLocaleDateString("en-CA");
  return unit.amc_expiry >= todayIso;
}

function getDueBadge(daysUntil) {
  if (daysUntil === null || daysUntil === undefined) {
    return { label: "Schedule Pending", tone: "neutral" };
  }
  if (daysUntil < 0) {
    return {
      label: `Overdue by ${Math.abs(daysUntil)} day${
        Math.abs(daysUntil) === 1 ? "" : "s"
      }`,
      tone: "overdue",
    };
  }
  if (daysUntil === 0) {
    return { label: "Due Today", tone: "soon" };
  }
  if (daysUntil <= 21) {
    return { label: `Due in ${daysUntil} days`, tone: "soon" };
  }
  return { label: `Due in ${daysUntil} days`, tone: "ok" };
}

function UnitCard({
  unit,
  defaultExpanded = false,
  onRequestService,
  onUpgrade,
  onSavePreferences,
}) {
  const isCommercial = unit.category === "commercial";
  const hasActiveAmc = isUnitAmcActive(unit);

  const [showSpares, setShowSpares] = useState(defaultExpanded);
  const [members, setMembers] = useState(
    unit.household_members ? String(unit.household_members) : ""
  );
  const [preFilterType, setPreFilterType] = useState(
    unit.pre_filter_type || "normal_spun"
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  const hasPrefChanges =
    String(unit.household_members || "") !== members ||
    (unit.pre_filter_type || "normal_spun") !== preFilterType;

  async function handlePrefsSubmit(event) {
    event.preventDefault();
    setSavingPrefs(true);
    try {
      await onSavePreferences(unit.id, {
        household_members: members === "" ? null : Number(members),
        pre_filter_type: preFilterType,
      });
    } finally {
      setSavingPrefs(false);
    }
  }

  return (
    <article className="cd-unit-card">
      <div className="cd-unit-top">
        <span
          className={`cd-cat-tag ${
            isCommercial ? "cd-cat-commercial" : "cd-cat-domestic"
          }`}
        >
          {isCommercial ? (
            <Factory size={13} aria-hidden="true" />
          ) : (
            <Droplets size={13} aria-hidden="true" />
          )}
          {isCommercial ? "Commercial RO" : "Domestic RO"}
        </span>

        <span className="cd-pill cd-pill-active">Active</span>
      </div>

      <h3>{unit.model_name}</h3>
      <p className="cd-unit-brand">
        {unit.brand}
        {unit.serial_number ? ` • Serial: ${unit.serial_number}` : ""}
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

        {!isCommercial ? (
          <>
            <div>
              <dt>AMC Status</dt>
              <dd className="cd-capitalize">
                {unit.amc_status}
                {unit.amc_expiry ? ` (till ${formatDate(unit.amc_expiry)})` : ""}
              </dd>
            </div>
            <div>
              <dt>Next Service</dt>
              <dd>{formatDate(unit.next_service_due)}</dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt>AMC Policy</dt>
              <dd>Not applicable</dd>
            </div>
            <div>
              <dt>Warranty</dt>
              <dd>Per spare (Manufacturer)</dd>
            </div>
          </>
        )}
      </dl>

      {!isCommercial && (
        <form className="cd-prefilter-box" onSubmit={handlePrefsSubmit}>
          <div className="cd-prefilter-head">
            <span>
              <Users size={13} aria-hidden="true" />
              External Pre-Filter Schedule
            </span>
            <small>
              Every {unit.pre_filter_interval_months || 4} mo • ₹
              {unit.pre_filter_cost || 150} cartridge
            </small>
          </div>

          <div className="cd-prefilter-controls">
            <label className="cd-mini-field">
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

            <label className="cd-mini-field">
              <span>Outer Pre-Filter Type</span>
              <select
                value={preFilterType}
                onChange={(e) => setPreFilterType(e.target.value)}
              >
                <option value="normal_spun">Normal Spun (₹150)</option>
                <option value="yarn_special">
                  Aquaguard / Yarn Spun (₹450 • 1 yr)
                </option>
              </select>
            </label>

            {hasPrefChanges && (
              <button
                type="submit"
                className="cd-mini-save-btn"
                disabled={savingPrefs}
              >
                {savingPrefs ? "Saving..." : "Update"}
              </button>
            )}
          </div>
        </form>
      )}

      {unit.replaced_unit_id && (
        <div className="cd-exchange-tag">
          <RefreshCw size={13} aria-hidden="true" />
          Upgraded via old RO exchange
        </div>
      )}

      {unit.components?.length > 0 && (
        <div className="cd-spares-section">
          <button
            type="button"
            className="cd-spares-toggle"
            onClick={() => setShowSpares((prev) => !prev)}
          >
            <span>
              Installed Spares &amp; Warranty ({unit.components.length})
            </span>
            {showSpares ? (
              <ChevronUp size={15} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} aria-hidden="true" />
            )}
          </button>

          {showSpares && (
            <>
              <div className="cd-table-wrap">
                <table className="cd-spares-table">
                  <thead>
                    <tr>
                      <th>Part / Filter</th>
                      <th>Installed</th>
                      <th>Warranty / AMC Coverage</th>
                      <th>Next Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unit.components.map((comp) => (
                      <tr key={comp.id}>
                        <td>
                          <strong>{comp.component_name}</strong>
                          {isCommercial && comp.manufacturer && (
                            <span className="cd-table-sub">
                              {comp.manufacturer}
                            </span>
                          )}
                        </td>
                        <td>{formatDate(comp.installed_date)}</td>
                        <td>
                          <div className="cd-coverage-stack">
                            {comp.warranty_months > 0 ? (
                              <span
                                className={`cd-w-pill cd-w-${comp.warranty_state}`}
                              >
                                {comp.warranty_months}m warranty • till{" "}
                                {formatDate(comp.warranty_end)}
                              </span>
                            ) : !hasActiveAmc ? (
                              <span className="cd-w-pill cd-w-none">
                                No warranty / No AMC
                              </span>
                            ) : null}

                            {hasActiveAmc && (
                              <span className="cd-w-pill cd-w-amc">
                                Free under AMC
                                {unit.amc_expiry
                                  ? ` • till ${formatDate(unit.amc_expiry)}`
                                  : ""}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>{formatDate(comp.next_due_date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {!isCommercial && (
                <div className="cd-amc-policy-note">
                  <Info size={15} aria-hidden="true" />
                  {hasActiveAmc ? (
                    <p>
                      <strong>1-Year New-Unit AMC Coverage:</strong> Every spare
                      (including filters &amp; RO membrane) is replaced free of
                      charge during your AMC period
                      {unit.amc_expiry
                        ? ` (valid till ${formatDate(unit.amc_expiry)})`
                        : ""}
                      , provided both your{" "}
                      <strong>overhead water tank</strong> and{" "}
                      <strong>ground water sump</strong> are clean and free of
                      algae (light dust is fine). After AMC expires or on older
                      units, filter replacements carry no AMC or warranty.
                    </p>
                  ) : (
                    <p>
                      <strong>Out-of-AMC / Older Unit Policy:</strong> Free
                      AMC replacement applies only to new units during their
                      1-year AMC period. Even when filters are replaced on an
                      older unit, there is no AMC or warranty on filters.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="cd-unit-actions">
        <button
          type="button"
          className="cd-unit-action-btn"
          onClick={() => onRequestService(unit.id)}
        >
          <Wrench size={14} aria-hidden="true" />
          Request Service
        </button>

        <button
          type="button"
          className="cd-unit-upgrade-btn"
          onClick={() => onUpgrade(unit)}
        >
          <RefreshCw size={14} aria-hidden="true" />
          Upgrade Model
        </button>
      </div>
    </article>
  );
}

function CustomerBookingCard({ booking, sparesCatalog, onSaveCustomSpares }) {
  const [editingSpares, setEditingSpares] = useState(false);
  const [selectedSpareIds, setSelectedSpareIds] = useState(() =>
    (booking.custom_spares || []).map((s) => s.id)
  );
  const [saving, setSaving] = useState(false);

  const canEditSpares = !["installed", "cancelled"].includes(booking.status);

  async function handleSave() {
    setSaving(true);
    try {
      await onSaveCustomSpares(booking.id, selectedSpareIds);
      setEditingSpares(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="cd-ticket-card">
      <div className="cd-ticket-top">
        <div>
          <div className="cd-meta-row" style={{ marginTop: 0, marginBottom: 4 }}>
            <span className="cd-ticket-ref">{booking.booking_ref}</span>
            {booking.has_custom_spares && (
              <span className="cd-cat-tag cd-cat-commercial">
                <Sliders size={11} aria-hidden="true" />
                Custom Spares Requested (Request Only)
              </span>
            )}
          </div>
          <h3>{booking.product_name}</h3>
        </div>

        <span className={`cd-pill cd-pill-${booking.status}`}>
          {BOOKING_STATUS_LABELS[booking.status] || booking.status}
        </span>
      </div>

      <div className="cd-ticket-meta">
        <span>
          <Calendar size={14} aria-hidden="true" />
          Preferred Slot: {formatDate(booking.preferred_date)}
          {booking.preferred_time ? ` • ${booking.preferred_time}` : ""}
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

      {(booking.has_custom_spares || canEditSpares) && (
        <div className="cd-ticket-work">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <div>
              <strong>Requested Custom Spares (Request Only):</strong>{" "}
              {booking.has_custom_spares
                ? booking.custom_spares.map((s) => s.name).join(", ")
                : "Standard model configuration"}
            </div>

            {canEditSpares && !editingSpares && (
              <button
                type="button"
                className="cd-text-btn"
                onClick={() => {
                  setSelectedSpareIds(
                    (booking.custom_spares || []).map((s) => s.id)
                  );
                  setEditingSpares(true);
                }}
              >
                {booking.has_custom_spares
                  ? "Edit Custom Spares"
                  : "+ Customize Spares (Optional)"}
              </button>
            )}
          </div>

          {editingSpares && (
            <div
              style={{
                marginTop: 10,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <SparesMultiSelect
                spares={sparesCatalog}
                selectedIds={selectedSpareIds}
                onChange={setSelectedSpareIds}
                preferredCategory="domestic"
                placeholder="Select ONLY the spares you want inside this cabinet (leave empty for standard build)..."
              />
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="cd-primary-btn"
                  disabled={saving}
                  onClick={handleSave}
                >
                  {saving ? "Saving..." : "Save Custom Spare Request"}
                </button>
                <button
                  type="button"
                  className="cd-secondary-btn"
                  onClick={() => setEditingSpares(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function CustomerDashboard() {
  const { domesticProducts, businessInfo } = useSiteData();
  const { section, subaction } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const serviceFormRef = useRef(null);

  const isInvalidSection = Boolean(section && !SECTION_ROUTES[section]);
  const activeSection =
    section && SECTION_ROUTES[section] ? section : "overview";
  const showCustomBookingForm =
    activeSection === "bookings" && subaction === "custom";

  const [dashboardData, setDashboardData] = useState(null);
  const [fallbackSpares, setFallbackSpares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [unitFilter, setUnitFilter] = useState("all");

  const [showServiceForm, setShowServiceForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [successBanner, setSuccessBanner] = useState("");

  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [customBookingForm, setCustomBookingForm] = useState({
    productId: "",
    customCabinetName: "",
    customSpareIds: [],
    preferredDate: "",
    preferredTime: "",
    hasOldRoExchange: false,
    oldRoDetails: "",
    notes: "",
  });

  const [serviceForm, setServiceForm] = useState({
    unitId: "",
    unitCategory: "domestic",
    roModelName: "",
    serviceType: "",
    issueDescription: "",
    preferredDate: "",
    preferredTime: "",
  });

  const [profileForm, setProfileForm] = useState({
    address: "",
    city: "",
    alternate_phone: "",
    email: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeSection, subaction]);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        const data = await apiGet("/api/customer/dashboard");
        if (cancelled) return;
        setDashboardData(data);

        if (!data.spares_catalog || data.spares_catalog.length === 0) {
          const sparesRes = await apiGet("/api/spares");
          if (!cancelled && sparesRes?.spares) {
            setFallbackSpares(sparesRes.spares);
          }
        }

        if (data.customer) {
          setProfileForm({
            address: data.customer.address || "",
            city: data.customer.city || "",
            alternate_phone: data.customer.alternate_phone || "",
            email: data.customer.email || "",
          });
        }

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

  if (isInvalidSection) {
    return <Navigate to="/dashboard" replace />;
  }

  const today = new Date().toLocaleDateString("en-CA");
  const minVisitCharge = businessInfo?.minVisitCharge ?? 300;
  const activeCustomProductId =
    customBookingForm.productId ||
    (domesticProducts[0] ? String(domesticProducts[0].id) : "custom_cabinet");

  function goToSection(sectionId) {
    const targetPath = SECTION_ROUTES[sectionId] || "/dashboard";
    setShowServiceForm(false);
    if (location.pathname !== targetPath) {
      navigate(targetPath);
    } else {
      window.scrollTo(0, 0);
    }
  }

  function toggleCustomBookingRoute() {
    if (showCustomBookingForm) {
      navigate("/dashboard/bookings");
    } else {
      navigate("/dashboard/bookings/custom");
    }
  }

  function flashSuccess(message) {
    setFormError("");
    setSuccessBanner(message);
    setTimeout(() => setSuccessBanner(""), 4500);
  }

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

  async function handleSaveUnitPreferences(unitId, payload) {
    setFormError("");
    try {
      const response = await apiPatch(
        `/api/customer/units/${unitId}/preferences`,
        payload
      );
      const updatedUnit = response.unit;

      setDashboardData((prev) =>
        prev
          ? {
              ...prev,
              units: prev.units.map((u) => (u.id === unitId ? updatedUnit : u)),
            }
          : prev
      );
      flashSuccess(
        `Updated pre-filter schedule for ${updatedUnit.model_name}. Next service due: ${formatDate(
          updatedUnit.next_service_due
        )}.`
      );
    } catch (error) {
      setFormError(error.message);
    }
  }

  async function handleCreateCustomBooking(event) {
    event.preventDefault();
    setFormError("");
    setSubmittingBooking(true);

    try {
      const selectedModel = domesticProducts.find(
        (p) => String(p.id) === activeCustomProductId
      );
      const modelLabel =
        activeCustomProductId === "custom_cabinet"
          ? customBookingForm.customCabinetName.trim()
          : selectedModel
            ? selectedModel.name
            : "Custom Domestic RO";

      const response = await apiPost("/api/customer/bookings", {
        product_id:
          activeCustomProductId === "custom_cabinet"
            ? null
            : activeCustomProductId,
        product_name: modelLabel,
        custom_spare_ids: customBookingForm.customSpareIds,
        preferred_date: customBookingForm.preferredDate,
        preferred_time: customBookingForm.preferredTime,
        has_old_ro_exchange: customBookingForm.hasOldRoExchange,
        old_ro_details: customBookingForm.oldRoDetails,
        notes: customBookingForm.notes,
      });

      const createdBooking = response.booking;
      setDashboardData((prev) =>
        prev
          ? {
              ...prev,
              bookings: [createdBooking, ...(prev.bookings || [])],
            }
          : prev
      );

      setCustomBookingForm({
        productId: "",
        customCabinetName: "",
        customSpareIds: [],
        preferredDate: "",
        preferredTime: "",
        hasOldRoExchange: false,
        oldRoDetails: "",
        notes: "",
      });
      navigate("/dashboard/bookings");
      flashSuccess(
        `Booking request ${createdBooking.booking_ref} submitted. Our team will confirm your custom configuration and installation slot.`
      );
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSubmittingBooking(false);
    }
  }

  async function handleUpdateBookingCustomSpares(bookingId, spareIds) {
    setFormError("");
    try {
      const res = await apiPatch(
        `/api/customer/bookings/${bookingId}/custom-spares`,
        { custom_spare_ids: spareIds }
      );
      setDashboardData((prev) =>
        prev
          ? {
              ...prev,
              bookings: prev.bookings.map((b) =>
                b.id === bookingId ? res.booking : b
              ),
            }
          : prev
      );
      flashSuccess("Updated custom spare request on your booking ticket.");
    } catch (error) {
      setFormError(error.message);
    }
  }

  async function handleRaiseService(event) {
    event.preventDefault();
    setFormError("");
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
      flashSuccess(
        `Service request ${createdTicket.ticket_ref} logged. Our team will contact you to confirm the visit.`
      );
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveProfile(event) {
    event.preventDefault();
    setFormError("");
    setSavingProfile(true);
    try {
      const res = await apiPatch("/api/customer/profile", profileForm);
      setDashboardData((prev) =>
        prev ? { ...prev, customer: res.customer } : prev
      );
      flashSuccess("Profile details updated successfully.");
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSavingProfile(false);
    }
  }

  const customer = dashboardData?.customer;
  const units = dashboardData?.units || [];
  const tickets = dashboardData?.service_requests || [];
  const bookings = dashboardData?.bookings || [];
  const quoteRequests = dashboardData?.quote_requests || [];
  const emiPlans = dashboardData?.emi_plans || [];
  const paymentReminders = dashboardData?.payment_reminders || [];
  const paymentSummary = dashboardData?.payment_summary || {};
  const sparesCatalog =
    dashboardData?.spares_catalog?.length > 0
      ? dashboardData.spares_catalog
      : fallbackSpares;

  const allActiveUnits = units.filter((u) => u.status === "active");
  const activeDomesticUnits = allActiveUnits.filter(
    (u) => u.category === "domestic"
  );
  const domesticCount = units.filter((u) => u.category === "domestic").length;
  const commercialCount = units.filter(
    (u) => u.category === "commercial"
  ).length;

  const filteredUnits = units.filter((u) =>
    unitFilter === "all" ? true : u.category === unitFilter
  );
  const activeFilteredUnits = filteredUnits.filter(
    (u) => u.status === "active"
  );
  const historyFilteredUnits = filteredUnits.filter(
    (u) => u.status !== "active"
  );

  const openTicketsCount = tickets.filter(
    (t) => !["completed", "cancelled"].includes(t.status)
  ).length;

  function findReplacementModelName(oldUnitId) {
    const replacement = units.find((u) => u.replaced_unit_id === oldUnitId);
    return replacement ? replacement.model_name : null;
  }

  const portalNavItems = [
    { id: "overview", label: "Dashboard Home", icon: Home },
    { id: "profile", label: "My Profile", icon: User },
    {
      id: "units",
      label: "My Units & Warranties",
      icon: Droplets,
      badge: allActiveUnits.length,
    },
    {
      id: "services",
      label: "Service History",
      icon: Wrench,
      badge: openTicketsCount,
    },
    {
      id: "bookings",
      label: "Booking History",
      icon: Package,
      badge: bookings.length,
    },
    {
      id: "payments",
      label: "Payments & EMIs",
      icon: CreditCard,
      badge: paymentReminders.length,
    },
    {
      id: "quotes",
      label: "Quotes & POs",
      icon: FileText,
      badge: quoteRequests.length,
    },
  ];

  function renderServiceFormBlock() {
    if (!showServiceForm) return null;

    return (
      <section className="cd-section-card" ref={serviceFormRef}>
        <div className="cd-section-header">
          <div>
            <h2>Raise a Service Request</h2>
            <p>
              Minimum visit charge is ₹{minVisitCharge} for local{" "}
              {businessInfo?.city || "Hosur"} (varies by location), excluding
              replaced spares or filters.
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
                    {unit.category === "commercial" ? "Commercial" : "Domestic"}
                    )
                  </option>
                ))}
                <option value="other">Other / Unlisted RO Unit</option>
              </select>
            </div>

            <div className="cd-form-group">
              <label htmlFor="cd-serviceType">Service Required *</label>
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
                <label htmlFor="cd-unitCategory">RO System Type *</label>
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
                <label htmlFor="cd-roModelName">RO Brand / Model *</label>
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
            <label htmlFor="cd-issueDescription">Describe the Issue *</label>
            <textarea
              id="cd-issueDescription"
              name="issueDescription"
              rows="3"
              placeholder="e.g., External pre-filter change due, slow flow, high TDS taste..."
              value={serviceForm.issueDescription}
              onChange={handleFormChange}
              required
            />
          </div>

          <div className="cd-form-row">
            <div className="cd-form-group">
              <label htmlFor="cd-preferredDate">Preferred Date *</label>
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
              <label htmlFor="cd-preferredTime">Preferred Time *</label>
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
            {submitting ? "Submitting Request..." : "Submit Service Request"}
          </button>
        </form>
      </section>
    );
  }

  return (
    <>
      <PortalNavbar
        portalLabel="Customer Portal"
        navItems={portalNavItems}
        activeSection={activeSection}
        onSelectSection={goToSection}
      />

      <main className="cd-page">
        <div className="cd-container">
          {loading ? (
            <div className="cd-state-card">Loading your dashboard...</div>
          ) : loadError ? (
            <div className="cd-state-card cd-state-error">{loadError}</div>
          ) : (
            <>
              {showCustomBookingForm ? (
                <button
                  type="button"
                  className="cd-back-home-btn"
                  onClick={() => navigate("/dashboard/bookings")}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Back to Bookings
                </button>
              ) : (
                activeSection !== "overview" && (
                  <button
                    type="button"
                    className="cd-back-home-btn"
                    onClick={() => goToSection("overview")}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                    Back to Dashboard Home
                  </button>
                )
              )}

              {formError && (
                <div className="api-error-banner" role="alert">
                  {formError}
                </div>
              )}

              {successBanner && (
                <div className="cd-success-banner" role="status">
                  <CheckCircle size={18} aria-hidden="true" />
                  <span>{successBanner}</span>
                </div>
              )}

              {/* ===================== OVERVIEW (HOME) ===================== */}
              {activeSection === "overview" && (
                <>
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

                      <button
                        type="button"
                        className="cd-secondary-btn"
                        onClick={() => goToSection("bookings")}
                      >
                        <Package size={15} aria-hidden="true" />
                        Bookings ({bookings.length})
                      </button>

                      <button
                        type="button"
                        className="cd-secondary-btn"
                        onClick={() => goToSection("services")}
                      >
                        Service History ({tickets.length})
                      </button>
                    </div>
                  </section>

                  {activeDomesticUnits.length > 0 && (
                    <section className="cd-reminders-wrap">
                      <div className="cd-reminders-title">
                        <Bell size={15} aria-hidden="true" />
                        Upcoming Service Reminders (Domestic RO)
                      </div>

                      <div className="cd-reminders-grid">
                        {activeDomesticUnits.map((unit) => {
                          const dueInfo = getDueBadge(unit.days_until_service);
                          return (
                            <article
                              key={unit.id}
                              className={`cd-reminder-card cd-reminder-${dueInfo.tone}`}
                            >
                              <div className="cd-reminder-top">
                                <div>
                                  <span className="cd-reminder-model">
                                    {unit.model_name}
                                  </span>
                                  <h3>
                                    Next Service:{" "}
                                    {formatDate(unit.next_service_due)}
                                  </h3>
                                </div>

                                <span
                                  className={`cd-due-badge cd-due-${dueInfo.tone}`}
                                >
                                  {dueInfo.label}
                                </span>
                              </div>

                              <p className="cd-reminder-meta">
                                {unit.pre_filter_label} (₹{unit.pre_filter_cost}
                                ) •{" "}
                                {unit.household_members
                                  ? `${unit.household_members} household members`
                                  : "Default 4 members"}{" "}
                                • Every {unit.pre_filter_interval_months || 4}{" "}
                                months
                              </p>

                              <div className="cd-reminder-bottom">
                                <span className="cd-visit-note">
                                  Min. visit charge ₹{minVisitCharge} (
                                  {businessInfo?.city || "Hosur"})
                                </span>
                                <button
                                  type="button"
                                  className="cd-reminder-btn"
                                  onClick={() =>
                                    openServiceFormForUnit(unit.id)
                                  }
                                >
                                  <Wrench size={14} aria-hidden="true" />
                                  Book Service
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {paymentReminders.length > 0 && (
                    <section className="cd-reminders-wrap">
                      <div className="cd-reminders-title">
                        <CreditCard size={15} aria-hidden="true" />
                        Upcoming Payments &amp; 0% EMI Reminders
                      </div>

                      <div className="cd-reminders-grid">
                        {paymentReminders.map((rem) => {
                          const dueInfo = getDueBadge(rem.days_until_due);
                          return (
                            <article
                              key={rem.id}
                              className={`cd-reminder-card cd-reminder-${dueInfo.tone}`}
                            >
                              <div className="cd-reminder-top">
                                <div>
                                  <span className="cd-reminder-model">
                                    {rem.subtitle}
                                  </span>
                                  <h3>{rem.title}</h3>
                                </div>

                                <span
                                  className={`cd-due-badge cd-due-${dueInfo.tone}`}
                                >
                                  {dueInfo.label}
                                </span>
                              </div>

                              <p className="cd-reminder-meta">
                                Amount Due:{" "}
                                <strong>
                                  ₹{Number(rem.amount).toLocaleString("en-IN")}
                                </strong>{" "}
                                • Due Date: {formatDate(rem.due_date)}
                              </p>

                              <div className="cd-reminder-bottom">
                                <span className="cd-visit-note">
                                  {rem.kind === "emi"
                                    ? "0% Interest EMI"
                                    : "Service Charge"}
                                </span>
                                <button
                                  type="button"
                                  className="cd-reminder-btn"
                                  onClick={() => goToSection("payments")}
                                >
                                  View Payment Details
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {renderServiceFormBlock()}

                  <section className="cd-upgrade-banner">
                    <div className="cd-upgrade-copy">
                      <span className="cd-upgrade-tag">
                        <RefreshCw size={13} aria-hidden="true" />
                        RO EXCHANGE &amp; UPGRADE
                      </span>
                      <h2>Want to upgrade an existing RO model?</h2>
                      <p>
                        Choose a newer domestic or commercial model from our
                        catalogue — your saved customer details and exchange
                        info auto-fill automatically.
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

                  <section className="cd-section-card">
                    <div className="cd-section-header">
                      <div>
                        <h2>My Active RO Units ({allActiveUnits.length})</h2>
                        <p>
                          Update household members to keep your external
                          pre-filter reminder accurate, or expand any unit to
                          check installed spares &amp; warranties.
                        </p>
                      </div>

                      <button
                        type="button"
                        className="cd-secondary-btn"
                        onClick={() => goToSection("units")}
                      >
                        View All &amp; History
                      </button>
                    </div>

                    {allActiveUnits.length === 0 ? (
                      <div className="cd-empty-box">
                        No active RO units are linked yet. Units installed by
                        Empee Aqua will appear here automatically.
                      </div>
                    ) : (
                      <div className="cd-units-grid">
                        {allActiveUnits.map((unit) => (
                          <UnitCard
                            key={unit.id}
                            unit={unit}
                            onRequestService={openServiceFormForUnit}
                            onUpgrade={startUpgradeFlow}
                            onSavePreferences={handleSaveUnitPreferences}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}

              {/* ===================== MY UNITS & MODEL HISTORY ===================== */}
              {activeSection === "units" && (
                <>
                  {renderServiceFormBlock()}

                  <section className="cd-section-card">
                    <div className="cd-section-header">
                      <div>
                        <h2>My RO Units &amp; Model History</h2>
                        <p>
                          All active domestic &amp; commercial models, installed
                          spares, AMC coverage, and past exchanges.
                        </p>
                      </div>

                      {units.length > 0 && (
                        <div className="cd-filter-pills">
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

                    <div className="cd-subsection-label">
                      Active Units ({activeFilteredUnits.length})
                    </div>

                    {activeFilteredUnits.length === 0 ? (
                      <div className="cd-empty-box">
                        No active units found in this category.
                      </div>
                    ) : (
                      <div className="cd-units-grid">
                        {activeFilteredUnits.map((unit) => (
                          <UnitCard
                            key={unit.id}
                            unit={unit}
                            defaultExpanded
                            onRequestService={openServiceFormForUnit}
                            onUpgrade={startUpgradeFlow}
                            onSavePreferences={handleSaveUnitPreferences}
                          />
                        ))}
                      </div>
                    )}

                    {historyFilteredUnits.length > 0 && (
                      <div className="cd-history-block">
                        <div className="cd-subsection-label">
                          <History size={14} aria-hidden="true" />
                          Model History — Exchanged &amp; Past Units (
                          {historyFilteredUnits.length})
                        </div>

                        <div className="cd-history-list">
                          {historyFilteredUnits.map((unit) => {
                            const isCommercial = unit.category === "commercial";
                            const replacementName = findReplacementModelName(
                              unit.id
                            );
                            return (
                              <article
                                key={unit.id}
                                className="cd-history-item"
                              >
                                <div className="cd-history-badges">
                                  <span
                                    className={`cd-cat-tag ${
                                      isCommercial
                                        ? "cd-cat-commercial"
                                        : "cd-cat-domestic"
                                    }`}
                                  >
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
                                  {unit.model_name} <span>({unit.brand})</span>
                                </h4>

                                <div className="cd-history-meta">
                                  <span>
                                    Installed: {formatDate(unit.install_date)}
                                  </span>
                                  {replacementName && (
                                    <span className="cd-replacement-note">
                                      <RefreshCw size={12} aria-hidden="true" />
                                      Upgraded to {replacementName}
                                    </span>
                                  )}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </section>
                </>
              )}

              {/* ===================== SERVICE HISTORY ===================== */}
              {activeSection === "services" && (
                <>
                  {renderServiceFormBlock()}

                  <section className="cd-section-card">
                    <div className="cd-section-header">
                      <div>
                        <h2>Service Requests &amp; History</h2>
                        <p>
                          Track technician assignment, replaced spares, and
                          payment status.
                        </p>
                      </div>

                      <button
                        type="button"
                        className="cd-primary-btn"
                        onClick={() => openServiceFormForUnit()}
                      >
                        <Plus size={15} aria-hidden="true" />
                        Raise Service Request
                      </button>
                    </div>

                    {tickets.length === 0 ? (
                      <div className="cd-empty-box">
                        You haven&apos;t raised any service requests online yet.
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

                              <span
                                className={`cd-pill cd-pill-${ticket.status}`}
                              >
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
                                    {Number(
                                      ticket.service_charge
                                    ).toLocaleString("en-IN")}{" "}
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

              {/* ===================== BOOKING HISTORY & CUSTOM SPARE BUILD ===================== */}
              {activeSection === "bookings" && (
                <>
                  {showCustomBookingForm && (
                    <section className="cd-section-card">
                      <div className="cd-section-header">
                        <div>
                          <h2>Book New / Custom RO Unit</h2>
                          <p>
                            Pick your favorite cabinet/model and optionally
                            choose ONLY the spares you want inside (Request
                            Only). Leave spares blank for our standard full build.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="cd-text-btn"
                          onClick={() => navigate("/dashboard/bookings")}
                        >
                          Cancel
                        </button>
                      </div>

                      <form
                        className="cd-form"
                        onSubmit={handleCreateCustomBooking}
                      >
                        <div className="cd-form-row">
                          <div className="cd-form-group">
                            <label htmlFor="cb-product">
                              Preferred Model / Cabinet *
                            </label>
                            <select
                              id="cb-product"
                              value={activeCustomProductId}
                              onChange={(e) =>
                                setCustomBookingForm((p) => ({
                                  ...p,
                                  productId: e.target.value,
                                }))
                              }
                              required
                            >
                              {domesticProducts.map((product) => (
                                <option
                                  key={product.id}
                                  value={String(product.id)}
                                >
                                  {product.name} ({product.brand})
                                </option>
                              ))}
                              <option value="custom_cabinet">
                                Other / Custom Cabinet Model
                              </option>
                            </select>
                          </div>

                          {activeCustomProductId === "custom_cabinet" && (
                            <div className="cd-form-group">
                              <label htmlFor="cb-cabinet-name">
                                Cabinet / Model Name *
                              </label>
                              <input
                                id="cb-cabinet-name"
                                type="text"
                                required
                                placeholder="e.g., Aqua Grand Black Cabinet (Simple RO)"
                                value={customBookingForm.customCabinetName}
                                onChange={(e) =>
                                  setCustomBookingForm((p) => ({
                                    ...p,
                                    customCabinetName: e.target.value,
                                  }))
                                }
                              />
                            </div>
                          )}
                        </div>

                        <div className="cd-form-group">
                          <label>
                            Customize Spares Inside (Optional — Request Only)
                          </label>
                          <SparesMultiSelect
                            spares={sparesCatalog}
                            selectedIds={customBookingForm.customSpareIds}
                            onChange={(ids) =>
                              setCustomBookingForm((p) => ({
                                ...p,
                                customSpareIds: ids,
                              }))
                            }
                            preferredCategory="domestic"
                            placeholder="Optional: select only the spares you want (e.g., Booster Pump, RO Membrane, Sediment, Pre/Post-Carbon)..."
                          />
                        </div>

                        <div className="cd-form-row">
                          <div className="cd-form-group">
                            <label htmlFor="cb-date">
                              Preferred Installation Date *
                            </label>
                            <input
                              id="cb-date"
                              type="date"
                              min={today}
                              required
                              value={customBookingForm.preferredDate}
                              onChange={(e) =>
                                setCustomBookingForm((p) => ({
                                  ...p,
                                  preferredDate: e.target.value,
                                }))
                              }
                            />
                          </div>

                          <div className="cd-form-group">
                            <label htmlFor="cb-time">Preferred Time *</label>
                            <select
                              id="cb-time"
                              required
                              value={customBookingForm.preferredTime}
                              onChange={(e) =>
                                setCustomBookingForm((p) => ({
                                  ...p,
                                  preferredTime: e.target.value,
                                }))
                              }
                            >
                              <option value="">Select time window</option>
                              <option value="9 AM – 12 PM">9 AM – 12 PM</option>
                              <option value="12 PM – 3 PM">12 PM – 3 PM</option>
                              <option value="3 PM – 6 PM">3 PM – 6 PM</option>
                            </select>
                          </div>
                        </div>

                        <div className="cd-form-group">
                          <label htmlFor="cb-notes">
                            Installation / Cabinet Notes (Optional)
                          </label>
                          <input
                            id="cb-notes"
                            type="text"
                            placeholder="e.g., No UV/UF/Mineral needed, simple RO only"
                            value={customBookingForm.notes}
                            onChange={(e) =>
                              setCustomBookingForm((p) => ({
                                ...p,
                                notes: e.target.value,
                              }))
                            }
                          />
                        </div>

                        <button
                          type="submit"
                          className="cd-primary-btn"
                          disabled={submittingBooking}
                        >
                          {submittingBooking
                            ? "Submitting Booking..."
                            : "Submit Custom RO Booking"}
                        </button>
                      </form>
                    </section>
                  )}

                  {!showCustomBookingForm && (
                    <section className="cd-section-card">
                      <div className="cd-section-header">
                        <div>
                          <h2>My Bookings &amp; Upgrade Requests</h2>
                          <p>
                            Track new RO orders, customize requested spares on
                            pending bookings, and view installation status.
                          </p>
                        </div>

                        <div className="cd-hero-actions">
                          <button
                            type="button"
                            className="cd-primary-btn"
                            onClick={toggleCustomBookingRoute}
                          >
                            <Sliders size={15} aria-hidden="true" />
                            Book Custom RO
                          </button>

                          <Link to="/products" className="cd-secondary-btn">
                            <Package size={15} aria-hidden="true" />
                            Catalogue
                          </Link>
                        </div>
                      </div>

                      {bookings.length === 0 ? (
                        <div className="cd-empty-box">
                          No RO bookings or upgrade requests yet.
                        </div>
                      ) : (
                        <div className="cd-tickets-list">
                          {bookings.map((booking) => (
                            <CustomerBookingCard
                              key={`${booking.id}-${booking.status}-${(booking.custom_spares || []).length}`}
                              booking={booking}
                              sparesCatalog={sparesCatalog}
                              onSaveCustomSpares={
                                handleUpdateBookingCustomSpares
                              }
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                </>
              )}

              {/* ===================== PAYMENTS & 0% EMIS ===================== */}
              {activeSection === "payments" && (
                <>
                  <section className="cd-stats-grid">
                    <div className="cd-stat-card">
                      <span>Pending Service Bills</span>
                      <strong>
                        ₹
                        {Number(
                          paymentSummary.unpaid_service_total || 0
                        ).toLocaleString("en-IN")}
                      </strong>
                    </div>
                    <div className="cd-stat-card">
                      <span>Active 0% EMI Plans</span>
                      <strong>{paymentSummary.active_emi_count || 0}</strong>
                    </div>
                    <div className="cd-stat-card">
                      <span>Remaining EMI Balance</span>
                      <strong>
                        ₹
                        {Number(
                          paymentSummary.total_emi_balance || 0
                        ).toLocaleString("en-IN")}
                      </strong>
                    </div>
                    <div className="cd-stat-card">
                      <span>Upcoming Due Alerts</span>
                      <strong>{paymentReminders.length}</strong>
                    </div>
                  </section>

                  <section className="cd-section-card">
                    <div className="cd-section-header">
                      <div>
                        <h2>My 0% Interest EMI Plans</h2>
                        <p>
                          Track monthly installments, paid history, and
                          remaining balance on your new RO units.
                        </p>
                      </div>
                    </div>

                    {emiPlans.length === 0 ? (
                      <div className="cd-empty-box">
                        You do not have any active or past EMI plans.
                      </div>
                    ) : (
                      <div className="cd-tickets-list">
                        {emiPlans.map((plan) => (
                          <article key={plan.id} className="cd-ticket-card">
                            <div className="cd-ticket-top">
                              <div>
                                <span className="cd-ticket-ref">
                                  {plan.offer_label || "0% EMI Offer"}
                                </span>
                                <h3>{plan.product_name}</h3>
                              </div>
                              <span
                                className={`cd-pill ${
                                  plan.status === "completed"
                                    ? "cd-pill-completed"
                                    : "cd-pill-assigned"
                                }`}
                              >
                                {plan.status}
                              </span>
                            </div>

                            <div className="cd-ticket-meta">
                              <span>
                                Total: ₹
                                {plan.total_amount.toLocaleString("en-IN")}
                              </span>
                              <span>
                                Down Payment: ₹
                                {plan.down_payment.toLocaleString("en-IN")}
                              </span>
                              <span>
                                Paid: ₹{plan.total_paid.toLocaleString("en-IN")}
                              </span>
                              <span>
                                <strong>
                                  Balance: ₹
                                  {plan.balance_remaining.toLocaleString("en-IN")}
                                </strong>
                              </span>
                            </div>

                            <div className="cd-table-wrap">
                              <table className="cd-spares-table">
                                <thead>
                                  <tr>
                                    <th>Installment</th>
                                    <th>Due Date</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                    <th>Paid On</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {plan.installments.map((inst) => {
                                    const dueInfo = getDueBadge(
                                      inst.days_until_due
                                    );
                                    return (
                                      <tr key={inst.id}>
                                        <td>
                                          <strong>
                                            EMI {inst.installment_number} of{" "}
                                            {plan.installment_count}
                                          </strong>
                                        </td>
                                        <td>{formatDate(inst.due_date)}</td>
                                        <td>
                                          ₹{inst.amount.toLocaleString("en-IN")}
                                        </td>
                                        <td>
                                          {inst.status === "paid" ? (
                                            <span className="cd-w-pill cd-w-under_warranty">
                                              Paid ({inst.payment_method})
                                            </span>
                                          ) : (
                                            <span
                                              className={`cd-due-badge cd-due-${dueInfo.tone}`}
                                            >
                                              {dueInfo.label}
                                            </span>
                                          )}
                                        </td>
                                        <td>{formatDate(inst.paid_at)}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="cd-section-card">
                    <div className="cd-section-header">
                      <div>
                        <h2>Service Bills &amp; Payment History</h2>
                        <p>
                          Summary of billed service tickets and payment status.
                        </p>
                      </div>
                    </div>

                    {tickets.filter((t) => t.service_charge !== null).length ===
                    0 ? (
                      <div className="cd-empty-box">
                        No billed service tickets yet.
                      </div>
                    ) : (
                      <div className="cd-table-wrap">
                        <table className="cd-spares-table">
                          <thead>
                            <tr>
                              <th>Ticket</th>
                              <th>Unit &amp; Service</th>
                              <th>Date</th>
                              <th>Amount</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tickets
                              .filter((t) => t.service_charge !== null)
                              .map((t) => (
                                <tr key={t.id}>
                                  <td>
                                    <strong>{t.ticket_ref}</strong>
                                  </td>
                                  <td>
                                    {t.ro_model_name} •{" "}
                                    {getServiceLabel(t.service_type)}
                                  </td>
                                  <td>{formatDate(t.created_at)}</td>
                                  <td>
                                    <strong>
                                      ₹
                                      {Number(t.service_charge).toLocaleString(
                                        "en-IN"
                                      )}
                                    </strong>
                                  </td>
                                  <td>
                                    {t.payment_status === "paid" ? (
                                      <span className="cd-w-pill cd-w-under_warranty">
                                        Paid ({t.payment_method})
                                      </span>
                                    ) : (
                                      <span className="cd-w-pill cd-w-expired">
                                        Payment Pending
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              )}

              {/* ===================== QUOTES & POS ===================== */}
              {activeSection === "quotes" && (
                <section className="cd-section-card">
                  <div className="cd-section-header">
                    <div>
                      <h2>Quotations, Demos &amp; Purchase Orders</h2>
                      <p>
                        View submitted commercial/custom enquiries, official
                        Empee Aqua quotations, and uploaded PO documents.
                      </p>
                    </div>

                    <Link
                      to="/request-quote?type=commercial"
                      className="cd-primary-btn"
                    >
                      <FileText size={15} aria-hidden="true" />
                      Request New Quote
                    </Link>
                  </div>

                  {quoteRequests.length === 0 ? (
                    <div className="cd-empty-box">
                      No quotation or demo requests are linked to your mobile
                      number yet.
                    </div>
                  ) : (
                    <div className="cd-tickets-list">
                      {quoteRequests.map((req) => (
                        <article key={req.id} className="cd-ticket-card">
                          <div className="cd-ticket-top">
                            <div>
                              <span className="cd-ticket-ref">
                                {req.reference_code}
                              </span>
                              <h3>
                                {req.company_name
                                  ? `${req.company_name} — `
                                  : ""}
                                {req.product_name || "Custom Water Treatment"}
                              </h3>
                            </div>
                            <span className={`cd-pill cd-pill-${req.status}`}>
                              {req.status.replace("_", " ")}
                            </span>
                          </div>

                          <div className="cd-ticket-meta">
                            <span
                              className={`cd-cat-tag ${
                                req.customer_type === "commercial"
                                  ? "cd-cat-commercial"
                                  : "cd-cat-domestic"
                              }`}
                            >
                              {req.customer_type} {req.request_kind}
                            </span>
                            {req.required_lph && (
                              <span>Capacity: {req.required_lph}</span>
                            )}
                            {req.approx_tds && (
                              <span>Input TDS: {req.approx_tds} ppm</span>
                            )}
                            <span>Submitted: {formatDate(req.created_at)}</span>
                          </div>

                          {req.quotations?.length > 0 && (
                            <div className="cd-quote-docs">
                              {req.quotations.map((q) => (
                                <div key={q.id} className="cd-quote-doc-row">
                                  <div>
                                    <strong>
                                      Official Quote {q.quote_number}
                                    </strong>{" "}
                                    • ₹
                                    {Number(q.grand_total).toLocaleString(
                                      "en-IN"
                                    )}
                                    {q.po_number && (
                                      <span> • PO #{q.po_number}</span>
                                    )}
                                  </div>
                                  <Link
                                    to={`/quote/${q.access_token}`}
                                    className="cd-reminder-btn"
                                  >
                                    View Quote / PO
                                  </Link>
                                </div>
                              ))}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* ===================== MY PROFILE ===================== */}
              {activeSection === "profile" && (
                <section className="cd-section-card">
                  <div className="cd-section-header">
                    <div>
                      <h2>My Profile Details</h2>
                      <p>
                        Keep your service address and contact details current so
                        technicians can reach you smoothly.
                      </p>
                    </div>
                  </div>

                  <dl className="cd-profile-readonly">
                    <div>
                      <dt>Full Name</dt>
                      <dd>{customer?.full_name}</dd>
                    </div>
                    <div>
                      <dt>Customer Number</dt>
                      <dd>{customer?.customer_number || "Online Account"}</dd>
                    </div>
                    <div>
                      <dt>Registered Mobile</dt>
                      <dd>{customer?.phone}</dd>
                    </div>
                  </dl>

                  <form className="cd-form" onSubmit={handleSaveProfile}>
                    <div className="cd-form-row">
                      <div className="cd-form-group">
                        <label htmlFor="prof-email">Email Address</label>
                        <input
                          id="prof-email"
                          type="email"
                          value={profileForm.email}
                          onChange={(e) =>
                            setProfileForm((p) => ({
                              ...p,
                              email: e.target.value,
                            }))
                          }
                        />
                      </div>

                      <div className="cd-form-group">
                        <label htmlFor="prof-alt">
                          Alternate Mobile (Optional)
                        </label>
                        <input
                          id="prof-alt"
                          type="tel"
                          maxLength={10}
                          placeholder="10-digit number"
                          value={profileForm.alternate_phone}
                          onChange={(e) =>
                            setProfileForm((p) => ({
                              ...p,
                              alternate_phone: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="cd-form-group">
                      <label htmlFor="prof-city">City / Area *</label>
                      <input
                        id="prof-city"
                        type="text"
                        required
                        value={profileForm.city}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            city: e.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="cd-form-group">
                      <label htmlFor="prof-address">Full Address *</label>
                      <textarea
                        id="prof-address"
                        rows="3"
                        required
                        value={profileForm.address}
                        onChange={(e) =>
                          setProfileForm((p) => ({
                            ...p,
                            address: e.target.value,
                          }))
                        }
                      />
                    </div>

                    <button
                      type="submit"
                      className="cd-primary-btn"
                      disabled={savingProfile}
                    >
                      {savingProfile ? "Saving Profile..." : "Save Profile"}
                    </button>
                  </form>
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

export default CustomerDashboard;