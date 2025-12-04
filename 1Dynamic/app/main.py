
from fastapi import FastAPI, HTTPException
from app.services.WidthCalculation import get_vehicle_widths
from app.services.TimeCalculation import count_vehicles
import cv2
import os
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional

class VideoPaths(BaseModel):
    top: str
    right: str
    bottom: str
    left: str
    top_y: Optional[int] = 500
    right_y: Optional[int] = 500
    bottom_y: Optional[int] = 500
    left_y: Optional[int] = 500

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def to_python_type(x):
    if hasattr(x, "item"):  # numpy scalar → Python int/float
        return x.item()
    return x

@app.get("/")
def root():
    return {"message": "Traffic Signal Backend Running 🚦"}

def calculate_signal_time_by_density(cars, buses, bikes, 
                                     base_time=15, 
                                     car_time=2, 
                                     bus_time=3, 
                                     bike_time=1,
                                     min_time=15,
                                     max_time=60):
    """
    Calculate signal time based on vehicle density.
    More reliable than width-based calculations.
    """
    # Calculate weighted time based on vehicle types
    calculated_time = base_time + (cars * car_time) + (buses * bus_time) + (bikes * bike_time)
    
    # Apply bounds
    signal_time = max(min_time, min(calculated_time, max_time))
    
    return signal_time, calculated_time

@app.post("/process-videos/")
def process_videos(video_paths: VideoPaths):
    # Convert to dict
    video_data = video_paths.dict()
    
    # Extract video URLs and Y-line positions
    video_urls = {
        "top": video_data["top"],
        "right": video_data["right"],
        "bottom": video_data["bottom"],
        "left": video_data["left"]
    }
    
    line_positions = {
        "top": video_data.get("top_y", 500),
        "right": video_data.get("right_y", 500),
        "bottom": video_data.get("bottom_y", 500),
        "left": video_data.get("left_y", 500)
    }
    
    results = {}
    signal_times = {}
    
    # Default widths in case detection fails
    DEFAULT_CAR_WIDTH = 60
    DEFAULT_BIKE_WIDTH = 30
    DEFAULT_ROAD_WIDTH = 400
    
    print("\n" + "="*60)
    print("STARTING VIDEO PROCESSING")
    print("="*60)
    
    # Step 1: Width calculation (kept for reference data)
    for name, video_path in video_urls.items():
        print(f"\n[{name.upper()}] Processing width calculation...")
        try:
            cap = cv2.VideoCapture(video_path)
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            
            if total_frames == 0:
                print(f"⚠️  [{name}] No frames found in video")
                cap.release()
                results[name] = {
                    "car_width": DEFAULT_CAR_WIDTH,
                    "bike_width": DEFAULT_BIKE_WIDTH,
                    "road_width": DEFAULT_ROAD_WIDTH
                }
                continue
            
            middle_frame = total_frames // 2
            cap.set(cv2.CAP_PROP_POS_FRAMES, middle_frame)
            ret, frame = cap.read()
            
            if not ret or frame is None:
                print(f"⚠️  [{name}] Could not read frame from video")
                cap.release()
                results[name] = {
                    "car_width": DEFAULT_CAR_WIDTH,
                    "bike_width": DEFAULT_BIKE_WIDTH,
                    "road_width": DEFAULT_ROAD_WIDTH
                }
                continue
            
            car_width, bike_width, road_width_px = get_vehicle_widths(frame)
            
            print(f"   Raw detection: car={car_width}, bike={bike_width}, road={road_width_px}")
            
            # Handle None values from detection
            if car_width is None or car_width <= 0:
                print(f"   ⚠️  Using default car width: {DEFAULT_CAR_WIDTH}")
                car_width = DEFAULT_CAR_WIDTH
            
            if bike_width is None or bike_width <= 0:
                print(f"   ⚠️  Using default bike width: {DEFAULT_BIKE_WIDTH}")
                bike_width = DEFAULT_BIKE_WIDTH
            
            if road_width_px is None or road_width_px <= 0:
                print(f"   ⚠️  Using default road width: {DEFAULT_ROAD_WIDTH}")
                road_width_px = DEFAULT_ROAD_WIDTH
            
            results[name] = {
                "car_width": car_width,
                "bike_width": bike_width,
                "road_width": road_width_px
            }
            
            print(f"   ✓ Final widths: car={car_width:.1f}, bike={bike_width:.1f}, road={road_width_px:.1f}")
            
            cap.release()
            
        except Exception as e:
            print(f"❌ [{name}] Error: {str(e)}")
            results[name] = {
                "car_width": DEFAULT_CAR_WIDTH,
                "bike_width": DEFAULT_BIKE_WIDTH,
                "road_width": DEFAULT_ROAD_WIDTH
            }
    
    # Step 2: Vehicle count + signal timing (DENSITY-BASED)
    base_time = 15      # Base signal time
    car_time = 2        # Additional seconds per car
    bus_time = 3        # Additional seconds per bus
    bike_time = 1       # Additional seconds per bike
    mini_signal_time = 15
    maxi_signal_time = 45
    
    results_cnt_vehicles = {}
    
    print("\n" + "="*60)
    print("VEHICLE COUNTING & SIGNAL TIMING (DENSITY-BASED)")
    print("="*60)
    
    # Initial duration for counting (30 seconds)
    counting_duration = 30
    
    for name in ["top", "right", "bottom", "left"]:
        video_path = video_urls[name]
        line_y = line_positions[name]
        
        print(f"\n[{name.upper()}] Counting vehicles (duration={counting_duration}s, line_y={line_y})...")
        try:
            cars, buses, bikes = count_vehicles(video_path, line_y=line_y, duration=counting_duration)
            
            print(f"   Detected: cars={cars}, buses={buses}, bikes={bikes}")
            
            results_cnt_vehicles[name] = {
                "cars": cars,
                "buses": buses,
                "bikes": bikes
            }
            
            # Calculate signal time based on vehicle density
            signal_time, calculated_time = calculate_signal_time_by_density(
                cars, buses, bikes,
                base_time=base_time,
                car_time=car_time,
                bus_time=bus_time,
                bike_time=bike_time,
                min_time=mini_signal_time,
                max_time=maxi_signal_time
            )
            
            print(f"   Density calculation: {cars} cars + {buses} buses + {bikes} bikes")
            print(f"   = {base_time} + ({cars}×{car_time}) + ({buses}×{bus_time}) + ({bikes}×{bike_time})")
            print(f"   = {calculated_time}s")
            
            if calculated_time < mini_signal_time:
                print(f"   ⚠️  Below minimum, using {mini_signal_time}s")
            elif calculated_time > maxi_signal_time:
                print(f"   ⚠️  Above maximum, using {maxi_signal_time}s")
            else:
                print(f"   ✓ Using calculated time: {signal_time}s")
            
            signal_times[name] = signal_time
            
        except Exception as e:
            print(f"❌ [{name}] Error: {str(e)}")
            import traceback
            traceback.print_exc()
            results_cnt_vehicles[name] = {
                "cars": 0,
                "buses": 0,
                "bikes": 0
            }
            signal_times[name] = mini_signal_time
    
    # Calculate waiting times
    waiting_times = {
        direction: sum(signal_times.values()) - signal_times[direction]
        for direction in signal_times
    }
    
    print("\n" + "="*60)
    print("FINAL RESULTS")
    print("="*60)
    for direction in ["top", "right", "bottom", "left"]:
        print(f"[{direction.upper()}] Signal: {signal_times[direction]}s, Wait: {waiting_times[direction]}s, Line Y: {line_positions[direction]}")
    print("="*60 + "\n")
    
    response = {
        "vehicle_widths": {
            k: {ik: to_python_type(iv) for ik, iv in v.items()}
            for k, v in results.items()
        },
        "vehicle_counts": {
            k: {ik: to_python_type(iv) for ik, iv in v.items()}
            for k, v in results_cnt_vehicles.items()
        },
        "signal_times": {k: to_python_type(v) for k, v in signal_times.items()},
        "waiting_times": {k: to_python_type(v) for k, v in waiting_times.items()},
        "line_positions": line_positions
    }
    
    return response