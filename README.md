# RadExplain — AI Radiology Image Analysis

A web application that analyzes chest X-rays and medical images using Claude AI, inspired by Google's [MedGemma Radiology Explainer](https://huggingface.co/spaces/google/rad_explain).

![RadExplain Screenshot](screenshot.png)

## Features

- **Upload any medical image** — drag & drop or click to browse (JPEG, PNG, WebP)
- **Structured AI report** — findings, impressions, and recommendations in standard radiology format
- **Click-to-explain** — click any sentence in the report for a simplified explanation
- **Image-aware explanations** — the AI references the uploaded image when explaining findings
- **Dark diagnostic UI** — clean medical interface designed for readability

## How It Works

1. Upload a chest X-ray or medical image
2. Click "Analyze Image" to generate a structured radiology report
3. Click any finding sentence for a simplified "What this means" explanation

## Setup

### Prerequisites

- Python 3.10+
- An [Anthropic API key](https://console.anthropic.com/)

### Local Development

```bash
# Clone the repo
git clone <your-repo-url>
cd radexplain

# Install dependencies
pip install -r requirements.txt

# Set your API key
export ANTHROPIC_API_KEY="sk-ant-..."

# Run the app
python app.py
```

Visit `http://localhost:7860` in your browser.

### Deploy to HuggingFace Spaces

1. Create a new Space on HuggingFace (Docker SDK)
2. Add `ANTHROPIC_API_KEY` as a Space Secret
3. Push the code:

```bash
git remote add space https://huggingface.co/spaces/YOUR_USERNAME/radexplain
git push space main
```

### Deploy with Docker

```bash
docker build -t radexplain .
docker run -p 7860:7860 -e ANTHROPIC_API_KEY="sk-ant-..." radexplain
```

## Project Structure

```
radexplain/
├── app.py              # Flask application entry point
├── routes.py           # API routes (analyze, explain)
├── requirements.txt    # Python dependencies
├── Dockerfile          # Container configuration
├── templates/
│   └── index.html      # Main HTML template
└── static/
    ├── css/
    │   └── style.css   # Dark medical UI styles
    └── js/
        └── app.js      # Frontend controller
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Your Anthropic API key |
| `ANTHROPIC_MODEL` | No | Model to use (default: `claude-sonnet-4-20250514`) |
| `FLASK_SECRET_KEY` | No | Flask secret key (default: dev key) |

## Disclaimer

This demonstration is for illustrative purposes only and does not represent a finished or approved medical product. It is not intended to diagnose or suggest treatment of any disease or condition, and should not be used for medical advice. Any real-world application would require additional development, training, and clinical validation.

## Architecture Comparison

| Google's rad_explain | This version |
|---|---|
| Pre-loaded sample images + reports | User uploads their own images |
| MedGemma-4B (HF Inference API) | Claude Sonnet (Anthropic API) |
| Flask + Jinja server-rendered | Flask + vanilla JS |
| Sentence explain on pre-written reports | AI-generated report with clickable explains |
