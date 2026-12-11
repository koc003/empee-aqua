from datetime import date, datetime, timezone

from ..extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class ProductEmiOffer(db.Model):
    """
    Controls seasonal / per-product 0% EMI visibility on the public storefront.
    Deactivating an offer hides it for new buyers while leaving already-enrolled
    customer EmiPlan records completely untouched.
    """

    __tablename__ = "product_emi_offers"

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.String(40), unique=True, index=True, nullable=False)
    product_name = db.Column(db.String(150), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=False, index=True)
    season_label = db.Column(
        db.String(120), nullable=False, default="0% Seasonal EMI Offer"
    )
    max_months = db.Column(db.Integer, nullable=False, default=6)
    min_down_payment = db.Column(db.Numeric(10, 2), nullable=True)

    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product_name,
            "is_active": self.is_active,
            "season_label": self.season_label,
            "max_months": self.max_months,
            "min_down_payment": (
                float(self.min_down_payment)
                if self.min_down_payment is not None
                else None
            ),
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class EmiPlan(db.Model):
    """
    Zero-interest monthly EMI plan claimed by a customer for a new RO unit.
    """

    __tablename__ = "emi_plans"

    id = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(
        db.Integer, db.ForeignKey("customers.id"), index=True, nullable=False
    )
    unit_id = db.Column(
        db.Integer, db.ForeignKey("customer_units.id"), index=True, nullable=True
    )
    booking_id = db.Column(
        db.Integer, db.ForeignKey("bookings.id"), index=True, nullable=True
    )

    product_name = db.Column(db.String(150), nullable=False)
    offer_label = db.Column(
        db.String(150), nullable=True, default="0% Seasonal EMI Offer"
    )

    total_amount = db.Column(db.Numeric(10, 2), nullable=False)
    down_payment = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    financed_amount = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    installment_count = db.Column(db.Integer, nullable=False)

    # "active" | "completed" | "cancelled"
    status = db.Column(db.String(20), nullable=False, default="active", index=True)
    notes = db.Column(db.Text, nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    customer = db.relationship("Customer")
    unit = db.relationship("CustomerUnit")
    booking = db.relationship("Booking")
    installments = db.relationship(
        "EmiInstallment",
        back_populates="emi_plan",
        cascade="all, delete-orphan",
        order_by="EmiInstallment.installment_number.asc()",
    )

    def to_dict(self, include_customer: bool = False) -> dict:
        paid_inst_total = sum(
            float(i.amount) for i in self.installments if i.status == "paid"
        )
        pending_insts = [i for i in self.installments if i.status == "pending"]
        balance_remaining = sum(float(i.amount) for i in pending_insts)
        next_due = pending_insts[0].to_dict() if pending_insts else None

        data = {
            "id": self.id,
            "customer_id": self.customer_id,
            "unit_id": self.unit_id,
            "booking_id": self.booking_id,
            "product_name": self.product_name,
            "offer_label": self.offer_label,
            "total_amount": float(self.total_amount),
            "down_payment": float(self.down_payment),
            "financed_amount": float(self.financed_amount),
            "installment_count": self.installment_count,
            "paid_installments_count": sum(
                1 for i in self.installments if i.status == "paid"
            ),
            "total_paid": round(float(self.down_payment) + paid_inst_total, 2),
            "balance_remaining": round(balance_remaining, 2),
            "next_due_installment": next_due,
            "status": self.status,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "installments": [i.to_dict() for i in self.installments],
        }

        if include_customer and self.customer:
            data["customer_name"] = self.customer.full_name
            data["customer_phone"] = self.customer.phone
            data["customer_number"] = self.customer.customer_number

        return data


class EmiInstallment(db.Model):
    """
    Individual monthly installment row supporting custom per-installment
    amount and due-date overrides.
    """

    __tablename__ = "emi_installments"

    id = db.Column(db.Integer, primary_key=True)
    emi_plan_id = db.Column(
        db.Integer, db.ForeignKey("emi_plans.id"), index=True, nullable=False
    )

    installment_number = db.Column(db.Integer, nullable=False)
    due_date = db.Column(db.Date, index=True, nullable=False)
    amount = db.Column(db.Numeric(10, 2), nullable=False)

    # "pending" | "paid" | "waived"
    status = db.Column(db.String(20), nullable=False, default="pending", index=True)
    payment_method = db.Column(db.String(30), nullable=True)
    paid_at = db.Column(db.DateTime(timezone=True), nullable=True)

    payment_id = db.Column(
        db.Integer, db.ForeignKey("payments.id"), nullable=True
    )
    collected_by_staff_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), nullable=True
    )
    notes = db.Column(db.Text, nullable=True)

    emi_plan = db.relationship("EmiPlan", back_populates="installments")
    payment = db.relationship("Payment")

    def to_dict(self) -> dict:
        today = date.today()
        days_until_due = (
            (self.due_date - today).days
            if self.status == "pending" and self.due_date
            else None
        )
        return {
            "id": self.id,
            "emi_plan_id": self.emi_plan_id,
            "installment_number": self.installment_number,
            "due_date": self.due_date.isoformat() if self.due_date else None,
            "amount": float(self.amount),
            "status": self.status,
            "days_until_due": days_until_due,
            "payment_method": self.payment_method,
            "paid_at": self.paid_at.isoformat() if self.paid_at else None,
            "payment_id": self.payment_id,
            "notes": self.notes,
        }