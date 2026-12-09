from flask import Flask
from .config import Config
from .extensions import cors, db, jwt, migrate
from .routes.health import health_bp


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

    return app