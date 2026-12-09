from datetime import datetime, timezone

from ..extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class Customer(db.Model):
    """
    Exists independently of User so all ~1,500 existing register customers
    live in the database even before creating an online login.
    """

    __tablename__ = "customers"

    id = db.Column(db.Integer, primary_key=True)
    customer_number = db.Column(db.String(40), unique=True, index=True, nullable=True)
    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(15), index=True, nullable=False)
    alternate_phone = db.Column(db.String(15), nullable=True)
    email = db.Column(db.String(150), nullable=True)
    address = db.Column(db.Text, nullable=False)
    city = db.Column(db.String(80), nullable=False)
    notes = db.Column(db.Text, nullable=True)

    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), unique=True, nullable=True
    )
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    user = db.relationship("User", back_populates="customer_profile")
    units = db.relationship(
        "CustomerUnit",
        back_populates="customer",
        cascade="all, delete-orphan",
        order_by="CustomerUnit.created_at.desc()",
    )
    service_requests = db.relationship(
        "ServiceRequest", back_populates="customer"
    )

    def to_dict(self, include_units: bool = False) -> dict:
        data = {
            "id": self.id,
            "customer_number": self.customer_number,
            "full_name": self.full_name,
            "phone": self.phone,
            "alternate_phone": self.alternate_phone,
            "email": self.email,
            "address": self.address,
            "city": self.city,
            "user_id": self.user_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_units:
            data["units"] = [unit.to_dict() for unit in self.units]
        return data


class CustomerUnit(db.Model):
    """
    Represents each Domestic or Commercial RO purifier/plant owned by a customer,
    tracking warranty, AMC validity, and old-unit exchange lineage.
    """

    __tablename__ = "customer_units"

    id = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(
        db.Integer, db.ForeignKey("customers.id"), index=True, nullable=False
    )

    # "domestic" | "commercial"
    category = db.Column(db.String(20), nullable=False, default="domestic")
    brand = db.Column(db.String(80), nullable=False, default="Empee Aqua")
    model_name = db.Column(db.String(150), nullable=False)
    serial_number = db.Column(db.String(80), nullable=True)
    installation_address = db.Column(db.Text, nullable=True)

    install_date = db.Column(db.Date, nullable=True)
    warranty_end = db.Column(db.Date, nullable=True)

    # "none" | "active" | "expired"
    amc_status = db.Column(db.String(20), nullable=False, default="none")
    amc_expiry = db.Column(db.Date, nullable=True)

    # "active" | "exchanged" | "retired"
    status = db.Column(db.String(20), nullable=False, default="active")
    replaced_unit_id = db.Column(
        db.Integer, db.ForeignKey("customer_units.id"), nullable=True
    )

    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    customer = db.relationship("Customer", back_populates="units")
    replaced_unit = db.relationship(
        "CustomerUnit", remote_side=[id], uselist=False
    )
    service_requests = db.relationship("ServiceRequest", back_populates="unit")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "customer_id": self.customer_id,
            "category": self.category,
            "brand": self.brand,
            "model_name": self.model_name,
            "serial_number": self.serial_number,
            "installation_address": self.installation_address,
            "install_date": self.install_date.isoformat() if self.install_date else None,
            "warranty_end": self.warranty_end.isoformat() if self.warranty_end else None,
            "amc_status": self.amc_status,
            "amc_expiry": self.amc_expiry.isoformat() if self.amc_expiry else None,
            "status": self.status,
            "replaced_unit_id": self.replaced_unit_id,
        }