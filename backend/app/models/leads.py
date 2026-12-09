from datetime import datetime, timezone

from ..extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class Booking(db.Model):
    """
    Captures direct Domestic RO installation bookings from /book-now.
    """

    __tablename__ = "bookings"

    id = db.Column(db.Integer, primary_key=True)
    booking_ref = db.Column(db.String(32), unique=True, index=True, nullable=False)

    customer_id = db.Column(
        db.Integer, db.ForeignKey("customers.id"), index=True, nullable=True
    )
    product_id = db.Column(db.String(40), nullable=True)
    product_name = db.Column(db.String(150), nullable=False)

    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(15), index=True, nullable=False)
    city = db.Column(db.String(80), nullable=False)
    address = db.Column(db.Text, nullable=False)

    preferred_date = db.Column(db.Date, nullable=True)
    preferred_time = db.Column(db.String(40), nullable=True)

    has_old_ro_exchange = db.Column(db.Boolean, nullable=False, default=False)
    old_ro_details = db.Column(db.String(200), nullable=True)
    payment_preference = db.Column(
        db.String(40), nullable=False, default="pay_on_installation"
    )
    quoted_price = db.Column(db.Numeric(10, 2), nullable=True)
    notes = db.Column(db.Text, nullable=True)

    # "pending" | "confirmed" | "installed" | "cancelled"
    status = db.Column(db.String(25), nullable=False, default="pending", index=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    payments = db.relationship("Payment", back_populates="booking")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "booking_ref": self.booking_ref,
            "product_id": self.product_id,
            "product_name": self.product_name,
            "full_name": self.full_name,
            "phone": self.phone,
            "city": self.city,
            "address": self.address,
            "preferred_date": (
                self.preferred_date.isoformat() if self.preferred_date else None
            ),
            "preferred_time": self.preferred_time,
            "has_old_ro_exchange": self.has_old_ro_exchange,
            "old_ro_details": self.old_ro_details,
            "payment_preference": self.payment_preference,
            "quoted_price": (
                float(self.quoted_price) if self.quoted_price is not None else None
            ),
            "notes": self.notes,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class QuoteRequest(db.Model):
    """
    Captures both commercial/custom quotations (/request-quote) and
    product demonstration bookings (/book-demo).
    """

    __tablename__ = "quote_requests"

    id = db.Column(db.Integer, primary_key=True)
    reference_code = db.Column(db.String(32), unique=True, index=True, nullable=False)

    # "quote" | "demo"
    request_kind = db.Column(db.String(20), nullable=False, default="quote", index=True)
    # "domestic" | "commercial"
    customer_type = db.Column(db.String(20), nullable=False, default="domestic")

    product_id = db.Column(db.String(40), nullable=True)
    product_name = db.Column(db.String(150), nullable=True)

    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(15), index=True, nullable=False)
    email = db.Column(db.String(150), nullable=True)
    company_name = db.Column(db.String(150), nullable=True)
    gstin = db.Column(db.String(20), nullable=True)

    city = db.Column(db.String(80), nullable=False)
    address = db.Column(db.Text, nullable=True)

    water_source = db.Column(db.String(80), nullable=True)
    approx_tds = db.Column(db.String(40), nullable=True)
    required_lph = db.Column(db.String(60), nullable=True)
    site_area = db.Column(db.String(100), nullable=True)
    budget_range = db.Column(db.String(80), nullable=True)

    preferred_date = db.Column(db.Date, nullable=True)
    preferred_time = db.Column(db.String(40), nullable=True)
    notes = db.Column(db.Text, nullable=True)

    # "new" | "contacted" | "quoted" | "converted" | "closed"
    status = db.Column(db.String(25), nullable=False, default="new", index=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "reference_code": self.reference_code,
            "request_kind": self.request_kind,
            "customer_type": self.customer_type,
            "product_id": self.product_id,
            "product_name": self.product_name,
            "full_name": self.full_name,
            "phone": self.phone,
            "email": self.email,
            "company_name": self.company_name,
            "gstin": self.gstin,
            "city": self.city,
            "water_source": self.water_source,
            "approx_tds": self.approx_tds,
            "required_lph": self.required_lph,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ContactEnquiry(db.Model):
    """
    Captures general enquiries submitted from the homepage /#contact form.
    """

    __tablename__ = "contact_enquiries"

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(15), index=True, nullable=False)
    email = db.Column(db.String(150), nullable=True)
    topic = db.Column(db.String(100), nullable=False)
    message = db.Column(db.Text, nullable=False)

    # "unread" | "replied" | "resolved"
    status = db.Column(db.String(20), nullable=False, default="unread", index=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "full_name": self.full_name,
            "phone": self.phone,
            "email": self.email,
            "topic": self.topic,
            "message": self.message,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }