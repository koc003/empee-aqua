from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation, ROUND_DOWN

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from sqlalchemy import func

from ..extensions import db
from ..models import (
    Booking,
    Customer,
    CustomerUnit,
    EmiInstallment,
    EmiPlan,
    Payment,
    ProductEmiOffer,
    ServiceRequest,
)
from ..utils.auth_decorators import role_required
from ..utils.ro_defaults import add_months
from .admin import serialize_admin_ticket
from .public import clean_str, parse_iso_date

billing_bp = Blueprint("billing", __name__, url_prefix="/api/admin")

VALID_PAYMENT_METHODS = {"upi", "cash", "bank_transfer", "razorpay"}


def parse_money(raw_value) -> tuple[Decimal | None, str | None]:
    if raw_value in (None, ""):
        return None, None
    try:
        val = Decimal(str(raw_value))
        if val < 0:
            return None, "Amount cannot be negative."
        return val.quantize(Decimal("0.01")), None
    except (InvalidOperation, ValueError):
        return None, "Invalid numeric amount."


def serialize_booking_payment(booking: Booking, emi_map: dict[int, int]) -> dict:
    data = booking.to_dict()
    paid_sum = sum(
        float(p.amount) for p in booking.payments if p.status == "paid"
    )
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
    data["emi_plan_id"] = emi_map.get(booking.id)
    return data


@billing_bp.get("/payments/overview")
@role_required("admin")
def get_payments_overview():
    tickets = (
        ServiceRequest.query.order_by(ServiceRequest.created_at.desc())
        .limit(120)
        .all()
    )
    service_bills = [serialize_admin_ticket(t) for t in tickets]

    plans = EmiPlan.query.order_by(EmiPlan.created_at.desc()).limit(100).all()
    emi_by_booking = {p.booking_id: p.id for p in plans if p.booking_id}

    bookings = Booking.query.order_by(Booking.created_at.desc()).limit(100).all()
    booking_bills = [
        serialize_booking_payment(b, emi_by_booking) for b in bookings
    ]

    offers = ProductEmiOffer.query.order_by(ProductEmiOffer.product_id.asc()).all()
    customers = Customer.query.order_by(Customer.full_name.asc()).limit(200).all()

    total_collected_raw = (
        db.session.query(func.coalesce(func.sum(Payment.amount), 0))
        .filter(Payment.status == "paid")
        .scalar()
    )

    pending_service_bills = [
        t for t in service_bills if t["payment_status"] == "pending"
    ]
    pending_service_amount = sum(
        float(t["service_charge"] or 0) for t in pending_service_bills
    )

    today = date.today()
    pending_emi_amount = 0.0
    overdue_emi_count = 0
    for plan in plans:
        if plan.status != "active":
            continue
        for inst in plan.installments:
            if inst.status == "pending":
                pending_emi_amount += float(inst.amount)
                if inst.due_date and inst.due_date < today:
                    overdue_emi_count += 1

    # Exclude bookings already governed by an EMI plan from direct booking pending sum
    pending_booking_amount = sum(
        float(b["balance_due"] or 0)
        for b in booking_bills
        if b["status"] != "cancelled"
        and not b["emi_plan_id"]
        and b["balance_due"]
        and b["balance_due"] > 0
    )

    return (
        jsonify(
            {
                "summary": {
                    "total_collected": round(float(total_collected_raw or 0), 2),
                    "pending_service_amount": round(pending_service_amount, 2),
                    "pending_service_count": len(pending_service_bills),
                    "pending_booking_amount": round(pending_booking_amount, 2),
                    "pending_emi_amount": round(pending_emi_amount, 2),
                    "overdue_emi_count": overdue_emi_count,
                },
                "service_bills": service_bills,
                "booking_bills": booking_bills,
                "emi_plans": [p.to_dict(include_customer=True) for p in plans],
                "emi_offers": [o.to_dict() for o in offers],
                "customers": [
                    {
                        "id": c.id,
                        "customer_number": c.customer_number,
                        "full_name": c.full_name,
                        "phone": c.phone,
                        "units": [
                            {
                                "id": u.id,
                                "model_name": u.model_name,
                                "category": u.category,
                                "status": u.status,
                            }
                            for u in c.units
                        ],
                    }
                    for c in customers
                ],
            }
        ),
        200,
    )


@billing_bp.post("/bookings/<int:booking_id>/payments")
@role_required("admin")
def record_booking_payment(booking_id: int):
    booking = db.session.get(Booking, booking_id)
    if not booking:
        return jsonify({"error": "Booking not found."}), 404

    data = request.get_json(silent=True) or {}
    amount, err = parse_money(data.get("amount"))
    if err or amount is None or amount <= 0:
        return jsonify({"error": err or "Payment amount must be greater than 0."}), 400

    method = clean_str(data.get("payment_method")).lower() or "upi"
    if method not in VALID_PAYMENT_METHODS:
        return jsonify({"error": "Invalid payment method."}), 400

    if "quoted_price" in data and data.get("quoted_price") not in (None, ""):
        q_price, q_err = parse_money(data.get("quoted_price"))
        if q_err:
            return jsonify({"error": q_err}), 400
        booking.quoted_price = q_price
    elif booking.quoted_price is None:
        booking.quoted_price = amount

    admin_id = int(get_jwt_identity())
    payment = Payment(
        booking_id=booking.id,
        amount=amount,
        method=method,
        status="paid",
        collected_by_staff_id=admin_id,
        notes=clean_str(data.get("notes")) or f"Booking payment for {booking.booking_ref}",
        paid_at=datetime.now(timezone.utc),
    )
    db.session.add(payment)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Booking payment recorded.",
                "payment": payment.to_dict(),
            }
        ),
        201,
    )


@billing_bp.post("/emi-plans")
@role_required("admin")
def create_emi_plan():
    data = request.get_json(silent=True) or {}
    admin_id = int(get_jwt_identity())

    booking = None
    if data.get("booking_id"):
        booking = db.session.get(Booking, int(data["booking_id"]))
        if not booking:
            return jsonify({"error": "Linked booking not found."}), 404

    customer = None
    if data.get("customer_id"):
        customer = db.session.get(Customer, int(data["customer_id"]))
    elif booking:
        if booking.customer_id:
            customer = db.session.get(Customer, booking.customer_id)
        else:
            customer = Customer.query.filter_by(phone=booking.phone).first()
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

    if not customer:
        return jsonify({"error": "A valid customer or booking is required."}), 400

    unit_id = None
    if data.get("unit_id"):
        unit = CustomerUnit.query.filter_by(
            id=int(data["unit_id"]), customer_id=customer.id
        ).first()
        if not unit:
            return jsonify({"error": "Selected RO unit does not belong to this customer."}), 404
        unit_id = unit.id

    product_name = clean_str(data.get("product_name")) or (
        booking.product_name if booking else ""
    )
    if not product_name:
        return jsonify({"error": "Product / model name is required."}), 400

    total_amount, err1 = parse_money(data.get("total_amount"))
    down_payment, err2 = parse_money(data.get("down_payment") or 0)
    if err1 or err2 or total_amount is None or total_amount <= 0:
        return jsonify({"error": err1 or err2 or "Total amount must be greater than 0."}), 400

    down_payment = down_payment or Decimal("0.00")
    if down_payment >= total_amount:
        return (
            jsonify(
                {"error": "Down payment must be less than total amount for an EMI plan."}
            ),
            400,
        )

    try:
        installment_count = int(data.get("installment_count") or 0)
        if installment_count < 1 or installment_count > 36:
            return jsonify({"error": "Installment count must be between 1 and 36."}), 400
    except (TypeError, ValueError):
        return jsonify({"error": "Installment count must be a whole number."}), 400

    first_due_date, date_err = parse_iso_date(data.get("first_due_date"))
    if date_err:
        return jsonify({"error": date_err}), 400
    first_due = first_due_date or add_months(date.today(), 1)

    financed = (total_amount - down_payment).quantize(Decimal("0.01"))
    offer_label = clean_str(data.get("offer_label")) or "0% Seasonal EMI Offer"

    plan = EmiPlan(
        customer_id=customer.id,
        unit_id=unit_id,
        booking_id=booking.id if booking else None,
        product_name=product_name,
        offer_label=offer_label,
        total_amount=total_amount,
        down_payment=down_payment,
        financed_amount=financed,
        installment_count=installment_count,
        status="active",
        notes=clean_str(data.get("notes")) or None,
    )
    db.session.add(plan)
    db.session.flush()

    if booking and booking.quoted_price is None:
        booking.quoted_price = total_amount

    # 0% interest exact split (remainder applied to final installment)
    base_inst = (financed / installment_count).quantize(
        Decimal("0.01"), rounding=ROUND_DOWN
    )
    for idx in range(installment_count):
        if idx == installment_count - 1:
            inst_amount = financed - base_inst * (installment_count - 1)
        else:
            inst_amount = base_inst

        db.session.add(
            EmiInstallment(
                emi_plan_id=plan.id,
                installment_number=idx + 1,
                due_date=add_months(first_due, idx),
                amount=inst_amount,
                status="pending",
            )
        )

    # Optionally log down payment immediately in Payments ledger
    if down_payment > 0 and data.get("record_down_payment", True):
        dp_method = clean_str(data.get("down_payment_method")).lower() or "upi"
        if dp_method not in VALID_PAYMENT_METHODS:
            dp_method = "upi"
        db.session.add(
            Payment(
                booking_id=booking.id if booking else None,
                amount=down_payment,
                method=dp_method,
                status="paid",
                collected_by_staff_id=admin_id,
                notes=f"EMI down payment for {product_name} ({customer.full_name})",
                paid_at=datetime.now(timezone.utc),
            )
        )

    db.session.commit()

    return (
        jsonify(
            {
                "message": f"0% EMI plan created with {installment_count} monthly installments.",
                "emi_plan": plan.to_dict(include_customer=True),
            }
        ),
        201,
    )


@billing_bp.patch("/emi-installments/<int:installment_id>")
@role_required("admin")
def update_emi_installment(installment_id: int):
    inst = db.session.get(EmiInstallment, installment_id)
    if not inst:
        return jsonify({"error": "EMI installment not found."}), 404

    plan = inst.emi_plan
    data = request.get_json(silent=True) or {}
    admin_id = int(get_jwt_identity())

    # Optional custom override for amount, due_date, and notes
    amount_changed = False
    if "amount" in data and data.get("amount") not in (None, ""):
        if inst.status == "paid":
            return jsonify({"error": "Cannot modify amount of an already paid installment."}), 400
        new_amt, err = parse_money(data.get("amount"))
        if err or new_amt is None or new_amt <= 0:
            return jsonify({"error": err or "Installment amount must be greater than 0."}), 400
        inst.amount = new_amt
        amount_changed = True

    if "due_date" in data and data.get("due_date"):
        new_due, err = parse_iso_date(data.get("due_date"))
        if err:
            return jsonify({"error": err}), 400
        inst.due_date = new_due

    if "notes" in data:
        inst.notes = clean_str(data.get("notes")) or None

    if data.get("status") == "waived" and inst.status == "pending":
        inst.status = "waived"
        amount_changed = True

    if data.get("mark_paid"):
        if inst.status == "paid":
            return jsonify({"error": "Installment is already marked paid."}), 400

        method = clean_str(data.get("payment_method")).lower() or "upi"
        if method not in VALID_PAYMENT_METHODS:
            return jsonify({"error": "Invalid payment method."}), 400

        payment = Payment(
            booking_id=plan.booking_id,
            amount=inst.amount,
            method=method,
            status="paid",
            collected_by_staff_id=admin_id,
            notes=f"EMI #{inst.installment_number}/{plan.installment_count} — {plan.product_name}",
            paid_at=datetime.now(timezone.utc),
        )
        db.session.add(payment)
        db.session.flush()

        inst.status = "paid"
        inst.payment_method = method
        inst.paid_at = datetime.now(timezone.utc)
        inst.payment_id = payment.id
        inst.collected_by_staff_id = admin_id

    # Keep plan totals aligned if a custom installment override or waiver occurred
    if amount_changed:
        new_financed = sum(
            (i.amount for i in plan.installments if i.status != "waived"),
            Decimal("0.00"),
        )
        plan.financed_amount = new_financed
        plan.total_amount = (plan.down_payment + new_financed).quantize(Decimal("0.01"))

    # Auto-complete plan when no pending installments remain
    has_pending = any(i.status == "pending" for i in plan.installments)
    if not has_pending and plan.status == "active":
        plan.status = "completed"

    db.session.commit()

    return (
        jsonify(
            {
                "message": "Installment updated successfully.",
                "emi_plan": plan.to_dict(include_customer=True),
            }
        ),
        200,
    )


@billing_bp.put("/emi-offers")
@role_required("admin")
def upsert_emi_offer():
    data = request.get_json(silent=True) or {}

    product_id = clean_str(data.get("product_id"))
    product_name = clean_str(data.get("product_name"))
    if not product_id or not product_name:
        return jsonify({"error": "Product ID and product name are required."}), 400

    is_active = bool(data.get("is_active", False))
    season_label = clean_str(data.get("season_label")) or "0% Seasonal EMI Offer"

    try:
        max_months = int(data.get("max_months") or 6)
        if max_months < 2 or max_months > 24:
            return jsonify({"error": "Max EMI months must be between 2 and 24."}), 400
    except (TypeError, ValueError):
        return jsonify({"error": "Max months must be a whole number."}), 400

    min_dp, dp_err = parse_money(data.get("min_down_payment"))
    if dp_err:
        return jsonify({"error": dp_err}), 400

    offer = ProductEmiOffer.query.filter_by(product_id=product_id).first()
    if not offer:
        offer = ProductEmiOffer(product_id=product_id, product_name=product_name)
        db.session.add(offer)

    offer.product_name = product_name
    offer.is_active = is_active
    offer.season_label = season_label
    offer.max_months = max_months
    offer.min_down_payment = min_dp

    db.session.commit()

    return (
        jsonify(
            {
                "message": (
                    f"0% EMI offer activated for {product_name}."
                    if is_active
                    else f"0% EMI offer hidden for {product_name} (existing customer plans remain unaffected)."
                ),
                "emi_offer": offer.to_dict(),
            }
        ),
        200,
    )