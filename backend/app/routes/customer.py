from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from sqlalchemy import or_

from ..extensions import db
from ..models import Booking, Customer, CustomerUnit, ServiceRequest, User
from ..utils.auth_decorators import role_required
from .public import clean_str, generate_unique_ref, parse_iso_date

customer_bp = Blueprint("customer", __name__, url_prefix="/api/customer")


def serialize_customer_ticket(ticket: ServiceRequest) -> dict:
    data = ticket.to_dict()
    data["assigned_technician_name"] = (
        ticket.assigned_technician.full_name if ticket.assigned_technician else None
    )

    paid_payment = next((p for p in ticket.payments if p.status == "paid"), None)
    if paid_payment:
        data["payment_status"] = "paid"
        data["payment_method"] = paid_payment.method
    elif ticket.service_charge and float(ticket.service_charge) > 0:
        data["payment_status"] = "pending"
        data["payment_method"] = None
    else:
        data["payment_status"] = "not_billed"
        data["payment_method"] = None

    return data


def get_authenticated_customer() -> tuple[User | None, Customer | None]:
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)
    if not user or not user.is_active:
        return None, None
    return user, user.customer_profile


@customer_bp.get("/dashboard")
@role_required("customer")
def get_customer_dashboard():
    user, customer = get_authenticated_customer()
    if not user or not customer:
        return jsonify({"error": "Customer profile not found."}), 404

    units = (
        CustomerUnit.query.filter_by(customer_id=customer.id)
        .order_by(CustomerUnit.status.asc(), CustomerUnit.created_at.desc())
        .all()
    )

    tickets = (
        ServiceRequest.query.filter_by(customer_id=customer.id)
        .order_by(ServiceRequest.created_at.desc())
        .all()
    )

    bookings = (
        Booking.query.filter(
            or_(Booking.customer_id == customer.id, Booking.phone == customer.phone)
        )
        .order_by(Booking.created_at.desc())
        .limit(10)
        .all()
    )

    return (
        jsonify(
            {
                "user": user.to_dict(),
                "customer": customer.to_dict(),
                "units": [unit.to_dict() for unit in units],
                "service_requests": [serialize_customer_ticket(t) for t in tickets],
                "bookings": [booking.to_dict() for booking in bookings],
            }
        ),
        200,
    )


@customer_bp.post("/service-requests")
@role_required("customer")
def create_customer_service_request():
    user, customer = get_authenticated_customer()
    if not user or not customer:
        return jsonify({"error": "Customer profile not found."}), 404

    data = request.get_json(silent=True) or {}

    service_type = clean_str(data.get("service_type"))
    issue_description = clean_str(data.get("issue_description"))
    if not service_type or not issue_description:
        return (
            jsonify({"error": "Service type and issue description are required."}),
            400,
        )

    preferred_date, date_err = parse_iso_date(data.get("preferred_date"))
    if date_err:
        return jsonify({"error": date_err}), 400

    unit_id_raw = data.get("unit_id")
    selected_unit = None

    if unit_id_raw not in (None, "", "other"):
        try:
            parsed_unit_id = int(unit_id_raw)
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid RO unit selected."}), 400

        selected_unit = CustomerUnit.query.filter_by(
            id=parsed_unit_id, customer_id=customer.id
        ).first()
        if not selected_unit:
            return jsonify({"error": "Selected RO unit was not found on your account."}), 404

    if selected_unit:
        unit_category = selected_unit.category
        ro_model_name = selected_unit.model_name
        service_address = (
            clean_str(data.get("address"))
            or selected_unit.installation_address
            or customer.address
        )
    else:
        unit_category = clean_str(data.get("unit_category")).lower() or "domestic"
        if unit_category not in {"domestic", "commercial"}:
            return jsonify({"error": "Unit category must be domestic or commercial."}), 400
        ro_model_name = clean_str(data.get("ro_model_name"))
        if not ro_model_name:
            return jsonify({"error": "Please enter the RO model name."}), 400
        service_address = clean_str(data.get("address")) or customer.address

    city = clean_str(data.get("city")) or customer.city

    ticket = ServiceRequest(
        ticket_ref=generate_unique_ref("EA-SR", ServiceRequest, "ticket_ref"),
        customer_id=customer.id,
        unit_id=selected_unit.id if selected_unit else None,
        is_guest=False,
        contact_name=customer.full_name,
        contact_phone=customer.phone,
        city=city,
        address=service_address,
        unit_category=unit_category,
        ro_model_name=ro_model_name,
        service_type=service_type,
        issue_description=issue_description,
        preferred_date=preferred_date,
        preferred_time=clean_str(data.get("preferred_time")) or None,
        status="pending",
    )

    db.session.add(ticket)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Service request raised successfully.",
                "service_request": serialize_customer_ticket(ticket),
            }
        ),
        201,
    )