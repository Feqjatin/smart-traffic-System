# plate_straightener.py (v2.0 - Definitive Version for Local OCR)
# This script straightens a number plate and formats it to the exact
# specifications required by the user's character recognition model.

import cv2
import numpy as np
from ultralytics import YOLO
import os

# --- CONFIGURATION ---
SEGMENTATION_MODEL_FILE = "yolov8n-seg.pt"
INPUT_IMAGE_PATH = "p.png"
OUTPUT_IMAGE_PATH = "processed_plate_for_ocr.png" # Renamed for clarity

def straighten_and_prepare_for_ocr(image, seg_model):
    """
    Finds the plate via segmentation, straightens it, and resizes it to the
    exact 333x75 color format required by the local character recognition script.
    """
    if image is None or image.size == 0:
        return None
        
    # Run the segmentation model to get a precise outline
    results = seg_model(image, verbose=False)

    if results[0].masks is None or len(results[0].masks) == 0:
        print("[WARNING] Segmentation model did not find any object.")
        return None

    # Assume the first and largest mask is the plate
    mask = results[0].masks[0]
    
    # Get the minimum area rectangle to find the angle
    rect = cv2.minAreaRect(mask.xy[0])
    
    # Get the corner points of the rotated rectangle
    box = cv2.boxPoints(rect)
    
    # Order the points to be tl, tr, br, bl for perspective transform
    src_pts = np.array(box, dtype="float32")
    ordered_pts = np.zeros((4, 2), dtype="float32")
    s = src_pts.sum(axis=1)
    ordered_pts[0] = src_pts[np.argmin(s)]
    ordered_pts[2] = src_pts[np.argmax(s)]
    diff = np.diff(src_pts, axis=1)
    ordered_pts[1] = src_pts[np.argmin(diff)]
    ordered_pts[3] = src_pts[np.argmax(diff)]
    
    (tl, tr, br, bl) = ordered_pts
    
    # Compute the width and height of the new straightened image
    widthA = np.sqrt(((br[0] - bl[0]) ** 2) + ((br[1] - bl[1]) ** 2))
    widthB = np.sqrt(((tr[0] - tl[0]) ** 2) + ((tr[1] - tl[1]) ** 2))
    maxWidth = max(int(widthA), int(widthB))

    heightA = np.sqrt(((tr[0] - br[0]) ** 2) + ((tr[1] - br[1]) ** 2))
    heightB = np.sqrt(((tl[0] - bl[0]) ** 2) + ((tl[1] - bl[1]) ** 2))
    maxHeight = max(int(heightA), int(heightB))

    # Ensure the output is always horizontal
    if maxWidth < maxHeight:
        maxWidth, maxHeight = maxHeight, maxWidth
    
    # Define the destination points for the straight rectangle
    dst_pts = np.array([[0, 0], [maxWidth - 1, 0], [maxWidth - 1, maxHeight - 1], [0, maxHeight - 1]], dtype="float32")
    
    # Get the perspective transformation matrix and apply it
    M = cv2.getPerspectiveTransform(ordered_pts, dst_pts)
    warped_color = cv2.warpPerspective(image, M, (maxWidth, maxHeight))
    
    ### --- THE CRITICAL FIX IS HERE --- ###
    #
    # 1. We use the straightened COLOR image ('warped_color').
    # 2. We resize it to the EXACT dimensions your script needs: 333x75.
    #
    final_output = cv2.resize(warped_color, (333, 75), interpolation=cv2.INTER_AREA)
    
    return final_output

if __name__ == "__main__":
    print("--- Starting Plate Processor for Local OCR ---")
    
    # Check for model and image files
    if not os.path.exists(SEGMENTATION_MODEL_FILE):
        print(f"[ERROR] Segmentation model not found at '{SEGMENTATION_MODEL_FILE}'. Please download it.")
        exit()
    if not os.path.exists(INPUT_IMAGE_PATH):
        print(f"[ERROR] Input image not found at '{INPUT_IMAGE_PATH}'. Please check the filename.")
        exit()

    model = YOLO(SEGMENTATION_MODEL_FILE)
    input_img = cv2.imread(INPUT_IMAGE_PATH)

    print(f"Processing image: {INPUT_IMAGE_PATH}")
    
    # Get the final, processed plate
    final_plate = straighten_and_prepare_for_ocr(input_img, model)
    
    if final_plate is not None:
        cv2.imwrite(OUTPUT_IMAGE_PATH, final_plate)
        print(f"\n[SUCCESS] Processed plate saved to: {OUTPUT_IMAGE_PATH}")
        
        # Display the results for immediate feedback
        cv2.imshow("Original Input", cv2.resize(input_img, (400, 400)))
        cv2.imshow("Final Processed Plate (333x75)", final_plate)
        print("Press any key to exit.")
        cv2.waitKey(0)
        cv2.destroyAllWindows()
    else:
        print("\n[FAILURE] Could not produce a processed plate from the input image.")

