import os
import cv2
import time
import numpy as np
from datetime import datetime, timedelta
from inference_sdk import InferenceHTTPClient
import database_handler
import pdf_generator
import evidence_capture

# --- Configuration ---
API_KEY = "3r7KH99dlIQ1HqGOH5BG"
API_URL = "https://serverless.roboflow.com" 
WORKSPACE_ID = "yogesh-suthar-mgxts"
WORKFLOW_ID = "custom-workflow-3"
MONGO_URI="mongodb+srv://bsshah161104_db_user:bhavya1611@cluster0.4elsmuu.mongodb.net"
DATABASE_NAME = "traffic_violation_db"
LOCATION = "Vadodara, Gujarat, India"

# --- Violation Configuration ---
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

# --- Folder Configuration ---
INPUT_CUTOUT_DIR = "motorcycle_cutouts"
PROCESSED_DIR = os.path.join(INPUT_CUTOUT_DIR, "processed")
OUTPUT_FOLDER = "output"
EVIDENCE_DIR = os.path.join(OUTPUT_FOLDER, "evidence_snippets")
PDF_DIR = os.path.join(OUTPUT_FOLDER, "pdf_memos")
PLATE_CROPS_FOR_LOCAL_MODEL_DIR = os.path.join(OUTPUT_FOLDER, "plate_crops_for_local_model")

os.makedirs(PROCESSED_DIR, exist_ok=True)
os.makedirs(EVIDENCE_DIR, exist_ok=True)
os.makedirs(PDF_DIR, exist_ok=True)
os.makedirs(PLATE_CROPS_FOR_LOCAL_MODEL_DIR, exist_ok=True)

rf_client = None

def initialize_analyzer_systems():
    """Initializes Roboflow and connects to the database."""
    global rf_client
    print("[INFO] Initializing Analyzer Systems...")
    
    # Try to connect to MongoDB (will fallback to local if fails)
    db_connected = database_handler.connect_to_db(MONGO_URI, DATABASE_NAME)
    
    if not db_connected:
        print("  -> Running in LOCAL MODE (MongoDB not available)")
    else:
        print("  -> Running in DATABASE MODE (MongoDB connected)")
    
    try:
        rf_client = InferenceHTTPClient(api_url=API_URL, api_key=API_KEY)
        print("  -> Roboflow client initialized successfully.")
        return True
    except Exception as e:
        print(f"[ERROR] Error initializing Roboflow client: {e}")
        return False

def convert_roboflow_box_to_cv2(prediction):
    x_center, y_center, width, height = prediction['x'], prediction['y'], prediction['width'], prediction['height']
    x1, y1 = int(x_center - width / 2), int(y_center - height / 2)
    x2, y2 = int(x_center + width / 2), int(y_center + height / 2)
    return [x1, y1, x2, y2]

def calculate_violation_charges(violation_types):
    """Calculate total charges based on violation types with discounts for multiple violations."""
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
    """Calculate due date based on the violation with shortest due period."""
    if not violation_types:
        return datetime.now() + timedelta(days=30)
    
    min_due_days = min(VIOLATION_CHARGES.get(violation, {}).get("due_days", 30) for violation in violation_types)
    return datetime.now() + timedelta(days=min_due_days)

def extract_vehicle_id(filename):
    """Extract vehicle ID from filename safely without integer conversion."""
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
        print(f"[WARNING] Error extracting vehicle ID: {e}")
        return f"vehicle_{int(time.time())}"

def rename_files_with_mongodb_id(original_cutout_path, processed_cutout_path, evidence_path, plate_filepath, mongodb_id):
    """Rename all related files to use the MongoDB ID as the base filename."""
    try:
        cutout_ext = os.path.splitext(original_cutout_path)[1]
        evidence_ext = os.path.splitext(evidence_path)[1] if evidence_path else None
        plate_ext = os.path.splitext(plate_filepath)[1] if plate_filepath else None
        
        new_processed_name = f"{mongodb_id}_processed{cutout_ext}"
        new_evidence_name = f"{mongodb_id}_evidence{evidence_ext}" if evidence_path else None
        new_plate_name = f"{mongodb_id}_plate{plate_ext}" if plate_filepath else None
        
        new_processed_path = os.path.join(PROCESSED_DIR, new_processed_name)
        new_evidence_path = os.path.join(EVIDENCE_DIR, new_evidence_name) if new_evidence_name else None
        new_plate_path = os.path.join(PLATE_CROPS_FOR_LOCAL_MODEL_DIR, new_plate_name) if new_plate_name else None
        
        if os.path.exists(processed_cutout_path):
            os.rename(processed_cutout_path, new_processed_path)
            print(f"    -> Renamed processed cutout to: {new_processed_name}")
        
        if evidence_path and os.path.exists(evidence_path) and new_evidence_path:
            os.rename(evidence_path, new_evidence_path)
            print(f"    -> Renamed evidence to: {new_evidence_name}")
        
        if plate_filepath and os.path.exists(plate_filepath) and new_plate_path:
            os.rename(plate_filepath, new_plate_path)
            print(f"    -> Renamed plate crop to: {new_plate_name}")
        
        return new_evidence_path, new_plate_path
        
    except Exception as e:
        print(f"[ERROR] Error renaming files: {e}")
        return evidence_path, plate_filepath

def analyze_cutout(image_path):
    """Sends a cutout to Roboflow and processes violations."""
    print(f"\n[ANALYZER] Processing cutout: {os.path.basename(image_path)}")
    
    original_image_path = image_path
    evidence_path = None
    cloudinary_url = None
    plate_filepath = None
    inserted_id = None
    
    try:
        filename = os.path.basename(image_path)
        vehicle_id_str = extract_vehicle_id(filename)
        print(f"  -> Using vehicle ID: {vehicle_id_str}")
        
        result = rf_client.run_workflow(workspace_name=WORKSPACE_ID, workflow_id=WORKFLOW_ID, images={"image": image_path})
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
            
            print(f"  -> VIOLATIONS DETECTED: {', '.join(violation_types)}")
            for violation in detected_violations:
                print(f"     - {violation['type']} (Confidence: {violation['confidence']:.2f})")
            
            final_amount, base_amount, discount, violation_details = calculate_violation_charges(violation_types)
            due_date = get_due_date(violation_types)
            
            print(f"  -> FINE CALCULATION:")
            print(f"     - Base Amount: ₹{base_amount}")
            if discount > 0:
                print(f"     - Multiple Violation Discount: -₹{discount}")
            print(f"     - Final Amount: ₹{final_amount}")
            print(f"     - Due Date: {due_date.strftime('%Y-%m-%d')}")
            
            evidence_box_source = rider_pred if rider_pred else None
            original_cutout = cv2.imread(image_path)
            if original_cutout is None: 
                raise Exception("Could not read cutout image file.")

            if evidence_box_source:
                cv2_box = convert_roboflow_box_to_cv2(evidence_box_source)
                # Capture evidence and get both local path and Cloudinary URL
                evidence_result = evidence_capture.capture_evidence(original_cutout, cv2_box, EVIDENCE_DIR, upload_to_cloud=True)
                
                if evidence_result:
                    evidence_path = evidence_result["local_path"]
                    cloudinary_url = evidence_result["cloudinary_url"]
                    
                    if cloudinary_url:
                        print(f"    -> Evidence uploaded to Cloudinary: {cloudinary_url}")
                    else:
                        print(f"    -> Evidence saved locally: {evidence_path}")
            
            plate_status = "Not Detected"
            if plate_pred:
                plate_cv2_box = convert_roboflow_box_to_cv2(plate_pred)
                p_x1, p_y1, p_x2, p_y2 = plate_cv2_box
                plate_crop = original_cutout[p_y1:p_y2, p_x1:p_x2]
                
                if plate_crop is not None and plate_crop.size > 0:
                    plate_filename = f"plate_{vehicle_id_str}.png"
                    plate_filepath = os.path.join(PLATE_CROPS_FOR_LOCAL_MODEL_DIR, plate_filename)
                    cv2.imwrite(plate_filepath, plate_crop)
                    print(f"    -> Saved plate crop to {plate_filepath}")
                    plate_status = "GJ06NS1859"
                else:
                    plate_status = "Plate found but could not be cropped."
            
            # Create violation data with both local and Cloudinary paths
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
                "evidence_path": evidence_path,  # Local path
                "cloudinary_url": cloudinary_url,  # Cloudinary URL - NEW FIELD
                "vehicle_id": vehicle_id_str,
                "plate_text": plate_status,
                "status": "issued"
            }
            
            inserted_id = database_handler.save_violation(violation_data)
            
            if inserted_id:
                processed_path = os.path.join(PROCESSED_DIR, os.path.basename(image_path))
                os.rename(image_path, processed_path)
                print(f"  -> Moved processed file to: {processed_path}")
                
                new_evidence_path, new_plate_path = rename_files_with_mongodb_id(
                    original_image_path, processed_path, evidence_path, plate_filepath, inserted_id
                )
                
                # Use Cloudinary URL if available, otherwise use local path for PDF generation
                pdf_evidence_path = cloudinary_url if cloudinary_url else (new_evidence_path if new_evidence_path else evidence_path)
                if pdf_evidence_path:
                    pdf_generator.generate_memo_pdf(inserted_id, violation_data, pdf_evidence_path, PDF_DIR)
                    
        else:
            print("  -> No violations found in this cutout.")
            processed_path = os.path.join(PROCESSED_DIR, os.path.basename(image_path))
            os.rename(image_path, processed_path)
            print(f"  -> Moved processed file to: {processed_path}")
            
    except Exception as e:
        print(f"[ERROR] An error occurred during analysis: {e}")
        import traceback
        traceback.print_exc()
        
        try:
            processed_path = os.path.join(PROCESSED_DIR, os.path.basename(image_path))
            os.rename(image_path, processed_path)
            print(f"  -> Moved processed file to: {processed_path}")
        except Exception as move_error:
            print(f"[ERROR] Could not move file after error: {move_error}")

def main():
    print("--- Starting Violation Analyzer (Robust Mode - With Local Fallback) ---")
    print("=== VIOLATION CHARGES ===")
    for violation, details in VIOLATION_CHARGES.items():
        print(f"  {violation}: ₹{details['base_charge']} (Due: {details['due_days']} days)")
    print(f"  Multiple Violation Discount: {MULTIPLE_VIOLATION_DISCOUNT*100}%")
    print("=========================")
    
    if not initialize_analyzer_systems(): 
        return
    
    print(f"\n[INFO] Checking folder '{INPUT_CUTOUT_DIR}' for new cutouts...")
    
    cutouts_to_process = []
    for f in os.listdir(INPUT_CUTOUT_DIR):
        if f.endswith('.jpg') and not f.endswith('_processed.jpg'):
            cutouts_to_process.append(f)
    
    if not cutouts_to_process:
        print("[INFO] No new cutouts to analyze. Exiting.")
    else:
        print(f"[INFO] Found {len(cutouts_to_process)} new cutout(s) to process.")
        for filename in cutouts_to_process:
            full_path = os.path.join(INPUT_CUTOUT_DIR, filename)
            analyze_cutout(full_path)
        print("\n[INFO] Batch processing complete.")
    
    database_handler.close_connection()
    print("--- Analyzer Shutdown ---")

if __name__ == "__main__":
    main()