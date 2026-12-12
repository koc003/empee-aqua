import json
import re
from datetime import datetime, timezone

from ..extensions import db


def utc_now():
    return datetime.now(timezone.utc)


def build_phone_href(raw_phone: str | None) -> str | None:
    if not raw_phone:
        return None
    cleaned = re.sub(r"[^\d+]", "", str(raw_phone).strip())
    if not cleaned:
        return None
    if cleaned.startswith("+"):
        return cleaned
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) == 10:
        return f"+91{digits}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    return f"+{digits}" if digits else None


class SiteSetting(db.Model):
    """
    Single-row configuration table powering all live public website business
    details (phone, WhatsApp, email, address, Maps URL/embed, working hours,
    GSTIN, visit charges, social links, and announcements) edited from Admin.
    """

    __tablename__ = "site_settings"

    id = db.Column(db.Integer, primary_key=True)
    business_name = db.Column(
        db.String(150), nullable=False, default="Empee Aqua Water Treatment"
    )
    tagline = db.Column(
        db.String(220),
        nullable=False,
        default="Domestic & Commercial RO Systems • Sales, Installation & Service",
    )

    phone = db.Column(db.String(30), nullable=True)
    secondary_phone = db.Column(db.String(30), nullable=True)
    whatsapp_number = db.Column(db.String(30), nullable=True)
    email = db.Column(db.String(150), nullable=True)

    address = db.Column(db.Text, nullable=True)
    city = db.Column(db.String(80), nullable=False, default="Hosur")
    state = db.Column(db.String(80), nullable=False, default="Tamil Nadu")
    pincode = db.Column(db.String(15), nullable=True)

    working_hours = db.Column(db.String(160), nullable=True)
    google_maps_url = db.Column(db.Text, nullable=True)
    google_maps_embed_url = db.Column(db.Text, nullable=True)
    gstin = db.Column(db.String(30), nullable=True)

    min_visit_charge = db.Column(db.Integer, nullable=False, default=300)
    service_area_note = db.Column(
        db.String(220),
        nullable=False,
        default="Hosur & surrounding residential and industrial areas",
    )
    hero_announcement = db.Column(db.String(250), nullable=True)
    extra_json = db.Column(db.Text, nullable=False, default="{}")

    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    def to_dict(self) -> dict:
        try:
            extra = json.loads(self.extra_json or "{}")
            if not isinstance(extra, dict):
                extra = {}
        except (TypeError, ValueError):
            extra = {}

        social_links = extra.get("socialLinks")
        if not isinstance(social_links, list):
            social_links = []

        return {
            "id": self.id,
            "business_name": self.business_name,
            "short_name": extra.get("shortName") or "Empee Aqua",
            "tagline": self.tagline,
            "phone": self.phone,
            "phone_href": build_phone_href(self.phone),
            "secondary_phone": self.secondary_phone,
            "whatsapp_number": self.whatsapp_number,
            "email": self.email,
            "address": self.address,
            "city": self.city,
            "state": self.state,
            "pincode": self.pincode,
            "working_hours": self.working_hours,
            "google_maps_url": self.google_maps_url,
            "google_maps_embed_url": self.google_maps_embed_url,
            "gstin": self.gstin,
            "min_visit_charge": self.min_visit_charge,
            "service_area_note": self.service_area_note,
            "hero_announcement": self.hero_announcement,
            "social_links": social_links,
            "extra": extra,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Product(db.Model):
    """
    Live product catalogue (Domestic & Commercial RO models) managed directly
    from the Admin Website Editor with local image & spec-sheet PDF uploads.
    """

    __tablename__ = "products"

    id = db.Column(db.Integer, primary_key=True)
    legacy_id = db.Column(db.String(40), index=True, nullable=True)
    slug = db.Column(db.String(140), unique=True, index=True, nullable=False)

    # "domestic" | "commercial"
    category = db.Column(db.String(20), nullable=False, default="domestic", index=True)
    name = db.Column(db.String(150), nullable=False)
    brand = db.Column(db.String(80), nullable=False, default="Empee Aqua")
    badge = db.Column(db.String(60), nullable=True)

    short_description = db.Column(db.Text, nullable=True)
    description = db.Column(db.Text, nullable=True)

    price = db.Column(db.Numeric(12, 2), nullable=True)
    mrp = db.Column(db.Numeric(12, 2), nullable=True)

    capacity_lph = db.Column(db.String(80), nullable=True)
    storage_capacity = db.Column(db.String(80), nullable=True)
    purification_stages = db.Column(db.String(140), nullable=True)
    warranty_summary = db.Column(db.String(220), nullable=True)

    # Stores structured metadata + specifications array:
    # {
    #   "specifications": [{ "label": "...", "value": "..." }],
    #   "filtrationStages": ["..."],
    #   "type": "own" | "branded",
    #   "waterEligibility": "...",
    #   "specSheetUrl": "...",
    #   "specSheetFilename": "...",
    #   "installationImages": ["..."]
    # }
    specs_json = db.Column(db.Text, nullable=False, default="{}")
    features_json = db.Column(db.Text, nullable=False, default="[]")

    image_filename = db.Column(db.String(255), nullable=True)
    image_url = db.Column(db.String(400), nullable=True)

    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)
    is_featured = db.Column(db.Boolean, nullable=False, default=False)
    sort_order = db.Column(db.Integer, nullable=False, default=0)

    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    def get_specs_bundle(self) -> dict:
        try:
            parsed = json.loads(self.specs_json or "{}")
        except (TypeError, ValueError):
            parsed = {}

        if isinstance(parsed, list):
            return {
                "specifications": parsed,
                "filtrationStages": [],
                "type": "own",
                "waterEligibility": self.short_description,
                "specSheetUrl": None,
                "specSheetFilename": None,
                "installationImages": [],
            }

        if not isinstance(parsed, dict):
            parsed = {}

        return {
            "specifications": (
                parsed.get("specifications")
                if isinstance(parsed.get("specifications"), list)
                else []
            ),
            "filtrationStages": (
                parsed.get("filtrationStages")
                if isinstance(parsed.get("filtrationStages"), list)
                else []
            ),
            "type": parsed.get("type") or "own",
            "waterEligibility": parsed.get("waterEligibility")
            or self.short_description,
            "specSheetUrl": parsed.get("specSheetUrl") or None,
            "specSheetFilename": parsed.get("specSheetFilename") or None,
            "installationImages": (
                parsed.get("installationImages")
                if isinstance(parsed.get("installationImages"), list)
                else []
            ),
        }

    def to_dict(self) -> dict:
        bundle = self.get_specs_bundle()

        try:
            features = json.loads(self.features_json or "[]")
            if not isinstance(features, list):
                features = []
        except (TypeError, ValueError):
            features = []

        resolved_image = (
            f"/api/media/products/{self.image_filename}"
            if self.image_filename
            else (self.image_url or None)
        )

        spec_filename = bundle.get("specSheetFilename")
        resolved_spec_sheet = (
            f"/api/media/specs/{spec_filename}"
            if spec_filename
            else (bundle.get("specSheetUrl") or None)
        )

        return {
            "id": self.id,
            "legacy_id": self.legacy_id,
            "slug": self.slug,
            "category": self.category,
            "type": bundle["type"],
            "name": self.name,
            "brand": self.brand,
            "badge": self.badge,
            "short_description": self.short_description,
            "description": self.description,
            "price": float(self.price) if self.price is not None else None,
            "mrp": float(self.mrp) if self.mrp is not None else None,
            "capacity_lph": self.capacity_lph,
            "storage_capacity": self.storage_capacity,
            "purification_stages": self.purification_stages,
            "purification_tech": self.purification_stages,
            "water_eligibility": bundle["waterEligibility"],
            "warranty_summary": self.warranty_summary,
            "specifications": bundle["specifications"],
            "filtration_stages": bundle["filtrationStages"],
            "installation_images": bundle["installationImages"],
            "spec_sheet_url": bundle["specSheetUrl"],
            "spec_sheet_filename": spec_filename,
            "resolved_spec_sheet_url": resolved_spec_sheet,
            "features": features,
            "image_filename": self.image_filename,
            "image_url": self.image_url,
            "resolved_image_url": resolved_image,
            "is_active": self.is_active,
            "is_featured": self.is_featured,
            "sort_order": self.sort_order,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }