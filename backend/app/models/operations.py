from datetime import datetime, timezone

from ..extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class ServiceRequest(db.Model):
    """
    Unified service ticket table for both registered customers and guests.
    """

    __tablename__ = "service_requests"

    id = db.Column(db.Integer, primary_key=True)
    ticket_ref = db.Column(db.String(32), unique=True, index=True, nullable=False)

    # Linked registered customer & unit (nullable for guest requests)
    customer_id = db.Column(
        db.Integer, db.ForeignKey("customers.id"), index=True, nullable=True
    )
    unit_id = db.Column(
        db.Integer, db.ForeignKey("customer_units.id"), index=True, nullable=True
    )

    # Guest / snapshot contact & unit fields
    is_guest = db.Column(db.Boolean, nullable=False, default=False)
    contact_name = db.Column(db.String(120), nullable=False)
    contact_phone = db.Column(db.String(15), index=True, nullable=False)
    city = db.Column(db.String(80), nullable=False)
    address = db.Column(db.Text, nullable=False)
    unit_category = db.Column(db.String(20), nullable=False, default="domestic")
    ro_model_name = db.Column(db.String(150), nullable=False)
    approx_install_year = db.Column(db.Integer, nullable=True)

    # Issue & scheduling
    service_type = db.Column(db.String(80), nullable=False)
    issue_description = db.Column(db.Text, nullable=False)
    preferred_date = db.Column(db.Date, nullable=True)
    preferred_time = db.Column(db.String(40), nullable=True)

    # Workflow & technician tracking
    # "pending" | "assigned" | "in_progress" | "completed" | "cancelled"
    status = db.Column(db.String(25), nullable=False, default="pending", index=True)
    assigned_technician_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), index=True, nullable=True
    )
    spares_used = db.Column(db.Text, nullable=True)
    technician_notes = db.Column(db.Text, nullable=True)
    service_charge = db.Column(db.Numeric(10, 2), nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)

    customer = db.relationship("Customer", back_populates="service_requests")
    unit = db.relationship("CustomerUnit", back_populates="service_requests")
    assigned_technician = db.relationship(
        "User", foreign_keys=[assigned_technician_id]
    )
    payments = db.relationship(
        "Payment", back_populates="service_request", cascade="all, delete-orphan"
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "ticket_ref": self.ticket_ref,
            "is_guest": self.is_guest,
            "customer_id": self.customer_id,
            "unit_id": self.unit_id,
            "contact_name": self.contact_name,
            "contact_phone": self.contact_phone,
            "city": self.city,
            "address": self.address,
            "unit_category": self.unit_category,
            "ro_model_name": self.ro_model_name,
            "approx_install_year": self.approx_install_year,
            "service_type": self.service_type,
            "issue_description": self.issue_description,
            "preferred_date": (
                self.preferred_date.isoformat() if self.preferred_date else None
            ),
            "preferred_time": self.preferred_time,
            "status": self.status,
            "assigned_technician_id": self.assigned_technician_id,
            "spares_used": self.spares_used,
            "technician_notes": self.technician_notes,
            "service_charge": (
                float(self.service_charge) if self.service_charge is not None else None
            ),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "completed_at": (
                self.completed_at.isoformat() if self.completed_at else None
            ),
        }


class Payment(db.Model):
    """
    Single source of truth for online (Razorpay) and technician-collected
    field payments (UPI/Cash), ensuring Customer, Technician, and Admin
    dashboards always agree on payment status.
    """

    __tablename__ = "payments"

    id = db.Column(db.Integer, primary_key=True)
    service_request_id = db.Column(
        db.Integer, db.ForeignKey("service_requests.id"), index=True, nullable=True
    )
    booking_id = db.Column(
        db.Integer, db.ForeignKey("bookings.id"), index=True, nullable=True
    )

    amount = db.Column(db.Numeric(10, 2), nullable=False)
    currency = db.Column(db.String(10), nullable=False, default="INR")

    # "razorpay" | "upi" | "cash" | "bank_transfer"
    method = db.Column(db.String(30), nullable=False)
    # "pending" | "paid" | "failed" | "refunded"
    status = db.Column(db.String(20), nullable=False, default="pending", index=True)

    razorpay_order_id = db.Column(db.String(100), unique=True, nullable=True)
    razorpay_payment_id = db.Column(db.String(100), unique=True, nullable=True)
    collected_by_staff_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), nullable=True
    )
    notes = db.Column(db.Text, nullable=True)

    paid_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    service_request = db.relationship("ServiceRequest", back_populates="payments")
    booking = db.relationship("Booking", back_populates="payments")
    collected_by = db.relationship("User", foreign_keys=[collected_by_staff_id])

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "service_request_id": self.service_request_id,
            "booking_id": self.booking_id,
            "amount": float(self.amount),
            "currency": self.currency,
            "method": self.method,
            "status": self.status,
            "razorpay_order_id": self.razorpay_order_id,
            "razorpay_payment_id": self.razorpay_payment_id,
            "collected_by_staff_id": self.collected_by_staff_id,
            "notes": self.notes,
            "paid_at": self.paid_at.isoformat() if self.paid_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }