import os
import cv2
import numpy as np
from tensorflow import keras
from fastapi import FastAPI
from pydantic import BaseModel
from PIL import Image

os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'

app = FastAPI()

class VideoPath(BaseModel):
    video_path: str

model = keras.models.load_model("C:/Users/JATIN PRAJAPATI/Downloads/my_model.keras")

 
SAVE_DIR = "detected_frames"
os.makedirs(SAVE_DIR, exist_ok=True)

def preprocess_frame(frame):
    img = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    img = cv2.resize(img, (224, 224))
    img = img / 255.0
    return np.expand_dims(img, axis=0)

def analyze_video(video_path):
    cap = cv2.VideoCapture(video_path)

    detections = []
    frame_count = 0
    fps = cap.get(cv2.CAP_PROP_FPS)

    FRAME_INTERVAL = 10

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        if frame_count % FRAME_INTERVAL == 0:
            input_frame = preprocess_frame(frame)
            pred = model.predict(input_frame, verbose=0)[0][0]

            if pred > 0.44:
                timestamp = frame_count / fps

                 
                filename = f"frame_{frame_count}_conf_{pred:.2f}.jpg"
                file_path = os.path.join(SAVE_DIR, filename)
                cv2.imwrite(file_path, frame)

                detections.append({
                    "timestamp_sec": round(timestamp, 2),
                    "confidence": float(pred),
                    "saved_frame_path": file_path
                })

        frame_count += 1

    cap.release()
    return detections

@app.post("/detect")
def detect_emergency_vehicle(data: VideoPath):
    video_path = data.video_path
    
    detections = analyze_video(video_path)
    contains = len(detections) > 0

    return {
        "contains_emergency_vehicle": contains,
        "detections": detections
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
