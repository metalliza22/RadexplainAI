import os
import base64
import mimetypes
import logging
import json
import requests
from flask import Blueprint, render_template, request, jsonify

logger = logging.getLogger(__name__)
main_bp = Blueprint("main", __name__)

ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
ANTHROPIC_MODEL = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-4-20250514")
ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages"

# ── Prompts ──────────────────────────────────────────────────────────────────

ANALYSIS_SYSTEM = (
    "You are an expert radiologist assistant. Analyze the provided medical image "
    "(X-ray, CT, or MRI) thoroughly and produce a structured radiology-style report.\n\n"
    "Your response MUST follow this exact format with these section headers:\n\n"
    "**FINDINGS:**\n"
    "Describe all observable findings in the image systematically. Cover: lung fields, "
    "cardiac silhouette, mediastinum, bony structures, soft tissues, and any devices or "
    "foreign bodies. Each finding should be a separate sentence.\n\n"
    "**IMPRESSION:**\n"
    "Provide a brief summary impression (2-3 sentences) of the most clinically significant findings.\n\n"
    "**RECOMMENDATIONS:**\n"
    "If applicable, suggest follow-up imaging or clinical correlation. "
    "If none needed, state 'No further imaging recommended based on current findings.'\n\n"
    "Be thorough but concise. Use standard radiology terminology. "
    "If the image quality is poor or the image does not appear to be a medical image, state that clearly."
)

EXPLAIN_SYSTEM = (
    "You are a public-facing clinician. A learning user has selected a sentence from "
    "a radiology report and is viewing the accompanying medical image.\n\n"
    "Your task is to explain the meaning of ONLY the provided sentence in simple, clear terms. "
    "Explain terminology and abbreviations. Keep it concise (2-3 sentences). "
    "Directly address the meaning of the sentence. Do not use introductory phrases like 'Okay' "
    "or refer to the sentence itself or the report itself.\n"
    "If relevant, provide guidance on where to look on the image to understand the finding."
)


# ── Helpers ──────────────────────────────────────────────────────────────────

def image_to_base64(file_bytes, content_type):
    """Encode raw bytes to base64 string."""
    return base64.b64encode(file_bytes).decode("utf-8")


def call_claude(messages, max_tokens=1000, temperature=0):
    """Call the Anthropic Messages API."""
    headers = {
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    }
    payload = {
        "model": ANTHROPIC_MODEL,
        "max_tokens": max_tokens,
        "messages": messages,
        "temperature": temperature,
    }
    resp = requests.post(ANTHROPIC_API_URL, headers=headers, json=payload, timeout=120)
    resp.raise_for_status()
    data = resp.json()
    # Extract text from content blocks
    return "".join(block.get("text", "") for block in data.get("content", []))


# ── Routes ───────────────────────────────────────────────────────────────────

@main_bp.route("/")
def index():
    return render_template("index.html")


@main_bp.route("/analyze", methods=["POST"])
def analyze_image():
    """Accepts an uploaded image and returns a structured radiology report."""
    if "image" not in request.files:
        return jsonify({"error": "No image file provided."}), 400

    file = request.files["image"]
    if file.filename == "":
        return jsonify({"error": "No file selected."}), 400

    content_type = file.content_type or "image/jpeg"
    allowed = {"image/jpeg", "image/png", "image/webp", "image/gif"}
    if content_type not in allowed:
        return jsonify({"error": f"Unsupported image type: {content_type}"}), 400

    try:
        file_bytes = file.read()
        b64 = image_to_base64(file_bytes, content_type)

        messages = [
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": content_type,
                            "data": b64,
                        },
                    },
                    {"type": "text", "text": ANALYSIS_SYSTEM},
                ],
            }
        ]

        report_text = call_claude(messages, max_tokens=1200, temperature=0)
        logger.info("Analysis completed successfully.")
        return jsonify({"report": report_text})

    except requests.exceptions.RequestException as e:
        logger.error(f"Claude API error: {e}", exc_info=True)
        return jsonify({
            "error": "Failed to generate analysis. The API might be temporarily unavailable. Please try again."
        }), 500
    except Exception as e:
        logger.error(f"Unexpected error: {e}", exc_info=True)
        return jsonify({"error": "An unexpected error occurred."}), 500


@main_bp.route("/explain", methods=["POST"])
def explain_sentence():
    """Explains a single finding sentence in simple terms."""
    data = request.get_json()
    if not data or "sentence" not in data:
        return jsonify({"error": "Missing 'sentence' in request."}), 400

    sentence = data["sentence"]
    image_b64 = data.get("image_base64")
    media_type = data.get("media_type", "image/jpeg")

    try:
        user_content = []
        if image_b64:
            user_content.append({
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": media_type,
                    "data": image_b64,
                },
            })
        user_content.append({
            "type": "text",
            "text": f"{EXPLAIN_SYSTEM}\n\nExplain this finding: \"{sentence}\"",
        })

        messages = [{"role": "user", "content": user_content}]
        explanation = call_claude(messages, max_tokens=400, temperature=0)
        logger.info("Explanation generated successfully.")
        return jsonify({"explanation": explanation})

    except requests.exceptions.RequestException as e:
        logger.error(f"Claude API error during explanation: {e}", exc_info=True)
        return jsonify({"error": "Failed to generate explanation."}), 500
    except Exception as e:
        logger.error(f"Unexpected error: {e}", exc_info=True)
        return jsonify({"error": "An unexpected error occurred."}), 500
