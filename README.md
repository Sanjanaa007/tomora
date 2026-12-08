<div align="center">

# 🍅 TOMORA

**Tomato Intelligence Platform**

Upload a leaf. Get a read on it. Keep a history.

![Python](https://img.shields.io/badge/python-3.10--3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/flask-web%20app-000000?style=flat-square&logo=flask&logoColor=white)
![TensorFlow](https://img.shields.io/badge/tensorflow-keras-FF6F00?style=flat-square&logo=tensorflow&logoColor=white)
![Model](https://img.shields.io/badge/model-MobileNetV2-2ea44f?style=flat-square)
![Status](https://img.shields.io/badge/status-educational%20prototype-lightgrey?style=flat-square)

</div>

---

## Overview

TOMORA is a Flask app wrapped around a three-class tomato leaf classifier. It comes with a dark agri-tech dashboard, a variety catalogue, a disease reference library, and local scan history.

> Add a screenshot or GIF here: `docs/demo.gif`

---

## How it works

```mermaid
flowchart LR
    A[Upload leaf image] --> B[Validate file]
    B --> C[Resize + MobileNetV2 preprocessing]
    C --> D[Keras model]
    D --> E[Softmax over 3 classes]
    E --> F{Confidence OK?}
    F -- yes --> G[Show result + probability bars]
    F -- no --> H[Show result + low-confidence warning]
    G --> I[(SQLite history)]
    H --> I
```

---

## Classes

```mermaid
flowchart TD
    M[Classifier] --> A[Tomato___Early_blight]
    M --> B[Tomato___Late_blight]
    M --> C[Tomato___healthy]
```

| Index | Label | Notes |
|---|---|---|
| 0 | `Tomato___Early_blight` | Fungal, concentric-ring leaf spots |
| 1 | `Tomato___Late_blight` | Fast-spreading, water-soaked lesions |
| 2 | `Tomato___healthy` | No disease signs detected |

---

## Features

| Area | What you get |
|---|---|
| Upload | Drag-and-drop with live preview |
| Prediction | Top class, confidence, per-class probability bars |
| Context | Optional variety selection (metadata only) |
| Reference | Variety catalogue and disease library |
| History | SQLite scan log with delete action |
| Safety | Upload validation and low-confidence warning |
| UI | Responsive multi-page dashboard |

---

## Quick start

**1. Add your model files** to the project root, next to `app.py`:

| File | Source |
|---|---|
| `plant_disease_model.keras` | Exported from Google Colab |
| `class_names.json` | Class order used in training (included) |

**2. Install and run** (Python 3.10 to 3.12 recommended for TensorFlow):

```bash
python -m venv .venv

# Windows PowerShell
.venv\Scripts\Activate.ps1
# macOS / Linux
# source .venv/bin/activate

pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000

---

## Architecture

```mermaid
sequenceDiagram
    participant U as Browser
    participant F as Flask
    participant M as Keras model
    participant D as SQLite
    U->>F: POST /predict (image)
    F->>F: validate + preprocess
    F->>M: predict()
    M-->>F: class probabilities
    F->>D: save scan
    F-->>U: JSON result
```

```text
tomora/
├── app.py
├── plant_disease_model.keras
├── class_names.json
├── requirements.txt
├── templates/
└── static/
```

*(adjust the tree to match your folders)*

---

## Results

Fill these in from your Colab evaluation.

| Metric | Value |
|---|---|
| Training images | - |
| Validation accuracy | - |
| Test accuracy | - |
| Early blight F1 | - |
| Late blight F1 | - |
| Healthy F1 | - |

Drop in your confusion matrix: `docs/confusion_matrix.png`

---

## Limitations

> [!WARNING]
> Educational screening prototype. Not a substitute for expert diagnosis.

- Knows only three labels. It can't identify fruit varieties or other diseases.
- Variety selection is metadata only and never changes the prediction.
- Confidence is a model score, not a calibrated probability of agronomic certainty.
- Trained on a small PlantVillage subset. Test with independent real-world photos before claiming field performance.

---

<div align="center">
<sub>Built with Flask, TensorFlow and a lot of Colab time</sub>
</div>
