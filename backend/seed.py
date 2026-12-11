from datetime import date, timedelta
from app import create_app
from app.extensions import db
from app.models import (
    Customer,
    CustomerUnit,
    SpareCatalogItem,
    UnitComponent,
    User,
)
from app.utils.ro_defaults import (
    add_months,
    build_default_domestic_components,
    recalculate_unit_schedules,
)

app = create_app()

DEFAULT_SPARES_CATALOG = [
    # Domestic & Common Spares
    {
        "name": "FR (Flow Restrictor)",
        "category": "both",
        "component_type": "accessory",
        "default_warranty_months": 0,
        "warranty_provider": "none",
    },
    {
        "name": "External Pre-Filter (Normal Spun)",
        "category": "domestic",
        "component_type": "pre_filter",
        "default_warranty_months": 0,
        "warranty_provider": "none",
        "default_cost": 150,
    },
    {
        "name": "External Pre-Filter (Aquaguard / Yarn Spun Cartridge)",
        "category": "domestic",
        "component_type": "pre_filter",
        "default_warranty_months": 0,
        "warranty_provider": "none",
        "default_due_months": 12,
        "default_cost": 450,
    },
    {
        "name": "Sediment Filter",
        "category": "domestic",
        "component_type": "filter",
        "default_warranty_months": 0,
        "warranty_provider": "none",
        "default_due_months": 12,
    },
    {
        "name": "Pre/Post-Carbon Filter",
        "category": "domestic",
        "component_type": "filter",
        "default_warranty_months": 0,
        "warranty_provider": "none",
        "default_due_months": 12,
    },
    {
        "name": "Mineral Cartridge",
        "category": "domestic",
        "component_type": "filter",
        "default_warranty_months": 0,
        "warranty_provider": "none",
        "default_due_months": 12,
    },
    {
        "name": "RO Membrane",
        "category": "domestic",
        "component_type": "membrane",
        "default_warranty_months": 0,
        "warranty_provider": "none",
    },
    {
        "name": "Booster Pump",
        "category": "domestic",
        "component_type": "pump",
        "default_warranty_months": 24,
        "warranty_provider": "empee_aqua",
    },
    {
        "name": "Power Adapter (SMPS)",
        "category": "domestic",
        "component_type": "electrical",
        "default_warranty_months": 6,
        "warranty_provider": "empee_aqua",
    },
    {
        "name": "Solenoid Valve (SV)",
        "category": "domestic",
        "component_type": "electrical",
        "default_warranty_months": 6,
        "warranty_provider": "empee_aqua",
    },
    {
        "name": "Float & Switch",
        "category": "domestic",
        "component_type": "electrical",
        "default_warranty_months": 6,
        "warranty_provider": "empee_aqua",
    },
    {
        "name": "TDS Controller",
        "category": "domestic",
        "component_type": "accessory",
        "default_warranty_months": 0,
        "warranty_provider": "none",
    },
    {
        "name": "UV Lamp",
        "category": "domestic",
        "component_type": "electrical",
        "default_warranty_months": 6,
        "warranty_provider": "empee_aqua",
    },
    {
        "name": "UV Choke / Ballast",
        "category": "domestic",
        "component_type": "electrical",
        "default_warranty_months": 6,
        "warranty_provider": "empee_aqua",
    },
    {
        "name": "Inline UF Filter",
        "category": "domestic",
        "component_type": "filter",
        "default_warranty_months": 0,
        "warranty_provider": "none",
        "default_due_months": 12,
    },
    {
        "name": "Membrane Housing",
        "category": "domestic",
        "component_type": "accessory",
        "default_warranty_months": 0,
        "warranty_provider": "none",
    },
    {
        "name": "RO Tap / Faucet",
        "category": "domestic",
        "component_type": "accessory",
        "default_warranty_months": 0,
        "warranty_provider": "none",
    },
    {
        "name": "RO Tubing & Elbow Fittings",
        "category": "both",
        "component_type": "accessory",
        "default_warranty_months": 0,
        "warranty_provider": "none",
    },
    # Commercial Plant Spares (Direct Manufacturer Warranty)
    {
        "name": "4040 RO Membrane (Commercial)",
        "category": "commercial",
        "component_type": "commercial_spare",
        "default_warranty_months": 12,
        "warranty_provider": "manufacturer",
    },
    {
        "name": "8040 RO Membrane (Commercial)",
        "category": "commercial",
        "component_type": "commercial_spare",
        "default_warranty_months": 12,
        "warranty_provider": "manufacturer",
    },
    {
        "name": "High-Pressure Pump (Commercial)",
        "category": "commercial",
        "component_type": "commercial_spare",
        "default_warranty_months": 12,
        "warranty_provider": "manufacturer",
    },
    {
        "name": "Raw Water Pump (Commercial)",
        "category": "commercial",
        "component_type": "commercial_spare",
        "default_warranty_months": 12,
        "warranty_provider": "manufacturer",
    },
    {
        "name": "20-inch Jumbo Spun Filter",
        "category": "commercial",
        "component_type": "filter",
        "default_warranty_months": 0,
        "warranty_provider": "none",
        "default_due_months": 3,
    },
    {
        "name": "FRP Pressure Vessel",
        "category": "commercial",
        "component_type": "commercial_spare",
        "default_warranty_months": 12,
        "warranty_provider": "manufacturer",
    },
    {
        "name": "Multiport Valve (MPV)",
        "category": "commercial",
        "component_type": "commercial_spare",
        "default_warranty_months": 12,
        "warranty_provider": "manufacturer",
    },
    {
        "name": "Antiscalant Dosing Pump",
        "category": "commercial",
        "component_type": "commercial_spare",
        "default_warranty_months": 12,
        "warranty_provider": "manufacturer",
    },
    {
        "name": "Commercial Control Panel",
        "category": "commercial",
        "component_type": "commercial_spare",
        "default_warranty_months": 12,
        "warranty_provider": "manufacturer",
    },
    {
        "name": "Pressure Gauge / Rotameter",
        "category": "commercial",
        "component_type": "commercial_spare",
        "default_warranty_months": 0,
        "warranty_provider": "none",
    },
]


def seed_database():
    with app.app_context():
        # 1. Admin Account
        if not User.query.filter_by(phone="9000000001").first():
            admin = User(
                full_name="Empee Aqua Admin",
                phone="9000000001",
                email="admin@empeeaqua.in",
                role="admin",
            )
            admin.set_password("admin1234")
            db.session.add(admin)

        # 2. Technician Account
        if not User.query.filter_by(phone="9000000002").first():
            tech = User(
                full_name="Arun Technician",
                phone="9000000002",
                email="tech@empeeaqua.in",
                role="technician",
            )
            tech.set_password("tech1234")
            db.session.add(tech)

        # 3. Existing Register Customer (#1042)
        legacy_customer = Customer.query.filter_by(customer_number="1042").first()
        if not legacy_customer:
            legacy_customer = Customer(
                customer_number="1042",
                full_name="Ramesh Kumar",
                phone="9876543210",
                email="ramesh.kumar@example.com",
                address="12 Gandhi Street, RS Puram",
                city="Hosur",
                notes="Legacy register customer seeded for testing.",
            )
            db.session.add(legacy_customer)
            db.session.flush()

            old_unit = CustomerUnit(
                customer_id=legacy_customer.id,
                category="domestic",
                brand="Branded RO",
                model_name="Legacy 7-Stage RO",
                install_date=date.today() - timedelta(days=1400),
                amc_status="expired",
                status="exchanged",
            )
            db.session.add(old_unit)
            db.session.flush()

            install_dt = date.today() - timedelta(days=100)
            active_unit = CustomerUnit(
                customer_id=legacy_customer.id,
                category="domestic",
                brand="Empee Aqua",
                model_name="Home RO - Model 01",
                serial_number="EA-DOM-1042-02",
                install_date=install_dt,
                warranty_end=add_months(install_dt, 12),
                amc_status="active",
                amc_expiry=add_months(install_dt, 12),
                household_members=4,
                pre_filter_type="normal_spun",
                pre_filter_last_changed=install_dt,
                status="active",
                replaced_unit_id=old_unit.id,
            )
            db.session.add(active_unit)
            db.session.flush()
        else:
            active_unit = (
                CustomerUnit.query.filter_by(
                    customer_id=legacy_customer.id, status="active"
                )
                .order_by(CustomerUnit.id.desc())
                .first()
            )

        if active_unit and len(active_unit.components) == 0:
            base_install = active_unit.install_date or (
                date.today() - timedelta(days=100)
            )
            active_unit.household_members = active_unit.household_members or 4
            active_unit.pre_filter_type = active_unit.pre_filter_type or "normal_spun"
            active_unit.pre_filter_last_changed = (
                active_unit.pre_filter_last_changed or base_install
            )

            for row in build_default_domestic_components(active_unit, base_install):
                db.session.add(UnitComponent(unit_id=active_unit.id, **row))

            db.session.flush()
            db.session.refresh(active_unit)
            recalculate_unit_schedules(active_unit)

        # 4. Seed Master Spares Catalog (idempotent)
        for item in DEFAULT_SPARES_CATALOG:
            if not SpareCatalogItem.query.filter_by(name=item["name"]).first():
                db.session.add(SpareCatalogItem(**item))

        db.session.commit()
        print("Seeded accounts, unit components, and master spares catalog successfully.")


if __name__ == "__main__":
    seed_database()