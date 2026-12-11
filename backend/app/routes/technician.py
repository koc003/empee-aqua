from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity

from ..extensions import db
from ..models import (
    Booking,
    Customer,
    CustomerUnit,
    Payment,
    ServiceRequest,
    SpareCatalogItem,
    UnitComponent,
    User,
)
from ..utils.auth_decorators import role_required
from ..utils.ro_defaults import (
    DOMESTIC_NEW_UNIT_AMC_MONTHS,
    add_months,
    build_default_domestic_components,
    recalculate_unit_schedules,
)
from ..utils.spare_sync import apply_replaced_spares_to_ticket
from .public import clean_str

technician_bp = Blueprint("technician", __name__, url_prefix="/api/technician")

ALLOWED_TECH_STATUSES = {"assigned", "in_progress", "completed"}
ALLOWED_INSTALL_STATUSES = {"pending", "confirmed", "installed"}
ALLOWED_PAYMENT_METHODS = {"upi", "cash", "razorpay", "bank_transfer"}


def parse_money(raw_value) -> tuple[Decimal | None, str | None]:
    if raw_value in (None, ""):
        return None, None
    try:
        val = Decimal(str(raw_value)).quantize(Decimal("0.01"))
        if val < 0:
            return None, "Amount cannot be negative."
        return val, None
    except (InvalidOperation, ValueError):
        return None, "Invalid numeric amount."


def serialize_tech_job(ticket: ServiceRequest) -> dict:
    data = ticket.to_dict()
    data["customer_number"] = (
        ticket.customer.customer_number if ticket.customer else None
    )
    data["unit"] = (
        ticket.unit.to_dict(include_components=True) if ticket.unit else None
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


def serialize_tech_installation(booking: Booking) -> dict:
    data = booking.to_dict()
    paid_sum = sum(float(p.amount) for p in booking.payments if p.status == "paid")
    quoted = float(booking.quoted_price) if booking.quoted_price is not None else None
    balance = max(0.0, round(quoted - paid_sum, 2)) if quoted is not None else None

    if quoted is None:
        payment_status = "not_quoted"
    elif balance <= 0:
        payment_status = "paid"
    elif paid_sum > 0:
        payment_status = "partial"
    else:
        payment_status = "pending"

    data["paid_amount"] = round(paid_sum, 2)
    data["balance_due"] = balance
    data["payment_status"] = payment_status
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

    installations = (
        Booking.query.filter_by(assigned_technician_id=tech.id)
        .order_by(Booking.created_at.desc())
        .all()
    )

    spares_catalog = (
        SpareCatalogItem.query.filter_by(is_active=True)
        .order_by(SpareCatalogItem.name.asc())
        .all()
    )

    today_utc = datetime.now(timezone.utc).date()
    assigned_count = sum(1 for j in jobs if j.status == "assigned")
    in_progress_count = sum(1 for j in jobs if j.status == "in_progress")
    completed_count = sum(1 for j in jobs if j.status == "completed")
    pending_installs = sum(
        1 for b in installations if b.status in ("pending", "confirmed")
    )
    completed_installs = sum(1 for b in installations if b.status == "installed")

    staff_payments = Payment.query.filter_by(
        collected_by_staff_id=tech.id, status="paid"
    ).all()
    collected_today = sum(
        float(p.amount)
        for p in staff_payments
        if p.paid_at and p.paid_at.date() == today_utc
    )

    return (
        jsonify(
            {
                "technician": tech.to_dict(),
                "stats": {
                    "assigned": assigned_count,
                    "in_progress": in_progress_count,
                    "completed": completed_count,
                    "pending_installations": pending_installs,
                    "completed_installations": completed_installs,
                    "collected_today": round(collected_today, 2),
                },
                "spares_catalog": [s.to_dict() for s in spares_catalog],
                "jobs": [serialize_tech_job(j) for j in jobs],
                "installations": [
                    serialize_tech_installation(b) for b in installations
                ],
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
        charge, err = parse_money(data.get("service_charge"))
        if err:
            return jsonify({"error": err}), 400
        ticket.service_charge = charge

    # Sync selected replacement spares from the master catalog
    raw_spare_ids = data.get("replaced_spare_ids")
    if isinstance(raw_spare_ids, list) and len(raw_spare_ids) > 0:
        apply_replaced_spares_to_ticket(ticket, raw_spare_ids)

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
                notes=f"Service ticket {ticket.ticket_ref} collected on site",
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


@technician_bp.patch("/installations/<int:booking_id>")
@role_required("technician")
def update_assigned_installation(booking_id: int):
    tech_id = int(get_jwt_identity())
    booking = db.session.get(Booking, booking_id)

    if not booking:
        return jsonify({"error": "Installation booking not found."}), 404
    if booking.assigned_technician_id != tech_id:
        return jsonify({"error": "This installation is not assigned to you."}), 403

    data = request.get_json(silent=True) or {}
    was_already_installed = booking.status == "installed"

    if "status" in data:
        next_status = clean_str(data.get("status")).lower()
        if next_status not in ALLOWED_INSTALL_STATUSES:
            return jsonify({"error": "Invalid installation status."}), 400
        booking.status = next_status

    if "technician_notes" in data:
        booking.technician_notes = clean_str(data.get("technician_notes")) or None

    if "quoted_price" in data and data.get("quoted_price") not in (None, ""):
        price, err = parse_money(data.get("quoted_price"))
        if err:
            return jsonify({"error": err}), 400
        booking.quoted_price = price

    if data.get("payment_collected"):
        amount, amt_err = parse_money(data.get("collected_amount"))
        if amt_err or amount is None or amount <= 0:
            return (
                jsonify(
                    {
                        "error": amt_err
                        or "Enter a collected amount greater than 0 to record payment."
                    }
                ),
                400,
            )

        method = clean_str(data.get("payment_method")).lower() or "upi"
        if method not in ALLOWED_PAYMENT_METHODS:
            return jsonify({"error": "Invalid payment method."}), 400

        if booking.quoted_price is None:
            booking.quoted_price = amount

        payment = Payment(
            booking_id=booking.id,
            amount=amount,
            method=method,
            status="paid",
            collected_by_staff_id=tech_id,
            notes=f"Installation {booking.booking_ref} collected on site",
            paid_at=datetime.now(timezone.utc),
        )
        db.session.add(payment)

    registered_unit = None
    if booking.status == "installed" and not was_already_installed:
        customer = (
            db.session.get(Customer, booking.customer_id)
            if booking.customer_id
            else Customer.query.filter_by(phone=booking.phone).first()
        )
        if not customer:
            customer = Customer(
                full_name=booking.full_name,
                phone=booking.phone,
                address=booking.address,
                city=booking.city,
            )
            db.session.add(customer)
            db.session.flush()

        booking.customer_id = customer.id

        replaced_unit_id = None
        if booking.has_old_ro_exchange and booking.old_ro_details:
            old_text = booking.old_ro_details.lower()
            for unit in customer.units:
                if unit.status == "active" and unit.model_name.lower() in old_text:
                    unit.status = "exchanged"
                    replaced_unit_id = unit.id
                    break

        today = date.today()
        amc_end = add_months(today, DOMESTIC_NEW_UNIT_AMC_MONTHS)
        registered_unit = CustomerUnit(
            customer_id=customer.id,
            category="domestic",
            brand="Empee Aqua",
            model_name=booking.product_name,
            installation_address=f"{booking.address}, {booking.city}",
            install_date=today,
            warranty_end=amc_end,
            amc_status="active",
            amc_expiry=amc_end,
            household_members=4,
            pre_filter_type="normal_spun",
            pre_filter_last_changed=today,
            status="active",
            replaced_unit_id=replaced_unit_id,
        )
        db.session.add(registered_unit)
        db.session.flush()

        for row in build_default_domestic_components(registered_unit, today):
            db.session.add(UnitComponent(unit_id=registered_unit.id, **row))
        db.session.flush()
        db.session.refresh(registered_unit)
        recalculate_unit_schedules(registered_unit)

    db.session.commit()

    return (
        jsonify(
            {
                "message": (
                    "Installation marked completed and RO unit registered on customer profile."
                    if registered_unit
                    else "Installation updated successfully."
                ),
                "installation": serialize_tech_installation(booking),
            }
        ),
        200,
    )