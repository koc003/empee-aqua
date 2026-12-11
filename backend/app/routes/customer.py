from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from sqlalchemy import or_

from ..extensions import db
from ..models import (
    Booking,
    Customer,
    CustomerUnit,
    QuoteRequest,
    ServiceRequest,
    EmiPlan,
    User,
)
from ..utils.auth_decorators import role_required
from ..utils.ro_defaults import recalculate_unit_schedules
from .public import clean_str, generate_unique_ref, normalize_phone, parse_iso_date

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
        .limit(20)
        .all()
    )

    quote_requests = (
        QuoteRequest.query.filter_by(phone=customer.phone)
        .order_by(QuoteRequest.created_at.desc())
        .limit(20)
        .all()
    )

    emi_plans = (
        EmiPlan.query.filter_by(customer_id=customer.id)
        .order_by(EmiPlan.created_at.desc())
        .all()
    )
    serialized_tickets = [serialize_customer_ticket(t) for t in tickets]
    serialized_emis = [p.to_dict() for p in emi_plans]

    unpaid_service_bills = [
        t for t in serialized_tickets if t["payment_status"] == "pending"
    ]
    active_emis = [p for p in serialized_emis if p["status"] == "active"]

    payment_reminders = []
    for plan in active_emis:
        nxt = plan.get("next_due_installment")
        if nxt:
            payment_reminders.append(
                {
                    "kind": "emi",
                    "id": f"emi-{nxt['id']}",
                    "title": f"{plan['product_name']} — EMI {nxt['installment_number']}/{plan['installment_count']}",
                    "subtitle": plan.get("offer_label") or "0% EMI Plan",
                    "amount": nxt["amount"],
                    "due_date": nxt["due_date"],
                    "days_until_due": nxt["days_until_due"],
                }
            )

    for bill in unpaid_service_bills:
        payment_reminders.append(
            {
                "kind": "service",
                "id": f"sr-{bill['id']}",
                "title": f"Service Bill — {bill['ro_model_name']}",
                "subtitle": f"Ticket {bill['ticket_ref']}",
                "amount": float(bill["service_charge"] or 0),
                "due_date": bill.get("completed_at") or bill.get("created_at"),
                "days_until_due": 0,
            }
        )

    payment_summary = {
        "unpaid_service_count": len(unpaid_service_bills),
        "unpaid_service_total": round(
            sum(float(t["service_charge"] or 0) for t in unpaid_service_bills), 2
        ),
        "active_emi_count": len(active_emis),
        "total_emi_balance": round(
            sum(float(p["balance_remaining"]) for p in active_emis), 2
        ),
    }

    return (
        jsonify(
            {
                "user": user.to_dict(),
                "customer": customer.to_dict(),
                "units": [unit.to_dict(include_components=True) for unit in units],
                "service_requests": [serialize_customer_ticket(t) for t in tickets],
                "bookings": [booking.to_dict() for booking in bookings],
                "quote_requests": [
                    q.to_dict(include_quotations=True) for q in quote_requests
                ],
                "emi_plans": serialized_emis, "payment_reminders": payment_reminders,
                "payment_summary": payment_summary,
            }
        ),
        200,
    )


@customer_bp.patch("/profile")
@role_required("customer")
def update_customer_profile():
    user, customer = get_authenticated_customer()
    if not user or not customer:
        return jsonify({"error": "Customer profile not found."}), 404

    data = request.get_json(silent=True) or {}

    if "address" in data:
        address = clean_str(data.get("address"))
        if not address:
            return jsonify({"error": "Address cannot be empty."}), 400
        customer.address = address

    if "city" in data:
        city = clean_str(data.get("city"))
        if not city:
            return jsonify({"error": "City cannot be empty."}), 400
        customer.city = city

    if "alternate_phone" in data:
        raw_alt = clean_str(data.get("alternate_phone"))
        if not raw_alt:
            customer.alternate_phone = None
        else:
            alt_phone = normalize_phone(raw_alt)
            if not alt_phone:
                return (
                    jsonify({"error": "Alternate phone must be a valid 10-digit number."}),
                    400,
                )
            customer.alternate_phone = alt_phone

    if "email" in data:
        email = clean_str(data.get("email")).lower() or None
        if email and "@" not in email:
            return jsonify({"error": "Please enter a valid email address."}), 400
        customer.email = email

    db.session.commit()

    return (
        jsonify(
            {
                "message": "Profile updated successfully.",
                "customer": customer.to_dict(),
            }
        ),
        200,
    )


@customer_bp.patch("/units/<int:unit_id>/preferences")
@role_required("customer")
def update_unit_preferences(unit_id: int):
    user, customer = get_authenticated_customer()
    if not user or not customer:
        return jsonify({"error": "Customer profile not found."}), 404

    unit = CustomerUnit.query.filter_by(id=unit_id, customer_id=customer.id).first()
    if not unit:
        return jsonify({"error": "RO unit not found on your account."}), 404

    if unit.category != "domestic":
        return (
            jsonify(
                {
                    "error": "Household pre-filter settings apply only to domestic RO units."
                }
            ),
            400,
        )

    data = request.get_json(silent=True) or {}

    if "household_members" in data:
        raw_members = data.get("household_members")
        if raw_members in (None, ""):
            unit.household_members = None
        else:
            try:
                members = int(raw_members)
                if members < 1 or members > 25:
                    return (
                        jsonify({"error": "Household members must be between 1 and 25."}),
                        400,
                    )
                unit.household_members = members
            except (TypeError, ValueError):
                return jsonify({"error": "Household members must be a whole number."}), 400

    if "pre_filter_type" in data:
        pf_type = clean_str(data.get("pre_filter_type")).lower()
        if pf_type not in {"normal_spun", "yarn_special"}:
            return (
                jsonify(
                    {
                        "error": "Pre-filter type must be 'normal_spun' or 'yarn_special'."
                    }
                ),
                400,
            )
        unit.pre_filter_type = pf_type

    recalculate_unit_schedules(unit)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Pre-filter schedule updated.",
                "unit": unit.to_dict(include_components=True),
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