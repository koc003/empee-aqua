import base64
import json
import os
import re
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

from flask import Blueprint, current_app, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename

from ..extensions import db
from ..models import Product, SiteSetting
from ..utils.auth_decorators import role_required
from .public import clean_str

cms_bp = Blueprint("cms", __name__, url_prefix="/api")

ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
ALLOWED_SPEC_EXTENSIONS = {".pdf"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_SPEC_BYTES = 12 * 1024 * 1024  # 12 MB
VALID_PRODUCT_CATEGORIES = {"domestic", "commercial"}
VALID_PRODUCT_TYPES = {"own", "branded"}


def get_product_upload_dir() -> str:
    upload_dir = os.path.abspath(
        os.path.join(current_app.root_path, "..", "uploads", "products")
    )
    os.makedirs(upload_dir, exist_ok=True)
    return upload_dir


def get_specs_upload_dir() -> str:
    upload_dir = os.path.abspath(
        os.path.join(current_app.root_path, "..", "uploads", "specs")
    )
    os.makedirs(upload_dir, exist_ok=True)
    return upload_dir


def get_or_create_site_settings() -> SiteSetting:
    settings = SiteSetting.query.order_by(SiteSetting.id.asc()).first()
    if not settings:
        settings = SiteSetting(
            business_name="Empee Aqua Water Treatment",
            tagline="Domestic & Commercial RO Systems • Sales, Installation & Service",
            city="Hosur",
            state="Tamil Nadu",
            min_visit_charge=300,
            service_area_note="Hosur & surrounding residential and industrial areas",
        )
        db.session.add(settings)
        db.session.commit()
    return settings


def parse_optional_price(raw_value) -> tuple[Decimal | None, str | None]:
    if raw_value in (None, ""):
        return None, None
    try:
        val = Decimal(str(raw_value)).quantize(Decimal("0.01"))
        if val < 0:
            return None, "Price cannot be negative."
        return val, None
    except (InvalidOperation, ValueError):
        return None, "Invalid numeric price."


def slugify(text: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return base or "ro-model"


def make_unique_slug(desired_slug: str, exclude_id: int | None = None) -> str:
    base = slugify(desired_slug)
    candidate = base
    suffix = 2
    while True:
        query = Product.query.filter_by(slug=candidate)
        if exclude_id is not None:
            query = query.filter(Product.id != exclude_id)
        if not query.first():
            return candidate
        candidate = f"{base}-{suffix}"
        suffix += 1


def safe_delete_file(directory: str, filename: str | None) -> None:
    if not filename:
        return
    full_path = os.path.join(directory, os.path.basename(filename))
    if os.path.isfile(full_path):
        try:
            os.remove(full_path)
        except OSError:
            pass


def normalize_specifications(raw_specs) -> list[dict]:
    if not isinstance(raw_specs, list):
        return []
    cleaned = []
    for row in raw_specs:
        if isinstance(row, dict):
            label = clean_str(row.get("label"))
            value = clean_str(row.get("value"))
            if label and value:
                cleaned.append({"label": label, "value": value})
    return cleaned


def normalize_str_list(raw_list) -> list[str]:
    if not isinstance(raw_list, list):
        return []
    return [clean_str(item) for item in raw_list if clean_str(item)]


def extract_uploaded_file(
    field_name: str, allowed_exts: set[str], max_bytes: int
) -> tuple[str | None, bytes | None, str | None]:
    """
    Supports both multipart/form-data and JSON { filename, content_base64 } uploads.
    """
    if request.content_type and "multipart/form-data" in request.content_type:
        uploaded = request.files.get(field_name)
        if not uploaded or not uploaded.filename:
            return None, None, "Please select a file to upload."
        safe_name = secure_filename(uploaded.filename)
        raw_bytes = uploaded.read()
    else:
        data = request.get_json(silent=True) or {}
        raw_filename = clean_str(data.get("filename"))
        b64_payload = clean_str(data.get("content_base64"))
        if not raw_filename or not b64_payload:
            return None, None, "Filename and file content are required."
        if "," in b64_payload and b64_payload.startswith("data:"):
            b64_payload = b64_payload.split(",", 1)[1]
        try:
            raw_bytes = base64.b64decode(b64_payload)
        except Exception:
            return None, None, "Invalid file encoding."
        safe_name = secure_filename(raw_filename)

    _, ext = os.path.splitext(safe_name)
    ext = ext.lower()
    if ext not in allowed_exts:
        return (
            None,
            None,
            f"Unsupported file format. Allowed: {', '.join(sorted(allowed_exts))}",
        )
    if len(raw_bytes) == 0:
        return None, None, "Uploaded file is empty."
    if len(raw_bytes) > max_bytes:
        mb = max_bytes // (1024 * 1024)
        return None, None, f"File exceeds the {mb} MB size limit."

    return safe_name, raw_bytes, None


def build_specs_bundle_from_payload(data: dict, existing: dict | None = None) -> dict:
    base = dict(
        existing
        or {
            "specifications": [],
            "filtrationStages": [],
            "type": "own",
            "waterEligibility": None,
            "specSheetUrl": None,
            "specSheetFilename": None,
            "installationImages": [],
        }
    )

    if "specifications" in data:
        base["specifications"] = normalize_specifications(data.get("specifications"))
    elif "specs" in data and isinstance(data.get("specs"), list):
        base["specifications"] = normalize_specifications(data.get("specs"))

    if "filtration_stages" in data:
        base["filtrationStages"] = normalize_str_list(data.get("filtration_stages"))
    elif "filtrationStages" in data:
        base["filtrationStages"] = normalize_str_list(data.get("filtrationStages"))

    if "type" in data:
        p_type = clean_str(data.get("type")).lower()
        base["type"] = p_type if p_type in VALID_PRODUCT_TYPES else "own"

    if "water_eligibility" in data:
        base["waterEligibility"] = clean_str(data.get("water_eligibility")) or None
    elif "waterEligibility" in data:
        base["waterEligibility"] = clean_str(data.get("waterEligibility")) or None

    if "spec_sheet_url" in data:
        base["specSheetUrl"] = clean_str(data.get("spec_sheet_url")) or None
    elif "specSheetUrl" in data:
        base["specSheetUrl"] = clean_str(data.get("specSheetUrl")) or None

    if "installation_images" in data:
        base["installationImages"] = normalize_str_list(data.get("installation_images"))
    elif "installationImages" in data:
        base["installationImages"] = normalize_str_list(data.get("installationImages"))

    return base


# ===================== PUBLIC LIVE SYNC ENDPOINTS =====================


@cms_bp.get("/cms/public")
def get_public_cms_bundle():
    settings = get_or_create_site_settings()
    products = (
        Product.query.filter_by(is_active=True)
        .order_by(Product.sort_order.asc(), Product.id.asc())
        .all()
    )
    serialized = [p.to_dict() for p in products]

    return (
        jsonify(
            {
                "site_settings": settings.to_dict(),
                "products": serialized,
                "domestic_products": [
                    p for p in serialized if p["category"] == "domestic"
                ],
                "commercial_products": [
                    p for p in serialized if p["category"] == "commercial"
                ],
            }
        ),
        200,
    )


@cms_bp.get("/media/products/<path:filename>")
def serve_product_image(filename: str):
    upload_dir = get_product_upload_dir()
    safe_name = os.path.basename(filename)
    full_path = os.path.join(upload_dir, safe_name)
    if not os.path.isfile(full_path):
        return jsonify({"error": "Product image not found."}), 404
    return send_from_directory(upload_dir, safe_name)


@cms_bp.get("/media/specs/<path:filename>")
def serve_spec_sheet(filename: str):
    upload_dir = get_specs_upload_dir()
    safe_name = os.path.basename(filename)
    full_path = os.path.join(upload_dir, safe_name)
    if not os.path.isfile(full_path):
        return jsonify({"error": "Specification sheet not found."}), 404
    return send_from_directory(upload_dir, safe_name)


# ===================== ADMIN CMS ENDPOINTS =====================


@cms_bp.get("/admin/cms")
@role_required("admin")
def get_admin_cms():
    settings = get_or_create_site_settings()
    products = Product.query.order_by(
        Product.category.asc(), Product.sort_order.asc(), Product.id.asc()
    ).all()

    return (
        jsonify(
            {
                "site_settings": settings.to_dict(),
                "products": [p.to_dict() for p in products],
            }
        ),
        200,
    )


@cms_bp.put("/admin/cms/settings")
@role_required("admin")
def update_site_settings():
    settings = get_or_create_site_settings()
    data = request.get_json(silent=True) or {}

    text_fields = [
        "business_name",
        "tagline",
        "phone",
        "secondary_phone",
        "whatsapp_number",
        "email",
        "address",
        "city",
        "state",
        "pincode",
        "working_hours",
        "google_maps_url",
        "google_maps_embed_url",
        "gstin",
        "service_area_note",
        "hero_announcement",
    ]

    for field in text_fields:
        if field in data:
            val = clean_str(data.get(field))
            if field in {
                "business_name",
                "tagline",
                "city",
                "state",
                "service_area_note",
            }:
                if val:
                    setattr(settings, field, val)
            else:
                setattr(settings, field, val or None)

    if "min_visit_charge" in data and data.get("min_visit_charge") not in (None, ""):
        try:
            charge = int(data.get("min_visit_charge"))
            if charge < 0:
                return (
                    jsonify({"error": "Minimum visit charge cannot be negative."}),
                    400,
                )
            settings.min_visit_charge = charge
        except (TypeError, ValueError):
            return (
                jsonify({"error": "Minimum visit charge must be a whole number."}),
                400,
            )

    try:
        current_extra = json.loads(settings.extra_json or "{}")
        if not isinstance(current_extra, dict):
            current_extra = {}
    except (TypeError, ValueError):
        current_extra = {}

    if "short_name" in data:
        current_extra["shortName"] = clean_str(data.get("short_name")) or "Empee Aqua"

    if "social_links" in data and isinstance(data.get("social_links"), list):
        cleaned_links = []
        for link in data["social_links"]:
            if isinstance(link, dict):
                label = clean_str(link.get("label"))
                url = clean_str(link.get("url"))
                if label and url:
                    cleaned_links.append({"label": label, "url": url})
        current_extra["socialLinks"] = cleaned_links

    if "extra" in data and isinstance(data.get("extra"), dict):
        current_extra.update(data["extra"])

    settings.extra_json = json.dumps(current_extra)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Website business settings saved and synced live.",
                "site_settings": settings.to_dict(),
            }
        ),
        200,
    )


@cms_bp.post("/admin/cms/products/sync-defaults")
@role_required("admin")
def sync_default_products():
    """
    Imports baseline catalog products into SQLite if their slug does not
    already exist, preserving any existing edits.
    """
    data = request.get_json(silent=True) or {}
    raw_products = data.get("products")
    if not isinstance(raw_products, list):
        return jsonify({"error": "Expected a list of products."}), 400

    inserted = 0
    for idx, item in enumerate(raw_products):
        if not isinstance(item, dict):
            continue
        name = clean_str(item.get("name"))
        if not name:
            continue

        desired_slug = clean_str(item.get("slug")) or slugify(name)
        if Product.query.filter_by(slug=desired_slug).first():
            continue

        category = clean_str(item.get("category")).lower()
        if category not in VALID_PRODUCT_CATEGORIES:
            category = "domestic"

        price, _ = parse_optional_price(item.get("price"))
        mrp, _ = parse_optional_price(item.get("mrp"))

        bundle = build_specs_bundle_from_payload(item)
        features = normalize_str_list(item.get("features"))

        prod = Product(
            legacy_id=clean_str(item.get("legacy_id") or item.get("id")) or None,
            slug=make_unique_slug(desired_slug),
            category=category,
            name=name,
            brand=clean_str(item.get("brand")) or "Empee Aqua",
            badge=clean_str(item.get("badge")) or None,
            short_description=bundle.get("waterEligibility"),
            description=clean_str(item.get("description")) or None,
            price=price,
            mrp=mrp,
            capacity_lph=clean_str(item.get("capacity_lph")) or None,
            storage_capacity=clean_str(item.get("storage_capacity")) or None,
            purification_stages=clean_str(
                item.get("purification_tech") or item.get("purificationTech")
            )
            or None,
            warranty_summary=clean_str(
                item.get("warranty_summary") or item.get("warranty")
            )
            or None,
            specs_json=json.dumps(bundle),
            features_json=json.dumps(features),
            image_url=clean_str(item.get("image_url") or item.get("image")) or None,
            is_active=bool(item.get("is_active", True)),
            is_featured=bool(item.get("is_featured", False)),
            sort_order=int(item.get("sort_order", idx)),
        )
        db.session.add(prod)
        inserted += 1

    db.session.commit()
    products = Product.query.order_by(
        Product.category.asc(), Product.sort_order.asc(), Product.id.asc()
    ).all()

    return (
        jsonify(
            {
                "message": f"Imported {inserted} starter product(s) into live database.",
                "inserted": inserted,
                "products": [p.to_dict() for p in products],
            }
        ),
        200,
    )


@cms_bp.post("/admin/cms/products")
@role_required("admin")
def create_product():
    data = request.get_json(silent=True) or {}

    name = clean_str(data.get("name"))
    if not name:
        return jsonify({"error": "Product name is required."}), 400

    category = clean_str(data.get("category")).lower() or "domestic"
    if category not in VALID_PRODUCT_CATEGORIES:
        return jsonify({"error": "Category must be 'domestic' or 'commercial'."}), 400

    price, err1 = parse_optional_price(data.get("price"))
    mrp, err2 = parse_optional_price(data.get("mrp"))
    if err1 or err2:
        return jsonify({"error": err1 or err2}), 400

    desired_slug = clean_str(data.get("slug")) or name
    bundle = build_specs_bundle_from_payload(data)
    features = normalize_str_list(data.get("features"))

    prod = Product(
        legacy_id=clean_str(data.get("legacy_id")) or None,
        slug=make_unique_slug(desired_slug),
        category=category,
        name=name,
        brand=clean_str(data.get("brand")) or "Empee Aqua",
        badge=clean_str(data.get("badge")) or None,
        short_description=bundle.get("waterEligibility"),
        description=clean_str(data.get("description")) or None,
        price=price,
        mrp=mrp,
        capacity_lph=clean_str(data.get("capacity_lph")) or None,
        storage_capacity=clean_str(data.get("storage_capacity")) or None,
        purification_stages=clean_str(
            data.get("purification_tech") or data.get("purification_stages")
        )
        or None,
        warranty_summary=clean_str(data.get("warranty_summary")) or None,
        specs_json=json.dumps(bundle),
        features_json=json.dumps(features),
        image_url=clean_str(data.get("image_url")) or None,
        is_active=bool(data.get("is_active", True)),
        is_featured=bool(data.get("is_featured", False)),
        sort_order=int(data.get("sort_order") or 0),
    )

    db.session.add(prod)
    db.session.commit()

    return (
        jsonify(
            {
                "message": f"Added '{prod.name}' to live website catalogue.",
                "product": prod.to_dict(),
            }
        ),
        201,
    )


@cms_bp.patch("/admin/cms/products/<int:product_id>")
@role_required("admin")
def update_product(product_id: int):
    prod = db.session.get(Product, product_id)
    if not prod:
        return jsonify({"error": "Product not found."}), 404

    data = request.get_json(silent=True) or {}

    if "name" in data:
        name = clean_str(data.get("name"))
        if not name:
            return jsonify({"error": "Product name cannot be empty."}), 400
        prod.name = name

    if "slug" in data and clean_str(data.get("slug")):
        prod.slug = make_unique_slug(clean_str(data.get("slug")), exclude_id=prod.id)

    if "category" in data:
        cat = clean_str(data.get("category")).lower()
        if cat not in VALID_PRODUCT_CATEGORIES:
            return jsonify({"error": "Category must be 'domestic' or 'commercial'."}), 400
        prod.category = cat

    for field in [
        "brand",
        "badge",
        "description",
        "capacity_lph",
        "storage_capacity",
        "warranty_summary",
        "image_url",
    ]:
        if field in data:
            val = clean_str(data.get(field))
            if field == "brand":
                prod.brand = val or "Empee Aqua"
            else:
                setattr(prod, field, val or None)

    if "purification_tech" in data or "purification_stages" in data:
        raw_tech = data.get(
            "purification_tech", data.get("purification_stages")
        )
        prod.purification_stages = clean_str(raw_tech) or None

    if "price" in data:
        price, err = parse_optional_price(data.get("price"))
        if err:
            return jsonify({"error": err}), 400
        prod.price = price

    if "mrp" in data:
        mrp, err = parse_optional_price(data.get("mrp"))
        if err:
            return jsonify({"error": err}), 400
        prod.mrp = mrp

    bundle = build_specs_bundle_from_payload(data, existing=prod.get_specs_bundle())
    prod.specs_json = json.dumps(bundle)
    prod.short_description = bundle.get("waterEligibility")

    if "features" in data and isinstance(data.get("features"), list):
        prod.features_json = json.dumps(normalize_str_list(data["features"]))

    if "is_active" in data:
        prod.is_active = bool(data.get("is_active"))

    if "is_featured" in data:
        prod.is_featured = bool(data.get("is_featured"))

    if "sort_order" in data and data.get("sort_order") not in (None, ""):
        try:
            prod.sort_order = int(data.get("sort_order"))
        except (TypeError, ValueError):
            return jsonify({"error": "Sort order must be a whole number."}), 400

    db.session.commit()

    return (
        jsonify(
            {
                "message": f"Updated '{prod.name}' on live website.",
                "product": prod.to_dict(),
            }
        ),
        200,
    )


@cms_bp.post("/admin/cms/products/<int:product_id>/image")
@role_required("admin")
def upload_product_image(product_id: int):
    prod = db.session.get(Product, product_id)
    if not prod:
        return jsonify({"error": "Product not found."}), 404

    safe_name, raw_bytes, err = extract_uploaded_file(
        "image", ALLOWED_IMAGE_EXTENSIONS, MAX_IMAGE_BYTES
    )
    if err:
        return jsonify({"error": err}), 400

    _, ext = os.path.splitext(safe_name)
    upload_dir = get_product_upload_dir()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    stored_name = f"prod_{prod.id}_{stamp}{ext.lower()}"
    full_path = os.path.join(upload_dir, stored_name)

    with open(full_path, "wb") as fp:
        fp.write(raw_bytes)

    old_filename = prod.image_filename
    prod.image_filename = stored_name
    db.session.commit()

    if old_filename and old_filename != stored_name:
        safe_delete_file(upload_dir, old_filename)

    return (
        jsonify(
            {
                "message": f"Uploaded product photo for '{prod.name}'.",
                "product": prod.to_dict(),
            }
        ),
        200,
    )


@cms_bp.route(
    "/admin/cms/products/<int:product_id>/image/delete", methods=["POST"]
)
@cms_bp.route("/admin/cms/products/<int:product_id>/image", methods=["DELETE"])
@role_required("admin")
def remove_product_image(product_id: int):
    prod = db.session.get(Product, product_id)
    if not prod:
        return jsonify({"error": "Product not found."}), 404

    old_filename = prod.image_filename
    prod.image_filename = None
    prod.image_url = None
    db.session.commit()
    safe_delete_file(get_product_upload_dir(), old_filename)

    return (
        jsonify(
            {
                "message": f"Removed image for '{prod.name}'.",
                "product": prod.to_dict(),
            }
        ),
        200,
    )


@cms_bp.post("/admin/cms/products/<int:product_id>/spec-sheet")
@role_required("admin")
def upload_product_spec_sheet(product_id: int):
    prod = db.session.get(Product, product_id)
    if not prod:
        return jsonify({"error": "Product not found."}), 404

    safe_name, raw_bytes, err = extract_uploaded_file(
        "spec_sheet", ALLOWED_SPEC_EXTENSIONS, MAX_SPEC_BYTES
    )
    if err:
        return jsonify({"error": err}), 400

    upload_dir = get_specs_upload_dir()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    stored_name = f"spec_{prod.id}_{stamp}_{safe_name}"
    full_path = os.path.join(upload_dir, stored_name)