import json
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from sqlalchemy import func, or_

from ..extensions import db
from ..models import (
    Booking,
    ContactEnquiry,
    Customer,
    CustomerUnit,
    Payment,
    QuoteRequest,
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
from ..utils.spare_sync import (
    apply_replaced_spares_to_ticket,
    resolve_custom_spares_snapshots,
)
from .public import clean_str, normalize_phone, parse_iso_date

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")

VALID_TICKET_STATUSES = {"pending", "assigned", "in_progress", "completed", "cancelled"}
VALID_BOOKING_STATUSES = {"pending", "confirmed", "installed", "cancelled"}
VALID_QUOTE_STATUSES = {
    "new",
    "contacted",
    "quoted",
    "po_received",
    "converted",
    "closed",
}
VALID_CONTACT_STATUSES = {"unread", "replied", "resolved"}
VALID_PAYMENT_METHODS = {"razorpay", "upi", "cash", "bank_transfer"}
VALID_COMPONENT_TYPES = {
    "pre_filter",
    "filter",
    "membrane",
    "pump",
    "electrical",
    "commercial_spare",
    "accessory",
}


def parse_decimal(raw_value) -> tuple[Decimal | None, str | None]:
    if raw_value in (None, ""):
        return None, None
    try:
        amount = Decimal(str(raw_value))
        if amount < 0:
            return None, "Amount cannot be negative."
        return amount.quantize(Decimal("0.01")), None
    except (InvalidOperation, ValueError):
        return None, "Invalid numeric amount."


def serialize_admin_ticket(ticket: ServiceRequest) -> dict:
    data = ticket.to_dict()
    data["assigned_technician_name"] = (
        ticket.assigned_technician.full_name if ticket.assigned_technician else None
    )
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


def build_unit_components_from_custom_spares(
    unit: CustomerUnit, custom_spares: list[dict], install_dt: date
) -> list[dict]:
    """
    Converts a booking's custom spare list into UnitComponent rows so a custom-built
    RO unit tracks ONLY those limited requested spares.
    """
    rows = []
    for sp in custom_spares:
        comp_type = sp.get("component_type") or "accessory"
        w_months = int(sp.get("default_warranty_months") or 0)
        w_provider = sp.get("warranty_provider") or (
            "empee_aqua" if w_months > 0 else "none"
        )
        w_end = add_months(install_dt, w_months) if w_months > 0 else None

        due_months = sp.get("default_due_months")
        if comp_type == "pre_filter":
            if (
                "yarn" in sp.get("name", "").lower()
                or "aquaguard" in sp.get("name", "").lower()
            ):
                unit.pre_filter_type = "yarn_special"
            else:
                unit.pre_filter_type = "normal_spun"
            unit.pre_filter_last_changed = install_dt
            next_due = None
        elif due_months and int(due_months) > 0:
            next_due = add_months(install_dt, int(due_months))
        else:
            next_due = None

        rows.append(
            {
                "component_name": sp["name"],
                "component_type": comp_type,
                "manufacturer": unit.brand or "Empee Aqua",
                "installed_date": install_dt,
                "warranty_months": w_months,
                "warranty_end": w_end,
                "warranty_provider": w_provider,
                "unit_cost": sp.get("default_cost"),
                "next_due_date": next_due,
                "notes": "Custom build configuration",
            }
        )
    return rows


@admin_bp.get("/overview")
@role_required("admin")
def get_admin_overview():
    total_customers = db.session.query(func.count(Customer.id)).scalar() or 0
    active_units = (
        db.session.query(func.count(CustomerUnit.id))
        .filter(CustomerUnit.status == "active")
        .scalar()
        or 0
    )
    open_tickets = (
        db.session.query(func.count(ServiceRequest.id))
        .filter(ServiceRequest.status.notin_(["completed", "cancelled"]))
        .scalar()
        or 0
    )
    pending_bookings = (
        db.session.query(func.count(Booking.id))
        .filter(Booking.status == "pending")
        .scalar()
        or 0
    )
    new_quotes = (
        db.session.query(func.count(QuoteRequest.id))
        .filter(QuoteRequest.status == "new")
        .scalar()
        or 0
    )
    unread_enquiries = (
        db.session.query(func.count(ContactEnquiry.id))
        .filter(ContactEnquiry.status == "unread")
        .scalar()
        or 0
    )
    total_revenue_raw = (
        db.session.query(func.coalesce(func.sum(Payment.amount), 0))
        .filter(Payment.status == "paid")
        .scalar()
    )

    technicians = (
        User.query.filter_by(role="technician", is_active=True)
        .order_by(User.full_name.asc())
        .all()
    )
    tickets = (
        ServiceRequest.query.order_by(ServiceRequest.created_at.desc())
        .limit(100)
        .all()
    )
    bookings = Booking.query.order_by(Booking.created_at.desc()).limit(100).all()
    quotes = QuoteRequest.query.order_by(QuoteRequest.created_at.desc()).limit(100).all()
    enquiries = (
        ContactEnquiry.query.order_by(ContactEnquiry.created_at.desc())
        .limit(100)
        .all()
    )
    customers = Customer.query.order_by(Customer.created_at.desc()).limit(100).all()
    spares_catalog = (
        SpareCatalogItem.query.filter_by(is_active=True)
        .order_by(SpareCatalogItem.name.asc())
        .all()
    )

    return (
        jsonify(
            {
                "stats": {
                    "total_customers": total_customers,
                    "active_units": active_units,
                    "open_tickets": open_tickets,
                    "pending_bookings": pending_bookings,
                    "new_quotes": new_quotes,
                    "unread_enquiries": unread_enquiries,
                    "collected_revenue": float(total_revenue_raw or 0),
                },
                "technicians": [tech.to_dict() for tech in technicians],
                "spares_catalog": [s.to_dict() for s in spares_catalog],
                "service_requests": [serialize_admin_ticket(t) for t in tickets],
                "bookings": [b.to_dict() for b in bookings],
                "quote_requests": [
                    q.to_dict(include_quotations=True) for q in quotes
                ],
                "contact_enquiries": [e.to_dict() for e in enquiries],
                "customers": [c.to_dict(include_units=True) for c in customers],
            }
        ),
        200,
    )


@admin_bp.get("/customers/<int:customer_id>")
@role_required("admin")
def get_customer_detail(customer_id: int):
    customer = db.session.get(Customer, customer_id)
    if not customer:
        return jsonify({"error": "Customer not found."}), 404

    tickets = (
        ServiceRequest.query.filter(
            or_(
                ServiceRequest.customer_id == customer.id,
                ServiceRequest.contact_phone == customer.phone,
            )
        )
        .order_by(ServiceRequest.created_at.desc())
        .all()
    )

    bookings = (
        Booking.query.filter(
            or_(Booking.customer_id == customer.id, Booking.phone == customer.phone)
        )
        .order_by(Booking.created_at.desc())
        .all()
    )

    quote_requests = (
        QuoteRequest.query.filter_by(phone=customer.phone)
        .order_by(QuoteRequest.created_at.desc())
        .all()
    )

    today = date.today()
    open_tickets = [
        t for t in tickets if t.status not in ("completed", "cancelled")
    ]
    pending_bookings = [
        b for b in bookings if b.status in ("pending", "confirmed")
    ]
    overdue_units = [
        u
        for u in customer.units
        if u.status == "active"
        and u.category == "domestic"
        and u.next_service_due
        and u.next_service_due <= today
    ]

    return (
        jsonify(
            {
                "customer": customer.to_dict(include_units=True),
                "service_requests": [serialize_admin_ticket(t) for t in tickets],
                "bookings": [b.to_dict() for b in bookings],
                "quote_requests": [
                    q.to_dict(include_quotations=True) for q in quote_requests
                ],
                "pending_summary": {
                    "open_tickets": len(open_tickets),
                    "pending_bookings": len(pending_bookings),
                    "overdue_services": len(overdue_units),
                },
            }
        ),
        200,
    )


@admin_bp.patch("/service-requests/<int:ticket_id>")
@role_required("admin")
def update_service_request(ticket_id: int):
    ticket = db.session.get(ServiceRequest, ticket_id)
    if not ticket:
        return jsonify({"error": "Service request not found."}), 404

    data = request.get_json(silent=True) or {}
    admin_user_id = int(get_jwt_identity())

    if "assigned_technician_id" in data:
        tech_id_raw = data.get("assigned_technician_id")
        if tech_id_raw in (None, ""):
            ticket.assigned_technician_id = None
        else:
            try:
                tech_id = int(tech_id_raw)
            except (TypeError, ValueError):
                return jsonify({"error": "Invalid technician ID."}), 400

            tech = User.query.filter_by(
                id=tech_id, role="technician", is_active=True
            ).first()
            if not tech:
                return jsonify({"error": "Selected technician not found."}), 404

            ticket.assigned_technician_id = tech.id
            if ticket.status == "pending" and "status" not in data:
                ticket.status = "assigned"

    if "status" in data:
        next_status = clean_str(data.get("status")).lower()
        if next_status not in VALID_TICKET_STATUSES:
            return jsonify({"error": "Invalid service ticket status."}), 400
        ticket.status = next_status
        if next_status == "completed" and not ticket.completed_at:
            ticket.completed_at = datetime.now(timezone.utc)

    if "spares_used" in data:
        ticket.spares_used = clean_str(data.get("spares_used")) or None

    if "technician_notes" in data:
        ticket.technician_notes = clean_str(data.get("technician_notes")) or None

    if "service_charge" in data:
        charge, err = parse_decimal(data.get("service_charge"))
        if err:
            return jsonify({"error": err}), 400
        ticket.service_charge = charge

    raw_spare_ids = data.get("replaced_spare_ids")
    if isinstance(raw_spare_ids, list) and len(raw_spare_ids) > 0:
        apply_replaced_spares_to_ticket(ticket, raw_spare_ids)

    if data.get("mark_paid"):
        method = clean_str(data.get("payment_method")).lower() or "upi"
        if method not in VALID_PAYMENT_METHODS:
            return jsonify({"error": "Invalid payment method."}), 400

        amount = ticket.service_charge
        if amount is None or amount <= 0:
            return (
                jsonify(
                    {"error": "Enter a positive service charge before marking as paid."}
                ),
                400,
            )

        existing_paid = next((p for p in ticket.payments if p.status == "paid"), None)
        if existing_paid:
            existing_paid.amount = amount
            existing_paid.method = method
            existing_paid.paid_at = datetime.now(timezone.utc)
        else:
            payment = Payment(
                service_request_id=ticket.id,
                amount=amount,
                method=method,
                status="paid",
                collected_by_staff_id=admin_user_id,
                paid_at=datetime.now(timezone.utc),
            )
            db.session.add(payment)

    db.session.commit()

    return (
        jsonify(
            {
                "message": "Service request updated successfully.",
                "service_request": serialize_admin_ticket(ticket),
            }
        ),
        200,
    )


@admin_bp.patch("/bookings/<int:booking_id>")
@role_required("admin")
def update_booking(booking_id: int):
    booking = db.session.get(Booking, booking_id)
    if not booking:
        return jsonify({"error": "Booking not found."}), 404

    data = request.get_json(silent=True) or {}

    if "status" in data:
        next_status = clean_str(data.get("status")).lower()
        if next_status not in VALID_BOOKING_STATUSES:
            return jsonify({"error": "Invalid booking status."}), 400
        booking.status = next_status

    if "quoted_price" in data:
        price, err = parse_decimal(data.get("quoted_price"))
        if err:
            return jsonify({"error": err}), 400
        booking.quoted_price = price

    if "notes" in data:
        booking.notes = clean_str(data.get("notes")) or None

    if "custom_spare_ids" in data:
        snapshots = resolve_custom_spares_snapshots(data.get("custom_spare_ids"))
        booking.custom_spares_json = json.dumps(snapshots) if snapshots else None

    if "assigned_technician_id" in data:
        tech_id_raw = data.get("assigned_technician_id")
        if tech_id_raw in (None, ""):
            booking.assigned_technician_id = None
        else:
            try:
                tech_id = int(tech_id_raw)
            except (TypeError, ValueError):
                return jsonify({"error": "Invalid technician ID."}), 400

            tech = User.query.filter_by(
                id=tech_id, role="technician", is_active=True
            ).first()
            if not tech:
                return jsonify({"error": "Selected technician not found."}), 404

            booking.assigned_technician_id = tech.id
            if booking.status == "pending" and "status" not in data:
                booking.status = "confirmed"

    if "technician_notes" in data:
        booking.technician_notes = clean_str(data.get("technician_notes")) or None

    registered_unit = None
    if booking.status == "installed" and data.get("register_unit"):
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
        if booking.has_old_ro_exchange:
            raw_replaced_id = data.get("replaced_unit_id")
            old_unit = None
            if raw_replaced_id:
                old_unit = CustomerUnit.query.filter_by(
                    id=int(raw_replaced_id), customer_id=customer.id
                ).first()
            elif booking.old_ro_details:
                old_text = booking.old_ro_details.lower()
                for unit in customer.units:
                    if unit.status == "active" and unit.model_name.lower() in old_text:
                        old_unit = unit
                        break

            if old_unit:
                old_unit.status = "exchanged"
                replaced_unit_id = old_unit.id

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

        custom_spares = booking.get_custom_spares()
        component_rows = (
            build_unit_components_from_custom_spares(
                registered_unit, custom_spares, today
            )
            if custom_spares
            else build_default_domestic_components(registered_unit, today)
        )

        for row in component_rows:
            db.session.add(UnitComponent(unit_id=registered_unit.id, **row))
        db.session.flush()
        db.session.refresh(registered_unit)
        recalculate_unit_schedules(registered_unit)

    db.session.commit()

    return (
        jsonify(
            {
                "message": "Booking updated successfully.",
                "booking": booking.to_dict(),
                "registered_unit": (
                    registered_unit.to_dict(include_components=True)
                    if registered_unit
                    else None
                ),
            }
        ),
        200,
    )


@admin_bp.patch("/quotes/<int:quote_id>")
@role_required("admin")
def update_quote_request(quote_id: int):
    quote = db.session.get(QuoteRequest, quote_id)
    if not quote:
        return jsonify({"error": "Quotation request not found."}), 404

    data = request.get_json(silent=True) or {}
    next_status = clean_str(data.get("status")).lower()
    if next_status not in VALID_QUOTE_STATUSES:
        return jsonify({"error": "Invalid quote status."}), 400

    quote.status = next_status
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Quotation status updated.",
                "quote_request": quote.to_dict(include_quotations=True),
            }
        ),
        200,
    )


@admin_bp.patch("/contact/<int:enquiry_id>")
@role_required("admin")
def update_contact_enquiry(enquiry_id: int):
    enquiry = db.session.get(ContactEnquiry, enquiry_id)
    if not enquiry:
        return jsonify({"error": "Enquiry not found."}), 404

    data = request.get_json(silent=True) or {}
    next_status = clean_str(data.get("status")).lower()
    if next_status not in VALID_CONTACT_STATUSES:
        return jsonify({"error": "Invalid enquiry status."}), 400

    enquiry.status = next_status
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Enquiry status updated.",
                "enquiry": enquiry.to_dict(),
            }
        ),
        200,
    )


@admin_bp.get("/customers")
@role_required("admin")
def search_customers():
    query_text = clean_str(request.args.get("q"))
    query = Customer.query

    if query_text:
        pattern = f"%{query_text}%"
        query = query.filter(
            or_(
                Customer.customer_number.ilike(pattern),
                Customer.full_name.ilike(pattern),
                Customer.phone.ilike(pattern),
                Customer.city.ilike(pattern),
            )
        )

    customers = query.order_by(Customer.created_at.desc()).limit(100).all()
    return (
        jsonify({"customers": [c.to_dict(include_units=True) for c in customers]}),
        200,
    )


@admin_bp.post("/customers")
@role_required("admin")
def create_customer():
    data = request.get_json(silent=True) or {}

    full_name = clean_str(data.get("full_name"))
    phone = normalize_phone(data.get("phone"))
    address = clean_str(data.get("address"))
    city = clean_str(data.get("city"))
    customer_number = clean_str(data.get("customer_number")) or None

    if not full_name or not phone or not address or not city:
        return (
            jsonify(
                {
                    "error": "Full name, valid 10-digit phone, address, and city are required."
                }
            ),
            400,
        )

    if customer_number and Customer.query.filter_by(customer_number=customer_number).first():
        return jsonify({"error": "A customer with this Customer Number already exists."}), 409

    customer = Customer(
        customer_number=customer_number,
        full_name=full_name,
        phone=phone,
        alternate_phone=normalize_phone(data.get("alternate_phone")),
        email=clean_str(data.get("email")).lower() or None,
        address=address,
        city=city,
        notes=clean_str(data.get("notes")) or None,
    )

    db.session.add(customer)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Customer added to register.",
                "customer": customer.to_dict(include_units=True),
            }
        ),
        201,
    )


@admin_bp.post("/customers/<int:customer_id>/units")
@role_required("admin")
def add_customer_unit(customer_id: int):
    customer = db.session.get(Customer, customer_id)
    if not customer:
        return jsonify({"error": "Customer not found."}), 404

    data = request.get_json(silent=True) or {}

    category = clean_str(data.get("category")).lower() or "domestic"
    if category not in {"domestic", "commercial"}:
        return jsonify({"error": "Category must be 'domestic' or 'commercial'."}), 400

    model_name = clean_str(data.get("model_name"))
    if not model_name:
        return jsonify({"error": "Model name is required."}), 400

    install_date, err1 = parse_iso_date(data.get("install_date"))
    warranty_end, err2 = parse_iso_date(data.get("warranty_end"))
    amc_expiry, err3 = parse_iso_date(data.get("amc_expiry"))
    if err1 or err2 or err3:
        return jsonify({"error": err1 or err2 or err3}), 400

    effective_install = install_date or date.today()
    is_new_unit = bool(data.get("is_new_unit", True))
    auto_populate_spares = bool(data.get("auto_populate_spares", True))

    if category == "commercial":
        amc_status = "none"
        amc_expiry = None
        household_members = None
        pre_filter_type = "normal_spun"
        pre_filter_last_changed = None
    else:
        amc_status = clean_str(data.get("amc_status")).lower()
        if not amc_status:
            amc_status = "active" if is_new_unit else "none"
        if amc_status not in {"none", "active", "expired"}:
            return jsonify({"error": "Invalid AMC status."}), 400

        if amc_status == "active" and not amc_expiry:
            amc_expiry = add_months(effective_install, DOMESTIC_NEW_UNIT_AMC_MONTHS)
        if not warranty_end and is_new_unit:
            warranty_end = add_months(effective_install, DOMESTIC_NEW_UNIT_AMC_MONTHS)

        raw_members = data.get("household_members")
        household_members = None
        if raw_members not in (None, ""):
            try:
                household_members = int(raw_members)
            except (TypeError, ValueError):
                return jsonify({"error": "Household members must be a number."}), 400

        pre_filter_type = clean_str(data.get("pre_filter_type")).lower() or "normal_spun"
        if pre_filter_type not in {"normal_spun", "yarn_special"}:
            pre_filter_type = "normal_spun"
        pre_filter_last_changed = effective_install

    replaced_unit_id = None
    if data.get("replaced_unit_id"):
        old_unit = CustomerUnit.query.filter_by(
            id=int(data["replaced_unit_id"]), customer_id=customer.id
        ).first()
        if not old_unit:
            return jsonify({"error": "Replaced unit not found on this customer."}), 404
        old_unit.status = "exchanged"
        replaced_unit_id = old_unit.id

    unit = CustomerUnit(
        customer_id=customer.id,
        category=category,
        brand=clean_str(data.get("brand")) or "Empee Aqua",
        model_name=model_name,
        serial_number=clean_str(data.get("serial_number")) or None,
        installation_address=clean_str(data.get("installation_address")) or None,
        install_date=effective_install,
        warranty_end=warranty_end,
        amc_status=amc_status,
        amc_expiry=amc_expiry,
        household_members=household_members,
        pre_filter_type=pre_filter_type,
        pre_filter_last_changed=pre_filter_last_changed,
        status="active",
        replaced_unit_id=replaced_unit_id,
    )

    db.session.add(unit)
    db.session.flush()

    if category == "domestic" and auto_populate_spares:
        for row in build_default_domestic_components(unit, effective_install):
            if not is_new_unit:
                row["warranty_months"] = 0
                row["warranty_end"] = None
                row["warranty_provider"] = "none"
                row["notes"] = "Existing/older unit — no AMC or warranty"
            db.session.add(UnitComponent(unit_id=unit.id, **row))
        db.session.flush()
        db.session.refresh(unit)
        recalculate_unit_schedules(unit)

    db.session.commit()

    return (
        jsonify(
            {
                "message": "RO unit added to customer account.",
                "unit": unit.to_dict(include_components=True),
            }
        ),
        201,
    )


@admin_bp.patch("/units/<int:unit_id>")
@role_required("admin")
def update_customer_unit(unit_id: int):
    unit = db.session.get(CustomerUnit, unit_id)
    if not unit:
        return jsonify({"error": "RO unit not found."}), 404

    data = request.get_json(silent=True) or {}

    if "installation_address" in data:
        unit.installation_address = clean_str(data.get("installation_address")) or None

    if "status" in data:
        st = clean_str(data.get("status")).lower()
        if st not in {"active", "exchanged", "retired"}:
            return jsonify({"error": "Invalid unit status."}), 400
        unit.status = st

    if unit.category == "domestic":
        if "amc_status" in data:
            amc_st = clean_str(data.get("amc_status")).lower()
            if amc_st not in {"none", "active", "expired"}:
                return jsonify({"error": "Invalid AMC status."}), 400
            unit.amc_status = amc_st

        if "amc_expiry" in data:
            dt, err = parse_iso_date(data.get("amc_expiry"))
            if err:
                return jsonify({"error": err}), 400
            unit.amc_expiry = dt

        if "household_members" in data:
            raw_m = data.get("household_members")
            if raw_m in (None, ""):
                unit.household_members = None
            else:
                try:
                    members = int(raw_m)
                    if members < 1 or members > 25:
                        return jsonify({"error": "Members must be between 1 and 25."}), 400
                    unit.household_members = members
                except (TypeError, ValueError):
                    return jsonify({"error": "Invalid household members count."}), 400

        if "pre_filter_type" in data:
            pf = clean_str(data.get("pre_filter_type")).lower()
            if pf not in {"normal_spun", "yarn_special"}:
                return jsonify({"error": "Invalid pre-filter type."}), 400
            unit.pre_filter_type = pf

        if "pre_filter_last_changed" in data:
            dt, err = parse_iso_date(data.get("pre_filter_last_changed"))
            if err:
                return jsonify({"error": err}), 400
            unit.pre_filter_last_changed = dt

        recalculate_unit_schedules(unit)

    db.session.commit()

    return (
        jsonify(
            {
                "message": "Unit details updated.",
                "unit": unit.to_dict(include_components=True),
            }
        ),
        200,
    )


@admin_bp.post("/units/<int:unit_id>/components")
@role_required("admin")
def add_unit_component(unit_id: int):
    unit = db.session.get(CustomerUnit, unit_id)
    if not unit:
        return jsonify({"error": "RO unit not found."}), 404

    data = request.get_json(silent=True) or {}

    component_name = clean_str(data.get("component_name"))
    if not component_name:
        return jsonify({"error": "Spare / component name is required."}), 400

    default_type = "commercial_spare" if unit.category == "commercial" else "filter"
    component_type = clean_str(data.get("component_type")).lower() or default_type
    if component_type not in VALID_COMPONENT_TYPES:
        return jsonify({"error": "Invalid component type."}), 400

    installed_date, err1 = parse_iso_date(data.get("installed_date"))
    next_due_date, err2 = parse_iso_date(data.get("next_due_date"))
    if err1 or err2:
        return jsonify({"error": err1 or err2}), 400

    effective_install = installed_date or date.today()

    try:
        warranty_months = int(data.get("warranty_months") or 0)
        if warranty_months < 0:
            return jsonify({"error": "Warranty months cannot be negative."}), 400
    except (TypeError, ValueError):
        return jsonify({"error": "Warranty months must be a whole number."}), 400

    warranty_end = (
        add_months(effective_install, warranty_months) if warranty_months > 0 else None
    )

    default_provider = (
        "manufacturer"
        if unit.category == "commercial" and warranty_months > 0
        else ("empee_aqua" if warranty_months > 0 else "none")
    )
    warranty_provider = (
        clean_str(data.get("warranty_provider")).lower() or default_provider
    )

    unit_cost, cost_err = parse_decimal(data.get("unit_cost"))
    if cost_err:
        return jsonify({"error": cost_err}), 400

    comp = UnitComponent(
        unit_id=unit.id,
        component_name=component_name,
        component_type=component_type,
        manufacturer=clean_str(data.get("manufacturer")) or None,
        serial_number=clean_str(data.get("serial_number")) or None,
        installed_date=effective_install,
        warranty_months=warranty_months,
        warranty_end=warranty_end,
        warranty_provider=warranty_provider,
        unit_cost=unit_cost,
        next_due_date=next_due_date,
        notes=clean_str(data.get("notes")) or None,
    )

    db.session.add(comp)
    db.session.flush()
    db.session.refresh(unit)
    recalculate_unit_schedules(unit)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Spare added to RO unit.",
                "component": comp.to_dict(),
                "unit": unit.to_dict(include_components=True),
            }
        ),
        201,
    )


@admin_bp.patch("/components/<int:component_id>")
@role_required("admin")
def update_or_replace_component(component_id: int):
    comp = db.session.get(UnitComponent, component_id)
    if not comp:
        return jsonify({"error": "Component not found."}), 404

    unit = comp.unit
    data = request.get_json(silent=True) or {}

    if "installed_date" in data:
        dt, err = parse_iso_date(data.get("installed_date"))
        if err:
            return jsonify({"error": err}), 400
        comp.installed_date = dt or date.today()
    elif data.get("replace_now"):
        comp.installed_date = date.today()

    if "warranty_months" in data:
        try:
            wm = int(data.get("warranty_months") or 0)
            if wm < 0:
                return jsonify({"error": "Warranty months cannot be negative."}), 400
            comp.warranty_months = wm
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid warranty months."}), 400

    if "warranty_provider" in data:
        comp.warranty_provider = clean_str(data.get("warranty_provider")).lower() or "none"

    if "manufacturer" in data:
        comp.manufacturer = clean_str(data.get("manufacturer")) or None

    if "notes" in data:
        comp.notes = clean_str(data.get("notes")) or None

    if comp.installed_date and comp.warranty_months > 0:
        comp.warranty_end = add_months(comp.installed_date, comp.warranty_months)
    else:
        comp.warranty_end = None

    if "next_due_date" in data:
        nd, err = parse_iso_date(data.get("next_due_date"))
        if err:
            return jsonify({"error": err}), 400
        comp.next_due_date = nd
    elif data.get("replace_now") or "installed_date" in data:
        if comp.component_type == "pre_filter" and unit.category == "domestic":
            unit.pre_filter_last_changed = comp.installed_date
        elif comp.component_type == "filter" and comp.installed_date:
            comp.next_due_date = add_months(comp.installed_date, 12)

    recalculate_unit_schedules(unit)
    db.session.commit()

    return (
        jsonify(
            {
                "message": f"Updated {comp.component_name}.",
                "component": comp.to_dict(),
                "unit": unit.to_dict(include_components=True),
            }
        ),
        200,
    )