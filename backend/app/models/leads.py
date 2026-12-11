import json
from datetime import datetime, timezone

from ..extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class Booking(db.Model):
    """
    Captures direct Domestic RO installation bookings from /book-now
    as well as authenticated customer bookings with optional custom spare requests.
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

    # Optional list of requested custom spares (JSON array of SpareCatalogItem snapshots)
    custom_spares_json = db.Column(db.Text, nullable=True)

    # "pending" | "confirmed" | "installed" | "cancelled"
    status = db.Column(db.String(25), nullable=False, default="pending", index=True)
    assigned_technician_id = db.Column(db.Integer, index=True, nullable=True)
    technician_notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    assigned_technician = db.relationship(
        "User",
        primaryjoin="foreign(Booking.assigned_technician_id) == User.id",
        uselist=False,
        viewonly=True,
    )
    payments = db.relationship("Payment", back_populates="booking")

    def get_custom_spares(self) -> list[dict]:
        if not self.custom_spares_json:
            return []
        try:
            parsed = json.loads(self.custom_spares_json)
            return parsed if isinstance(parsed, list) else []
        except (TypeError, ValueError):
            return []

    def to_dict(self) -> dict:
        custom_spares = self.get_custom_spares()
        return {
            "id": self.id,
            "booking_ref": self.booking_ref,
            "customer_id": self.customer_id,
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
            "custom_spares": custom_spares,
            "has_custom_spares": len(custom_spares) > 0,
            "status": self.status,
            "assigned_technician_id": self.assigned_technician_id,
            "assigned_technician_name": (
                self.assigned_technician.full_name
                if self.assigned_technician
                else None
            ),
            "technician_notes": self.technician_notes,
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

    # "new" | "contacted" | "quoted" | "po_received" | "converted" | "closed"
    status = db.Column(db.String(25), nullable=False, default="new", index=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    quotations = db.relationship(
        "Quotation",
        back_populates="quote_request",
        cascade="all, delete-orphan",
        order_by="Quotation.created_at.desc()",
    )

    def to_dict(self, include_quotations: bool = True) -> dict:
        data = {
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
            "address": self.address,
            "water_source": self.water_source,
            "approx_tds": self.approx_tds,
            "required_lph": self.required_lph,
            "site_area": self.site_area,
            "budget_range": self.budget_range,
            "preferred_date": (
                self.preferred_date.isoformat() if self.preferred_date else None
            ),
            "preferred_time": self.preferred_time,
            "notes": self.notes,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_quotations:
            data["quotations"] = [q.to_dict() for q in self.quotations]
        return data


class Quotation(db.Model):
    """
    Official GST quotation issued by Admin for a QuoteRequest,
    with online client review link and Purchase Order (PO) document storage.
    """

    __tablename__ = "quotations"

    id = db.Column(db.Integer, primary_key=True)
    quote_request_id = db.Column(
        db.Integer, db.ForeignKey("quote_requests.id"), index=True, nullable=False
    )
    customer_id = db.Column(
        db.Integer, db.ForeignKey("customers.id"), index=True, nullable=True
    )

    quote_number = db.Column(db.String(40), unique=True, index=True, nullable=False)
    access_token = db.Column(db.String(64), unique=True, index=True, nullable=False)

    items_json = db.Column(db.Text, nullable=False, default="[]")
    subtotal = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    tax_amount = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    grand_total = db.Column(db.Numeric(12, 2), nullable=False, default=0)

    valid_until = db.Column(db.Date, nullable=True)
    payment_terms = db.Column(db.Text, nullable=True)
    delivery_terms = db.Column(db.Text, nullable=True)
    admin_notes = db.Column(db.Text, nullable=True)

    # "draft" | "sent" | "po_received" | "approved" | "completed" | "rejected"
    status = db.Column(db.String(25), nullable=False, default="sent", index=True)

    # Client Purchase Order (PO) submission
    po_number = db.Column(db.String(80), nullable=True)
    po_date = db.Column(db.Date, nullable=True)
    po_file_name = db.Column(db.String(200), nullable=True)
    po_file_path = db.Column(db.String(300), nullable=True)
    client_remarks = db.Column(db.Text, nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    quote_request = db.relationship("QuoteRequest", back_populates="quotations")

    def to_dict(self) -> dict:
        try:
            items = json.loads(self.items_json or "[]")
        except (TypeError, ValueError):
            items = []

        return {
            "id": self.id,
            "quote_request_id": self.quote_request_id,
            "customer_id": self.customer_id,
            "quote_number": self.quote_number,
            "access_token": self.access_token,
            "items": items,
            "subtotal": float(self.subtotal or 0),
            "tax_amount": float(self.tax_amount or 0),
            "grand_total": float(self.grand_total or 0),
            "valid_until": self.valid_until.isoformat() if self.valid_until else None,
            "payment_terms": self.payment_terms,
            "delivery_terms": self.delivery_terms,
            "admin_notes": self.admin_notes,
            "status": self.status,
            "po_number": self.po_number,
            "po_date": self.po_date.isoformat() if self.po_date else None,
            "po_file_name": self.po_file_name,
            "has_po_file": Boolean_has_file(self.po_file_path),
            "client_remarks": self.client_remarks,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


def Boolean_has_file(path: str | None) -> bool:
    return bool(path and path.strip())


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