
import os

# Force TensorFlow to use CPU instead of attempting CUDA/GPU.
os.environ["CUDA_VISIBLE_DEVICES"] = "-1"

# Limit CPU thread usage on the free hosting instance.
os.environ["TF_NUM_INTRAOP_THREADS"] = "1"
os.environ["TF_NUM_INTEROP_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"

import json
import sqlite3
import uuid
from datetime import datetime
from pathlib import Path

import numpy as np
from PIL import Image, UnidentifiedImageError
from flask import Flask, render_template, request, jsonify
from werkzeug.utils import secure_filename
import tensorflow as tf

# Explicitly disable GPU devices.
try:
    tf.config.set_visible_devices([], "GPU")
except RuntimeError:
    pass

# Limit TensorFlow threading.
tf.config.threading.set_intra_op_parallelism_threads(1)
tf.config.threading.set_inter_op_parallelism_threads(1)


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "plant_disease_model.keras"
CLASS_NAMES_PATH = BASE_DIR / "class_names.json"
UPLOAD_DIR = BASE_DIR / "static" / "uploads"
DB_PATH = BASE_DIR / "tomora.db"
ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}
MAX_IMAGE_BYTES = 8 * 1024 * 1024
IMG_SIZE = (224, 224)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_IMAGE_BYTES
app.config["UPLOAD_FOLDER"] = str(UPLOAD_DIR)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

model = None
class_names = []
model_error = None

def init_db():
    with sqlite3.connect(DB_PATH) as con:
        con.execute("""
            CREATE TABLE IF NOT EXISTS scans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                variety TEXT,
                prediction TEXT NOT NULL,
                confidence REAL NOT NULL,
                created_at TEXT NOT NULL
            )
        """)
        con.commit()

def load_model():
    global model, class_names, model_error
    try:
        if not MODEL_PATH.exists():
            model_error = "Model file missing. Place plant_disease_model.keras in the project root."
            return
        if not CLASS_NAMES_PATH.exists():
            model_error = "class_names.json is missing from the project root."
            return
        with open(CLASS_NAMES_PATH, "r", encoding="utf-8") as f:
            class_names = json.load(f)
        model = tf.keras.models.load_model(MODEL_PATH, compile=False)
        model_error = None
    except Exception as exc:
        model_error = f"Could not load model: {exc}"

def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS

def friendly_label(label):
    return {
        "Tomato___Early_blight": "Early blight",
        "Tomato___Late_blight": "Late blight",
        "Tomato___healthy": "Healthy leaf"
    }.get(label, label.replace("Tomato___", "").replace("_", " ").title())

def init_app():
    init_db()
    load_model()

init_app()

@app.route("/")
def index():
    with sqlite3.connect(DB_PATH) as con:
        total = con.execute("SELECT COUNT(*) FROM scans").fetchone()[0]
        recent = con.execute(
            "SELECT prediction, confidence, created_at, filename, variety FROM scans ORDER BY id DESC LIMIT 5"
        ).fetchall()
    return render_template("index.html", model_ready=model is not None,
                           model_error=model_error, total_scans=total, recent=recent)

@app.route("/api/health")
def health():
    return jsonify({"model_ready": model is not None, "model_error": model_error,
                    "supported_classes": [friendly_label(x) for x in class_names]})

@app.route("/api/predict", methods=["POST"])
def predict():
    if model is None:
        return jsonify({"error": model_error or "Model is not available."}), 503
    if "leaf_image" not in request.files:
        return jsonify({"error": "Choose a leaf image to scan."}), 400

    file = request.files["leaf_image"]
    if not file or not file.filename:
        return jsonify({"error": "Choose a leaf image to scan."}), 400
    if not allowed_file(file.filename):
        return jsonify({"error": "Unsupported file type. Use JPG, PNG or WEBP."}), 400

    safe_name = secure_filename(file.filename)
    unique_name = f"{uuid.uuid4().hex}_{safe_name}"
    save_path = UPLOAD_DIR / unique_name

    try:
        image = Image.open(file.stream).convert("RGB")
        image.thumbnail((2400, 2400))
        image.save(save_path, format="JPEG", quality=92)
        image = image.resize(IMG_SIZE)
        arr = np.asarray(image, dtype=np.float32)
        # The trained Keras model already contains a Rescaling layer
        # (1/127.5, offset=-1), so pass raw 0..255 pixel values here.
        # Run inference directly instead of using model.predict().
        input_tensor = np.expand_dims(arr, axis=0)
        predictions = model(input_tensor, training=False)
        probabilities = predictions.numpy()[0]
        order = np.argsort(probabilities)[::-1]
        top_idx = int(order[0])
        raw_label = class_names[top_idx]
        confidence = float(probabilities[top_idx])
        alternatives = [
            {"label": friendly_label(class_names[int(i)]),
             "confidence": round(float(probabilities[int(i)]) * 100, 2)}
            for i in order[:3]
        ]
        variety = request.form.get("variety", "Not specified")[:80]
        created = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        with sqlite3.connect(DB_PATH) as con:
            con.execute(
                "INSERT INTO scans(filename, variety, prediction, confidence, created_at) VALUES (?, ?, ?, ?, ?)",
                (unique_name, variety, friendly_label(raw_label), confidence, created)
            )
            con.commit()

        return jsonify({
            "prediction": friendly_label(raw_label),
            "raw_label": raw_label,
            "confidence": round(confidence * 100, 2),
            "alternatives": alternatives,
            "image_url": f"/static/uploads/{unique_name}",
            "variety": variety,
            "created_at": created,
            "low_confidence": confidence < 0.70,
            "disclaimer": "This is an image-model estimate, not a confirmed agronomic diagnosis."
        })
    except (UnidentifiedImageError, OSError):
        if save_path.exists():
            save_path.unlink()
        return jsonify({"error": "The uploaded file could not be read as an image."}), 400
    except Exception as exc:
        app.logger.exception("Prediction failed")
        return jsonify({"error": f"Prediction failed: {exc}"}), 500

@app.route("/api/history")
def history():
    with sqlite3.connect(DB_PATH) as con:
        rows = con.execute(
            "SELECT id, filename, variety, prediction, confidence, created_at FROM scans ORDER BY id DESC LIMIT 50"
        ).fetchall()
    return jsonify([{
        "id": r[0], "filename": r[1], "variety": r[2], "prediction": r[3],
        "confidence": round(r[4] * 100, 2), "created_at": r[5],
        "image_url": f"/static/uploads/{r[1]}"
    } for r in rows])

@app.route("/api/history/<int:scan_id>", methods=["DELETE"])
def delete_scan(scan_id):
    with sqlite3.connect(DB_PATH) as con:
        row = con.execute("SELECT filename FROM scans WHERE id=?", (scan_id,)).fetchone()
        if not row:
            return jsonify({"error": "Scan not found."}), 404
        con.execute("DELETE FROM scans WHERE id=?", (scan_id,))
        con.commit()
    image_path = UPLOAD_DIR / row[0]
    if image_path.exists():
        image_path.unlink()
    return jsonify({"deleted": True})

if __name__ == "__main__":
    app.run(debug=True)
