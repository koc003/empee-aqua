from datetime import date, timedelta
from app import create_app
from app.extensions import db
from app.models import Customer, CustomerUnit, User

app = create_app()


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

        # 3. Existing Register Customer (No online User row yet — tests legacy ID + OTP onboarding!)
        if not Customer.query.filter_by(customer_number="1042").first():
            legacy_customer = Customer(
                customer_number="1042",
                full_name="Ramesh Kumar",
                phone="9876543210",
                email="ramesh.kumar@example.com",
                address="12 Gandhi Street, RS Puram",
                city="Coimbatore",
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

            active_unit = CustomerUnit(
                customer_id=legacy_customer.id,
                category="domestic",
                brand="Empee Aqua",
                model_name="Home RO - Model 01",
                serial_number="EA-DOM-1042-02",
                install_date=date.today() - timedelta(days=180),
                warranty_end=date.today() + timedelta(days=185),
                amc_status="active",
                amc_expiry=date.today() + timedelta(days=185),
                status="active",
                replaced_unit_id=old_unit.id,
            )
            db.session.add(active_unit)

        db.session.commit()
        print("Seeded Admin, Technician, and Legacy Register Customer (#1042) successfully.")


if __name__ == "__main__":
    seed_database()