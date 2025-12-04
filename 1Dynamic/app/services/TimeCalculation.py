# import cv2
# import time
# from ultralytics import YOLO

# def count_vehicles(video_path, model_path="yolov8n.pt", line_y=2000, offset=10):
#     model = YOLO(model_path)
#     cap = cv2.VideoCapture(video_path)

#     check_interval_sec = 0.1
#     last_check_time = time.time()

#     passed_ids = set()
#     vehicle_count = 0
#     no_of_bus = 0
#     no_of_cars = 0
#     no_of_bikes = 0

#     while True:
#         ret, frame = cap.read()
#         if not ret:
#             break

#         current_time = time.time()
#         if current_time - last_check_time >= check_interval_sec:
#             last_check_time = current_time

#             results = model.track(frame, persist=True)[0]

#             if results.boxes.id is not None:
#                 for box in results.boxes:
#                     cls_id = int(box.cls[0])
#                     class_name = model.names[cls_id]
#                     track_id = int(box.id[0])

#                     if class_name in ['car', 'truck', 'bus', 'motorbike', 'bicycle', 'motorcycle']:
#                         x1, y1, x2, y2 = map(int, box.xyxy[0])
#                         cx, cy = (x1 + x2) // 2, (y1 + y2) // 2

#                         if cy > line_y - offset and cy < line_y + offset:
#                             if track_id not in passed_ids:
#                                 passed_ids.add(track_id)
#                                 if class_name == 'car':
#                                     no_of_cars += 1
#                                 elif class_name == 'bus':
#                                     no_of_bus += 1
#                                 else:
#                                     no_of_bikes += 1
#                                 vehicle_count += 1

#                         cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 0), 2)
#                         cv2.putText(frame, f'{class_name} ID:{track_id}', (x1, y1-10),
#                                     cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)

#             cv2.line(frame, (0, line_y), (frame.shape[1], line_y), (0, 0, 255), 2)
#             cv2.putText(frame, f'Total Passed: {vehicle_count}', (20, 40),
#                         cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 255), 2)

#             frame = cv2.resize(frame, (1280, 720))
#             cv2.imshow("Traffic Counter", frame)

#             if cv2.waitKey(1) == 27:
#                 break
#             if cv2.getWindowProperty("Traffic Counter", cv2.WND_PROP_VISIBLE) < 1:
#                 break

#     cap.release()
#     cv2.destroyAllWindows()

#     return no_of_cars, no_of_bus, no_of_bikes

import cv2
import time
from ultralytics import YOLO

def count_vehicles(video_path, model_path="yolov8n.pt", line_y=None, offset=10, duration=None):
    """
    Count vehicles crossing a line in a video for a given duration.
    
    Args:
        video_path (str): Path to video file or URL.
        model_path (str): Path to YOLO model.
        line_y (int or None): y-coordinate of counting line. If None, uses middle of frame.
        offset (int): tolerance for line crossing.
        duration (float or None): time in seconds to run detection. 
                                  If None, run until video ends.
    
    Returns:
        tuple: (no_of_cars, no_of_buses, no_of_bikes)
    """
    model = YOLO(model_path)
    cap = cv2.VideoCapture(video_path)
    
    # Auto-detect line position if not provided
    if line_y is None:
        ret, first_frame = cap.read()
        if ret and first_frame is not None:
            line_y = first_frame.shape[0] // 2  # Middle of frame
            print(f"   Auto-detected line_y: {line_y} (frame height: {first_frame.shape[0]})")
        else:
            line_y = 500  # Fallback default
            print(f"   Using default line_y: {line_y}")
        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)  # Reset to start
    else:
        print(f"   Using provided line_y: {line_y}")
    
    check_interval_sec = 0.1
    last_check_time = time.time()
    start_time = time.time()
    
    passed_ids = set()
    vehicle_count = 0
    no_of_bus = 0
    no_of_cars = 0
    no_of_bikes = 0
    
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        
        # Stop if time exceeded
        if duration is not None and (time.time() - start_time) >= duration:
            break
        
        current_time = time.time()
        if current_time - last_check_time >= check_interval_sec:
            last_check_time = current_time
            
            results = model.track(frame, persist=True)[0]
            
            if results.boxes.id is not None:
                for box in results.boxes:
                    cls_id = int(box.cls[0])
                    class_name = model.names[cls_id]
                    track_id = int(box.id[0])
                    
                    if class_name in ['car', 'truck', 'bus', 'motorbike', 'bicycle', 'motorcycle']:
                        x1, y1, x2, y2 = map(int, box.xyxy[0])
                        cx, cy = (x1 + x2) // 2, (y1 + y2) // 2
                        
                        if line_y - offset < cy < line_y + offset:
                            if track_id not in passed_ids:
                                passed_ids.add(track_id)
                                if class_name in ['car', 'truck']:
                                    no_of_cars += 1
                                elif class_name == 'bus':
                                    no_of_bus += 1
                                else:  # motorbike, bicycle, motorcycle
                                    no_of_bikes += 1
                                vehicle_count += 1
                        
                        cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 0), 2)
                        cv2.putText(frame, f'{class_name} ID:{track_id}', (x1, y1-10),
                                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
            
            cv2.line(frame, (0, line_y), (frame.shape[1], line_y), (0, 0, 255), 2)
            cv2.putText(frame, f'Total Passed: {vehicle_count}', (20, 40),
                        cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 255), 2)
            
            frame = cv2.resize(frame, (1280, 720))
            cv2.imshow("Traffic Counter", frame)
            
            if cv2.waitKey(1) == 27:  # ESC key
                break
            if cv2.getWindowProperty("Traffic Counter", cv2.WND_PROP_VISIBLE) < 1:
                break
    
    cap.release()
    cv2.destroyAllWindows()
    
    print(f"   Final count: {no_of_cars} cars, {no_of_bus} buses, {no_of_bikes} bikes")
    
    return no_of_cars, no_of_bus, no_of_bikes
