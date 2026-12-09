import re
import secrets
from datetime import datetime, timedelta, timezone

from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import create_access_token, get_jwt_identity, jwt_required
from sqlalchemy import or_

from ..extensions import db
from ..models import Customer, OtpCode, User

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

PHONE_RE = re.compile(r"^[0-9]{10}$")


def clean_str(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def normalize_phone(raw_value) -> str | None:
    digits = re.sub(r"\D", "", clean_str(raw_value))
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if PHONE_RE.match(digits):
        return digits
    return None


def build_auth_response(user: User, message: str, status_code: int = 200):
    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role},
    )
    customer_data = (
        user.customer_profile.to_dict(include_units=True)
        if user.customer_profile
        else None
    )
    return (
        jsonify(
            {
                "message": message,
                "access_token": access_token,
                "user": user.to_dict(),
                "customer": customer_data,
            }
        ),
        status_code,
    )


def match_legacy_initial_password(customer: Customer, raw_password: str) -> bool:
    """
    Matches customer_number + lowercase name (with spaces removed),
    supporting either full name (e.g. '1042rameshkumar') or first name ('1042ramesh').
    """
    if not customer.customer_number or not customer.full_name:
        return False

    cust_no = customer.customer_number.strip().lower()
    full_compact = re.sub(r"\s+", "", customer.full_name).lower()
    first_name = customer.full_name.strip().split()[0].lower()

    allowed = {f"{cust_no}{full_compact}", f"{cust_no}{first_name}"}
    return raw_password.strip().lower() in allowed


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}

    full_name = clean_str(data.get("full_name"))
    phone = normalize_phone(data.get("phone"))
    email = clean_str(data.get("email")).lower() or None
    password = clean_str(data.get("password"))
    is_existing_customer = bool(data.get("is_existing_customer", False))
    existing_customer_number = clean_str(data.get("existing_customer_number")) or None

    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if not phone:
        return jsonify({"error": "A valid 10-digit mobile number is required."}), 400
    if not email or "@" not in email:
        return jsonify({"error": "A valid email address is required."}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400

    if User.query.filter_by(phone=phone).first():
        return (
            jsonify(
                {
                    "error": "An account with this mobile number already exists. Please sign in instead."
                }
            ),
            409,
        )

    if User.query.filter_by(email=email).first():
        return (
            jsonify(
                {
                    "error": "An account with this email address already exists. Please sign in instead."
                }
            ),
            409,
        )

    user = User(
        full_name=full_name,
        phone=phone,
        email=email,
        role="customer",
        must_change_password=False,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()  # Obtain user.id before linking Customer

    linked_customer = None
    if is_existing_customer and existing_customer_number:
        candidate = Customer.query.filter_by(
            customer_number=existing_customer_number
        ).first()
        # Auto-link only when unlinked AND registered phone matches for security
        if candidate and candidate.user_id is None and candidate.phone == phone:
            candidate.user_id = user.id
            if not candidate.email:
                candidate.email = email
            linked_customer = candidate

    if not linked_customer:
        note_text = None
        if is_existing_customer:
            note_text = (
                f"Customer requested legacy link (Customer #{existing_customer_number or 'not provided'}) — pending admin verification."
            )
        new_customer = Customer(
            full_name=full_name,
            phone=phone,
            email=email,
            address="Address pending update",
            city="Pending update",
            notes=note_text,
            user_id=user.id,
        )
        db.session.add(new_customer)

    db.session.commit()

    return build_auth_response(
        user, "Customer account created successfully.", status_code=201
    )


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}

    identifier = clean_str(data.get("identifier"))
    password = clean_str(data.get("password"))

    if not identifier or not password:
        return (
            jsonify({"error": "Customer ID / mobile / email and password are required."}),
            400,
        )

    normalized_phone = normalize_phone(identifier)
    lowered_id = identifier.lower()

    # 1. Check existing online User by phone, email, or linked Customer.customer_number
    user = User.query.filter(
        or_(
            User.phone == (normalized_phone or ""),
            User.email == lowered_id,
        )
    ).first()

    if not user:
        customer_by_no = Customer.query.filter_by(customer_number=identifier).first()
        if customer_by_no and customer_by_no.user_id:
            user = db.session.get(User, customer_by_no.user_id)

    if user:
        if not user.is_active:
            return jsonify({"error": "This account is inactive. Please contact support."}), 403
        if not user.check_password(password):
            return jsonify({"error": "Invalid credentials. Please check and try again."}), 401
        return build_auth_response(user, "Signed in successfully.")

    # 2. Check unlinked legacy register Customer (customer_number + lowercase name)
    legacy_customer = Customer.query.filter(
        Customer.customer_number == identifier,
        Customer.user_id.is_(None),
    ).first()

    if legacy_customer and match_legacy_initial_password(legacy_customer, password):
        if User.query.filter_by(phone=legacy_customer.phone).first():
            return (
                jsonify(
                    {
                        "error": "A login account already exists for this phone number. Please sign in using Mobile OTP."
                    }
                ),
                409,
            )

        new_user = User(
            full_name=legacy_customer.full_name,
            phone=legacy_customer.phone,
            email=legacy_customer.email,
            role="customer",
            must_change_password=True,
        )
        new_user.set_password(password)
        db.session.add(new_user)
        db.session.flush()

        legacy_customer.user_id = new_user.id
        db.session.commit()

        return build_auth_response(
            new_user,
            "Welcome! Signed in with your register ID. Please set a new personal password.",
        )

    return jsonify({"error": "Invalid credentials. Please check and try again."}), 401


@auth_bp.post("/otp/send")
def send_otp():
    data = request.get_json(silent=True) or {}
    phone = normalize_phone(data.get("phone"))

    if not phone:
        return jsonify({"error": "Please enter a valid 10-digit mobile number."}), 400

    # Check whether phone belongs to an active User or an existing register Customer
    user = User.query.filter_by(phone=phone).first()
    customer = Customer.query.filter_by(phone=phone).first()

    if not user and not customer:
        return (
            jsonify(
                {
                    "error": "No customer account found with this mobile number. Please create an account first."
                }
            ),
            404,
        )

    if user and not user.is_active:
        return jsonify({"error": "This account is inactive. Please contact support."}), 403

    # Invalidate any previous unused OTPs for this phone
    OtpCode.query.filter_by(phone=phone, is_used=False).update({"is_used": True})

    raw_otp = f"{secrets.randbelow(900000) + 100000}"
    otp_record = OtpCode(
        phone=phone,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
        is_used=False,
    )
    otp_record.set_code(raw_otp)
    db.session.add(otp_record)
    db.session.commit()

    current_app.logger.info("OTP generated for %s: %s", phone, raw_otp)

    payload = {
        "message": "6-digit OTP sent to your registered mobile number.",
        "expires_in_seconds": 600,
    }
    if current_app.debug:
        payload["dev_otp"] = raw_otp

    return jsonify(payload), 200


@auth_bp.post("/otp/verify")
def verify_otp():
    data = request.get_json(silent=True) or {}
    phone = normalize_phone(data.get("phone"))
    otp_code = clean_str(data.get("otp_code"))

    if not phone or not otp_code:
        return jsonify({"error": "Mobile number and 6-digit OTP are required."}), 400

    otp_record = (
        OtpCode.query.filter_by(phone=phone, is_used=False)
        .order_by(OtpCode.created_at.desc())
        .first()
    )

    if not otp_record:
        return jsonify({"error": "No active OTP found. Please request a new OTP."}), 400

    expires_at = otp_record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if datetime.now(timezone.utc) > expires_at:
        otp_record.is_used = True
        db.session.commit()
        return jsonify({"error": "OTP has expired. Please request a new one."}), 400

    if otp_record.attempts >= 5:
        otp_record.is_used = True
        db.session.commit()
        return jsonify({"error": "Too many failed attempts. Please request a new OTP."}), 429

    if not otp_record.verify_code(otp_code):
        otp_record.attempts += 1
        db.session.commit()
        return jsonify({"error": "Incorrect OTP. Please try again."}), 401

    otp_record.is_used = True

    user = User.query.filter_by(phone=phone).first()
    if not user:
        # Auto-provision online User for verified legacy register Customer
        customer = Customer.query.filter_by(phone=phone).first()
        if not customer:
            db.session.commit()
            return jsonify({"error": "Customer profile not found."}), 404

        user = User(
            full_name=customer.full_name,
            phone=customer.phone,
            email=customer.email,
            role="customer",
            must_change_password=False,
        )
        db.session.add(user)
        db.session.flush()
        customer.user_id = user.id

    db.session.commit()
    return build_auth_response(user, "OTP verified. Signed in successfully.")


@auth_bp.post("/change-password")
@jwt_required()
def change_password():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json(silent=True) or {}
    new_password = clean_str(data.get("new_password"))

    if len(new_password) < 8:
        return jsonify({"error": "New password must be at least 8 characters."}), 400

    # Require current_password unless completing mandatory first-time legacy reset
    if not user.must_change_password:
        current_password = clean_str(data.get("current_password"))
        if not user.check_password(current_password):
            return jsonify({"error": "Current password is incorrect."}), 401

    user.set_password(new_password)
    user.must_change_password = False
    db.session.commit()

    return jsonify(
        {
            "message": "Password updated successfully.",
            "user": user.to_dict(),
        }
    ), 200


@auth_bp.get("/me")
@jwt_required()
def get_current_user():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user or not user.is_active:
        return jsonify({"error": "Authenticated user not found."}), 404

    customer_data = (
        user.customer_profile.to_dict(include_units=True)
        if user.customer_profile
        else None
    )

    return (
        jsonify(
            {
                "user": user.to_dict(),
                "customer": customer_data,
            }
        ),
        200,
    )