import re
import secrets
from ..models import ProductEmiOffer
from datetime import date, datetime, timezone

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models import Booking, ContactEnquiry, QuoteRequest, ServiceRequest

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from ..extensions import db
from ..models import Booking, ContactEnquiry, QuoteRequest, ServiceRequest, User

public_bp = Blueprint("public", __name__, url_prefix="/api")

PHONE_RE = re.compile(r"^[0-9]{10}$")


def clean_str(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def normalize_phone(raw_value) -> str | None:
    digits = re.sub(r"\D", "", clean_str(raw_value))
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if PHONE_RE.match(digits):
        return digits
    return None


def parse_iso_date(raw_value) -> tuple[date | None, str | None]:
    text = clean_str(raw_value)
    if not text:
        return None, None
    try:
        return date.fromisoformat(text), None
    except ValueError:
        return None, "Invalid date format. Expected YYYY-MM-DD."


def generate_unique_ref(prefix: str, model, column_name: str) -> str:
    date_stamp = datetime.now(timezone.utc).strftime("%Y%m%d")
    for _ in range(8):
        suffix = f"{secrets.randbelow(9000) + 1000}"
        candidate = f"{prefix}-{date_stamp}-{suffix}"
        exists = db.session.query(model.id).filter(
            getattr(model, column_name) == candidate
        ).first()
        if not exists:
            return candidate
    # Fallback with longer hex suffix if extremely busy day
    return f"{prefix}-{date_stamp}-{secrets.token_hex(3).upper()}"


@public_bp.post("/bookings")
@jwt_required(optional=True)
def create_booking():
    data = request.get_json(silent=True) or {}

    product_name = clean_str(data.get("product_name"))
    full_name = clean_str(data.get("full_name"))
    phone = normalize_phone(data.get("phone"))
    city = clean_str(data.get("city"))
    address = clean_str(data.get("address"))

    if not product_name:
        return jsonify({"error": "Selected RO model is required."}), 400
    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if not phone:
        return jsonify({"error": "A valid 10-digit mobile number is required."}), 400
    if not city or not address:
        return jsonify({"error": "City and full installation address are required."}), 400

    preferred_date, date_err = parse_iso_date(data.get("preferred_date"))
    if date_err:
        return jsonify({"error": date_err}), 400

    customer_id = None
    identity = get_jwt_identity()
    if identity:
        user = db.session.get(User, int(identity))
        if user and user.customer_profile:
            customer_id = user.customer_profile.id

    has_old_ro_exchange = bool(data.get("has_old_ro_exchange", False))
    old_ro_details = clean_str(data.get("old_ro_details")) or None
    payment_preference = clean_str(data.get("payment_preference")) or "pay_on_installation"

    booking = Booking(
        booking_ref=generate_unique_ref("EA-BK", Booking, "booking_ref"),
        customer_id=customer_id,
        product_id=clean_str(data.get("product_id")) or None,
        product_name=product_name,
        full_name=full_name,
        phone=phone,
        city=city,
        address=address,
        preferred_date=preferred_date,
        preferred_time=clean_str(data.get("preferred_time")) or None,
        has_old_ro_exchange=has_old_ro_exchange,
        old_ro_details=old_ro_details if has_old_ro_exchange else None,
        payment_preference=payment_preference,
        notes=clean_str(data.get("notes")) or None,
        status="pending",
    )

    db.session.add(booking)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Booking request submitted successfully.",
                "booking": booking.to_dict(),
            }
        ),
        201,
    )

@public_bp.post("/service-requests/guest")
def create_guest_service_request():
    data = request.get_json(silent=True) or {}

    contact_name = clean_str(data.get("contact_name"))
    contact_phone = normalize_phone(data.get("contact_phone"))
    city = clean_str(data.get("city"))
    address = clean_str(data.get("address"))
    ro_model_name = clean_str(data.get("ro_model_name"))
    service_type = clean_str(data.get("service_type"))
    issue_description = clean_str(data.get("issue_description"))

    unit_category = clean_str(data.get("unit_category")).lower() or "domestic"
    if unit_category not in {"domestic", "commercial"}:
        return jsonify({"error": "Unit category must be 'domestic' or 'commercial'."}), 400

    if not contact_name:
        return jsonify({"error": "Full name is required."}), 400
    if not contact_phone:
        return jsonify({"error": "A valid 10-digit mobile number is required."}), 400
    if not city or not address:
        return jsonify({"error": "City and full service address are required."}), 400
    if not ro_model_name:
        return jsonify({"error": "RO brand / model name is required."}), 400
    if not service_type or not issue_description:
        return jsonify({"error": "Service type and issue description are required."}), 400

    preferred_date, date_err = parse_iso_date(data.get("preferred_date"))
    if date_err:
        return jsonify({"error": date_err}), 400

    approx_year_raw = clean_str(data.get("approx_install_year"))
    approx_install_year = None
    if approx_year_raw:
        try:
            approx_install_year = int(approx_year_raw)
            current_year = datetime.now(timezone.utc).year
            if approx_install_year < 2000 or approx_install_year > current_year + 1:
                return jsonify({"error": "Approximate installation year is out of range."}), 400
        except ValueError:
            return jsonify({"error": "Approximate installation year must be a number."}), 400

    service_request = ServiceRequest(
        ticket_ref=generate_unique_ref("EA-SR", ServiceRequest, "ticket_ref"),
        is_guest=True,
        contact_name=contact_name,
        contact_phone=contact_phone,
        city=city,
        address=address,
        unit_category=unit_category,
        ro_model_name=ro_model_name,
        approx_install_year=approx_install_year,
        service_type=service_type,
        issue_description=issue_description,
        preferred_date=preferred_date,
        preferred_time=clean_str(data.get("preferred_time")) or None,
        status="pending",
    )

    db.session.add(service_request)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Guest service request submitted successfully.",
                "service_request": service_request.to_dict(),
            }
        ),
        201,
    )


@public_bp.post("/quotes")
def create_quote_or_demo_request():
    data = request.get_json(silent=True) or {}

    request_kind = clean_str(data.get("request_kind")).lower() or "quote"
    if request_kind not in {"quote", "demo"}:
        return jsonify({"error": "request_kind must be 'quote' or 'demo'."}), 400

    customer_type = clean_str(data.get("customer_type")).lower() or "domestic"
    if customer_type not in {"domestic", "commercial"}:
        return jsonify({"error": "customer_type must be 'domestic' or 'commercial'."}), 400

    full_name = clean_str(data.get("full_name"))
    phone = normalize_phone(data.get("phone"))
    city = clean_str(data.get("city"))

    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if not phone:
        return jsonify({"error": "A valid 10-digit mobile number is required."}), 400
    if not city:
        return jsonify({"error": "City / area is required."}), 400

    preferred_date, date_err = parse_iso_date(data.get("preferred_date"))
    if date_err:
        return jsonify({"error": date_err}), 400

    prefix = "EA-DM" if request_kind == "demo" else "EA-QT"

    quote_request = QuoteRequest(
        reference_code=generate_unique_ref(prefix, QuoteRequest, "reference_code"),
        request_kind=request_kind,
        customer_type=customer_type,
        product_id=clean_str(data.get("product_id")) or None,
        product_name=clean_str(data.get("product_name")) or None,
        full_name=full_name,
        phone=phone,
        email=clean_str(data.get("email")) or None,
        company_name=clean_str(data.get("company_name")) or None,
        gstin=clean_str(data.get("gstin")).upper() or None,
        city=city,
        address=clean_str(data.get("address")) or None,
        water_source=clean_str(data.get("water_source")) or None,
        approx_tds=clean_str(data.get("approx_tds")) or None,
        required_lph=clean_str(data.get("required_lph")) or None,
        site_area=clean_str(data.get("site_area")) or None,
        budget_range=clean_str(data.get("budget_range")) or None,
        preferred_date=preferred_date,
        preferred_time=clean_str(data.get("preferred_time")) or None,
        notes=clean_str(data.get("notes")) or None,
        status="new",
    )

    db.session.add(quote_request)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Request submitted successfully.",
                "quote_request": quote_request.to_dict(),
            }
        ),
        201,
    )


@public_bp.post("/contact")
def create_contact_enquiry():
    data = request.get_json(silent=True) or {}

    full_name = clean_str(data.get("full_name"))
    phone = normalize_phone(data.get("phone"))
    topic = clean_str(data.get("topic")) or "General Enquiry"
    message = clean_str(data.get("message"))

    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if not phone:
        return jsonify({"error": "A valid 10-digit mobile number is required."}), 400
    if not message:
        return jsonify({"error": "Message is required."}), 400

    enquiry = ContactEnquiry(
        full_name=full_name,
        phone=phone,
        email=clean_str(data.get("email")) or None,
        topic=topic,
        message=message,
        status="unread",
    )

    db.session.add(enquiry)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Enquiry submitted successfully.",
                "enquiry": enquiry.to_dict(),
            }
        ),
        201,
    )

@public_bp.get("/emi-offers/active")
def get_active_emi_offers():
    offers = (
        ProductEmiOffer.query.filter_by(is_active=True)
        .order_by(ProductEmiOffer.product_id.asc())
        .all()
    )
    return jsonify({"emi_offers": [o.to_dict() for o in offers]}), 200