import cv2
from ultralytics import YOLO
import numpy as np

def get_vehicle_widths(frame, model_path="yolov8n.pt"):
    model = YOLO(model_path)
    results = model(frame)[0]
    road_width_px = None

    car_widths = []
    bike_widths = []

    for box in results.boxes:
        cls_id = int(box.cls[0])
        class_name = model.names[cls_id]
        x1, y1, x2, y2 = map(int, box.xyxy[0])

        width = x2 - x1

        if class_name == "car":
            car_widths.append(width)
        elif class_name in ["motorbike", "bike", "motorcycle"]:
            bike_widths.append(width)

    car_width = sum(car_widths) / len(car_widths) if car_widths else None
    bike_width = sum(bike_widths) / len(bike_widths) if bike_widths else None
    
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 100, 200)
    lines = cv2.HoughLinesP(edges, 1, np.pi/180, threshold=100, minLineLength=200, maxLineGap=50)

    if lines is not None:
        
        left_x = min(line[0][0] for line in lines)
        right_x = max(line[0][2] for line in lines)
        road_width_px = right_x - left_x

    return car_width, bike_width, road_width_px
