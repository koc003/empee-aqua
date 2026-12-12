import json
import os
import secrets
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation

from flask import Blueprint, current_app, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename

from ..extensions import db
from ..models import Customer, CustomerUnit, Quotation, QuoteRequest, SiteSetting
from ..utils.auth_decorators import role_required
from ..utils.ro_defaults import add_months
from .public import clean_str, generate_unique_ref, parse_iso_date

quotations_bp = Blueprint("quotations", __name__, url_prefix="/api")

ALLOWED_PO_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp"}
MAX_PO_FILE_BYTES = 10 * 1024 * 1024  # 10 MB
VALID_QUOTATION_STATUSES = {
    "draft",
    "sent",
    "po_received",
    "approved",
    "completed",
    "rejected",
}


def get_po_upload_dir() -> str:
    upload_dir = os.path.abspath(
        os.path.join(current_app.root_path, "..", "uploads", "pos")
    )
    os.makedirs(upload_dir, exist_ok=True)
    return upload_dir


def parse_line_items(
    raw_items,
) -> tuple[list[dict] | None, Decimal, Decimal, Decimal, str | None]:
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        return (
            None,
            Decimal("0"),
            Decimal("0"),
            Decimal("0"),
            "Add at least one quotation line item.",
        )

    cleaned_items = []
    subtotal = Decimal("0.00")
    tax_total = Decimal("0.00")

    for idx, row in enumerate(raw_items, start=1):
        if not isinstance(row, dict):
            return (
                None,
                Decimal("0"),
                Decimal("0"),
                Decimal("0"),
                f"Invalid item at row {idx}.",
            )

        description = clean_str(row.get("description"))
        if not description:
            return (
                None,
                Decimal("0"),
                Decimal("0"),
                Decimal("0"),
                f"Description is required for line item #{idx}.",
            )

        try:
            qty = Decimal(str(row.get("qty", 1)))
            unit_price = Decimal(str(row.get("unit_price", 0)))
            gst_percent = Decimal(str(row.get("gst_percent", 18)))
            if qty <= 0 or unit_price < 0 or gst_percent < 0 or gst_percent > 100:
                return (
                    None,
                    Decimal("0"),
                    Decimal("0"),
                    Decimal("0"),
                    f"Invalid quantity, rate, or GST % on line item #{idx}.",
                )
        except (InvalidOperation, ValueError):
            return (
                None,
                Decimal("0"),
                Decimal("0"),
                Decimal("0"),
                f"Numeric error on line item #{idx}.",
            )

        line_base = (qty * unit_price).quantize(Decimal("0.01"))
        line_tax = (line_base * gst_percent / Decimal("100")).quantize(Decimal("0.01"))
        line_total = (line_base + line_tax).quantize(Decimal("0.01"))

        subtotal += line_base
        tax_total += line_tax

        cleaned_items.append(
            {
                "description": description,
                "hsn_sac": clean_str(row.get("hsn_sac")) or "842121",
                "qty": float(qty),
                "unit_price": float(unit_price.quantize(Decimal("0.01"))),
                "gst_percent": float(gst_percent),
                "line_subtotal": float(line_base),
                "line_tax": float(line_tax),
                "line_total": float(line_total),
            }
        )

    grand_total = (subtotal + tax_total).quantize(Decimal("0.01"))
    return cleaned_items, subtotal, tax_total, grand_total, None


@quotations_bp.post("/admin/quote-requests/<int:quote_request_id>/quotations")
@role_required("admin")
def create_official_quotation(quote_request_id: int):
    quote_req = db.session.get(QuoteRequest, quote_request_id)
    if not quote_req:
        return jsonify({"error": "Quote request not found."}), 404

    data = request.get_json(silent=True) or {}

    items, subtotal, tax_amount, grand_total, items_err = parse_line_items(
        data.get("items")
    )
    if items_err:
        return jsonify({"error": items_err}), 400

    valid_until, date_err = parse_iso_date(data.get("valid_until"))
    if date_err:
        return jsonify({"error": date_err}), 400
    if not valid_until:
        valid_until = add_months(date.today(), 1)

    linked_customer = Customer.query.filter_by(phone=quote_req.phone).first()

    token = secrets.token_urlsafe(24)
    while Quotation.query.filter_by(access_token=token).first():
        token = secrets.token_urlsafe(24)

    quotation = Quotation(
        quote_request_id=quote_req.id,
        customer_id=linked_customer.id if linked_customer else None,
        quote_number=generate_unique_ref("EA-Q", Quotation, "quote_number"),
        access_token=token,
        items_json=json.dumps(items),
        subtotal=subtotal,
        tax_amount=tax_amount,
        grand_total=grand_total,
        valid_until=valid_until,
        payment_terms=clean_str(data.get("payment_terms"))
        or "50% advance along with PO, 40% before dispatch, 10% after commissioning.",
        delivery_terms=clean_str(data.get("delivery_terms"))
        or "7–14 working days from PO & advance confirmation. Installation & commissioning included.",
        admin_notes=clean_str(data.get("admin_notes")) or None,
        status="sent",
    )

    if quote_req.status in ("new", "contacted"):
        quote_req.status = "quoted"

    db.session.add(quotation)
    db.session.commit()

    return (
        jsonify(
            {
                "message": f"Official quotation {quotation.quote_number} published.",
                "quotation": quotation.to_dict(),
                "quote_request": quote_req.to_dict(include_quotations=True),
            }
        ),
        201,
    )


@quotations_bp.patch("/admin/quotations/<int:quotation_id>")
@role_required("admin")
def update_official_quotation(quotation_id: int):
    quotation = db.session.get(Quotation, quotation_id)
    if not quotation:
        return jsonify({"error": "Quotation not found."}), 404

    quote_req = quotation.quote_request
    data = request.get_json(silent=True) or {}

    if "status" in data:
        next_status = clean_str(data.get("status")).lower()
        if next_status not in VALID_QUOTATION_STATUSES:
            return jsonify({"error": "Invalid quotation status."}), 400
        quotation.status = next_status
        if next_status == "completed" and quote_req:
            quote_req.status = "converted"
        elif next_status == "rejected" and quote_req:
            quote_req.status = "closed"

    if "admin_notes" in data:
        quotation.admin_notes = clean_str(data.get("admin_notes")) or None

    registered_unit = None
    if data.get("convert_to_unit") and quote_req:
        customer = (
            db.session.get(Customer, quotation.customer_id)
            if quotation.customer_id
            else Customer.query.filter_by(phone=quote_req.phone).first()
        )
        if not customer:
            customer = Customer(
                full_name=quote_req.company_name or quote_req.full_name,
                phone=quote_req.phone,
                email=quote_req.email,
                address=quote_req.address or quote_req.city,
                city=quote_req.city,
                notes=f"Created from Commercial Quote {quotation.quote_number}"
                + (f" (GSTIN: {quote_req.gstin})" if quote_req.gstin else ""),
            )
            db.session.add(customer)
            db.session.flush()

        quotation.customer_id = customer.id
        model_label = clean_str(data.get("model_name")) or (
            f"{quote_req.required_lph} {quote_req.product_name}".strip()
            if quote_req.required_lph and quote_req.product_name
            else quote_req.product_name or "Commercial RO Plant"
        )

        registered_unit = CustomerUnit(
            customer_id=customer.id,
            category="commercial"
            if quote_req.customer_type == "commercial"
            else "domestic",
            brand="Empee Aqua",
            model_name=model_label,
            installation_address=quote_req.address or quote_req.city,
            install_date=date.today(),
            amc_status="none",
            status="active",
        )
        db.session.add(registered_unit)
        quotation.status = "completed"
        quote_req.status = "converted"

    db.session.commit()

    return (
        jsonify(
            {
                "message": (
                    f"Quotation {quotation.quote_number} completed & RO unit registered."
                    if registered_unit
                    else f"Quotation {quotation.quote_number} updated."
                ),
                "quotation": quotation.to_dict(),
                "registered_unit": (
                    registered_unit.to_dict(include_components=True)
                    if registered_unit
                    else None
                ),
            }
        ),
        200,
    )


@quotations_bp.get("/quotations/<string:token>")
def get_quotation_by_token(token: str):
    quotation = Quotation.query.filter_by(access_token=token).first()
    if not quotation:
        return jsonify({"error": "Quotation link is invalid or not found."}), 404

    quote_req = quotation.quote_request
    settings = SiteSetting.query.order_by(SiteSetting.id.asc()).first()

    if settings:
        location_parts = [p for p in [settings.address, settings.city, settings.state, settings.pincode] if p]
        company_info = {
            "name": settings.business_name,
            "location": ", ".join(location_parts) or "Hosur, Tamil Nadu, India",
            "tagline": settings.tagline,
            "phone": settings.phone,
            "email": settings.email,
            "gstin": settings.gstin,
            "policy_note": "Commercial plants carry direct manufacturer warranty per individual spare/component (no AMC).",
        }
    else:
        company_info = {
            "name": "Empee Aqua Water Treatment",
            "location": "Hosur, Tamil Nadu, India",
            "tagline": "Domestic & Commercial RO Systems • Sales, Installation & Service",
            "phone": None,
            "email": None,
            "gstin": None,
            "policy_note": "Commercial plants carry direct manufacturer warranty per individual spare/component (no AMC).",
        }

    return (
        jsonify(
            {
                "quotation": quotation.to_dict(),
                "quote_request": (
                    quote_req.to_dict(include_quotations=False) if quote_req else None
                ),
                "company": company_info,
            }
        ),
        200,
    )


@quotations_bp.post("/quotations/<string:token>/po")
def submit_purchase_order(token: str):
    quotation = Quotation.query.filter_by(access_token=token).first()
    if not quotation:
        return jsonify({"error": "Quotation not found."}), 404

    if quotation.status in ("completed", "rejected"):
        return (
            jsonify(
                {
                    "error": f"This quotation is already {quotation.status} and cannot accept a new PO."
                }
            ),
            400,
        )

    if request.content_type and "multipart/form-data" in request.content_type:
        po_number = clean_str(request.form.get("po_number"))
        po_date_raw = request.form.get("po_date")
        client_remarks = clean_str(request.form.get("client_remarks")) or None
        uploaded_file = request.files.get("po_file")
    else:
        data = request.get_json(silent=True) or {}
        po_number = clean_str(data.get("po_number"))
        po_date_raw = data.get("po_date")
        client_remarks = clean_str(data.get("client_remarks")) or None
        uploaded_file = None

    if not po_number:
        return jsonify({"error": "Purchase Order (PO) Number is required."}), 400

    po_date, date_err = parse_iso_date(po_date_raw)
    if date_err:
        return jsonify({"error": date_err}), 400

    if uploaded_file and uploaded_file.filename:
        safe_name = secure_filename(uploaded_file.filename)
        _, ext = os.path.splitext(safe_name)
        ext = ext.lower()
        if ext not in ALLOWED_PO_EXTENSIONS:
            return (
                jsonify(
                    {
                        "error": "Unsupported file type. Please upload a PDF, PNG, JPG, or WEBP document."
                    }
                ),
                400,
            )

        file_bytes = uploaded_file.read()
        if len(file_bytes) > MAX_PO_FILE_BYTES:
            return jsonify({"error": "PO file exceeds the 10 MB size limit."}), 400
        if len(file_bytes) == 0:
            return jsonify({"error": "Uploaded PO file is empty."}), 400

        upload_dir = get_po_upload_dir()
        stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
        stored_name = f"{quotation.quote_number}_{stamp}_{safe_name}"
        full_path = os.path.join(upload_dir, stored_name)

        with open(full_path, "wb") as fp:
            fp.write(file_bytes)

        quotation.po_file_name = safe_name
        quotation.po_file_path = stored_name

    quotation.po_number = po_number
    quotation.po_date = po_date or date.today()
    quotation.client_remarks = client_remarks
    quotation.status = "po_received"

    if quotation.quote_request and quotation.quote_request.status not in (
        "converted",
        "closed",
    ):
        quotation.quote_request.status = "po_received"

    db.session.commit()

    return (
        jsonify(
            {
                "message": f"Purchase Order #{po_number} submitted successfully.",
                "quotation": quotation.to_dict(),
            }
        ),
        200,
    )


@quotations_bp.get("/quotations/<string:token>/po-file")
def view_or_download_po_file(token: str):
    quotation = Quotation.query.filter_by(access_token=token).first()
    if not quotation or not quotation.po_file_path:
        return jsonify({"error": "No PO document uploaded for this quotation."}), 404

    upload_dir = get_po_upload_dir()
    stored_filename = os.path.basename(quotation.po_file_path)
    full_path = os.path.join(upload_dir, stored_filename)
    if not os.path.isfile(full_path):
        return jsonify({"error": "PO file could not be located on server."}), 404

    as_download = request.args.get("download") == "1"
    return send_from_directory(
        upload_dir,
        stored_filename,
        as_attachment=as_download,
        download_name=quotation.po_file_name or stored_filename,
    )