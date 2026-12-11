import re
from datetime import date, datetime, timezone

from ..extensions import db
from ..utils.ro_defaults import PRE_FILTER_CONFIG, get_pre_filter_interval_months


def utc_now():
    return datetime.now(timezone.utc)


def _clean_str(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _normalize_phone(raw_phone) -> str | None:
    digits = re.sub(r"\D", "", _clean_str(raw_phone))
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) == 10 and digits[0] in "6789":
        return digits
    return None


def _parse_iso_date(raw_date) -> tuple[date | None, str | None]:
    text = _clean_str(raw_date)
    if not text:
        return None, None
    try:
        return date.fromisoformat(text), None
    except ValueError:
        return None, "Invalid date format. Expected YYYY-MM-DD."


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
            "notes": self.notes,
            "user_id": self.user_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_units:
            data["units"] = [
                unit.to_dict(include_components=True) for unit in self.units
            ]
        return data


class CustomerUnit(db.Model):
    """
    Represents each Domestic or Commercial RO purifier/plant owned by a customer,
    tracking warranty, AMC (domestic only), external pre-filter lifecycle,
    per-spare component warranties, and exchange lineage.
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

    # Domestic only: "none" | "active" | "expired"
    amc_status = db.Column(db.String(20), nullable=False, default="none")
    amc_expiry = db.Column(db.Date, nullable=True)

    # Domestic external pre-filter & upcoming service tracking
    household_members = db.Column(db.Integer, nullable=True)
    # "normal_spun" (₹150) | "yarn_special" (₹450 Aquaguard/Yarn)
    pre_filter_type = db.Column(
        db.String(30),
        nullable=False,
        default="normal_spun",
        server_default="normal_spun",
    )
    pre_filter_last_changed = db.Column(db.Date, nullable=True)
    pre_filter_next_due = db.Column(db.Date, nullable=True)
    next_service_due = db.Column(db.Date, nullable=True)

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
    components = db.relationship(
        "UnitComponent",
        back_populates="unit",
        cascade="all, delete-orphan",
        order_by="UnitComponent.id.asc()",
    )
    service_requests = db.relationship("ServiceRequest", back_populates="unit")

    def to_dict(self, include_components: bool = True) -> dict:
        today = date.today()
        days_until_service = (
            (self.next_service_due - today).days if self.next_service_due else None
        )
        pf_cfg = PRE_FILTER_CONFIG.get(
            self.pre_filter_type or "normal_spun",
            PRE_FILTER_CONFIG["normal_spun"],
        )

        data = {
            "id": self.id,
            "customer_id": self.customer_id,
            "category": self.category,
            "brand": self.brand,
            "model_name": self.model_name,
            "serial_number": self.serial_number,
            "installation_address": self.installation_address,
            "install_date": self.install_date.isoformat() if self.install_date else None,
            "warranty_end": self.warranty_end.isoformat() if self.warranty_end else None,
            "amc_status": self.amc_status if self.category == "domestic" else "none",
            "amc_expiry": (
                self.amc_expiry.isoformat()
                if self.amc_expiry and self.category == "domestic"
                else None
            ),
            "household_members": self.household_members,
            "pre_filter_type": self.pre_filter_type,
            "pre_filter_label": pf_cfg["label"],
            "pre_filter_cost": pf_cfg["cost"],
            "pre_filter_interval_months": (
                get_pre_filter_interval_months(
                    self.pre_filter_type, self.household_members
                )
                if self.category == "domestic"
                else None
            ),
            "pre_filter_last_changed": (
                self.pre_filter_last_changed.isoformat()
                if self.pre_filter_last_changed
                else None
            ),
            "pre_filter_next_due": (
                self.pre_filter_next_due.isoformat()
                if self.pre_filter_next_due
                else None
            ),
            "next_service_due": (
                self.next_service_due.isoformat() if self.next_service_due else None
            ),
            "days_until_service": days_until_service,
            "status": self.status,
            "replaced_unit_id": self.replaced_unit_id,
        }
        if include_components:
            data["components"] = [comp.to_dict() for comp in self.components]
        return data


class UnitComponent(db.Model):
    """
    Per-spare / per-filter tracking table for both Domestic RO units
    (pump 2yr, adapter/SV/float 6mo, consumables no warranty) and
    Commercial plants (direct manufacturer warranty per spare).
    """

    __tablename__ = "unit_components"

    id = db.Column(db.Integer, primary_key=True)
    unit_id = db.Column(
        db.Integer, db.ForeignKey("customer_units.id"), index=True, nullable=False
    )

    component_name = db.Column(db.String(120), nullable=False)
    # "pre_filter" | "filter" | "membrane" | "pump" | "electrical" | "commercial_spare" | "accessory"
    component_type = db.Column(db.String(30), nullable=False, default="filter")
    manufacturer = db.Column(db.String(100), nullable=True)
    serial_number = db.Column(db.String(80), nullable=True)

    installed_date = db.Column(db.Date, nullable=True)
    warranty_months = db.Column(db.Integer, nullable=False, default=0)
    warranty_end = db.Column(db.Date, nullable=True)
    # "empee_aqua" | "manufacturer" | "none"
    warranty_provider = db.Column(db.String(30), nullable=False, default="none")

    unit_cost = db.Column(db.Numeric(10, 2), nullable=True)
    next_due_date = db.Column(db.Date, nullable=True)
    notes = db.Column(db.Text, nullable=True)

    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    unit = db.relationship("CustomerUnit", back_populates="components")

    def to_dict(self) -> dict:
        today = date.today()
        if not self.warranty_end or self.warranty_months == 0:
            warranty_state = "no_warranty"
        elif self.warranty_end >= today:
            warranty_state = "under_warranty"
        else:
            warranty_state = "expired"

        return {
            "id": self.id,
            "unit_id": self.unit_id,
            "component_name": self.component_name,
            "component_type": self.component_type,
            "manufacturer": self.manufacturer,
            "serial_number": self.serial_number,
            "installed_date": (
                self.installed_date.isoformat() if self.installed_date else None
            ),
            "warranty_months": self.warranty_months,
            "warranty_end": (
                self.warranty_end.isoformat() if self.warranty_end else None
            ),
            "warranty_provider": self.warranty_provider,
            "warranty_state": warranty_state,
            "unit_cost": float(self.unit_cost) if self.unit_cost is not None else None,
            "next_due_date": (
                self.next_due_date.isoformat() if self.next_due_date else None
            ),
            "notes": self.notes,
        }