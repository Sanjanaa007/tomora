# TOMORA — Tomato Intelligence Platform

A Flask web application for a three-class tomato leaf image classifier, with a premium dark agri-tech dashboard, variety catalogue, disease reference library and local scan history.

## 1. Add your trained model

Copy these two files into the project root (the same folder as `app.py`):

- `plant_disease_model.keras` — export from Google Colab
- `class_names.json` — the class order used during training

The included `class_names.json` matches the class order from this project:
1. `Tomato___Early_blight`
2. `Tomato___Late_blight`
3. `Tomato___healthy`

## 2. Install and run

Python 3.10–3.12 is recommended for a compatible TensorFlow installation.

```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000

## Features

- Responsive multi-page dashboard
- Leaf image upload with drag-and-drop and preview
- Flask prediction endpoint using MobileNetV2 preprocessing
- Top prediction, confidence and class probability bars
- Optional tomato variety context (does not alter the classifier)
- Tomato variety catalogue and disease reference library
- SQLite scan history with delete action
- Upload validation and low-confidence warning

## Model limitations

The classifier recognizes only three training labels: tomato early blight, tomato late blight and healthy tomato leaves. It does not identify tomato fruit varieties or other diseases. Variety selection is metadata only. Confidence is a model score, not a calibrated probability of clinical/agronomic certainty. This is an educational screening prototype, not a substitute for expert diagnosis.

The model was trained on a small subset of PlantVillage imagery. Test with independent, real-world photos before making claims about field performance.

## Notes

- Uploads are stored in `static/uploads/`; scan metadata is stored in `tomora.db`.
- Do not expose the Flask development server publicly. Add authentication, CSRF protection, rate limiting, secure storage and a production WSGI server before deployment.
