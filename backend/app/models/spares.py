from datetime import datetime, timezone

from ..extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class SpareCatalogItem(db.Model):
    """
    Master database catalog of replaceable domestic and commercial RO spares.
    Powers the searchable multi-select Replacement Spares dropdown in
    Admin and Technician service tickets.
    """

    __tablename__ = "spare_catalog"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), unique=True, index=True, nullable=False)
    # "domestic" | "commercial" | "both"
    category = db.Column(db.String(20), nullable=False, default="both", index=True)
    # "pre_filter" | "filter" | "membrane" | "pump" | "electrical" | "commercial_spare" | "accessory"
    component_type = db.Column(db.String(30), nullable=False, default="accessory")

    default_warranty_months = db.Column(db.Integer, nullable=False, default=0)
    # "empee_aqua" | "manufacturer" | "none"
    warranty_provider = db.Column(db.String(30), nullable=False, default="none")
    default_due_months = db.Column(db.Integer, nullable=True)
    default_cost = db.Column(db.Numeric(10, 2), nullable=True)

    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "category": self.category,
            "component_type": self.component_type,
            "default_warranty_months": self.default_warranty_months,
            "warranty_provider": self.warranty_provider,
            "default_due_months": self.default_due_months,
            "default_cost": (
                float(self.default_cost) if self.default_cost is not None else None
            ),
            "is_active": self.is_active,
        }