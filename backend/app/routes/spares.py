from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models import SpareCatalogItem
from ..utils.auth_decorators import role_required
from .public import clean_str

spares_bp = Blueprint("spares", __name__, url_prefix="/api")

VALID_CATEGORIES = {"domestic", "commercial", "both"}
VALID_COMPONENT_TYPES = {
    "pre_filter",
    "filter",
    "membrane",
    "pump",
    "electrical",
    "commercial_spare",
    "accessory",
}
VALID_WARRANTY_PROVIDERS = {"empee_aqua", "manufacturer", "none"}


def parse_optional_cost(raw_value) -> tuple[Decimal | None, str | None]:
    if raw_value in (None, ""):
        return None, None
    try:
        val = Decimal(str(raw_value)).quantize(Decimal("0.01"))
        if val < 0:
            return None, "Cost cannot be negative."
        return val, None
    except (InvalidOperation, ValueError):
        return None, "Invalid cost amount."


def parse_optional_int(raw_value, field_label: str) -> tuple[int | None, str | None]:
    if raw_value in (None, ""):
        return None, None
    try:
        val = int(raw_value)
        if val < 0:
            return None, f"{field_label} cannot be negative."
        return val, None
    except (TypeError, ValueError):
        return None, f"{field_label} must be a whole number."


@spares_bp.get("/spares")
@role_required("admin", "technician", "customer")
def list_spares_catalog():
    include_inactive = request.args.get("include_inactive") == "1"
    query = SpareCatalogItem.query
    if not include_inactive:
        query = query.filter_by(is_active=True)

    spares = query.order_by(SpareCatalogItem.name.asc()).all()
    return jsonify({"spares": [s.to_dict() for s in spares]}), 200


@spares_bp.post("/admin/spares")
@role_required("admin")
def create_spare_item():
    data = request.get_json(silent=True) or {}

    name = clean_str(data.get("name"))
    if not name:
        return jsonify({"error": "Spare part name is required."}), 400

    existing = SpareCatalogItem.query.filter(
        db.func.lower(SpareCatalogItem.name) == name.lower()
    ).first()
    if existing:
        if not existing.is_active:
            existing.is_active = True
            db.session.commit()
            return (
                jsonify(
                    {
                        "message": f"Re-activated existing spare '{existing.name}'.",
                        "spare": existing.to_dict(),
                    }
                ),
                200,
            )
        return jsonify({"error": "A spare with this name already exists."}), 409

    category = clean_str(data.get("category")).lower() or "both"
    if category not in VALID_CATEGORIES:
        return jsonify({"error": "Category must be domestic, commercial, or both."}), 400

    comp_type = clean_str(data.get("component_type")).lower() or "accessory"
    if comp_type not in VALID_COMPONENT_TYPES:
        return jsonify({"error": "Invalid spare type."}), 400

    w_months, err1 = parse_optional_int(
        data.get("default_warranty_months"), "Warranty months"
    )
    due_months, err2 = parse_optional_int(
        data.get("default_due_months"), "Service due months"
    )
    cost, err3 = parse_optional_cost(data.get("default_cost"))
    if err1 or err2 or err3:
        return jsonify({"error": err1 or err2 or err3}), 400

    w_months = w_months or 0
    default_provider = (
        "manufacturer"
        if category == "commercial" and w_months > 0
        else ("empee_aqua" if w_months > 0 else "none")
    )
    provider = clean_str(data.get("warranty_provider")).lower() or default_provider
    if provider not in VALID_WARRANTY_PROVIDERS:
        provider = default_provider

    item = SpareCatalogItem(
        name=name,
        category=category,
        component_type=comp_type,
        default_warranty_months=w_months,
        warranty_provider=provider,
        default_due_months=due_months,
        default_cost=cost,
        is_active=True,
    )
    db.session.add(item)
    db.session.commit()

    return (
        jsonify(
            {
                "message": f"Added '{item.name}' to spares catalog.",
                "spare": item.to_dict(),
            }
        ),
        201,
    )


@spares_bp.patch("/admin/spares/<int:spare_id>")
@role_required("admin")
def update_spare_item(spare_id: int):
    item = db.session.get(SpareCatalogItem, spare_id)
    if not item:
        return jsonify({"error": "Spare item not found."}), 404

    data = request.get_json(silent=True) or {}

    if "name" in data:
        new_name = clean_str(data.get("name"))
        if not new_name:
            return jsonify({"error": "Spare name cannot be empty."}), 400
        dup = SpareCatalogItem.query.filter(
            db.func.lower(SpareCatalogItem.name) == new_name.lower(),
            SpareCatalogItem.id != item.id,
        ).first()
        if dup:
            return jsonify({"error": "Another spare already uses this name."}), 409
        item.name = new_name

    if "category" in data:
        cat = clean_str(data.get("category")).lower()
        if cat not in VALID_CATEGORIES:
            return jsonify({"error": "Invalid category."}), 400
        item.category = cat

    if "component_type" in data:
        ct = clean_str(data.get("component_type")).lower()
        if ct not in VALID_COMPONENT_TYPES:
            return jsonify({"error": "Invalid spare type."}), 400
        item.component_type = ct

    if "default_warranty_months" in data:
        wm, err = parse_optional_int(
            data.get("default_warranty_months"), "Warranty months"
        )
        if err:
            return jsonify({"error": err}), 400
        item.default_warranty_months = wm or 0

    if "default_due_months" in data:
        dm, err = parse_optional_int(
            data.get("default_due_months"), "Service due months"
        )
        if err:
            return jsonify({"error": err}), 400
        item.default_due_months = dm

    if "default_cost" in data:
        cost, err = parse_optional_cost(data.get("default_cost"))
        if err:
            return jsonify({"error": err}), 400
        item.default_cost = cost

    if "warranty_provider" in data:
        wp = clean_str(data.get("warranty_provider")).lower()
        if wp in VALID_WARRANTY_PROVIDERS:
            item.warranty_provider = wp

    if "is_active" in data:
        item.is_active = bool(data.get("is_active"))

    db.session.commit()

    return (
        jsonify(
            {
                "message": f"Updated '{item.name}'.",
                "spare": item.to_dict(),
            }
        ),
        200,
    )