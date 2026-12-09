from flask import Blueprint, jsonify

health_bp = Blueprint("health", __name__)


@health_bp.get("/api/health")
def health_check():
    return jsonify(
        {
            "status": "ok",
            "service": "empee-aqua-backend",
            "version": "0.1.0",
        }
    ), 200