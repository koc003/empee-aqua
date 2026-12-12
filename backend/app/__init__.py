from flask import Flask
from .config import Config
from .extensions import cors, db, jwt, migrate
from .routes.admin import admin_bp
from .routes.auth import auth_bp
from .routes.billing import billing_bp
from .routes.cms import cms_bp
from .routes.customer import customer_bp
from .routes.health import health_bp
from .routes.public import public_bp
from .routes.quotations import quotations_bp
from .routes.spares import spares_bp
from .routes.technician import technician_bp


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Initialize extensions
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["FRONTEND_ORIGIN"]}},
        supports_credentials=True,
    )

    # Import models so Flask-Migrate sees them
    from . import models  # noqa: F401

    # Register blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(public_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(customer_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(technician_bp)
    app.register_blueprint(billing_bp)
    app.register_blueprint(spares_bp)
    app.register_blueprint(quotations_bp)
    app.register_blueprint(cms_bp)

    return app