import cv2
import os
import uuid
from datetime import datetime
import cloudinary
import cloudinary.uploader

# Cloudinary configuration
cloudinary.config(
    cloud_name="doloiinmw",
    api_key="678632261215826",
    api_secret="ukjdGatpxMDJRh4y2n00DoEkM-M",
    secure=True
)

def upload_to_cloudinary(file_path: str):
    """
    Uploads an image file to Cloudinary and returns the secure URL.
    
    Args:
        file_path (str): Path to the image file to upload
        
    Returns:
        str: Cloudinary secure URL if successful, None if failed
    """
    try:
        result = cloudinary.uploader.upload(
            file_path,
            resource_type="image",
            folder="traffic_evidence",  # Optional: organize in a folder
            quality="auto",  # Auto optimize quality
            fetch_format="auto"  # Auto choose best format
        )
        print(f"  -> Evidence uploaded to Cloudinary: {result['secure_url']}")
        return result["secure_url"]
    except Exception as e:
        print(f"[ERROR] Cloudinary upload failed: {e}")
        return None

def capture_evidence(original_frame, violation_box, evidence_dir, upload_to_cloud=True):
    """
    Crops the violation from the frame, saves it as an image, uploads to Cloudinary,
    and returns both local path and Cloudinary URL.
    
    Args:
        original_frame: The full, original video frame.
        violation_box (list): The [x1, y1, x2, y2] coordinates of the violation.
        evidence_dir (str): The directory to save the snippet in.
        upload_to_cloud (bool): Whether to upload to Cloudinary (default: True)

    Returns:
        dict: Contains 'local_path' and 'cloudinary_url' keys, or None if failed.
    """
    try:
        # Get the coordinates for the crop
        x1, y1, x2, y2 = violation_box
        
        # Add some padding to the bounding box for better context
        padding = 20
        frame_h, frame_w, _ = original_frame.shape
        crop_x1 = max(0, x1 - padding)
        crop_y1 = max(0, y1 - padding)
        crop_x2 = min(frame_w, x2 + padding)
        crop_y2 = min(frame_h, y2 + padding)
        
        # Crop the region of interest (the violation) from the original frame
        evidence_snippet = original_frame[crop_y1:crop_y2, crop_x1:crop_x2]

        # Generate a unique filename to prevent overwrites
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        unique_id = uuid.uuid4().hex[:6]  # Short unique ID
        filename = f"violation_{timestamp}_{unique_id}.jpg"
        
        # Create the full path to save the file
        filepath = os.path.join(evidence_dir, filename)

        # Save the cropped image to the specified directory
        cv2.imwrite(filepath, evidence_snippet)
        
        print(f"  -> Evidence snippet saved locally: {filepath}")
        
        # Upload to Cloudinary if enabled
        cloudinary_url = None
        if upload_to_cloud:
            cloudinary_url = upload_to_cloudinary(filepath)
        
        return {
            "local_path": filepath,
            "cloudinary_url": cloudinary_url
        }

    except Exception as e:
        print(f"[ERROR] Failed to capture evidence: {e}")
        return None

# Alternative function for direct Cloudinary upload without local saving
def capture_and_upload_directly(original_frame, violation_box):
    """
    Captures evidence and uploads directly to Cloudinary without local saving.
    
    Args:
        original_frame: The full, original video frame.
        violation_box (list): The [x1, y1, x2, y2] coordinates of the violation.

    Returns:
        str: Cloudinary URL if successful, None if failed.
    """
    try:
        # Get the coordinates for the crop
        x1, y1, x2, y2 = violation_box
        
        # Add some padding to the bounding box for better context
        padding = 20
        frame_h, frame_w, _ = original_frame.shape
        crop_x1 = max(0, x1 - padding)
        crop_y1 = max(0, y1 - padding)
        crop_x2 = min(frame_w, x2 + padding)
        crop_y2 = min(frame_h, y2 + padding)
        
        # Crop the region of interest
        evidence_snippet = original_frame[crop_y1:crop_y2, crop_x1:crop_x2]

        # Generate a unique filename
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        unique_id = uuid.uuid4().hex[:6]
        filename = f"violation_{timestamp}_{unique_id}.jpg"
        
        # Save to temporary file
        temp_path = f"/tmp/{filename}"
        cv2.imwrite(temp_path, evidence_snippet)
        
        # Upload to Cloudinary
        cloudinary_url = upload_to_cloudinary(temp_path)
        
        # Clean up temporary file
        try:
            os.remove(temp_path)
        except:
            pass
            
        return cloudinary_url

    except Exception as e:
        print(f"[ERROR] Failed in direct capture and upload: {e}")
        return None