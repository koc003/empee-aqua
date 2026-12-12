import { useCallback, useEffect, useMemo, useState } from "react";
import { apiGet } from "../api/client";
import { businessInfo as fallbackBusinessInfo } from "../data/businessInfo";
import { domesticProducts as fallbackDomestic } from "../data/domesticProducts";
import { commercialProducts as fallbackCommercial } from "../data/commercialProducts";
import { SiteDataContext } from "./useSiteData";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5001";

function resolveMediaUrl(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/api/")) return `${API_BASE}${url}`;
  return url;
}

function normalizeBusinessInfo(settings) {
  if (!settings) return fallbackBusinessInfo;

  return {
    name: settings.business_name || fallbackBusinessInfo.name,
    shortName: settings.short_name || fallbackBusinessInfo.shortName,
    tagline: settings.tagline || "",
    phoneDisplay: settings.phone || fallbackBusinessInfo.phoneDisplay,
    phoneHref: settings.phone_href || fallbackBusinessInfo.phoneHref,
    secondaryPhone: settings.secondary_phone || null,
    whatsappNumber:
      settings.whatsapp_number || fallbackBusinessInfo.whatsappNumber,
    email: settings.email || fallbackBusinessInfo.email,
    businessHours:
      settings.working_hours || fallbackBusinessInfo.businessHours,
    address: settings.address || fallbackBusinessInfo.address,
    city: settings.city || "Hosur",
    state: settings.state || "Tamil Nadu",
    pincode: settings.pincode || null,
    googleMapsUrl:
      settings.google_maps_url || fallbackBusinessInfo.googleMapsUrl,
    googleMapsEmbedUrl:
      settings.google_maps_embed_url ||
      fallbackBusinessInfo.googleMapsEmbedUrl,
    socialLinks:
      Array.isArray(settings.social_links) && settings.social_links.length > 0
        ? settings.social_links
        : fallbackBusinessInfo.socialLinks,
    gstin: settings.gstin || null,
    minVisitCharge: settings.min_visit_charge ?? 300,
    serviceAreaNote: settings.service_area_note || "",
    heroAnnouncement: settings.hero_announcement || null,
  };
}

function normalizeProduct(p) {
  const numericLegacy =
    p.legacy_id && /^\d+$/.test(String(p.legacy_id))
      ? Number(p.legacy_id)
      : null;

  return {
    id: numericLegacy ?? p.id,
    cmsId: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand || "Empee Aqua",
    category: p.category,
    type: p.type || "own",
    badge: p.badge || null,
    purificationTech: p.purification_tech || p.purification_stages || null,
    description: p.description || "",
    features: Array.isArray(p.features) ? p.features : [],
    waterEligibility: p.water_eligibility || p.short_description || null,
    filtrationStages: Array.isArray(p.filtration_stages)
      ? p.filtration_stages
      : [],
    specifications: Array.isArray(p.specifications) ? p.specifications : [],
    installationImages: Array.isArray(p.installation_images)
      ? p.installation_images
      : [],
    warranty: p.warranty_summary || null,
    specSheetUrl: resolveMediaUrl(p.resolved_spec_sheet_url),
    price: p.price !== null && p.price !== undefined ? Number(p.price) : null,
    mrp: p.mrp !== null && p.mrp !== undefined ? Number(p.mrp) : null,
    capacityLph: p.capacity_lph || null,
    storageCapacity: p.storage_capacity || null,
    image: resolveMediaUrl(p.resolved_image_url),
    isFeatured: Boolean(p.is_featured),
  };
}

export function SiteDataProvider({ children }) {
  const [rawSettings, setRawSettings] = useState(null);
  const [rawProducts, setRawProducts] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSiteData = useCallback(async () => {
    try {
      const res = await apiGet("/api/cms/public");
      setRawSettings(res.site_settings || null);
      setRawProducts(Array.isArray(res.products) ? res.products : []);
    } catch {
      // Keep static fallback data if backend is temporarily unreachable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      try {
        const res = await apiGet("/api/cms/public");
        if (cancelled) return;
        setRawSettings(res.site_settings || null);
        setRawProducts(Array.isArray(res.products) ? res.products : []);
      } catch {
        // Keep static fallback data if backend is temporarily unreachable
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => {
    const businessInfo = normalizeBusinessInfo(rawSettings);
    const hasLiveProducts = Array.isArray(rawProducts) && rawProducts.length > 0;

    const domesticProducts = hasLiveProducts
      ? rawProducts
          .filter((p) => p.category === "domestic")
          .map(normalizeProduct)
      : fallbackDomestic;

    const commercialProducts = hasLiveProducts
      ? rawProducts
          .filter((p) => p.category === "commercial")
          .map(normalizeProduct)
      : fallbackCommercial;

    return {
      businessInfo,
      siteSettings: rawSettings,
      domesticProducts,
      commercialProducts,
      allProducts: [...domesticProducts, ...commercialProducts],
      hasLiveProducts,
      loading,
      refreshSiteData,
    };
  }, [rawSettings, rawProducts, loading, refreshSiteData]);

  return (
    <SiteDataContext.Provider value={value}>
      {children}
    </SiteDataContext.Provider>
  );
}