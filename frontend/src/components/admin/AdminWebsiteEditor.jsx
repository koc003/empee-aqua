import { useEffect, useState } from "react";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  DownloadCloud,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Package,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";

import { apiGet, apiPatch, apiPost, apiPut } from "../../api/client";
import { domesticProducts as starterDomestic } from "../../data/domesticProducts";
import { commercialProducts as starterCommercial } from "../../data/commercialProducts";
import { useSiteData } from "../../context/useSiteData";
import "./AdminWebsiteEditor.css";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5001";

function resolveMedia(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/api/")) return `${API_BASE}${url}`;
  return url;
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.readAsDataURL(file);
  });
}

function linesToArray(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function arrayToLines(arr) {
  return Array.isArray(arr) ? arr.join("\n") : "";
}

function ProductEditorCard({
  product,
  onSave,
  onUploadImage,
  onRemoveImage,
  onUploadSpec,
  onRemoveSpec,
  onDelete,
}) {
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingSpec, setUploadingSpec] = useState(false);

  const [form, setForm] = useState({
    name: product.name || "",
    brand: product.brand || "Empee Aqua",
    category: product.category || "domestic",
    type: product.type || "own",
    badge: product.badge || "",
    price:
      product.price !== null && product.price !== undefined
        ? String(product.price)
        : "",
    mrp:
      product.mrp !== null && product.mrp !== undefined
        ? String(product.mrp)
        : "",
    purification_tech: product.purification_tech || "",
    water_eligibility: product.water_eligibility || "",
    warranty_summary: product.warranty_summary || "",
    capacity_lph: product.capacity_lph || "",
    storage_capacity: product.storage_capacity || "",
    description: product.description || "",
    featuresText: arrayToLines(product.features),
    stagesText: arrayToLines(product.filtration_stages),
    specifications:
      Array.isArray(product.specifications) && product.specifications.length > 0
        ? product.specifications
        : [],
    image_url: product.image_url || "",
    spec_sheet_url: product.spec_sheet_url || "",
    is_active: Boolean(product.is_active),
    is_featured: Boolean(product.is_featured),
    sort_order: String(product.sort_order ?? 0),
  });

  const previewImage = resolveMedia(product.resolved_image_url);
  const resolvedSpecUrl = resolveMedia(product.resolved_spec_sheet_url);

  function addSpecRow() {
    setForm((p) => ({
      ...p,
      specifications: [...p.specifications, { label: "", value: "" }],
    }));
  }

  function updateSpecRow(idx, key, val) {
    setForm((p) => ({
      ...p,
      specifications: p.specifications.map((row, i) =>
        i === idx ? { ...row, [key]: val } : row
      ),
    }));
  }

  function removeSpecRow(idx) {
    setForm((p) => ({
      ...p,
      specifications: p.specifications.filter((_, i) => i !== idx),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(product.id, {
        name: form.name,
        brand: form.brand,
        category: form.category,
        type: form.type,
        badge: form.badge,
        price: form.price === "" ? null : form.price,
        mrp: form.mrp === "" ? null : form.mrp,
        purification_tech: form.purification_tech,
        water_eligibility: form.water_eligibility,
        warranty_summary: form.warranty_summary,
        capacity_lph: form.capacity_lph,
        storage_capacity: form.storage_capacity,
        description: form.description,
        features: linesToArray(form.featuresText),
        filtration_stages: linesToArray(form.stagesText),
        specifications: form.specifications.filter(
          (r) => r.label.trim() && r.value.trim()
        ),
        image_url: form.image_url,
        spec_sheet_url: form.spec_sheet_url,
        is_active: form.is_active,
        is_featured: form.is_featured,
        sort_order: Number(form.sort_order || 0),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleImagePick(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadingImage(true);
    try {
      const b64 = await readFileAsBase64(file);
      await onUploadImage(product.id, file.name, b64);
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSpecPick(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadingSpec(true);
    try {
      const b64 = await readFileAsBase64(file);
      await onUploadSpec(product.id, file.name, b64);
    } finally {
      setUploadingSpec(false);
    }
  }

  return (
    <article className="awe-prod-card">
      <div className="awe-prod-summary">
        <div className="awe-prod-thumb-wrap">
          {previewImage ? (
            <img
              src={previewImage}
              alt={product.name}
              className="awe-prod-thumb"
            />
          ) : (
            <div className="awe-prod-thumb awe-thumb-placeholder">
              <ImageIcon size={20} aria-hidden="true" />
            </div>
          )}

          <div>
            <div className="ad-badges-inline">
              <span
                className={`ad-cat-pill ${
                  product.category === "commercial"
                    ? "ad-cat-commercial"
                    : "ad-cat-domestic"
                }`}
              >
                {product.category}
              </span>
              {product.badge && (
                <span className="ad-tag-muted">{product.badge}</span>
              )}
              <span
                className={`ad-pill ${
                  product.is_active ? "ad-pay-paid" : "ad-pay-not_billed"
                }`}
              >
                {product.is_active ? "Visible Live" : "Hidden"}
              </span>
            </div>

            <h3>{product.name}</h3>
            <p className="awe-prod-sub">
              {product.brand} •{" "}
              {product.price !== null
                ? `₹${Number(product.price).toLocaleString("en-IN")}`
                : "Price on request (null)"}{" "}
              • Slug: <code>{product.slug}</code>
            </p>
          </div>
        </div>

        <button
          type="button"
          className="ad-secondary-btn"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? (
            <>
              Close Editor <ChevronUp size={15} aria-hidden="true" />
            </>
          ) : (
            <>
              Edit Details &amp; Media{" "}
              <ChevronDown size={15} aria-hidden="true" />
            </>
          )}
        </button>
      </div>

      {expanded && (
        <form className="awe-prod-form" onSubmit={handleSubmit}>
          {/* Media Uploads Bar */}
          <div className="awe-media-grid">
            <div className="awe-media-box">
              <div className="awe-media-head">
                <strong>
                  <ImageIcon size={14} aria-hidden="true" /> Product Photo
                </strong>
                {previewImage && (
                  <button
                    type="button"
                    className="ad-tiny-btn"
                    onClick={() => onRemoveImage(product.id)}
                  >
                    Remove Photo
                  </button>
                )}
              </div>

              <div className="awe-upload-row">
                <label className="awe-file-btn">
                  <Upload size={14} aria-hidden="true" />
                  {uploadingImage ? "Uploading..." : "Upload Photo (PNG/JPG/WEBP)"}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    disabled={uploadingImage}
                    onChange={handleImagePick}
                  />
                </label>

                <input
                  type="url"
                  placeholder="Or paste image URL (optional)"
                  value={form.image_url}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, image_url: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="awe-media-box">
              <div className="awe-media-head">
                <strong>
                  <FileText size={14} aria-hidden="true" /> Specification Sheet
                  (PDF)
                </strong>
                {resolvedSpecUrl && (
                  <div className="ad-inst-actions">
                    <a
                      href={resolvedSpecUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ad-tiny-btn"
                    >
                      <ExternalLink size={12} aria-hidden="true" />
                      View PDF
                    </a>
                    <button
                      type="button"
                      className="ad-tiny-btn"
                      onClick={() => onRemoveSpec(product.id)}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="awe-upload-row">
                <label className="awe-file-btn">
                  <Upload size={14} aria-hidden="true" />
                  {uploadingSpec ? "Uploading..." : "Upload Spec Sheet PDF"}
                  <input
                    type="file"
                    accept=".pdf"
                    disabled={uploadingSpec}
                    onChange={handleSpecPick}
                  />
                </label>

                <input
                  type="url"
                  placeholder="Or paste PDF link (optional)"
                  value={form.spec_sheet_url}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, spec_sheet_url: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Core Identity & Pricing */}
          <div className="ad-controls-grid">
            <div className="ad-field">
              <label>Product Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
              />
            </div>

            <div className="ad-field">
              <label>Brand</label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) =>
                  setForm((p) => ({ ...p, brand: e.target.value }))
                }
              />
            </div>

            <div className="ad-field">
              <label>Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value }))
                }
              >
                <option value="domestic">Domestic RO</option>
                <option value="commercial">Commercial / Industrial</option>
              </select>
            </div>

            <div className="ad-field">
              <label>Product Type</label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm((p) => ({ ...p, type: e.target.value }))
                }
              >
                <option value="own">Empee Aqua Own</option>
                <option value="branded">Partner / Branded</option>
              </select>
            </div>

            <div className="ad-field">
              <label>Selling Price (₹ — leave blank for Quote)</label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="e.g., 12500"
                value={form.price}
                onChange={(e) =>
                  setForm((p) => ({ ...p, price: e.target.value }))
                }
              />
            </div>

            <div className="ad-field">
              <label>MRP (₹ — optional)</label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="e.g., 15500"
                value={form.mrp}
                onChange={(e) =>
                  setForm((p) => ({ ...p, mrp: e.target.value }))
                }
              />
            </div>

            <div className="ad-field">
              <label>Badge Label</label>
              <input
                type="text"
                placeholder="e.g., Trending, Popular, Site Proven"
                value={form.badge}
                onChange={(e) =>
                  setForm((p) => ({ ...p, badge: e.target.value }))
                }
              />
            </div>

            <div className="ad-field">
              <label>Display Sort Order</label>
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) =>
                  setForm((p) => ({ ...p, sort_order: e.target.value }))
                }
              />
            </div>
          </div>

          {/* Technical Fields */}
          <div className="ad-controls-grid">
            <div className="ad-field">
              <label>Purification Tech</label>
              <input
                type="text"
                placeholder="e.g., RO + UV + UF + Mineral + TDS"
                value={form.purification_tech}
                onChange={(e) =>
                  setForm((p) => ({ ...p, purification_tech: e.target.value }))
                }
              />
            </div>

            <div className="ad-field">
              <label>Water Eligibility</label>
              <input
                type="text"
                placeholder="e.g., Borewell, Municipal & Tanker up to 2000 ppm TDS"
                value={form.water_eligibility}
                onChange={(e) =>
                  setForm((p) => ({ ...p, water_eligibility: e.target.value }))
                }
              />
            </div>

            <div className="ad-field">
              <label>Warranty Summary</label>
              <input
                type="text"
                placeholder="e.g., 1-Yr AMC + 2-Yr Pump + 6-Mo Electrical"
                value={form.warranty_summary}
                onChange={(e) =>
                  setForm((p) => ({ ...p, warranty_summary: e.target.value }))
                }
              />
            </div>

            <div className="ad-field">
              <label>Capacity / Storage</label>
              <input
                type="text"
                placeholder="e.g., 15 LPH • 12L Tank / 250 LPH"
                value={form.capacity_lph}
                onChange={(e) =>
                  setForm((p) => ({ ...p, capacity_lph: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="ad-field">
            <label>Product Description</label>
            <textarea
              rows="2"
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
            />
          </div>

          <div className="awe-two-col">
            <div className="ad-field">
              <label>Highlights / Feature Pills (one per line)</label>
              <textarea
                rows="4"
                placeholder={"Domestic RO\nCopper + Mineral\n1-Year AMC Included"}
                value={form.featuresText}
                onChange={(e) =>
                  setForm((p) => ({ ...p, featuresText: e.target.value }))
                }
              />
            </div>

            <div className="ad-field">
              <label>Filtration Stages (one per line)</label>
              <textarea
                rows="4"
                placeholder={
                  "External PP Spun Pre-Filter\nSediment Filter\nPre-Carbon\nRO Membrane\nMineral Cartridge"
                }
                value={form.stagesText}
                onChange={(e) =>
                  setForm((p) => ({ ...p, stagesText: e.target.value }))
                }
              />
            </div>
          </div>

          {/* Dynamic Specifications Table */}
          <div className="awe-specs-builder">
            <div className="awe-media-head">
              <strong>Technical Specifications Table</strong>
              <button
                type="button"
                className="ad-tiny-btn"
                onClick={addSpecRow}
              >
                <Plus size={12} aria-hidden="true" /> Add Spec Row
              </button>
            </div>

            {form.specifications.length === 0 ? (
              <p className="awe-empty-hint">
                No specification rows yet. Click &ldquo;Add Spec Row&rdquo; to
                add rows like Tank Capacity, Membrane Type, Power Consumption,
                etc.
              </p>
            ) : (
              <div className="awe-spec-rows">
                {form.specifications.map((row, idx) => (
                  <div key={idx} className="awe-spec-row">
                    <input
                      type="text"
                      placeholder="Label (e.g., Tank Capacity)"
                      value={row.label}
                      onChange={(e) =>
                        updateSpecRow(idx, "label", e.target.value)
                      }
                    />
                    <input
                      type="text"
                      placeholder="Value (e.g., 12 Litres Food-Grade ABS)"
                      value={row.value}
                      onChange={(e) =>
                        updateSpecRow(idx, "value", e.target.value)
                      }
                    />
                    <button
                      type="button"
                      className="ad-tiny-btn"
                      aria-label="Remove spec row"
                      onClick={() => removeSpecRow(idx)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ad-controls-bottom">
            <div className="ad-inline-fields">
              <label className="ad-checkbox">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, is_active: e.target.checked }))
                  }
                />
                <span>Visible on Public Website</span>
              </label>

              <label className="ad-checkbox">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, is_featured: e.target.checked }))
                  }
                />
                <span>Featured</span>
              </label>
            </div>

            <div className="ad-action-pair">
              <button
                type="button"
                className="awe-delete-btn"
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete "${product.name}" from the live website?`
                    )
                  ) {
                    onDelete(product.id);
                  }
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                Delete Model
              </button>

              <button type="submit" className="ad-save-btn" disabled={saving}>
                <Save size={14} aria-hidden="true" />
                {saving ? "Saving..." : "Save & Sync Live"}
              </button>
            </div>
          </div>
        </form>
      )}
    </article>
  );
}

function AdminWebsiteEditor({ onNotify, onError }) {
  const { refreshSiteData } = useSiteData();
  const [cmsTab, setCmsTab] = useState("business"); // "business" | "products"
  const [catFilter, setCatFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [syncingDefaults, setSyncingDefaults] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [creatingProduct, setCreatingProduct] = useState(false);

  const [settingsForm, setSettingsForm] = useState({
    business_name: "Empee Aqua Water Treatment",
    short_name: "Empee Aqua",
    tagline: "",
    phone: "",
    secondary_phone: "",
    whatsapp_number: "",
    email: "",
    working_hours: "",
    address: "",
    city: "Hosur",
    state: "Tamil Nadu",
    pincode: "",
    google_maps_url: "",
    google_maps_embed_url: "",
    gstin: "",
    min_visit_charge: "300",
    service_area_note: "",
    hero_announcement: "",
    social_links: [],
  });

  const [products, setProducts] = useState([]);
  const [newProduct, setNewProduct] = useState({
    name: "",
    brand: "Empee Aqua",
    category: "domestic",
    type: "own",
    badge: "",
    price: "",
    purification_tech: "",
    warranty_summary: "",
    description: "",
  });

  async function loadCms() {
    const res = await apiGet("/api/admin/cms");
    const s = res.site_settings || {};
    setSettingsForm({
      business_name: s.business_name || "Empee Aqua Water Treatment",
      short_name: s.short_name || "Empee Aqua",
      tagline: s.tagline || "",
      phone: s.phone || "",
      secondary_phone: s.secondary_phone || "",
      whatsapp_number: s.whatsapp_number || "",
      email: s.email || "",
      working_hours: s.working_hours || "",
      address: s.address || "",
      city: s.city || "Hosur",
      state: s.state || "Tamil Nadu",
      pincode: s.pincode || "",
      google_maps_url: s.google_maps_url || "",
      google_maps_embed_url: s.google_maps_embed_url || "",
      gstin: s.gstin || "",
      min_visit_charge: String(s.min_visit_charge ?? 300),
      service_area_note: s.service_area_note || "",
      hero_announcement: s.hero_announcement || "",
      social_links: Array.isArray(s.social_links) ? s.social_links : [],
    });
    setProducts(res.products || []);
  }

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await apiGet("/api/admin/cms");
        if (cancelled) return;
        const s = res.site_settings || {};
        setSettingsForm({
          business_name: s.business_name || "Empee Aqua Water Treatment",
          short_name: s.short_name || "Empee Aqua",
          tagline: s.tagline || "",
          phone: s.phone || "",
          secondary_phone: s.secondary_phone || "",
          whatsapp_number: s.whatsapp_number || "",
          email: s.email || "",
          working_hours: s.working_hours || "",
          address: s.address || "",
          city: s.city || "Hosur",
          state: s.state || "Tamil Nadu",
          pincode: s.pincode || "",
          google_maps_url: s.google_maps_url || "",
          google_maps_embed_url: s.google_maps_embed_url || "",
          gstin: s.gstin || "",
          min_visit_charge: String(s.min_visit_charge ?? 300),
          service_area_note: s.service_area_note || "",
          hero_announcement: s.hero_announcement || "",
          social_links: Array.isArray(s.social_links) ? s.social_links : [],
        });
        setProducts(res.products || []);
      } catch (err) {
        if (!cancelled) onError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [onError]);

  async function handleSaveSettings(event) {
    event.preventDefault();
    onError("");
    setSavingSettings(true);
    try {
      const res = await apiPut("/api/admin/cms/settings", {
        ...settingsForm,
        min_visit_charge: Number(settingsForm.min_visit_charge || 300),
      });
      await loadCms();
      await refreshSiteData();
      onNotify(res.message || "Website settings synced live.");
    } catch (err) {
      onError(err.message);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSyncStarterProducts() {
    onError("");
    setSyncingDefaults(true);
    try {
      const combined = [...starterDomestic, ...starterCommercial].map(
        (item, idx) => ({
          legacy_id: String(item.id),
          slug: item.slug,
          category: item.category,
          type: item.type || "own",
          name: item.name,
          brand: item.brand,
          badge: item.badge,
          purificationTech: item.purificationTech,
          description: item.description,
          features: item.features || [],
          waterEligibility: item.waterEligibility,
          filtrationStages: item.filtrationStages || [],
          specifications: item.specifications || [],
          installationImages: item.installationImages || [],
          warranty: item.warranty,
          specSheetUrl: item.specSheetUrl,
          price: item.price,
          image: item.image,
          sort_order: idx,
        })
      );
      const res = await apiPost("/api/admin/cms/products/sync-defaults", {
        products: combined,
      });
      setProducts(res.products || []);
      await refreshSiteData();
      onNotify(res.message);
    } catch (err) {
      onError(err.message);
    } finally {
      setSyncingDefaults(false);
    }
  }

  async function handleCreateProduct(event) {
    event.preventDefault();
    onError("");
    setCreatingProduct(true);
    try {
      const res = await apiPost("/api/admin/cms/products", {
        ...newProduct,
        price: newProduct.price === "" ? null : newProduct.price,
      });
      setNewProduct({
        name: "",
        brand: "Empee Aqua",
        category: "domestic",
        type: "own",
        badge: "",
        price: "",
        purification_tech: "",
        warranty_summary: "",
        description: "",
      });
      setShowAddProduct(false);
      await loadCms();
      await refreshSiteData();
      onNotify(res.message);
    } catch (err) {
      onError(err.message);
    } finally {
      setCreatingProduct(false);
    }
  }

  async function handleUpdateProduct(productId, payload) {
    onError("");
    try {
      const res = await apiPatch(`/api/admin/cms/products/${productId}`, payload);
      await loadCms();
      await refreshSiteData();
      onNotify(res.message);
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleUploadImage(productId, filename, contentBase64) {
    onError("");
    try {
      const res = await apiPost(`/api/admin/cms/products/${productId}/image`, {
        filename,
        content_base64: contentBase64,
      });
      await loadCms();
      await refreshSiteData();
      onNotify(res.message);
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleRemoveImage(productId) {
    onError("");
    try {
      const res = await apiPost(
        `/api/admin/cms/products/${productId}/image/delete`,
        {}
      );
      await loadCms();
      await refreshSiteData();
      onNotify(res.message);
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleUploadSpec(productId, filename, contentBase64) {
    onError("");
    try {
      const res = await apiPost(
        `/api/admin/cms/products/${productId}/spec-sheet`,
        {
          filename,
          content_base64: contentBase64,
        }
      );
      await loadCms();
      await refreshSiteData();
      onNotify(res.message);
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleRemoveSpec(productId) {
    onError("");
    try {
      const res = await apiPost(
        `/api/admin/cms/products/${productId}/spec-sheet/delete`,
        {}
      );
      await loadCms();
      await refreshSiteData();
      onNotify(res.message);
    } catch (err) {
      onError(err.message);
    }
  }

  async function handleDeleteProduct(productId) {
    onError("");
    try {
      const res = await apiPost(`/api/admin/cms/products/${productId}/delete`, {});
      await loadCms();
      await refreshSiteData();
      onNotify(res.message);
    } catch (err) {
      onError(err.message);
    }
  }

  function addSocialLink() {
    setSettingsForm((p) => ({
      ...p,
      social_links: [...p.social_links, { label: "", url: "" }],
    }));
  }

  function updateSocialLink(idx, key, val) {
    setSettingsForm((p) => ({
      ...p,
      social_links: p.social_links.map((item, i) =>
        i === idx ? { ...item, [key]: val } : item
      ),
    }));
  }

  function removeSocialLink(idx) {
    setSettingsForm((p) => ({
      ...p,
      social_links: p.social_links.filter((_, i) => i !== idx),
    }));
  }

  if (loading) {
    return <div className="ad-state-card">Loading live website editor...</div>;
  }

  const filteredProducts = products.filter((p) =>
    catFilter === "all" ? true : p.category === catFilter
  );

  return (
    <div className="ad-payments-wrap">
      <div className="ad-pay-subtabs">
        <button
          type="button"
          className={`ad-tab ${cmsTab === "business" ? "active" : ""}`}
          onClick={() => setCmsTab("business")}
        >
          <Building2 size={15} aria-hidden="true" />
          Business Info &amp; Contact Variables
        </button>

        <button
          type="button"
          className={`ad-tab ${cmsTab === "products" ? "active" : ""}`}
          onClick={() => setCmsTab("products")}
        >
          <Package size={15} aria-hidden="true" />
          Products, Prices &amp; Photos ({products.length})
        </button>

        <button
          type="button"
          className="ad-secondary-btn"
          onClick={() => loadCms()}
        >
          <RefreshCw size={14} aria-hidden="true" />
          Reload
        </button>
      </div>

      {/* TAB 1: BUSINESS INFO & SITE VARIABLES */}
      {cmsTab === "business" && (
        <section className="ad-panel">
          <div className="ad-panel-head">
            <div>
              <h2>
                <Globe size={17} aria-hidden="true" /> Live Public Website
                Settings
              </h2>
              <p className="ad-panel-sub">
                Fill or edit every business variable (phone, WhatsApp, email,
                address, Maps, working hours, GSTIN, visit charge). Changes sync
                live to the public website and commercial Quotation PDFs.
              </p>
            </div>
          </div>

          <form className="awe-settings-form" onSubmit={handleSaveSettings}>
            <div className="ad-controls-grid">
              <div className="ad-field">
                <label>Business Legal Name *</label>
                <input
                  type="text"
                  required
                  value={settingsForm.business_name}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      business_name: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>Short Brand Name</label>
                <input
                  type="text"
                  value={settingsForm.short_name}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      short_name: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>Primary Phone Display</label>
                <input
                  type="text"
                  placeholder="e.g., +91 98422 XXXXX"
                  value={settingsForm.phone}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, phone: e.target.value }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>WhatsApp Number (with 91, no +)</label>
                <input
                  type="text"
                  placeholder="e.g., 9198422XXXXX"
                  value={settingsForm.whatsapp_number}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      whatsapp_number: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>Secondary Phone (Optional)</label>
                <input
                  type="text"
                  placeholder="Alternate support number"
                  value={settingsForm.secondary_phone}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      secondary_phone: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>Business Email</label>
                <input
                  type="email"
                  placeholder="e.g., sales@empeeaqua.in"
                  value={settingsForm.email}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, email: e.target.value }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>Working Hours</label>
                <input
                  type="text"
                  placeholder="e.g., Mon – Sat, 9:00 AM – 7:00 PM"
                  value={settingsForm.working_hours}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      working_hours: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>GSTIN (Shown on Commercial Quotes)</label>
                <input
                  type="text"
                  placeholder="e.g., 33XXXXX1234X1Z5"
                  value={settingsForm.gstin}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, gstin: e.target.value }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>City</label>
                <input
                  type="text"
                  value={settingsForm.city}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, city: e.target.value }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>State</label>
                <input
                  type="text"
                  value={settingsForm.state}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, state: e.target.value }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>Pincode</label>
                <input
                  type="text"
                  placeholder="e.g., 635109"
                  value={settingsForm.pincode}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, pincode: e.target.value }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>Min. Local Visit Charge (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={settingsForm.min_visit_charge}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      min_visit_charge: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="ad-field">
              <label>Full Shop / Office Address</label>
              <textarea
                rows="2"
                placeholder="Shop No., Street, Landmark, Hosur, Tamil Nadu"
                value={settingsForm.address}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, address: e.target.value }))
                }
              />
            </div>

            <div className="awe-two-col">
              <div className="ad-field">
                <label>Google Maps Shareable Link</label>
                <input
                  type="url"
                  placeholder="https://maps.app.goo.gl/..."
                  value={settingsForm.google_maps_url}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      google_maps_url: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>Google Maps Embed iframe src (Optional)</label>
                <input
                  type="url"
                  placeholder="https://www.google.com/maps/embed?pb=..."
                  value={settingsForm.google_maps_embed_url}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      google_maps_embed_url: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="awe-two-col">
              <div className="ad-field">
                <label>Website Tagline</label>
                <input
                  type="text"
                  value={settingsForm.tagline}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, tagline: e.target.value }))
                  }
                />
              </div>

              <div className="ad-field">
                <label>Service Area Note</label>
                <input
                  type="text"
                  value={settingsForm.service_area_note}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      service_area_note: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="ad-field">
              <label>Homepage Announcement / Seasonal Banner (Optional)</label>
              <input
                type="text"
                placeholder="e.g., Festive 0% EMI offer live on Home RO Model 01!"
                value={settingsForm.hero_announcement}
                onChange={(e) =>
                  setSettingsForm((p) => ({
                    ...p,
                    hero_announcement: e.target.value,
                  }))
                }
              />
            </div>

            {/* Social Links Builder */}
            <div className="awe-specs-builder">
              <div className="awe-media-head">
                <strong>Social Media Links</strong>
                <button
                  type="button"
                  className="ad-tiny-btn"
                  onClick={addSocialLink}
                >
                  <Plus size={12} aria-hidden="true" /> Add Social Link
                </button>
              </div>

              {settingsForm.social_links.length === 0 ? (
                <p className="awe-empty-hint">
                  No social links added yet (Instagram, Facebook, YouTube, etc.).
                </p>
              ) : (
                <div className="awe-spec-rows">
                  {settingsForm.social_links.map((item, idx) => (
                    <div key={idx} className="awe-spec-row">
                      <input
                        type="text"
                        placeholder="Platform (e.g., Instagram)"
                        value={item.label}
                        onChange={(e) =>
                          updateSocialLink(idx, "label", e.target.value)
                        }
                      />
                      <input
                        type="url"
                        placeholder="https://instagram.com/..."
                        value={item.url}
                        onChange={(e) =>
                          updateSocialLink(idx, "url", e.target.value)
                        }
                      />
                      <button
                        type="button"
                        className="ad-tiny-btn"
                        aria-label="Remove social link"
                        onClick={() => removeSocialLink(idx)}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ad-controls-bottom">
              <div />
              <button
                type="submit"
                className="ad-save-btn"
                disabled={savingSettings}
              >
                <Save size={15} aria-hidden="true" />
                {savingSettings
                  ? "Saving & Syncing..."
                  : "Save Website Settings Live"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 2: PRODUCTS CATALOGUE EDITOR */}
      {cmsTab === "products" && (
        <section className="ad-panel">
          <div className="ad-panel-head">
            <div>
              <h2>Live Products Catalogue Editor</h2>
              <p className="ad-panel-sub">
                Upload product photos, set selling prices, edit purification
                specs, or attach commercial PDF spec sheets — synced in real
                time.
              </p>
            </div>

            <div className="ad-action-pair">
              <button
                type="button"
                className="ad-secondary-btn"
                disabled={syncingDefaults}
                onClick={handleSyncStarterProducts}
              >
                <DownloadCloud size={15} aria-hidden="true" />
                {syncingDefaults
                  ? "Importing..."
                  : "Import Starter Models to DB"}
              </button>

              <button
                type="button"
                className="ad-save-btn"
                onClick={() => setShowAddProduct((prev) => !prev)}
              >
                <Plus size={15} aria-hidden="true" />
                {showAddProduct ? "Close Form" : "Add New Model"}
              </button>
            </div>
          </div>

          <div className="ad-filter-bar" style={{ marginBottom: 16 }}>
            {[
              { id: "all", label: `All (${products.length})` },
              {
                id: "domestic",
                label: `Domestic (${products.filter((p) => p.category === "domestic").length})`,
              },
              {
                id: "commercial",
                label: `Commercial (${products.filter((p) => p.category === "commercial").length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`ad-filter-chip ${catFilter === tab.id ? "active" : ""}`}
                onClick={() => setCatFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {showAddProduct && (
            <form className="ad-subform-card" onSubmit={handleCreateProduct}>
              <h3>Add New Domestic or Commercial RO Model</h3>
              <div className="ad-controls-grid">
                <div className="ad-field">
                  <label>Model Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Home RO - Model 03 (Copper)"
                    value={newProduct.name}
                    onChange={(e) =>
                      setNewProduct((p) => ({ ...p, name: e.target.value }))
                    }
                  />
                </div>
                <div className="ad-field">
                  <label>Brand</label>
                  <input
                    type="text"
                    value={newProduct.brand}
                    onChange={(e) =>
                      setNewProduct((p) => ({ ...p, brand: e.target.value }))
                    }
                  />
                </div>
                <div className="ad-field">
                  <label>Category *</label>
                  <select
                    value={newProduct.category}
                    onChange={(e) =>
                      setNewProduct((p) => ({ ...p, category: e.target.value }))
                    }
                  >
                    <option value="domestic">Domestic RO</option>
                    <option value="commercial">Commercial / Industrial</option>
                  </select>
                </div>
                <div className="ad-field">
                  <label>Selling Price (₹ — optional)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Leave blank for Quote"
                    value={newProduct.price}
                    onChange={(e) =>
                      setNewProduct((p) => ({ ...p, price: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="ad-field">
                <label>Description</label>
                <textarea
                  rows="2"
                  placeholder="Key highlights of this model..."
                  value={newProduct.description}
                  onChange={(e) =>
                    setNewProduct((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                />
              </div>
              <button
                type="submit"
                className="ad-save-btn"
                disabled={creatingProduct}
              >
                {creatingProduct ? "Adding..." : "Create Product"}
              </button>
            </form>
          )}

          {filteredProducts.length === 0 ? (
            <div className="ad-empty">
              No products in the live database yet. Click{" "}
              <strong>Import Starter Models to DB</strong> above to load your
              existing Domestic &amp; Commercial models in one click so you can
              edit their prices, specs, and photos.
            </div>
          ) : (
            <div className="ad-stack">
              {filteredProducts.map((product) => (
                <ProductEditorCard
                  key={`${product.id}-${product.updated_at}-${product.image_filename || ""}-${product.spec_sheet_filename || ""}`}
                  product={product}
                  onSave={handleUpdateProduct}
                  onUploadImage={handleUploadImage}
                  onRemoveImage={handleRemoveImage}
                  onUploadSpec={handleUploadSpec}
                  onRemoveSpec={handleRemoveSpec}
                  onDelete={handleDeleteProduct}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default AdminWebsiteEditor;