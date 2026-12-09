from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity

from ..extensions import db
from ..models import Payment, ServiceRequest, User
from ..utils.auth_decorators import role_required
from .public import clean_str

technician_bp = Blueprint("technician", __name__, url_prefix="/api/technician")

ALLOWED_TECH_STATUSES = {"assigned", "in_progress", "completed"}
ALLOWED_PAYMENT_METHODS = {"upi", "cash", "razorpay", "bank_transfer"}


def serialize_tech_job(ticket: ServiceRequest) -> dict:
    data = ticket.to_dict()
    data["customer_number"] = (
        ticket.customer.customer_number if ticket.customer else None
    )

    paid_payment = next((p for p in ticket.payments if p.status == "paid"), None)
    if paid_payment:
        data["payment_status"] = "paid"
        data["payment_method"] = paid_payment.method
        data["paid_amount"] = float(paid_payment.amount)
    elif ticket.service_charge is not None and float(ticket.service_charge) > 0:
        data["payment_status"] = "pending"
        data["payment_method"] = None
        data["paid_amount"] = 0.0
    else:
        data["payment_status"] = "not_billed"
        data["payment_method"] = None
        data["paid_amount"] = 0.0

    return data


@technician_bp.get("/jobs")
@role_required("technician")
def list_assigned_jobs():
    tech_id = int(get_jwt_identity())
    tech = db.session.get(User, tech_id)
    if not tech or not tech.is_active:
        return jsonify({"error": "Technician account not found."}), 404

    jobs = (
        ServiceRequest.query.filter_by(assigned_technician_id=tech.id)
        .order_by(ServiceRequest.created_at.desc())
        .all()
    )

    today_utc = datetime.now(timezone.utc).date()
    assigned_count = sum(1 for j in jobs if j.status == "assigned")
    in_progress_count = sum(1 for j in jobs if j.status == "in_progress")
    completed_count = sum(1 for j in jobs if j.status == "completed")

    collected_today = 0.0
    for job in jobs:
        for payment in job.payments:
            if (
                payment.status == "paid"
                and payment.collected_by_staff_id == tech.id
                and payment.paid_at
                and payment.paid_at.date() == today_utc
            ):
                collected_today += float(payment.amount)

    return (
        jsonify(
            {
                "technician": tech.to_dict(),
                "stats": {
                    "assigned": assigned_count,
                    "in_progress": in_progress_count,
                    "completed": completed_count,
                    "collected_today": collected_today,
                },
                "jobs": [serialize_tech_job(j) for j in jobs],
            }
        ),
        200,
    )


@technician_bp.patch("/jobs/<int:ticket_id>")
@role_required("technician")
def update_assigned_job(ticket_id: int):
    tech_id = int(get_jwt_identity())
    ticket = db.session.get(ServiceRequest, ticket_id)

    if not ticket:
        return jsonify({"error": "Job not found."}), 404
    if ticket.assigned_technician_id != tech_id:
        return jsonify({"error": "This job is not assigned to you."}), 403

    data = request.get_json(silent=True) or {}

    if "status" in data:
        next_status = clean_str(data.get("status")).lower()
        if next_status not in ALLOWED_TECH_STATUSES:
            return jsonify({"error": "Invalid job status."}), 400
        ticket.status = next_status
        if next_status == "completed":
            ticket.completed_at = datetime.now(timezone.utc)

    if "spares_used" in data:
        ticket.spares_used = clean_str(data.get("spares_used")) or None

    if "technician_notes" in data:
        ticket.technician_notes = clean_str(data.get("technician_notes")) or None

    if "service_charge" in data:
        raw_charge = data.get("service_charge")
        if raw_charge in (None, ""):
            ticket.service_charge = None
        else:
            try:
                charge = Decimal(str(raw_charge)).quantize(Decimal("0.01"))
                if charge < 0:
                    return jsonify({"error": "Service charge cannot be negative."}), 400
                ticket.service_charge = charge
            except (InvalidOperation, ValueError):
                return jsonify({"error": "Invalid service charge amount."}), 400

    if data.get("payment_collected"):
        method = clean_str(data.get("payment_method")).lower() or "upi"
        if method not in ALLOWED_PAYMENT_METHODS:
            return jsonify({"error": "Invalid payment method."}), 400

        if ticket.service_charge is None or ticket.service_charge <= 0:
            return (
                jsonify(
                    {
                        "error": "Enter a service charge greater than 0 to record payment."
                    }
                ),
                400,
            )

        existing_paid = next((p for p in ticket.payments if p.status == "paid"), None)
        if existing_paid:
            existing_paid.amount = ticket.service_charge
            existing_paid.method = method
            existing_paid.paid_at = datetime.now(timezone.utc)
        else:
            payment = Payment(
                service_request_id=ticket.id,
                amount=ticket.service_charge,
                method=method,
                status="paid",
                collected_by_staff_id=tech_id,
                paid_at=datetime.now(timezone.utc),
            )
            db.session.add(payment)

    db.session.commit()

    return (
        jsonify(
            {
                "message": "Job updated successfully.",
                "job": serialize_tech_job(ticket),
            }
        ),
        200,
    )