import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { apiPatch, apiPost } from "../../api/client";
import "../SparesMultiSelect.css";

function SparesCatalogManager({ spares = [], onUpdated, onNotify, onError }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("both");
  const [componentType, setComponentType] = useState("accessory");
  const [warrantyMonths, setWarrantyMonths] = useState("0");
  const [dueMonths, setDueMonths] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleAdd(event) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    onError("");
    try {
      const res = await apiPost("/api/admin/spares", {
        name: name.trim(),
        category,
        component_type: componentType,
        default_warranty_months: Number(warrantyMonths || 0),
        default_due_months: dueMonths === "" ? null : Number(dueMonths),
      });
      setName("");
      setWarrantyMonths("0");
      setDueMonths("");
      await onUpdated();
      onNotify(res.message || "Spare added to dropdown catalog.");
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(spare) {
    onError("");
    try {
      await apiPatch(`/api/admin/spares/${spare.id}`, { is_active: false });
      await onUpdated();
      onNotify(`Removed '${spare.name}' from active dropdown list.`);
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <div className="scm-panel">
      <div className="scm-header">
        <div>
          <h3>Manage Replacement Spares Dropdown ({spares.length} active)</h3>
          <p>
            Any spare you add or remove here updates the Replacement Spares
            dropdown immediately for both Admin and Technicians.
          </p>
        </div>
      </div>

      <form onSubmit={handleAdd}>
        <div className="scm-form-grid">
          <div className="scm-field">
            <label>Spare Part Name *</label>
            <input
              type="text"
              required
              placeholder="e.g., FR (Flow Restrictor), LPS Switch, Alkaline Filter"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="scm-field">
            <label>Applies To</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="both">Domestic &amp; Commercial</option>
              <option value="domestic">Domestic Only</option>
              <option value="commercial">Commercial Only</option>
            </select>
          </div>

          <div className="scm-field">
            <label>Part Type</label>
            <select
              value={componentType}
              onChange={(e) => setComponentType(e.target.value)}
            >
              <option value="accessory">Accessory / Valve / FR</option>
              <option value="filter">Filter / Cartridge</option>
              <option value="pre_filter">External Pre-Filter</option>
              <option value="membrane">Membrane</option>
              <option value="pump">Pump</option>
              <option value="electrical">Electrical (SMPS/SV/UV)</option>
              <option value="commercial_spare">Commercial Spare</option>
            </select>
          </div>

          <div className="scm-field">
            <label>Due Cycle (Mo)</label>
            <input
              type="number"
              min="0"
              max="60"
              placeholder="Optional (e.g. 12)"
              value={dueMonths}
              onChange={(e) => setDueMonths(e.target.value)}
            />
          </div>

          <div className="scm-field">
            <label>Comm. Warr. (Mo)</label>
            <input
              type="number"
              min="0"
              max="60"
              value={warrantyMonths}
              onChange={(e) => setWarrantyMonths(e.target.value)}
            />
          </div>
        </div>

        <button
          type="submit"
          className="ad-save-btn"
          style={{ marginTop: "12px" }}
          disabled={saving}
        >
          <Plus size={14} aria-hidden="true" />
          {saving ? "Adding..." : "Add to Spares Dropdown"}
        </button>
      </form>

      <div className="scm-list">
        {spares.map((spare) => (
          <span key={spare.id} className="scm-pill">
            <strong>{spare.name}</strong>
            <span className={`sms-cat-badge sms-cat-${spare.category}`}>
              {spare.category === "both" ? "All" : spare.category}
            </span>
            <button
              type="button"
              title={`Remove ${spare.name}`}
              aria-label={`Remove ${spare.name}`}
              onClick={() => handleRemove(spare)}
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

export default SparesCatalogManager;