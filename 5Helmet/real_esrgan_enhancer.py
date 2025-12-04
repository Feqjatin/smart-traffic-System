import cv2
import numpy as np
import os
from pathlib import Path

def reliable_enhance_plate(image_path, output_path, scale_factor=4):
    """Reliable plate enhancement using OpenCV only"""
    try:
        # Read image
        img = cv2.imread(image_path)
        if img is None:
            print(f"❌ Could not read: {image_path}")
            return False
        
        original_h, original_w = img.shape[:2]
        print(f"🔄 Enhancing: {os.path.basename(image_path)}")
        print(f"   Original: {original_w}x{original_h}")
        
        # Step 1: Denoise
        denoised = cv2.fastNlMeansDenoisingColored(img, None, 10, 10, 7, 21)
        
        # Step 2: Enhance contrast using CLAHE in LAB color space
        lab = cv2.cvtColor(denoised, cv2.COLOR_BGR2LAB)
        l, a, b = cv2.split(lab)
        
        # Apply CLAHE to L channel
        clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))
        l_enhanced = clahe.apply(l)
        
        # Merge back
        lab_enhanced = cv2.merge([l_enhanced, a, b])
        contrast_enhanced = cv2.cvtColor(lab_enhanced, cv2.COLOR_LAB2BGR)
        
        # Step 3: Upscale using Lanczos (best for text)
        new_width = original_w * scale_factor
        new_height = original_h * scale_factor
        upscaled = cv2.resize(contrast_enhanced, (new_width, new_height), 
                             interpolation=cv2.INTER_LANCZOS4)
        
        # Step 4: Sharpening
        kernel = np.array([[-1, -1, -1],
                          [-1,  9, -1],
                          [-1, -1, -1]])
        sharpened = cv2.filter2D(upscaled, -1, kernel)
        
        # Step 5: Mild denoising again
        final_denoised = cv2.fastNlMeansDenoisingColored(sharpened, None, 5, 5, 7, 15)
        
        # Step 6: Final contrast adjustment
        final_enhanced = cv2.convertScaleAbs(final_denoised, alpha=1.1, beta=10)
        
        print(f"   Enhanced: {final_enhanced.shape[1]}x{final_enhanced.shape[0]}")
        
        # Save as PNG for better quality
        if not output_path.lower().endswith('.png'):
            output_path = os.path.splitext(output_path)[0] + '.png'
        
        cv2.imwrite(output_path, final_enhanced)
        print(f"✅ Saved: {output_path}")
        return True
        
    except Exception as e:
        print(f"❌ Error enhancing {image_path}: {e}")
        return False

def batch_enhance_reliable(input_dir, output_dir, scale_factor=4):
    """Batch enhance all plates reliably"""
    os.makedirs(output_dir, exist_ok=True)
    
    # Find all image files
    image_extensions = ['*.jpg', '*.jpeg', '*.png', '*.bmp', '*.tiff']
    plate_images = []
    for ext in image_extensions:
        plate_images.extend(Path(input_dir).glob(ext))
        plate_images.extend(Path(input_dir).glob(ext.upper()))
    
    print(f"🔍 Found {len(plate_images)} plate images")
    
    if not plate_images:
        print("❌ No plate images found!")
        return
    
    success_count = 0
    for plate_path in plate_images:
        output_filename = f"enhanced_{plate_path.stem}.png"
        output_path = os.path.join(output_dir, output_filename)
        
        if reliable_enhance_plate(str(plate_path), output_path, scale_factor):
            success_count += 1
    
    print(f"\n🎉 Successfully enhanced {success_count}/{len(plate_images)} images")
    print(f"📁 Enhanced plates saved to: {output_dir}")

if __name__ == "__main__":
    input_dir = "output/plate_crops_for_local_model"
    output_dir = "output/reliable_enhanced_plates"
    
    print("🚗 Reliable License Plate Enhancer")
    print("==================================")
    
    if not os.path.exists(input_dir):
        print(f"❌ Input directory not found: {input_dir}")
    else:
        batch_enhance_reliable(input_dir, output_dir, scale_factor=4)