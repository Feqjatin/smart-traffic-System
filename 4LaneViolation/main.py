
import uvicorn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import cv2
import numpy as np
from ultralytics import YOLO
from groq import Groq
import os
import time
import threading
import base64
import json
from concurrent.futures import ThreadPoolExecutor, TimeoutError
from PIL import Image
import pymongo
from datetime import datetime, timedelta
from bson import ObjectId
import requests
import uuid
import cloudinary
import cloudinary.uploader
import cloudinary.api
 

# Configure Cloudinary
try:
    cloudinary.config(**CLOUDINARY_CONFIG)
    print("✅ Cloudinary configured successfully")
except Exception as e:
    print(f"❌ Error configuring Cloudinary: {e}")

# Configure Groq
if GROQ_API_KEY == "YOUR_GROQ_API_KEY":
    print("WARNING: OCR API Key not set. OCR will fail.")
    groq_client = None
else:
    groq_client = Groq(api_key=GROQ_API_KEY)

# Configure MongoDB
try:
    print(f"⏳ Connecting to MongoDB...")
    mongo_client = pymongo.MongoClient(MONGODB_URI)
    mongo_client.admin.command('ping')
    db = mongo_client[DB_NAME]
    collection = db[COLLECTION_NAME]
    print(f"✅ Connected to MongoDB database: {DB_NAME}")
except Exception as e:
    print(f"❌ Error connecting to MongoDB: {e}")
    collection = None

# Load YOLO
try:
    print("⏳ Loading YOLOv8 model...")
    model = YOLO('yolov8n.pt')
    print("✅ YOLOv8 model loaded successfully.")
except Exception as e:
    print(f"❌ Error loading YOLO model: {e}")
    model = None

app = FastAPI(title="Red Light Violation Service (Port 8004)")

# --- Schemas ---
class SignalStatus(BaseModel):
    status: str
    start_time: str
    end_time: str

class DirectionSignalStatus(BaseModel):
    st_time: str
    signal_status: List[SignalStatus]

class ViolationServiceRequest(BaseModel):
    video_path: str
    signal_status: DirectionSignalStatus
    stop_line_y: Optional[int] = 500  # Default stop line position

# --- Helper Functions ---

def upload_to_cloudinary(image_path: str, plate_text: str) -> str:
    """Upload image to Cloudinary and return URL"""
    try:
        print(f"☁️ Uploading to Cloudinary: {os.path.basename(image_path)}")
        
        # Create a public ID with plate number and timestamp for better organization
        public_id = f"violations/{plate_text}_{int(time.time())}"
        
        response = cloudinary.uploader.upload(
            image_path,
            public_id=public_id,
            folder="traffic_violations",
            resource_type="image",
            overwrite=True,
            quality="auto",
            fetch_format="auto"
        )
        
        cloudinary_url = response.get('secure_url')
        print(f"✅ Successfully uploaded to Cloudinary: {cloudinary_url}")
        return cloudinary_url
        
    except Exception as e:
        print(f"❌ Cloudinary upload failed: {e}")
        return None

def parse_time_to_seconds(time_str: str) -> int:
    """Convert HH:MM:SS to total seconds"""
    try:
        h, m, s = time_str.split(':')
        return int(h) * 3600 + int(m) * 60 + int(s)
    except Exception as e:
        print(f"❌ Error parsing time {time_str}: {e}")
        return 0

def is_red_light(timestamp_ms: int, signal_data: DirectionSignalStatus) -> bool:
    """Check if signal is RED at given timestamp"""
    total_seconds = timestamp_ms / 1000.0  # Convert ms to seconds
    
    # Get the start time of the signal cycle
    cycle_start_time = parse_time_to_seconds(signal_data.st_time)
    elapsed_seconds = total_seconds + cycle_start_time
    
    # Assuming a 60-second traffic light cycle
    cycle_duration = 60
    current_cycle_time = elapsed_seconds % cycle_duration
    
    # Find current signal status based on elapsed time
    for signal in signal_data.signal_status:
        start_sec = parse_time_to_seconds(signal.start_time)
        end_sec = parse_time_to_seconds(signal.end_time)
        
        # Check if current time falls within this signal period
        if start_sec <= current_cycle_time < end_sec:
            is_red = signal.status.upper() == "RED"
            return is_red
    
    # Default to RED if no matching period found (safety first)
    print(f"⚠️ No signal period found for time {current_cycle_time}, defaulting to RED")
    return True

def encode_image(image_path):
    """Encode image to base64"""
    with open(image_path, "rb") as image_file:
        return base64.b64encode(image_file.read()).decode('utf-8')

def _call_ocr_api(image_path):
    """Call OCR API for vehicle analysis"""
    if not groq_client: 
        return None
    try:
        base64_image = encode_image(image_path)
        
        prompt = """Analyze this vehicle image and respond with ONLY a JSON object, no other text.

Required format (no markdown, no explanation):
{"plate_text": "ABC1234", "vehicle_type": "car", "confidence": 0.95}

Rules:
- plate_text: License plate number (alphanumeric only), use "unknown" if unreadable
- vehicle_type: One of: car, motorcycle, bus, truck, auto, unknown
- confidence: Number between 0.0 and 1.0

Return ONLY the JSON object, nothing else."""
        
        chat_completion = groq_client.chat.completions.create(
            messages=[
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{base64_image}"}},
                    ],
                }
            ],
            model="meta-llama/llama-4-scout-17b-16e-instruct",
            temperature=0.1,
            max_tokens=200,
        )
        
        response_content = chat_completion.choices[0].message.content
        
        # Only print if response looks valid (contains JSON brackets)
        if response_content and '{' in response_content and '}' in response_content:
            print(f"🔍 OCR Response received")
        
        return response_content
        
    except Exception as e:
        print(f"⚠️OCR API request failed")
        return None

def is_valid_english_text(text: str) -> bool:
    """Check if text contains mostly valid English/ASCII characters"""
    if not text:
        return False
    # Count ASCII printable characters
    ascii_count = sum(1 for c in text if 32 <= ord(c) <= 126)
    # Must be at least 80% ASCII printable
    return (ascii_count / len(text)) > 0.8

def get_vehicle_info_ocr(vehicle_crop_path: str, timeout: int = 15) -> Dict[str, Any]:
    """Extract vehicle information using OCR API with timeout"""
    if not os.path.exists(vehicle_crop_path): 
        return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}
    
    try:
        print(f"📤 Sending image to OCR : {os.path.basename(vehicle_crop_path)}")
        with ThreadPoolExecutor(max_workers=1) as executor:
            future = executor.submit(_call_ocr_api, vehicle_crop_path)
            try:
                result_json_str = future.result(timeout=timeout)
            except TimeoutError:
                print(f"⏱️ OCR API timeout - skipping")
                return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}
        
        if not result_json_str: 
            print(f"⚠️ Empty response from OCR - skipping")
            return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}
        
        # Check if response contains valid text
        if not is_valid_english_text(result_json_str):
            print(f"⚠️ Invalid response (non-English characters detected) - skipping")
            return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}
        
        try:
            # Clean the response before parsing
            cleaned_response = result_json_str.strip()
            
            # Remove markdown code blocks if present
            if cleaned_response.startswith("```"):
                lines = cleaned_response.split('\n')
                cleaned_response = '\n'.join(lines[1:-1]) if len(lines) > 2 else cleaned_response
                cleaned_response = cleaned_response.replace("```json", "").replace("```", "").strip()
            
            # Try to find JSON object in the response
            start_idx = cleaned_response.find('{')
            end_idx = cleaned_response.rfind('}')
            
            if start_idx == -1 or end_idx == -1:
                print(f"⚠️ No valid JSON structure found - skipping")
                return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}
            
            json_str = cleaned_response[start_idx:end_idx + 1]
            
            # Parse the JSON
            data = json.loads(json_str)
            
            # Validate required keys exist
            if "plate_text" not in data:
                print(f"⚠️ Missing required field 'plate_text' - skipping")
                return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}
            
            # Validate and extract fields with defaults
            plate_text = data.get("plate_text", "unknown")
            vehicle_type = data.get("vehicle_type", "unknown")
            confidence = float(data.get("confidence", 0.0))
            
            # Clean plate text
            if isinstance(plate_text, str):
                plate_text = plate_text.strip().upper()
                # Only keep alphanumeric characters
                plate_text = "".join([c for c in plate_text if c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"])
                plate_text = plate_text if len(plate_text) >= 4 else "unknown"
            else:
                plate_text = "unknown"
            
            result = {
                "plate_text": plate_text,
                "vehicle_type": vehicle_type,
                "confidence": confidence
            }
            
            print(f"✅OCR Analysis: {result}")
            return result
            
        except json.JSONDecodeError:
            print(f"⚠️ Invalid JSON format - skipping")
            return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}
        except ValueError:
            print(f"⚠️ Invalid data values - skipping")
            return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}
        except Exception as parse_error:
            print(f"⚠️ Parsing error - skipping")
            return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}

    except Exception as e:
        print(f"⚠️ OCR processing error - skipping")
        return {"plate_text": "unknown", "vehicle_type": "unknown", "confidence": 0.0}

def download_video_from_url(url: str, prefix: str = "video") -> str:
    """Downloads a video from a URL to a temporary local file."""
    # Check if it's already a local file
    if os.path.exists(url):
        return url
        
    if not url.startswith(("http", "https")):
        raise ValueError(f"Invalid path or URL provided: {url}")

    temp_filename = f"temp_{prefix}_{uuid.uuid4().hex[:8]}.mp4"
    print(f"📥 Downloading video from: {url}...")
    
    try:
        response = requests.get(url, stream=True, timeout=60)
        response.raise_for_status()
        
        with open(temp_filename, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                if chunk:
                    f.write(chunk)
        
        # Verify file was downloaded
        if os.path.exists(temp_filename) and os.path.getsize(temp_filename) > 0:
            print(f"✅ Download complete: {temp_filename}")
            return temp_filename
        else:
            raise Exception("Downloaded file is empty or missing")
            
    except Exception as e:
        if os.path.exists(temp_filename):
            os.remove(temp_filename)
        raise Exception(f"Failed to download video: {str(e)}")

def save_violation_to_mongodb(vehicle_data: Dict[str, Any], cloudinary_url: str, violation_timestamp: float) -> bool:
    """Save violation record to MongoDB with Cloudinary URL"""
    if collection is None:
        print("⚠️ MongoDB not connected. Skipping save.")
        return False

    plate_text = vehicle_data.get("plate_text", "unknown")
    vehicle_type = vehicle_data.get("vehicle_type", "unknown")
    confidence = float(vehicle_data.get("confidence", 0.0))

    now = datetime.now()
    due_date = now + timedelta(days=30)
    complaint_id = ObjectId()

    record = {
        "timestamp": now,
        "violation_timestamp": violation_timestamp,
        "location": "Vadodara, Gujarat, India",
        "violation_types": ["red-light-jump"], 
        "violation_details": [
            {
                "type": "red-light-jump",
                "description": "Jumping Red Signal",
                "charge": 1000,
                "due_days": 30
            }
        ],
        "confidence_scores": [confidence],
        "detected_vehicle_type": vehicle_type, 
        "fine_amounts": {
            "base_amount": 1000,
            "discount": 0,
            "final_amount": 1000
        },
        "payment_info": {
            "due_date": due_date,
            "is_paid": False,
            "paid_date": None,
            "paid_amount": 0,
            "payment_method": None,
            "late_fee": 0
        },
        "evidence_path": cloudinary_url,  # Now storing Cloudinary URL instead of local path
        "cloudinary_url": cloudinary_url,
        "vehicle_id": str(np.random.randint(1, 1000)), 
        "plate_text": plate_text,
        "status": "issued"
    }

    try:
        result = collection.insert_one(record)
        print(f"✅ Violation saved to MongoDB! ID: {result.inserted_id}")
        return True
    except Exception as e:
        print(f"❌ Error saving to MongoDB: {e}")
        return False

def process_violation_async(crop_path: str, violations_list: List[str], violation_timestamp_ms: float):
    """Process violation in separate thread - Only store if plate is detected"""
    vehicle_data = get_vehicle_info_ocr(crop_path, timeout=60)
    plate_text = vehicle_data.get("plate_text", "unknown")
    
    # Only process if we found a valid license plate
    if plate_text != "unknown":
        print(f"🚨 Violation confirmed: {plate_text}")
        
        # Upload to Cloudinary
        cloudinary_url = upload_to_cloudinary(crop_path, plate_text)
        
        if cloudinary_url:
            # Save to MongoDB with Cloudinary URL
            if plate_text not in violations_list:
                violations_list.append(plate_text)
                save_violation_to_mongodb(vehicle_data, cloudinary_url, violation_timestamp_ms)
            
            # Remove local file after successful upload
            try:
                os.remove(crop_path)
                print(f"🗑️ Removed local file: {os.path.basename(crop_path)}")
            except Exception as e:
                print(f"⚠️ Could not remove local file: {e}")
        else:
            print(f"❌ Cloudinary upload failed for {plate_text}, skipping MongoDB save")
    else:
        print(f"⏭️ Skipping - No license plate detected in {os.path.basename(crop_path)}")
        # Remove the local file since we don't need it
        try:
            os.remove(crop_path)
            print(f"🗑️ Removed local file (no plate): {os.path.basename(crop_path)}")
        except Exception as e:
            print(f"⚠️ Could not remove local file: {e}")

def create_stop_line_debug_image(video_path: str, stop_line_y: int) -> str:
    """Create and save a debug image with stop line visualization"""
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print(f"❌ Cannot open video for debug image: {video_path}")
        return None
    
    success, frame = cap.read()
    cap.release()
    
    if not success:
        print(f"❌ Cannot read frame for debug image")
        return None
    
    # Create debug image with stop line
    debug_frame = frame.copy()
    height, width = debug_frame.shape[:2]
    
    # Draw stop line
    cv2.line(debug_frame, (0, stop_line_y), (width, stop_line_y), (0, 0, 255), 3)
    
    # Add text label
    cv2.putText(debug_frame, f"STOP LINE Y={stop_line_y}", (50, stop_line_y - 20), 
                cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 255), 2)
    
    # Add frame dimensions info
    cv2.putText(debug_frame, f"Frame: {width}x{height}", (50, 50), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
    
    # Save debug image
    debug_dir = "debug_images"
    os.makedirs(debug_dir, exist_ok=True)
    debug_filename = f"stop_line_debug_{int(time.time())}.jpg"
    debug_path = os.path.join(debug_dir, debug_filename)
    
    success = cv2.imwrite(debug_path, debug_frame)
    if success:
        print(f"✅ Debug stop line image saved: {debug_path}")
        return debug_path
    else:
        print(f"❌ Failed to save debug image: {debug_path}")
        return None

def process_video_for_violations(request: ViolationServiceRequest) -> List[str]:
    """Main video processing function - Single video only"""
    frame_count = 0
    
    # Download or resolve video path
    local_video = None
    
    try:
        local_video = download_video_from_url(request.video_path, "main")
    except Exception as e:
        print(f"❌ Download Error: {e}")
        if local_video and os.path.exists(local_video) and request.video_path.startswith("http"):
            os.remove(local_video)
        return []

    print(f"🎥 Processing Video: {local_video}")

    # Create and save debug stop line image
    debug_image_path = create_stop_line_debug_image(local_video, request.stop_line_y)
    if debug_image_path:
        print(f"📸 Debug image created: {debug_image_path}")

    cap = cv2.VideoCapture(local_video)
    if not cap.isOpened():
        print(f"❌ Cannot open video: {local_video}")
        return []

    STOP_LINE_Y = request.stop_line_y
    print(f"🛑 Using stop line Y coordinate: {STOP_LINE_Y}")
    
    violations = []
    previous_positions = {} 
    output_dir = "violation_crops"
    os.makedirs(output_dir, exist_ok=True)
    
    active_threads = []

    try:
        while cap.isOpened():
            success, frame = cap.read()
            if not success: 
                break
            
            # Skip frames for performance (process every 5th frame)
            if frame_count % 5 != 0:
                frame_count += 1
                continue
                
            timestamp_ms = cap.get(cv2.CAP_PROP_POS_MSEC)
            is_red = is_red_light(timestamp_ms, request.signal_status)
            
            # Debug output every 100 frames
            if frame_count % 100 == 0:
                status_str = "RED 🔴" if is_red else "GREEN 🟢"
                print(f"⏱️ Frame {frame_count} - Signal: {status_str} - Time: {timestamp_ms/1000:.1f}s")

            # Only track vehicles during RED light
            if is_red and model is not None:
                results = model.track(frame, persist=True, verbose=False, classes=[2, 3, 5, 7]) 
                
                if results[0].boxes is not None and len(results[0].boxes) > 0:
                    boxes = results[0].boxes.xyxy.cpu().numpy().astype(int)
                    track_ids = results[0].boxes.id.cpu().numpy().astype(int) if results[0].boxes.id is not None else [i for i in range(len(boxes))]
                    
                    for box, track_id in zip(boxes, track_ids):
                        x1, y1, x2, y2 = box
                        cy = (y1 + y2) // 2  # Center Y coordinate
                        
                        if track_id in previous_positions:
                            prev_cy = previous_positions[track_id]
                            
                            # Check if vehicle crossed the stop line (moving downward)
                            if prev_cy < STOP_LINE_Y and cy >= STOP_LINE_Y:
                                print(f"📸 VIOLATION DETECTED! Vehicle ID: {track_id} at {timestamp_ms/1000:.1f}s")
                                
                                # Save vehicle crop
                                crop = frame[y1:y2, x1:x2]
                                crop_filename = f"v_{track_id}_{int(timestamp_ms)}.jpg"
                                crop_path = os.path.join(output_dir, crop_filename)
                                cv2.imwrite(crop_path, crop)
                                
                                # Process violation in separate thread
                                t = threading.Thread(
                                    target=process_violation_async, 
                                    args=(crop_path, violations, timestamp_ms)
                                )
                                t.start()
                                active_threads.append(t)
                        
                        previous_positions[track_id] = cy
            
            frame_count += 1
            
    except Exception as e:
        print(f"❌ Processing Error: {e}")
    finally:
        cap.release()
        
        # Wait for all OCR threads to complete
        print(f"⏳ Waiting for {len(active_threads)} OCR tasks to complete...")
        for t in active_threads:
            t.join(timeout=120)  # 2 minute timeout per thread
        
        # Cleanup downloaded video
        if request.video_path.startswith("http") and local_video and os.path.exists(local_video):
            os.remove(local_video)
            print("🗑️ Cleaned up video temp file.")

    print(f"✅ Processing complete. Found {len(violations)} violators: {violations}")
    return violations

# --- Endpoints ---
@app.get("/")
def read_root(): 
    return {"message": "Red Light Violation Service Running 🚦", "version": "2.0"}

@app.get("/health")
def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "mongodb": collection is not None,
        "yolo": model is not None,
        "groq": groq_client is not None,
        "cloudinary": CLOUDINARY_CONFIG["cloud_name"] is not None
    }

@app.get("/debug-images")
def list_debug_images():
    """Endpoint to list all debug images"""
    debug_dir = "debug_images"
    if not os.path.exists(debug_dir):
        return {"debug_images": []}
    
    images = [f for f in os.listdir(debug_dir) if f.endswith(('.jpg', '.jpeg', '.png'))]
    return {"debug_images": images, "count": len(images)}

@app.post("/process-violation")
async def detect_violation_endpoint(request: ViolationServiceRequest):
    """Main endpoint to process video for red light violations"""
    try:
        print(f"\n📥 Received violation check request")
        print(f"Video Path: {request.video_path}")
        print(f"Stop Line Y: {request.stop_line_y}")
        print(f"Signal Status: {[s.status for s in request.signal_status.signal_status]}")
        
        violators = process_video_for_violations(request)
        
        return {
            "status": "success", 
            "violations": violators, 
            "count": len(violators),
            "message": f"Found {len(violators)} red light violations"
        }
    except Exception as e:
        print(f"❌ Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    print(f"🚀 Starting Red Light Violation Service on port 8004...")
    uvicorn.run(app, host="0.0.0.0", port=8004)