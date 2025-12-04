 
import uvicorn
from fastapi import FastAPI, HTTPException, BackgroundTasks
from pydantic import BaseModel
import cv2
import os
import requests
import shutil
from ultralytics import YOLO
import logging
import time
import base64
import json
import re
from datetime import datetime, timedelta
from inference_sdk import InferenceHTTPClient
import database_handler
import pdf_generator
import evidence_capture

# --- Configuration ---
PORT = 8005

# Motorcycle Detection Config
LOCAL_MODEL_FILE = "traffic_model.pt"
TRACKER_CONFIG = "botsort.yaml"
CUTOUT_DIR = "motorcycle_cutouts"
CUTOUT_PADDING = 30
CONFIDENCE_THRESHOLD = 0.35

 
# Violation Charges
VIOLATION_CHARGES = {
    "no-helmet": {
        "description": "Riding without Helmet",
        "base_charge": 500,
        "late_fee_per_day": 50,
        "due_days": 30
    },
    "tripling": {
        "description": "Triple Riding on Two-wheeler",
        "base_charge": 1000,
        "late_fee_per_day": 100,
        "due_days": 30
    }
}

MULTIPLE_VIOLATION_DISCOUNT = 0.1

# Folder Configuration
PROCESSED_DIR = os.path.join(CUTOUT_DIR, "processed")
OUTPUT_FOLDER = "output"
EVIDENCE_DIR = os.path.join(OUTPUT_FOLDER, "evidence_snippets")
PDF_DIR = os.path.join(OUTPUT_FOLDER, "pdf_memos")
PLATE_CROPS_DIR = os.path.join(OUTPUT_FOLDER, "plate_crops_for_local_model")

# Create directories
os.makedirs(CUTOUT_DIR, exist_ok=True)
os.makedirs(PROCESSED_DIR, exist_ok=True)
os.makedirs(EVIDENCE_DIR, exist_ok=True)
os.makedirs(PDF_DIR, exist_ok=True)
os.makedirs(PLATE_CROPS_DIR, exist_ok=True)

# Initialize Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("IntegratedService")

# Initialize FastAPI
app = FastAPI(title="Integrated Motorcycle Detection & Violation Analysis (Port 8005)")

# Global Variables
local_model = None
rf_client = None

# --- Input Schemas ---
class VideoRequest(BaseModel):
    video_link: str
    auto_analyze: bool = True

class AnalyzeRequest(BaseModel):
    cutout_folder: str = CUTOUT_DIR

# --- Motorcycle Detection Functions ---

def initialize_detection_model():
    """Loads the YOLO model for motorcycle detection."""
    global local_model
    logger.info("Initializing Detection Model...")
    try:
        if not os.path.exists(LOCAL_MODEL_FILE):
            logger.warning(f"Custom model '{LOCAL_MODEL_FILE}' not found. Loading 'yolov8n.pt'...")
            local_model = YOLO('yolov8n.pt')
        else:
            local_model = YOLO(LOCAL_MODEL_FILE)
        
        logger.info("-> Detection model loaded successfully.")
        return True
    except Exception as e:
        logger.error(f"Failed to initialize detection model: {e}")
        return False

def download_video(url: str) -> str:
    """Downloads video from URL to a temporary file."""
    temp_filename = "temp_spotter_video.mp4"
    logger.info(f"Downloading video from: {url}")
    try:
        with requests.get(url, stream=True) as r:
            r.raise_for_status()
            with open(temp_filename, 'wb') as f:
                for chunk in r.iter_content(chunk_size=8192):
                    f.write(chunk)
        logger.info("Download complete.")
        return temp_filename
    except Exception as e:
        logger.error(f"Download failed: {e}")
        return None

def process_video_for_motorcycles(video_path: str):
    """Runs YOLO tracking and saves motorcycle cutouts."""
    if local_model is None:
        if not initialize_detection_model():
            return {"status": "error", "message": "Model failed to load"}

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return {"status": "error", "message": "Could not open video file"}

    frame_width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    frame_height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    
    processed_vehicle_ids = set()
    saved_cutouts = []
    frame_count = 0

    logger.info(f"Starting detection: {total_frames} frames")

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break
        
        tracked_results = local_model.track(
            frame, 
            persist=True, 
            tracker=TRACKER_CONFIG, 
            classes=[0, 3],
            verbose=False
        )
        
        persons_in_frame = {}
        motorcycles_in_frame = {}
        
        if tracked_results[0].boxes.id is not None:
            boxes = tracked_results[0].boxes.xyxy.cpu().numpy().astype(int)
            track_ids = tracked_results[0].boxes.id.cpu().numpy().astype(int)
            confidences = tracked_results[0].boxes.conf.cpu().numpy()
            class_ids = tracked_results[0].boxes.cls.cpu().numpy().astype(int)

            for i in range(len(boxes)):
                class_name = local_model.names[class_ids[i]]
                
                if class_name == 'person':
                    persons_in_frame[track_ids[i]] = {
                        'box': boxes[i], 
                        'confidence': confidences[i]
                    }
                elif class_name == 'motorcycle':
                    motorcycles_in_frame[track_ids[i]] = {
                        'box': boxes[i], 
                        'confidence': confidences[i]
                    }

            for mc_id, mc_data in motorcycles_in_frame.items():
                if mc_id in processed_vehicle_ids:
                    continue

                if mc_data['confidence'] < CONFIDENCE_THRESHOLD:
                    continue

                associated_person_boxes = []
                for person_id, person_data in persons_in_frame.items():
                    person_box = person_data['box']
                    person_center_x = (person_box[0] + person_box[2]) / 2
                    mc_box = mc_data['box']
                    
                    if (mc_box[0] < person_center_x < mc_box[2]) and (person_box[3] > mc_box[1]):
                        associated_person_boxes.append(person_box)

                logger.info(f"Vehicle #{mc_id} detected with {len(associated_person_boxes)} rider(s)")
                
                all_event_boxes = [mc_data['box']] + associated_person_boxes
                
                if len(all_event_boxes) > 0:
                    min_x = min([b[0] for b in all_event_boxes])
                    min_y = min([b[1] for b in all_event_boxes])
                    max_x = max([b[2] for b in all_event_boxes])
                    max_y = max([b[3] for b in all_event_boxes])

                    crop_x1 = max(0, min_x - CUTOUT_PADDING)
                    crop_y1 = max(0, min_y - CUTOUT_PADDING)
                    crop_x2 = min(frame_width, max_x + CUTOUT_PADDING)
                    crop_y2 = min(frame_height, max_y + CUTOUT_PADDING)
                    
                    contextual_cutout = frame[crop_y1:crop_y2, crop_x1:crop_x2]
                    
                    if contextual_cutout.size > 0:
                        filename = f"moto_event_{mc_id}_{int(time.time())}.jpg"
                        filepath = os.path.join(CUTOUT_DIR, filename)
                        cv2.imwrite(filepath, contextual_cutout)
                        
                        processed_vehicle_ids.add(mc_id)
                        saved_cutouts.append({
                            "filepath": filepath,
                            "vehicle_id": int(mc_id),
                            "confidence": float(mc_data['confidence']),
                            "riders_detected": len(associated_person_boxes)
                        })
                        logger.info(f"Saved cutout: {filepath}")

        frame_count += 1
        if frame_count % 100 == 0:
            logger.info(f"Processed {frame_count}/{total_frames} frames...")

    cap.release()
    
    if os.path.exists(video_path):
        os.remove(video_path)

    return {
        "status": "success",
        "processed_frames": frame_count,
        "unique_motorcycles_found": len(processed_vehicle_ids),
        "total_cutouts_saved": len(saved_cutouts),
        "cutouts_details": saved_cutouts
    }

# --- Violation Analysis Functions ---

def initialize_analyzer_systems():
    """Initializes Roboflow client and database connection."""
    global rf_client
    logger.info("Initializing Analyzer Systems...")
    
    db_connected = database_handler.connect_to_db(MONGO_URI, DATABASE_NAME)
    
    if not db_connected:
        logger.warning("Running in LOCAL MODE (MongoDB not available)")
    else:
        logger.info("Running in DATABASE MODE (MongoDB connected)")
    
    try:
        rf_client = InferenceHTTPClient(api_url=API_URL, api_key=API_KEY)
        logger.info("-> Roboflow analyzer initialized successfully.")
        return True
    except Exception as e:
        logger.error(f"Error initializing Roboflow client: {e}")
        return False

def convert_roboflow_box_to_cv2(prediction):
    """Convert Roboflow box format to OpenCV format."""
    x_center, y_center, width, height = prediction['x'], prediction['y'], prediction['width'], prediction['height']
    x1, y1 = int(x_center - width / 2), int(y_center - height / 2)
    x2, y2 = int(x_center + width / 2), int(y_center + height / 2)
    return [x1, y1, x2, y2]

def encode_image_to_base64(image_path):
    """Encode image to base64 for Groq API."""
    try:
        with open(image_path, "rb") as image_file:
            return base64.b64encode(image_file.read()).decode('utf-8')
    except Exception as e:
        logger.error(f"Error encoding image: {e}")
        return None

def extract_plate_number_with_groq(plate_image_path):
    """Extract number plate text using Groq Vision API."""
    try:
        logger.info("Extracting plate number using ")
        
        # Check if API key is set
        if GROQ_API_KEY == "gsk_your_actual_groq_api_key_here":
            logger.warning("⚠️  not set! Returning 'Unknown'")
            return "Unknown"
        
        # Encode image to base64
        base64_image = encode_image_to_base64(plate_image_path)
        if not base64_image:
            return "Unknown"
        
        # Prepare Groq API request
        headers = {
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": GROQ_MODEL,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": """Extract the vehicle number plate text from this image. 
                            Return ONLY the plate number in this exact format: XX00XX0000 (e.g., GJ06NS1859, MH12AB3456).
                            If you cannot read the plate clearly, return 'UNREADABLE'.
                            Do not include any explanation, just the plate number."""
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/jpeg;base64,{base64_image}"
                            }
                        }
                    ]
                }
            ],
            "temperature": 0.1,
            "max_tokens": 50
        }
        
        # Make API request
        response = requests.post(GROQ_API_URL, headers=headers, json=payload, timeout=30)
        
        if response.status_code == 200:
            result = response.json()
            plate_text = result['choices'][0]['message']['content'].strip()
            
            # Clean and validate plate number
            plate_text = plate_text.upper().replace(" ", "").replace("-", "")
            plate_text = plate_text.strip()[:10]


            # Basic validation for Indian number plates
            if plate_text == "UNREADABLE" or len(plate_text) < 6:
                logger.warning("Plate number unreadable or invalid")
                return "Unknown"
            
            logger.info(f"✅ Plate number extracted: {plate_text}")
            return plate_text
        else:
            logger.error(f"Groq API error: {response.status_code} - {response.text}")
            return "Unknown"
            
    except requests.exceptions.Timeout:
        logger.error("request timed out")
        return "Unknown"
    except Exception as e:
        logger.error(f"Error extracting plate : {e}")
        import traceback
        traceback.print_exc()
        return "Unknown"

def calculate_violation_charges(violation_types):
    """Calculate total charges with discounts."""
    if not violation_types:
        return 0, 0, 0, []
    
    base_total = 0
    violation_details = []
    
    for violation in violation_types:
        if violation in VIOLATION_CHARGES:
            charge_info = VIOLATION_CHARGES[violation]
            base_total += charge_info["base_charge"]
            violation_details.append({
                "type": violation,
                "description": charge_info["description"],
                "charge": charge_info["base_charge"],
                "due_days": charge_info["due_days"]
            })
    
    discount = 0
    if len(violation_types) > 1:
        discount = base_total * MULTIPLE_VIOLATION_DISCOUNT
        discount = min(discount, 1000)
    
    final_amount = base_total - discount
    return final_amount, base_total, discount, violation_details

def get_due_date(violation_types):
    """Calculate due date."""
    if not violation_types:
        return datetime.now() + timedelta(days=30)
    
    min_due_days = min(VIOLATION_CHARGES.get(violation, {}).get("due_days", 30) for violation in violation_types)
    return datetime.now() + timedelta(days=min_due_days)

def extract_vehicle_id(filename):
    """Extract vehicle ID from filename."""
    try:
        name_without_ext = os.path.splitext(filename)[0]
        
        if '_processed' in name_without_ext:
            vehicle_id = name_without_ext.replace('_processed', '')
        elif '_cutout' in name_without_ext:
            vehicle_id = name_without_ext.replace('_cutout', '')
        else:
            parts = name_without_ext.split('_')
            if len(parts) > 1:
                vehicle_id = parts[-1]
            else:
                vehicle_id = name_without_ext
        
        if not vehicle_id or vehicle_id == 'processed':
            vehicle_id = f"vehicle_{int(time.time())}"
        
        return vehicle_id
        
    except Exception as e:
        logger.warning(f"Error extracting vehicle ID: {e}")
        return f"vehicle_{int(time.time())}"

def rename_files_with_mongodb_id(processed_cutout_path, evidence_path, plate_filepath, mongodb_id):
    """Rename files with MongoDB ID."""
    try:
        cutout_ext = os.path.splitext(processed_cutout_path)[1]
        evidence_ext = os.path.splitext(evidence_path)[1] if evidence_path else None
        plate_ext = os.path.splitext(plate_filepath)[1] if plate_filepath else None
        
        new_processed_name = f"{mongodb_id}_processed{cutout_ext}"
        new_evidence_name = f"{mongodb_id}_evidence{evidence_ext}" if evidence_path else None
        new_plate_name = f"{mongodb_id}_plate{plate_ext}" if plate_filepath else None
        
        new_processed_path = os.path.join(PROCESSED_DIR, new_processed_name)
        new_evidence_path = os.path.join(EVIDENCE_DIR, new_evidence_name) if new_evidence_name else None
        new_plate_path = os.path.join(PLATE_CROPS_DIR, new_plate_name) if new_plate_name else None
        
        if os.path.exists(processed_cutout_path):
            os.rename(processed_cutout_path, new_processed_path)
        
        if evidence_path and os.path.exists(evidence_path) and new_evidence_path:
            os.rename(evidence_path, new_evidence_path)
        
        if plate_filepath and os.path.exists(plate_filepath) and new_plate_path:
            os.rename(plate_filepath, new_plate_path)
        
        return new_evidence_path, new_plate_path
        
    except Exception as e:
        logger.error(f"Error renaming files: {e}")
        return evidence_path, plate_filepath

def analyze_cutout(image_path):
    """Analyze a single cutout for violations."""
    logger.info(f"Analyzing cutout: {os.path.basename(image_path)}")
    
    evidence_path = None
    cloudinary_url = None
    plate_filepath = None
    
    try:
        filename = os.path.basename(image_path)
        vehicle_id_str = extract_vehicle_id(filename)
        
        result = rf_client.run_workflow(
            workspace_name=WORKSPACE_ID, 
            workflow_id=WORKFLOW_ID, 
            images={"image": image_path}
        )
        response_data = result[0]
        predictions = response_data.get('predictions', {}).get('predictions', [])
        
        detected_violations = []
        rider_pred = None
        plate_pred = None
        
        for pred in predictions:
            if pred['class'] in VIOLATION_CHARGES:
                detected_violations.append({
                    'type': pred['class'],
                    'confidence': pred['confidence']
                })
            elif pred['class'] == 'rider':
                rider_pred = pred
            elif pred['class'] == 'plate':
                plate_pred = pred
        
        if detected_violations:
            violation_types = [v['type'] for v in detected_violations]
            confidence_scores = [v['confidence'] for v in detected_violations]
            
            logger.info(f"VIOLATIONS: {', '.join(violation_types)}")
            
            final_amount, base_amount, discount, violation_details = calculate_violation_charges(violation_types)
            due_date = get_due_date(violation_types)
            
            original_cutout = cv2.imread(image_path)
            if original_cutout is None: 
                raise Exception("Could not read cutout image")

            if rider_pred:
                cv2_box = convert_roboflow_box_to_cv2(rider_pred)
                evidence_result = evidence_capture.capture_evidence(
                    original_cutout, cv2_box, EVIDENCE_DIR, upload_to_cloud=True
                )
                
                if evidence_result:
                    evidence_path = evidence_result["local_path"]
                    cloudinary_url = evidence_result["cloudinary_url"]
            
            plate_status = "Unknown"
            if plate_pred:
                plate_cv2_box = convert_roboflow_box_to_cv2(plate_pred)
                p_x1, p_y1, p_x2, p_y2 = plate_cv2_box
                plate_crop = original_cutout[p_y1:p_y2, p_x1:p_x2]
                
                if plate_crop is not None and plate_crop.size > 0:
                    # Save plate crop temporarily
                    plate_filename = f"plate_{vehicle_id_str}_{int(time.time())}.png"
                    plate_filepath = os.path.join(PLATE_CROPS_DIR, plate_filename)
                    cv2.imwrite(plate_filepath, plate_crop)
                    logger.info(f"Plate crop saved: {plate_filepath}")
                    
                    # Extract plate number using Groq
                    plate_status = extract_plate_number_with_groq(plate_filepath)
                    
                    if plate_status == "Unknown":
                        logger.warning("⚠️ Could not extract plate number, saving as 'Unknown'")
                else:
                    logger.warning("Plate detected but could not crop image")
                    plate_status = "Unknown"
            
            violation_data = {
                "timestamp": datetime.now(),
                "location": LOCATION,
                "violation_types": violation_types,
                "violation_details": violation_details,
                "confidence_scores": confidence_scores,
                "fine_amounts": {
                    "base_amount": base_amount,
                    "discount": discount,
                    "final_amount": final_amount
                },
                "payment_info": {
                    "due_date": due_date,
                    "is_paid": False,
                    "paid_date": None,
                    "paid_amount": 0,
                    "payment_method": None,
                    "late_fee": 0
                },
                "evidence_path": evidence_path,
                "cloudinary_url": cloudinary_url,
                "vehicle_id": vehicle_id_str,
                "plate_text": plate_status,
                "status": "issued"
            }
            
            inserted_id = database_handler.save_violation(violation_data)
            
            if inserted_id:
                processed_path = os.path.join(PROCESSED_DIR, os.path.basename(image_path))
                os.rename(image_path, processed_path)
                
                new_evidence_path, new_plate_path = rename_files_with_mongodb_id(
                    processed_path, evidence_path, plate_filepath, inserted_id
                )
                
                pdf_evidence_path = cloudinary_url if cloudinary_url else new_evidence_path
                if pdf_evidence_path:
                    pdf_generator.generate_memo_pdf(inserted_id, violation_data, pdf_evidence_path, PDF_DIR)
                
                return {
                    "status": "violation_detected",
                    "vehicle_id": vehicle_id_str,
                    "violations": violation_types,
                    "fine_amount": final_amount,
                    "plate_number": plate_status,
                    "mongodb_id": str(inserted_id)
                }
        else:
            logger.info("No violations found")
            processed_path = os.path.join(PROCESSED_DIR, os.path.basename(image_path))
            os.rename(image_path, processed_path)
            
            return {
                "status": "no_violation",
                "vehicle_id": vehicle_id_str
            }
            
    except Exception as e:
        logger.error(f"Error during analysis: {e}")
        import traceback
        traceback.print_exc()
        
        try:
            processed_path = os.path.join(PROCESSED_DIR, os.path.basename(image_path))
            os.rename(image_path, processed_path)
        except:
            pass
        
        return {
            "status": "error",
            "message": str(e)
        }

def analyze_all_cutouts():
    """Analyze all cutouts in the folder."""
    logger.info(f"Checking '{CUTOUT_DIR}' for cutouts to analyze...")
    
    cutouts_to_process = []
    for f in os.listdir(CUTOUT_DIR):
        if f.endswith('.jpg') and not f.endswith('_processed.jpg'):
            cutouts_to_process.append(f)
    
    if not cutouts_to_process:
        logger.info("No cutouts to analyze")
        return {
            "status": "success",
            "cutouts_processed": 0,
            "results": []
        }
    
    logger.info(f"Found {len(cutouts_to_process)} cutout(s) to analyze")
    results = []
    
    for filename in cutouts_to_process:
        full_path = os.path.join(CUTOUT_DIR, filename)
        result = analyze_cutout(full_path)
        results.append({
            "filename": filename,
            "result": result
        })
    
    return {
        "status": "success",
        "cutouts_processed": len(cutouts_to_process),
        "results": results
    }

# --- API Endpoints ---

@app.on_event("startup")
async def startup_event():
    """Initialize all systems on startup."""
    initialize_detection_model()
    initialize_analyzer_systems()

@app.get("/")
def read_root():
    return {
        "message": "Integrated Motorcycle Detection & Violation Analysis Service 🏍️",
        "version": "1.0.0",
        "features": {
            "motorcycle_detection": "YOLO tracking with rider association",
            "violation_detection": "Roboflow workflow (no-helmet, tripling)",
            "plate_extraction": "OCR",
            "database": "MongoDB storage",
            "pdf_generation": "Automated violation memos"
        },
        "endpoints": {
            "/process-video": "Process video for motorcycle detection",
            "/analyze-cutouts": "Analyze existing cutouts for violations",
            "/process-complete": "Complete workflow (detection + analysis)"
        }
    }

@app.post("/process-video")
async def process_video_endpoint(request: VideoRequest):
    """Step 1: Detect motorcycles and save cutouts."""
    video_path = download_video(request.video_link)
    
    if not video_path:
        raise HTTPException(status_code=400, detail="Failed to download video")
    
    detection_result = process_video_for_motorcycles(video_path)
    
    if request.auto_analyze and detection_result.get("status") == "success":
        logger.info("Auto-analyzing detected cutouts...")
        analysis_result = analyze_all_cutouts()
        detection_result["analysis_result"] = analysis_result
    
    return detection_result

@app.post("/analyze-cutouts")
async def analyze_cutouts_endpoint(request: AnalyzeRequest = None):
    """Step 2: Analyze cutouts for violations."""
    if rf_client is None:
        if not initialize_analyzer_systems():
            raise HTTPException(status_code=500, detail="Analyzer system not initialized")
    
    result = analyze_all_cutouts()
    return result

@app.post("/process-complete")
async def process_complete_endpoint(request: VideoRequest):
    """
    Complete workflow: 
    1. Download video
    2. Detect motorcycles
    3. Analyze violations
    4. Generate reports
    """
    video_path = download_video(request.video_link)
    if not video_path:
        raise HTTPException(status_code=400, detail="Failed to download video")
    
    logger.info("=== STEP 1: Detecting Motorcycles ===")
    detection_result = process_video_for_motorcycles(video_path)
    
    if detection_result.get("status") != "success":
        return detection_result
    
    logger.info("=== STEP 2: Analyzing Violations ===")
    analysis_result = analyze_all_cutouts()
    
    return {
        "status": "complete",
        "detection": detection_result,
        "analysis": analysis_result,
        "summary": {
            "motorcycles_detected": detection_result.get("unique_motorcycles_found", 0),
            "violations_found": len([r for r in analysis_result.get("results", []) if r["result"]["status"] == "violation_detected"]),
            "plates_extracted": len([r for r in analysis_result.get("results", []) if r["result"].get("plate_number") not in ["Unknown", None]])
        }
    }

if __name__ == "__main__":
    print("=" * 70)
    print("🚀 INTEGRATED MOTORCYCLE DETECTION & VIOLATION ANALYSIS SERVER")
    print("=" * 70)
    print(f"📡 Port: {PORT}")
    print(f"🎯 Features: Detection | Violation Analysis | Plate Extraction | PDF")
    print(f"🔑 Groq API: {'✅ Configured' if GROQ_API_KEY != 'io' else '⚠️ NOT SET'}")
    print(f"📁 Cutout Dir: {CUTOUT_DIR}")
    print(f"💾 Output Dir: {OUTPUT_FOLDER}")
    print("=" * 70)
    print("\n🌐 Starting server...")
    uvicorn.run(app, host="0.0.0.0", port=PORT)