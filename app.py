import os
import logging
import sys
from flask import Flask

def create_app():
    """Creates and configures the Flask application."""
    app = Flask(__name__, static_folder="static")
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16 MB max upload
    app.secret_key = os.environ.get("FLASK_SECRET_KEY", "radexplain-dev-key")

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s - %(levelname)s - [%(name)s] - %(message)s",
    )
    logger = logging.getLogger(__name__)

    # Validate API key
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        logger.error("ANTHROPIC_API_KEY environment variable not set.")
        sys.exit("Exiting: ANTHROPIC_API_KEY not set.")
    else:
        logger.info("Anthropic API key found.")

    from routes import main_bp
    app.register_blueprint(main_bp)

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=7860, debug=True)
